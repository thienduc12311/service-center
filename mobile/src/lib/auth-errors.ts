import { isAuthError, isAuthRetryableFetchError } from '@supabase/supabase-js';
import { LocalizedError, type QualifiedTranslationKey } from '@service-center/shared';

/** Which Supabase Auth call failed; picks the generic fallback message. */
export type AuthAction = 'signIn' | 'signUp' | 'setPassword' | 'resetPassword';

const AUTH_CODE_KEYS: Readonly<Record<string, QualifiedTranslationKey>> = {
  invalid_credentials: 'auth:authErrors.invalidCredentials',
  email_not_confirmed: 'auth:authErrors.emailNotConfirmed',
  user_already_exists: 'auth:authErrors.accountExists',
  email_exists: 'auth:authErrors.accountExists',
  weak_password: 'auth:authErrors.weakPassword',
  same_password: 'auth:authErrors.samePassword',
  signup_disabled: 'auth:authErrors.signupDisabled',
  email_address_invalid: 'auth:authErrors.invalidEmail',
  over_request_rate_limit: 'auth:authErrors.rateLimited',
  over_email_send_rate_limit: 'auth:authErrors.rateLimited',
};

const AUTH_FALLBACK_KEYS: Readonly<Record<AuthAction, QualifiedTranslationKey>> = {
  signIn: 'auth:authErrors.signInFailed',
  signUp: 'auth:authErrors.signUpFailed',
  setPassword: 'auth:authErrors.setPasswordFailed',
  resetPassword: 'auth:authErrors.resetFailed',
};

/**
 * Supabase Auth errors carry provider-written English text. Map the codes we
 * recognize to our own catalog keys, and anything else to a localized
 * generic failure, so raw provider text never reaches the screen. Non-Auth
 * errors (e.g. ApiError) pass through for `<ErrorNotice>` to localize.
 */
export const localizeAuthError = (error: unknown, action: AuthAction): unknown => {
  if (!isAuthError(error)) return error;
  if (isAuthRetryableFetchError(error)) return new LocalizedError({ key: 'errors:generic.network' });
  const key = (error.code ? AUTH_CODE_KEYS[error.code] : undefined) ?? AUTH_FALLBACK_KEYS[action];
  return new LocalizedError({ key });
};
