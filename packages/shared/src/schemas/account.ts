import { z } from 'zod';
import { uuid } from './common.js';

/** `DELETE /api/v1/me`: the client must say it means it. */
export const deleteAccountSchema = z.object({ confirm: z.literal(true) });

/** `PUT|DELETE /api/v1/me/blocks/:userId`. */
export const userBlockParamsSchema = z.object({ userId: uuid });

export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
export type UserBlockParams = z.infer<typeof userBlockParamsSchema>;

/**
 * `POST /api/v1/me/apple-token`: what an Apple sign-in hands the client, so the
 * API can revoke Apple's access when the account is deleted (App Store Review
 * Guideline 5.1.1(v)). Native iOS sends the one-time authorization code; the
 * web flow sends the session's provider refresh token.
 */
export const appleTokenSchema = z.union([
  z.object({ authorization_code: z.string().trim().min(1).max(2048) }).strict(),
  z.object({ refresh_token: z.string().trim().min(1).max(2048) }).strict(),
]);

export type AppleTokenInput = z.infer<typeof appleTokenSchema>;
