import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authRedirectError } from '../lib/supabase';
import { appleTokenToSave, clearPendingSocialAuth, readPendingSocialAuth, type PendingSocialAuth } from '../lib/social-auth';
import { api } from '../lib/api';
import { useAuth } from '../providers/AuthProvider';
import { Button, Loading } from '../components/ui';
import { Icon } from '../components/icons';
import { AuthLayout } from '../components/AuthLayout';
import { LocaleSwitcher } from '../i18n';

/** How long to wait for the session from the redirect before giving up. */
const SESSION_TIMEOUT_MS = 15_000;

/** Supabase Auth / OAuth error codes the page explains; anything else is "didn't finish". */
const ERROR_KEYS = {
  identity_already_exists: 'callback.identityExists',
  access_denied: 'callback.cancelled',
  manual_linking_disabled: 'callback.linkingOff',
  email_address_invalid: 'callback.noEmail',
} as const;

const errorKey = (code: string) =>
  code in ERROR_KEYS ? ERROR_KEYS[code as keyof typeof ERROR_KEYS] : ('callback.failed' as const);

/** Where the "back" button goes after a failure. */
const backPath = (pending: PendingSocialAuth | null): string => {
  if (!pending) return '/login';
  // Linking starts from settings; an invitation's own page explains what's next.
  if (pending.intent === 'link' || pending.inviteToken) return pending.returnTo;
  return '/login';
};

/** State a successful connect hands the settings page, to say it worked. */
export interface LinkedProviderState {
  linkedProvider: string;
}

/** State a sign-in started on an invitation hands that page, so a mismatched email is explained. */
export interface SocialInviteState {
  socialInvite: true;
}

/**
 * Every Google or Apple redirect, for signing in or for connecting one to the
 * signed-in account, lands here. Supabase reads the session from the URL;
 * this page waits for it, then goes where the redirect started from
 * (docs/specs/social-login.md).
 */
export const AuthCallbackPage = () => {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();
  const { session, loading } = useAuth();
  const [pending] = useState(readPendingSocialAuth);
  const [timedOut, setTimedOut] = useState(false);
  const errorCode = authRedirectError?.code ?? (timedOut ? 'timeout' : null);

  useEffect(() => {
    if (errorCode) {
      clearPendingSocialAuth();
      return;
    }
    if (loading || !session) return;
    clearPendingSocialAuth();
    // Best effort and never awaited: a failure must not hold up the sign-in.
    const appleToken = appleTokenToSave(pending, session);
    if (appleToken) {
      api.saveAppleToken(appleToken).catch((error: unknown) => console.warn('Could not save the Apple token', error));
    }
    if (pending?.intent === 'link') {
      navigate(pending.returnTo, { replace: true, state: { linkedProvider: pending.provider } satisfies LinkedProviderState });
      return;
    }
    navigate(pending?.returnTo ?? '/', {
      replace: true,
      ...(pending?.inviteToken ? { state: { socialInvite: true } satisfies SocialInviteState } : {}),
    });
  }, [errorCode, loading, session, pending, navigate]);

  useEffect(() => {
    if (authRedirectError) return undefined;
    const timer = window.setTimeout(() => setTimedOut(true), SESSION_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, []);

  if (!errorCode) {
    return (
      <AuthLayout corner={<LocaleSwitcher />}>
        <Loading label={t('callback.working')} />
      </AuthLayout>
    );
  }

  const provider = t(`social.providerName.${pending?.provider ?? 'google'}`);
  return (
    <AuthLayout corner={<LocaleSwitcher />}>
      <div className="card flex flex-col items-center gap-3 p-8 text-center text-sm text-slate-600 dark:text-slate-300">
        <span className="grid size-11 place-items-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-inset ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/25">
          <Icon name="alert" className="size-5" />
        </span>
        <h1 className="text-base font-semibold text-slate-900 dark:text-white">{t('callback.failedTitle')}</h1>
        <p>{t(errorKey(errorCode), { provider })}</p>
        <Button size="lg" className="mt-2 w-full" onClick={() => navigate(backPath(pending), { replace: true })}>
          {pending?.intent === 'link' ? t('callback.backToSettings') : t('callback.back')}
        </Button>
      </div>
    </AuthLayout>
  );
};
