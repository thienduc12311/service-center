/**
 * Which screen the accept-invite route shows, decided from who is signed in
 * and what the invitation preview said. Kept free of React so every case
 * (new user, existing login, already accepted, someone else signed in) is
 * unit-tested.
 */

export type InvitePreviewStage =
  /** Signed in as the invited address: one tap joins from this session. */
  | 'join'
  /** Signed in as a different login: offer to sign out and continue. */
  | 'signed-in-as-other'
  /** Signed out: choose a password (or sign in, if the address has a login). */
  | 'preview';

export type InviteFailureOutcome =
  /** Signed in and the link is spent: almost always this person just accepted it. */
  | 'go-to-app'
  | 'expired'
  | 'already-used'
  | 'invalid';

export const stageAfterPreview = (sessionEmail: string | null | undefined, invitedEmail: string, signedIn: boolean): InvitePreviewStage => {
  if (!signedIn) return 'preview';
  return sessionEmail?.toLowerCase() === invitedEmail.toLowerCase() ? 'join' : 'signed-in-as-other';
};

export const outcomeAfterPreviewError = (signedIn: boolean, code: string | undefined): InviteFailureOutcome => {
  if (code === 'invitation_used') return signedIn ? 'go-to-app' : 'already-used';
  if (code === 'invitation_expired') return 'expired';
  return 'invalid';
};

/** After "Create my account" was refused because the address already has a login. */
export type ExistingLoginOutcome = 'signed-in' | 'confirm-email' | 'ask-password';

/**
 * The person may have typed the password of the login they already have:
 * try it before asking again. `signInErrorCode` is null when sign-in worked.
 */
export const outcomeForExistingLogin = (signInErrorCode: string | null | undefined): ExistingLoginOutcome => {
  if (!signInErrorCode) return 'signed-in';
  if (signInErrorCode === 'email_not_confirmed') return 'confirm-email';
  return 'ask-password';
};
