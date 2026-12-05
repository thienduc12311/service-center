import { adminDb, unwrap } from '../lib/supabase.js';

/**
 * The login whose **confirmed** email is `email` (case-insensitive), or null.
 *
 * This is the only way service-role code may find an existing account by
 * address. `profiles.email` is a display/delivery copy, not an identity: an
 * unconfirmed signup proves nothing about who reads the inbox, so it is never
 * returned (see `confirmed_user_id_by_email`, 20261130000000).
 */
export const findConfirmedUserIdByEmail = async (email: string): Promise<string | null> =>
  unwrap(adminDb.rpc('confirmed_user_id_by_email', { p_email: email }));

/**
 * Whether any login (confirmed or not) holds `email`. Only for choosing which
 * error to answer (W10-SEC-D4: a concurrent accept created it a moment ago);
 * never for linking or authorising — use `findConfirmedUserIdByEmail`.
 */
export const isEmailRegistered = async (email: string): Promise<boolean> =>
  Boolean(await unwrap(adminDb.rpc('auth_email_registered', { p_email: email })));

/**
 * Deletes a login that was never confirmed and is no longer in any church or
 * on any roster — what an invitation leaves behind when the invitee never
 * finished signing up. Best effort: a failure only means the next invitation
 * asks them to reset the password instead.
 */
export const deleteAbandonedLogin = async (userId: string): Promise<void> => {
  try {
    const { data, error } = await adminDb.auth.admin.getUserById(userId);
    if (error || !data.user || data.user.email_confirmed_at) return;
    const [memberships, people] = await Promise.all([
      unwrap(adminDb.from('organization_members').select('organization_id').eq('user_id', userId).limit(1)),
      unwrap(adminDb.from('people').select('id').eq('profile_id', userId).limit(1)),
    ]);
    if ((memberships ?? []).length > 0 || (people ?? []).length > 0) return;
    const { error: deleteError } = await adminDb.auth.admin.deleteUser(userId);
    if (deleteError) console.error(`[auth-users] deleting an unconfirmed login failed (${deleteError.code ?? deleteError.status ?? 'unknown'})`);
  } catch (err) {
    console.error('[auth-users] deleting an unconfirmed login failed', err);
  }
};
