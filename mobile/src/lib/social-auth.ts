import { SOCIAL_PROVIDERS, type QualifiedTranslationKey, type SocialProvider } from '@service-center/shared';

/**
 * Social sign-in on mobile (docs/specs/social-login.md, phase 2), the parts
 * free of React and native modules so they can be unit-tested. The flows
 * themselves live in social-sign-in.ts.
 */

export type SocialPlatform = 'ios' | 'android' | 'web' | 'windows' | 'macos';

export const isSocialProvider = (value: unknown): value is SocialProvider =>
  typeof value === 'string' && (SOCIAL_PROVIDERS as readonly string[]).includes(value);

/**
 * The provider buttons to show, in order, from what GET /auth-config switched
 * on. On iOS, Apple comes first, and Google is never offered without Apple
 * (App Store Review Guideline 4.8): with only Google switched on, iOS shows
 * no social buttons at all. Elsewhere Google comes first.
 */
export const socialButtonOrder = (enabled: readonly string[], platform: SocialPlatform): SocialProvider[] => {
  const known = SOCIAL_PROVIDERS.filter((provider) => enabled.includes(provider));
  if (platform === 'ios') {
    if (!known.includes('apple')) return [];
    return ['apple', ...known.filter((provider) => provider !== 'apple')];
  }
  return ['google', 'apple'].filter((provider): provider is SocialProvider => known.includes(provider as SocialProvider));
};

/**
 * Providers Sign-in methods offers to connect: the switched-on ones (same
 * iOS rule as the buttons) that the login does not have yet.
 */
export const connectableProviders = (
  enabled: readonly string[],
  platform: SocialPlatform,
  connected: readonly string[],
): SocialProvider[] => socialButtonOrder(enabled, platform).filter((provider) => !connected.includes(provider));

/** iOS signs in with Apple through the native sheet; every other case uses the in-app browser. */
export const usesNativeApple = (provider: SocialProvider, platform: SocialPlatform): boolean =>
  provider === 'apple' && platform === 'ios';

/** What the provider redirect brought back to `servicecenter://auth-callback`. */
export interface AuthRedirect {
  /** PKCE authorization code to exchange for a session. */
  code: string | null;
  /** Supabase Auth's error code (e.g. `identity_already_exists`) or the OAuth error (`access_denied`). */
  errorCode: string | null;
}

/** Reads the query and the fragment, as Supabase may put either there. */
export const parseAuthRedirect = (url: string): AuthRedirect => {
  const queryStart = url.indexOf('?');
  const hashStart = url.indexOf('#');
  const query =
    queryStart === -1 ? '' : url.slice(queryStart + 1, hashStart > queryStart ? hashStart : undefined);
  const hash = hashStart === -1 ? '' : url.slice(hashStart + 1);
  const sources = [new URLSearchParams(query), new URLSearchParams(hash)];
  let code: string | null = null;
  for (const params of sources) {
    const error = params.get('error');
    if (error) return { code: null, errorCode: params.get('error_code') || error };
    code ??= params.get('code');
  }
  return { code, errorCode: null };
};

/** Codes the app explains; anything else is "didn't finish" (shared with the web callback page). */
const ERROR_KEYS: Readonly<Record<string, QualifiedTranslationKey>> = {
  identity_already_exists: 'auth:callback.identityExists',
  access_denied: 'auth:callback.cancelled',
  manual_linking_disabled: 'auth:callback.linkingOff',
  email_address_invalid: 'auth:callback.noEmail',
};

export const socialErrorKey = (code: string | null | undefined): QualifiedTranslationKey =>
  (code ? ERROR_KEYS[code] : undefined) ?? 'auth:callback.failed';

/** A cancelled sheet or browser is the person's choice, not an error to show. */
export const isCancellation = (code: string | null | undefined): boolean =>
  code === 'access_denied' || code === 'ERR_REQUEST_CANCELED' || code === 'cancelled';

/** Lowercase hex of raw bytes (the nonce and its SHA-256). */
export const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

/**
 * Apple's name only arrives on the first sign-in. Join what it sent, or null
 * when there is nothing worth saving.
 */
export const appleFullName = (
  name: { givenName?: string | null; middleName?: string | null; familyName?: string | null } | null | undefined,
): string | null => {
  if (!name) return null;
  const joined = [name.givenName, name.middleName, name.familyName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ');
  return joined ? joined.slice(0, 120) : null;
};

/** Apple's "Hide My Email" relay domain: such an address is never the one an invitation was sent to. */
const APPLE_RELAY_DOMAIN = '@privaterelay.appleid.com';

export const isAppleRelayEmail = (email: string | null | undefined): boolean =>
  Boolean(email && email.trim().toLowerCase().endsWith(APPLE_RELAY_DOMAIN));

interface LoginShape {
  identities?: readonly { provider: string }[] | null;
  user_metadata?: Record<string, unknown> | null;
}

/**
 * Whether the login can sign in with a password: it signed up with email, or
 * set one later (Supabase adds no email identity for that, so the Add
 * password form records it in user metadata). A UI hint only.
 */
export const accountHasPassword = (user: LoginShape | null | undefined): boolean =>
  Boolean(user?.identities?.some((identity) => identity.provider === 'email') || user?.user_metadata?.password_set === true);
