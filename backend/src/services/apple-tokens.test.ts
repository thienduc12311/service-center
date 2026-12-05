import { createPublicKey, generateKeyPairSync, verify } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Sign in with Apple token storage and revocation (App Store Review Guideline
 * 5.1.1(v)). Apple's endpoints and the database are fakes; the signing key is
 * a real P-256 key so the client secret can be verified.
 */

interface StoredRow {
  user_id: string;
  client_id: string;
  sealed_token: string;
}

interface AppleCall {
  path: string;
  form: Record<string, string>;
}

const fixture = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { generateKeyPairSync: generate } = require('node:crypto') as typeof import('node:crypto');
  const { privateKey, publicKey } = generate('ec', { namedCurve: 'P-256' });
  process.env.NODE_ENV = 'test';
  process.env.SUPABASE_URL ||= 'http://127.0.0.1:54321';
  process.env.SUPABASE_ANON_KEY ||= 'test-anon-key-that-is-long-enough';
  process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-role-key-long-enough';
  process.env.INTEGRATION_SECRET_KEY = Buffer.alloc(32, 7).toString('base64');
  process.env.APPLE_TEAM_ID = 'TEAM123456';
  process.env.APPLE_KEY_ID = 'KEY1234567';
  // Written the way an env file holds it: newlines as \n.
  process.env.APPLE_PRIVATE_KEY = (privateKey.export({ type: 'pkcs8', format: 'pem' }) as string).replace(/\n/g, '\\n');
  process.env.APPLE_SERVICES_ID = 'com.servicecenter.signin.test';
  process.env.APPLE_BUNDLE_ID = 'com.servicecenter.app';
  return {
    publicKeyPem: publicKey.export({ type: 'spki', format: 'pem' }) as string,
    identities: [] as { provider: string; id?: string; identity_data?: Record<string, unknown> }[],
    rows: new Map<string, StoredRow>(),
    appleCalls: [] as AppleCall[],
    /** Status and body Apple answers, per path. */
    appleAnswers: {} as Record<string, { status: number; body: Record<string, unknown> }>,
  };
});

vi.mock('../lib/supabase.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/supabase.js')>();
  const from = (table: string) => {
    if (table !== 'apple_refresh_tokens') throw new Error(`unexpected table ${table}`);
    return {
      upsert: async (row: StoredRow) => {
        fixture.rows.set(row.user_id, row);
        return { data: null, error: null };
      },
      select: () => ({
        eq: (_column: string, userId: string) => ({
          maybeSingle: async () => ({ data: fixture.rows.get(userId) ?? null, error: null }),
        }),
      }),
      delete: () => ({
        eq: async (_column: string, userId: string) => {
          fixture.rows.delete(userId);
          return { data: null, error: null };
        },
      }),
    };
  };
  const getUserById = async (id: string) => ({ data: { user: { id, identities: fixture.identities } }, error: null });
  return { ...actual, adminDb: { from, auth: { admin: { getUserById } } } };
});

const { appleClientSecret, revokeStoredAppleToken, saveAppleToken, takeStoredAppleToken } = await import('./apple-tokens.js');

/** An unsigned id_token carrying `sub`, as Apple's token endpoint returns it. */
const idToken = (sub: string) => `h.${Buffer.from(JSON.stringify({ sub })).toString('base64url')}.s`;
const { openSecret } = await import('../lib/secret-box.js');

beforeEach(() => {
  fixture.identities = [{ provider: 'apple', id: 'apple-sub-1', identity_data: { sub: 'apple-sub-1' } }];
  fixture.rows.clear();
  fixture.appleCalls = [];
  fixture.appleAnswers = {
    '/auth/token': { status: 200, body: { refresh_token: 'apple-refresh-1', access_token: 'a', id_token: idToken('apple-sub-1') } },
    '/auth/revoke': { status: 200, body: {} },
  };
  vi.stubGlobal('fetch', async (url: string, init: { body: string }) => {
    const path = new URL(url).pathname;
    fixture.appleCalls.push({ path, form: Object.fromEntries(new URLSearchParams(init.body)) });
    const answer = fixture.appleAnswers[path] ?? { status: 404, body: {} };
    return new Response(JSON.stringify(answer.body), { status: answer.status });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('appleClientSecret', () => {
  it('is an ES256 JWT for the client id, signed with the configured key', () => {
    const now = new Date('2026-12-05T10:00:00Z');
    const [header, payload, signature] = appleClientSecret('com.servicecenter.app', now).split('.');
    expect(JSON.parse(Buffer.from(header ?? '', 'base64url').toString())).toEqual({ alg: 'ES256', kid: 'KEY1234567' });
    expect(JSON.parse(Buffer.from(payload ?? '', 'base64url').toString())).toEqual({
      iss: 'TEAM123456',
      iat: now.getTime() / 1000,
      exp: now.getTime() / 1000 + 300,
      aud: 'https://appleid.apple.com',
      sub: 'com.servicecenter.app',
    });
    const valid = verify(
      'sha256',
      Buffer.from(`${header}.${payload}`),
      { key: createPublicKey(fixture.publicKeyPem), dsaEncoding: 'ieee-p1363' },
      Buffer.from(signature ?? '', 'base64url'),
    );
    expect(valid).toBe(true);
  });

  it('is not signed by some other key', () => {
    const other = generateKeyPairSync('ec', { namedCurve: 'P-256' }).publicKey;
    const [header, payload, signature] = appleClientSecret('x').split('.');
    expect(
      verify('sha256', Buffer.from(`${header}.${payload}`), { key: other, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature ?? '', 'base64url')),
    ).toBe(false);
  });
});

describe('saveAppleToken', () => {
  it('exchanges a native authorization code as the bundle ID and stores the refresh token sealed', async () => {
    expect(await saveAppleToken('user-1', { authorization_code: 'code-1' })).toEqual({ stored: true });
    expect(fixture.appleCalls).toHaveLength(1);
    expect(fixture.appleCalls[0]).toMatchObject({
      path: '/auth/token',
      form: { client_id: 'com.servicecenter.app', code: 'code-1', grant_type: 'authorization_code' },
    });
    const row = fixture.rows.get('user-1');
    expect(row?.client_id).toBe('com.servicecenter.app');
    expect(row?.sealed_token).not.toContain('apple-refresh-1');
    expect(openSecret(row?.sealed_token ?? '')).toBe('apple-refresh-1');
  });

  it('checks a web refresh token with Apple as the Services ID before storing it', async () => {
    expect(await saveAppleToken('user-1', { refresh_token: 'web-refresh' })).toEqual({ stored: true });
    expect(fixture.appleCalls[0]?.form).toMatchObject({
      client_id: 'com.servicecenter.signin.test',
      refresh_token: 'web-refresh',
      grant_type: 'refresh_token',
    });
    expect(openSecret(fixture.rows.get('user-1')?.sealed_token ?? '')).toBe('web-refresh');
  });

  it('refuses a login without an Apple identity and asks Apple nothing', async () => {
    fixture.identities = [{ provider: 'email' }, { provider: 'google' }];
    await expect(saveAppleToken('user-1', { refresh_token: 'web-refresh' })).rejects.toMatchObject({
      status: 409,
      code: 'apple_identity_required',
    });
    expect(fixture.appleCalls).toEqual([]);
    expect(fixture.rows.size).toBe(0);
  });

  it('answers apple_token_invalid when Apple rejects the code', async () => {
    fixture.appleAnswers['/auth/token'] = { status: 400, body: { error: 'invalid_grant' } };
    await expect(saveAppleToken('user-1', { authorization_code: 'used-code' })).rejects.toMatchObject({
      status: 422,
      code: 'apple_token_invalid',
    });
    expect(fixture.rows.size).toBe(0);
  });

  it("refuses a token Apple issued for another Apple user", async () => {
    fixture.appleAnswers['/auth/token'] = { status: 200, body: { access_token: 'a', id_token: idToken('someone-else') } };
    await expect(saveAppleToken('user-1', { refresh_token: 'stolen' })).rejects.toMatchObject({
      status: 422,
      code: 'apple_token_invalid',
    });
    expect(fixture.rows.size).toBe(0);
  });

  it('answers 503 when Apple cannot be reached', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('fetch failed');
    });
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(saveAppleToken('user-1', { refresh_token: 't' })).rejects.toMatchObject({ status: 503 });
    errors.mockRestore();
  });

  it('answers 503 rather than blaming the client when Apple is down', async () => {
    fixture.appleAnswers['/auth/token'] = { status: 503, body: {} };
    await expect(saveAppleToken('user-1', { refresh_token: 't' })).rejects.toMatchObject({ status: 503 });
  });
});

describe('takeStoredAppleToken and revokeStoredAppleToken', () => {
  it('revokes the stored token with the client it was issued to', async () => {
    await saveAppleToken('user-1', { authorization_code: 'code-1' });
    fixture.appleCalls = [];
    const stored = await takeStoredAppleToken('user-1');
    expect(stored?.clientId).toBe('com.servicecenter.app');
    await revokeStoredAppleToken(stored);
    expect(fixture.appleCalls).toHaveLength(1);
    expect(fixture.appleCalls[0]).toMatchObject({
      path: '/auth/revoke',
      form: { client_id: 'com.servicecenter.app', token: 'apple-refresh-1', token_type_hint: 'refresh_token' },
    });
  });

  it('does nothing for a login that never signed in with Apple', async () => {
    expect(await takeStoredAppleToken('user-2')).toBeNull();
    await revokeStoredAppleToken(null);
    expect(fixture.appleCalls).toEqual([]);
  });

  it('never throws when Apple refuses, so the account can still be deleted', async () => {
    await saveAppleToken('user-1', { authorization_code: 'code-1' });
    fixture.appleAnswers['/auth/revoke'] = { status: 500, body: {} };
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(revokeStoredAppleToken(await takeStoredAppleToken('user-1'))).resolves.toBeUndefined();
    expect(errors).toHaveBeenCalled();
    errors.mockRestore();
  });

  it('never throws when the stored token cannot be opened (key rotated)', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(
      revokeStoredAppleToken({ clientId: 'com.servicecenter.app', sealedToken: 'v1.garbage.x.y' }),
    ).resolves.toBeUndefined();
    expect(fixture.appleCalls).toEqual([]);
    errors.mockRestore();
  });
});
