import { ServiceCenterApi } from '@service-center/shared';
import { supabase } from './supabase';
import { env } from './env';

const ORG_STORAGE_KEY = 'service-center.organization-id';

export const getStoredOrganizationId = (): string | null =>
  localStorage.getItem(ORG_STORAGE_KEY);

export const setStoredOrganizationId = (id: string | null): void => {
  if (id) localStorage.setItem(ORG_STORAGE_KEY, id);
  else localStorage.removeItem(ORG_STORAGE_KEY);
};

/**
 * In-memory token cache updated by Supabase auth state events.
 * Calling `supabase.auth.getSession()` on every HTTP request acquires a
 * `navigator.locks` mutex and parses localStorage JSON, serializing parallel
 * page-load bursts. Reading from memory is zero-lock and synchronous; we only
 * fall back to `getSession()` before initial hydration or within 30s of expiry.
 */
const TOKEN_REFRESH_BUFFER_SECONDS = 30;
let cachedAccessToken: string | null = null;
let cachedTokenExpiresAt = 0;
let sessionHydrated = false;
let inflightSession: Promise<string | null> | null = null;

supabase.auth.onAuthStateChange((_event, session) => {
  cachedAccessToken = session?.access_token ?? null;
  cachedTokenExpiresAt = session?.expires_at ?? 0;
  sessionHydrated = true;
});

const getCachedAccessToken = (): string | null | Promise<string | null> => {
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (sessionHydrated && cachedAccessToken && cachedTokenExpiresAt - nowSeconds > TOKEN_REFRESH_BUFFER_SECONDS) {
    return cachedAccessToken;
  }
  if (!inflightSession) {
    inflightSession = supabase.auth
      .getSession()
      .then(({ data }) => {
        cachedAccessToken = data.session?.access_token ?? null;
        cachedTokenExpiresAt = data.session?.expires_at ?? 0;
        sessionHydrated = true;
        return cachedAccessToken;
      })
      .finally(() => {
        inflightSession = null;
      });
  }
  return inflightSession;
};

/**
 * A single client instance. It reads the token from the in-memory session
 * snapshot (refreshed automatically via `onAuthStateChange`) without
 * serializing parallel requests behind `navigator.locks`.
 */
export const api = new ServiceCenterApi({
  baseUrl: env.apiUrl,
  getAccessToken: getCachedAccessToken,
  getOrganizationId: getStoredOrganizationId,
  onUnauthorized: () => {
    cachedAccessToken = null;
    cachedTokenExpiresAt = 0;
    void supabase.auth.signOut();
  },
});
