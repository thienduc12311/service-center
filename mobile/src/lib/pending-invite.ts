/**
 * An invitation to reopen once the session changes. Signing out (or in)
 * reloads the account and remounts the navigator, which can drop the
 * accept-invite route; the root layout takes this and returns to it.
 */
export interface PendingInvite {
  token: string;
  /**
   * Held while signing in with Google or Apple from the invitation: reopen it
   * once the new session's account has loaded, to join or to explain a
   * different email. Otherwise it is reopened once signed out.
   */
  afterSignIn: boolean;
}

let pending: PendingInvite | null = null;

export const holdPendingInvite = (token: string, afterSignIn = false): void => {
  pending = { token, afterSignIn };
};

/** Takes the held invitation when it is due: signed out, or signed in for one held across a sign-in. */
export const takePendingInvite = (signedIn = false): PendingInvite | null => {
  if (!pending || pending.afterSignIn !== signedIn) return null;
  const taken = pending;
  pending = null;
  return taken;
};

/** Forgets a held invitation (the sign-out or sign-in it was held for didn't happen). */
export const dropPendingInvite = (): void => {
  pending = null;
};
