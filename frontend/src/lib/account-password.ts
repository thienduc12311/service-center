import type { User } from '@supabase/supabase-js';

/**
 * Whether the login can sign in with a password: it signed up with email, or
 * it set one later (Supabase does not add an email identity for that, so the
 * Add password form records it in user metadata). A UI hint only.
 */
export const accountHasPassword = (user: Pick<User, 'identities' | 'user_metadata'> | null | undefined): boolean =>
  Boolean(user?.identities?.some((identity) => identity.provider === 'email') || user?.user_metadata?.password_set === true);

/** Signed in only through a social provider, with no password to use on mobile. */
export const isSocialOnlyAccount = (user: Pick<User, 'identities' | 'user_metadata'> | null | undefined): boolean =>
  Boolean(user?.identities?.length) && !accountHasPassword(user);
