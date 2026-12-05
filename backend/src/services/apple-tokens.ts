import { createPrivateKey, sign } from 'node:crypto';
import type { AppleTokenInput } from '@service-center/shared';
import { adminDb, raw, unwrap } from '../lib/supabase.js';
import { HttpError } from '../lib/errors.js';
import { openSecret, sealSecret } from '../lib/secret-box.js';
import { config } from '../config.js';

/**
 * Sign in with Apple token revocation (App Store Review Guideline 5.1.1(v)).
 *
 * After an Apple sign-in the client hands over what Apple gave it: a one-time
 * authorization code (native iOS, issued to the bundle ID) or the session's
 * provider refresh token (web OAuth through Supabase, issued to the Services
 * ID). The API keeps one sealed refresh token per login and revokes it with
 * Apple when the account is deleted. See docs/specs/social-login.md.
 */

const APPLE_ISSUER = 'https://appleid.apple.com';
const APPLE_TIMEOUT_MS = 10_000;
const TABLE = 'apple_refresh_tokens';

export const appleRevocationAvailable = (): boolean => config.appleRevocationConfigured;

const base64url = (value: string | Buffer): string => Buffer.from(value).toString('base64url');

/**
 * The short-lived client secret Apple's token endpoints take: an ES256 JWT
 * signed with the Sign in with Apple key, for one client id.
 */
export const appleClientSecret = (clientId: string, now: Date = new Date()): string => {
  if (!config.APPLE_TEAM_ID || !config.APPLE_KEY_ID || !config.APPLE_PRIVATE_KEY) {
    throw new Error('Sign in with Apple is not configured');
  }
  const issuedAt = Math.floor(now.getTime() / 1000);
  const header = base64url(JSON.stringify({ alg: 'ES256', kid: config.APPLE_KEY_ID }));
  const payload = base64url(
    JSON.stringify({ iss: config.APPLE_TEAM_ID, iat: issuedAt, exp: issuedAt + 300, aud: APPLE_ISSUER, sub: clientId }),
  );
  const signature = sign('sha256', Buffer.from(`${header}.${payload}`), {
    key: createPrivateKey(config.APPLE_PRIVATE_KEY),
    dsaEncoding: 'ieee-p1363',
  });
  return `${header}.${payload}.${base64url(signature)}`;
};

interface AppleCallResult {
  ok: boolean;
  status: number;
  body: Record<string, unknown>;
}

/** Throws only for a network failure or timeout (the caller decides whether that matters). */
const callApple = async (path: '/auth/token' | '/auth/revoke', form: Record<string, string>): Promise<AppleCallResult> => {
  const response = await fetch(`${APPLE_ISSUER}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(form).toString(),
    signal: AbortSignal.timeout(APPLE_TIMEOUT_MS),
  });
  const text = await response.text();
  let body: Record<string, unknown> = {};
  try {
    body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    body = {};
  }
  return { ok: response.ok, status: response.status, body };
};

/** The Apple user ids (`sub`) of the login's Apple identities; empty without one. */
const appleSubjects = async (userId: string): Promise<Set<string>> => {
  const { data, error } = await adminDb.auth.admin.getUserById(userId);
  if (error || !data.user) throw new HttpError(502, 'Could not check your account; try again');
  const subjects = new Set<string>();
  for (const identity of data.user.identities ?? []) {
    if (identity.provider !== 'apple') continue;
    const sub = identity.identity_data?.sub;
    subjects.add(typeof sub === 'string' && sub ? sub : identity.id);
  }
  return subjects;
};

/**
 * The `sub` of the id_token Apple returned from its own token endpoint (read
 * over TLS straight from Apple, so its signature needs no second check), or
 * null when Apple sent none.
 */
const idTokenSubject = (body: Record<string, unknown>): string | null => {
  const idToken = body.id_token;
  if (typeof idToken !== 'string') return null;
  try {
    const payload = JSON.parse(Buffer.from(idToken.split('.')[1] ?? '', 'base64url').toString('utf8')) as { sub?: unknown };
    return typeof payload.sub === 'string' && payload.sub ? payload.sub : null;
  } catch {
    return null;
  }
};

const appleRejected = (): HttpError =>
  new HttpError(422, 'Apple did not accept that sign-in. Try signing in with Apple again.', 'apple_token_invalid');

/**
 * A refresh token for the input, checked with Apple, who it was issued to,
 * and which Apple user it belongs to (when Apple said).
 */
const refreshTokenFor = async (
  input: AppleTokenInput,
): Promise<{ token: string; clientId: string; subject: string | null }> => {
  if ('authorization_code' in input) {
    const clientId = config.APPLE_BUNDLE_ID;
    const result = await callApple('/auth/token', {
      client_id: clientId,
      client_secret: appleClientSecret(clientId),
      code: input.authorization_code,
      grant_type: 'authorization_code',
    });
    const token = result.body.refresh_token;
    if (!result.ok || typeof token !== 'string' || !token) {
      if (result.status >= 500) throw HttpError.upstreamUnavailable();
      throw appleRejected();
    }
    return { token, clientId, subject: idTokenSubject(result.body) };
  }

  // A refresh token is checked by using it once: Apple answers 400 invalid_grant
  // for one it did not issue to us, so nobody can file someone else's junk.
  const clientId = config.APPLE_SERVICES_ID as string;
  const result = await callApple('/auth/token', {
    client_id: clientId,
    client_secret: appleClientSecret(clientId),
    refresh_token: input.refresh_token,
    grant_type: 'refresh_token',
  });
  if (!result.ok) {
    if (result.status >= 500) throw HttpError.upstreamUnavailable();
    throw appleRejected();
  }
  return { token: input.refresh_token, clientId, subject: idTokenSubject(result.body) };
};

/**
 * Stores the caller's Apple refresh token. `stored: false` when this server
 * has no Apple key configured: the sign-in itself still worked, so clients
 * treat this call as best effort.
 */
export const saveAppleToken = async (userId: string, input: AppleTokenInput): Promise<{ stored: boolean }> => {
  if (!appleRevocationAvailable()) return { stored: false };
  const subjects = await appleSubjects(userId);
  if (subjects.size === 0) {
    throw new HttpError(409, 'Sign in with Apple first.', 'apple_identity_required');
  }
  let checked: Awaited<ReturnType<typeof refreshTokenFor>>;
  try {
    checked = await refreshTokenFor(input);
  } catch (err) {
    if (err instanceof HttpError) throw err;
    // Apple unreachable or timed out, or our key is unusable: not the client's fault.
    console.error('[apple] checking the token failed', err instanceof Error ? err.message : 'unknown error');
    throw HttpError.upstreamUnavailable();
  }
  const { token, clientId, subject } = checked;
  // Someone else's token must not be filed (and later revoked) under this login.
  if (subject && !subjects.has(subject)) throw appleRejected();
  await unwrap(
    raw(adminDb)
      .from(TABLE)
      .upsert(
        { user_id: userId, client_id: clientId, sealed_token: sealSecret(token), updated_at: new Date().toISOString() },
        { onConflict: 'user_id' },
      ),
  );
  return { stored: true };
};

/** A login's stored Apple token, read before the login (and so the row) is deleted. */
export interface StoredAppleToken {
  clientId: string;
  sealedToken: string;
}

/**
 * Reads the login's stored Apple token, if any, so it can be revoked once the
 * login is gone (the row goes with it). Never throws: account deletion must
 * not fail over Apple.
 */
export const takeStoredAppleToken = async (userId: string): Promise<StoredAppleToken | null> => {
  try {
    const row = (await unwrap(
      raw(adminDb).from(TABLE).select('client_id, sealed_token').eq('user_id', userId).maybeSingle(),
    )) as { client_id: string; sealed_token: string } | null;
    return row ? { clientId: row.client_id, sealedToken: row.sealed_token } : null;
  } catch (err) {
    console.error('[apple] reading the stored token failed', err instanceof Error ? err.message : 'unknown error');
    return null;
  }
};

/**
 * Revokes a token read with takeStoredAppleToken, after the login was deleted,
 * so a failed deletion still has its token to revoke on retry. Best effort:
 * problems are logged, never thrown.
 */
export const revokeStoredAppleToken = async (stored: StoredAppleToken | null): Promise<void> => {
  if (!stored) return;
  try {
    const token = openSecret(stored.sealedToken);
    if (!token || !appleRevocationAvailable()) {
      console.error('[apple] cannot revoke a stored token: the key is missing or was rotated');
      return;
    }
    const result = await callApple('/auth/revoke', {
      client_id: stored.clientId,
      client_secret: appleClientSecret(stored.clientId),
      token,
      token_type_hint: 'refresh_token',
    });
    if (!result.ok) console.error(`[apple] revoking the token failed (${result.status})`);
  } catch (err) {
    console.error('[apple] revoking the token failed', err instanceof Error ? err.message : 'unknown error');
  }
};
