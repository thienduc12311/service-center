import { createClient } from '@supabase/supabase-js';
import type { Database } from '@service-center/shared';
import { env } from './env';
import { readAuthRedirectError, type AuthRedirectError } from './social-auth';

/**
 * A failed Google or Apple round trip lands on /auth/callback with the error
 * in the URL. Read it before the client below handles the URL.
 */
export const authRedirectError: AuthRedirectError | null =
  typeof window !== 'undefined' && window.location.pathname === '/auth/callback'
    ? readAuthRedirectError(window.location.href)
    : null;

export const supabase = createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
