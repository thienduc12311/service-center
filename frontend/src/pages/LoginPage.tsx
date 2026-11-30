import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isAuthError, isAuthRetryableFetchError } from '@supabase/supabase-js';
import { LocalizedError, type QualifiedTranslationKey } from '@service-center/shared';
import { supabase } from '../lib/supabase';
import { clearAccountDeleted, wasAccountDeleted } from '../lib/account-deleted-notice';
import { LocaleSwitcher } from '../i18n';
import { useAuth } from '../providers/AuthProvider';
import { Button, ErrorNotice, Notice } from '../components/ui';
import { AuthLayout, BrandMark } from '../components/AuthLayout';

type Mode = 'sign-in' | 'sign-up';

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
 * generic failure, so raw provider text never reaches the page. Non-Auth
 * errors (e.g. ApiError) pass through for `<ErrorNotice>` to localize.
 */
export const localizeAuthError = (error: unknown, action: AuthAction): unknown => {
  if (!isAuthError(error)) return error;
  if (isAuthRetryableFetchError(error)) return new LocalizedError({ key: 'errors:generic.network' });
  const key = (error.code ? AUTH_CODE_KEYS[error.code] : undefined) ?? AUTH_FALLBACK_KEYS[action];
  return new LocalizedError({ key });
};

/** The path the router sent the visitor here from (`state.from`), if it gave one. */
const returnPathFrom = (state: unknown): string | undefined =>
  typeof state === 'object' && state !== null && 'from' in state && typeof state.from === 'string' ? state.from : undefined;

export const LoginPage = () => {
  const { t } = useTranslation(['auth', 'common', 'legal']);
  const { session } = useAuth();
  const location = useLocation();
  const [accountDeleted] = useState(wasAccountDeleted);
  useEffect(clearAccountDeleted, []);
  const [mode, setMode] = useState<Mode>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (session) return <Navigate to={returnPathFrom(location.state) ?? '/'} replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);

    try {
      if (mode === 'sign-in') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName } },
        });
        if (error) throw error;
        // With email confirmation on, there is no session until they click.
        if (!data.session) setNotice(t('login.checkEmail'));
      }
    } catch (err) {
      setError(localizeAuthError(err, mode === 'sign-in' ? 'signIn' : 'signUp'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout corner={<LocaleSwitcher />} hideBrand>
      <div className="mb-8 flex flex-col items-center text-center">
        <BrandMark size="lg" />
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{t('common:app.name')}</h1>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{t('brand.tagline')}</p>
      </div>

      {accountDeleted && (
        <Notice tone="success" className="mb-4">{t('login.accountDeleted')}</Notice>
      )}

      <form onSubmit={submit} className="card space-y-5 p-6 shadow-xl shadow-slate-900/5 sm:p-8 dark:shadow-none">
        <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
          {mode === 'sign-in' ? t('login.submitSignIn') : t('login.submitSignUp')}
        </h2>

        {mode === 'sign-up' && (
          <div>
            <label className="label" htmlFor="full-name">{t('login.fields.fullName')}</label>
            <input
              id="full-name"
              className="input h-11"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
              required
            />
          </div>
        )}

        <div>
          <label className="label" htmlFor="email">{t('login.fields.email')}</label>
          <input
            id="email"
            type="email"
            className="input h-11"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <label className="label" htmlFor="password">{t('login.fields.password')}</label>
            {mode === 'sign-in' && (
              <Link to="/forgot-password" className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-200">
                {t('passwordReset.forgot.link')}
              </Link>
            )}
          </div>
          <input
            id="password"
            type="password"
            className="input h-11"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
            minLength={8}
            required
          />
        </div>

        <ErrorNotice error={error} />
        {notice && <Notice tone="success">{notice}</Notice>}

        <Button type="submit" size="lg" loading={busy} className="w-full">
          {mode === 'sign-in' ? t('login.submitSignIn') : t('login.submitSignUp')}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
        {mode === 'sign-in' ? t('login.noAccount') : t('login.haveAccount')}{' '}
        <button
          type="button"
          className="font-medium text-brand-600 hover:underline dark:text-brand-200"
          onClick={() => {
            setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in');
            setError(null);
            setNotice(null);
          }}
        >
          {mode === 'sign-in' ? t('login.switchToSignUp') : t('login.switchToSignIn')}
        </button>
      </p>

      <nav className="mt-4 flex justify-center gap-5 text-xs text-slate-500 dark:text-slate-400">
        <Link className="hover:underline" to="/privacy">{t('legal:nav.privacy')}</Link>
        <Link className="hover:underline" to="/support">{t('legal:nav.support')}</Link>
      </nav>
    </AuthLayout>
  );
};
