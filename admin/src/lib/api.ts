import { ServiceCenterApi } from '@service-center/shared';
import { supabase } from './supabase';
import { env } from './env';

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
 * One client for the whole app. Reads the token from an in-memory snapshot
 * updated via `onAuthStateChange` (picking up refreshed and newly `aal2`
 * sessions without `navigator.locks` contention) and never sends an
 * organization id: admin routes are platform-wide.
 */
export const api = new ServiceCenterApi({
  baseUrl: env.apiUrl,
  getAccessToken: getCachedAccessToken,
  onUnauthorized: () => {
    cachedAccessToken = null;
    cachedTokenExpiresAt = 0;
    void supabase.auth.signOut();
  },
});
