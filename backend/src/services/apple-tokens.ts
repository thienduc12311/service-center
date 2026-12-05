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

const hasAppleIdentity = async (userId: string): Promise<boolean> => {
  const { data, error } = await adminDb.auth.admin.getUserById(userId);
  if (error || !data.user) throw new HttpError(502, 'Could not check your account; try again');
  return (data.user.identities ?? []).some((identity) => identity.provider === 'apple');
};

const appleRejected = (): HttpError =>
  new HttpError(422, 'Apple did not accept that sign-in. Try signing in with Apple again.', 'apple_token_invalid');

/** A refresh token for the input, checked with Apple, and who it was issued to. */
const refreshTokenFor = async (input: AppleTokenInput): Promise<{ token: string; clientId: string }> => {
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
    return { token, clientId };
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
  return { token: input.refresh_token, clientId };
};

/**
 * Stores the caller's Apple refresh token. `stored: false` when this server
 * has no Apple key configured: the sign-in itself still worked, so clients
 * treat this call as best effort.
 */
export const saveAppleToken = async (userId: string, input: AppleTokenInput): Promise<{ stored: boolean }> => {
  if (!appleRevocationAvailable()) return { stored: false };
  if (!(await hasAppleIdentity(userId))) {
    throw new HttpError(409, 'Sign in with Apple first.', 'apple_identity_required');
  }
  const { token, clientId } = await refreshTokenFor(input);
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

/**
 * Revokes the login's stored Apple token, if any, and forgets it. Best effort:
 * deleting an account must never fail because Apple is slow or the key was
 * rotated, so problems are logged, not thrown.
 */
export const revokeAppleToken = async (userId: string): Promise<void> => {
  try {
    const row = (await unwrap(
      raw(adminDb).from(TABLE).select('client_id, sealed_token').eq('user_id', userId).maybeSingle(),
    )) as { client_id: string; sealed_token: string } | null;
    if (!row) return;
    const token = openSecret(row.sealed_token);
    if (!token || !appleRevocationAvailable()) {
      console.error('[apple] cannot revoke a stored token: the key is missing or was rotated');
      return;
    }
    const result = await callApple('/auth/revoke', {
      client_id: row.client_id,
      client_secret: appleClientSecret(row.client_id),
      token,
      token_type_hint: 'refresh_token',
    });
    if (!result.ok) {
      console.error(`[apple] revoking the token failed (${result.status})`);
      return;
    }
    await unwrap(raw(adminDb).from(TABLE).delete().eq('user_id', userId));
  } catch (err) {
    console.error('[apple] revoking the token failed', err instanceof Error ? err.message : 'unknown error');
  }
};
