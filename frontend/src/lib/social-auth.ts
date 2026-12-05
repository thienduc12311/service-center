import type { Session } from '@supabase/supabase-js';
import { SOCIAL_PROVIDERS, type AppleTokenInput, type SocialProvider } from '@service-center/shared';

/**
 * Social sign-in on the web (docs/specs/social-login.md). Every provider
 * redirect, for signing in or for connecting a provider to the signed-in
 * account, returns to /auth/callback. What to do there is remembered for
 * this tab in sessionStorage, because the round trip through the provider
 * loses React state.
 */

const PENDING_KEY = 'service-center.social-auth';

export type SocialAuthIntent = 'sign-in' | 'link';

export interface PendingSocialAuth {
  provider: SocialProvider;
  intent: SocialAuthIntent;
  /** Where to go once the callback has finished (an in-app path). */
  returnTo: string;
  /** Set when the redirect started on an invitation, so a mismatched email can be explained there. */
  inviteToken?: string;
}

/** Only same-app paths: never a protocol-relative or absolute URL from storage or a query. */
export const safeReturnPath = (path: string | null | undefined, fallback = '/'): string =>
  path && path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\') ? path : fallback;

export const rememberPendingSocialAuth = (pending: PendingSocialAuth): void => {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));
  } catch (error) {
    console.warn('Could not remember the sign-in in progress', error);
  }
};

const isProvider = (value: unknown): value is SocialProvider =>
  typeof value === 'string' && (SOCIAL_PROVIDERS as readonly string[]).includes(value);

export const readPendingSocialAuth = (): PendingSocialAuth | null => {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingSocialAuth>;
    if (!isProvider(parsed.provider) || (parsed.intent !== 'sign-in' && parsed.intent !== 'link')) return null;
    return {
      provider: parsed.provider,
      intent: parsed.intent,
      returnTo: safeReturnPath(parsed.returnTo),
      ...(typeof parsed.inviteToken === 'string' ? { inviteToken: parsed.inviteToken } : {}),
    };
  } catch {
    return null;
  }
};

export const clearPendingSocialAuth = (): void => {
  try {
    sessionStorage.removeItem(PENDING_KEY);
  } catch {
    // Nothing to clear.
  }
};

/** The callback URL every provider redirect returns to. */
export const authCallbackUrl = (): string => `${window.location.origin}/auth/callback`;

/** What Supabase Auth put in the redirect when the provider round trip failed. */
export interface AuthRedirectError {
  /** Supabase's error code (e.g. `identity_already_exists`), or the OAuth error (`access_denied`). */
  code: string;
}

/**
 * Reads an error from the current URL's query or hash. Called once when the
 * Supabase client module loads, before it handles (and may clear) the URL.
 */
export const readAuthRedirectError = (href: string): AuthRedirectError | null => {
  const url = new URL(href);
  const sources = [url.searchParams, new URLSearchParams(url.hash.replace(/^#/, ''))];
  for (const params of sources) {
    const error = params.get('error');
    if (error) return { code: params.get('error_code') || error };
  }
  return null;
};

/**
 * What to hand the API after an Apple round trip (sign in or connect), so
 * deleting the account can revoke Apple's access (App Store Review Guideline
 * 5.1.1(v)). Only Apple, and only when Supabase passed Apple's refresh token
 * on; anything else saves nothing.
 */
export const appleTokenToSave = (
  pending: Pick<PendingSocialAuth, 'provider'> | null,
  session: Pick<Session, 'provider_refresh_token'> | null,
): AppleTokenInput | null => {
  if (pending?.provider !== 'apple') return null;
  const token = session?.provider_refresh_token?.trim();
  return token ? { refresh_token: token } : null;
};

const APPLE_RELAY_DOMAIN = '@privaterelay.appleid.com';

/** An Apple "Hide My Email" address, which never matches an invitation. */
export const isAppleRelayEmail = (email: string | null | undefined): boolean =>
  Boolean(email && email.trim().toLowerCase().endsWith(APPLE_RELAY_DOMAIN));
