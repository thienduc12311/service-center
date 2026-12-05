/**
 * An invitation to reopen once the session changes. Signing out (or in)
 * reloads the account and remounts the navigator, which can drop the
 * accept-invite route; the root layout takes this and returns to it.
 */
let pendingToken: string | null = null;

export const holdPendingInvite = (token: string): void => {
  pendingToken = token;
};

export const takePendingInvite = (): string | null => {
  const token = pendingToken;
  pendingToken = null;
  return token;
};
