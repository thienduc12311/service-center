import { useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { LocalizedError, type SocialProvider } from '@service-center/shared';
import { supabase } from '../../lib/supabase';
import { authCallbackUrl, rememberPendingSocialAuth } from '../../lib/social-auth';
import { useSocialProviders } from '../../hooks/useAuthConfig';
import { ErrorNotice, Spinner } from '../ui';

/** Google's "G", in its brand colours (Google sign-in branding guidelines). */
export const GoogleLogo = ({ className = 'size-[18px]' }: { className?: string }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

const PROVIDER_LOGO: Record<SocialProvider, () => ReactElement> = {
  google: () => <GoogleLogo />,
};

interface SocialSignInProps {
  /** In-app path to land on once signed in. */
  returnTo: string;
  /** Set on the invite page, so a mismatched email can be explained back there. */
  inviteToken?: string;
}

/**
 * An "or" divider, then "Continue with Google", below an email form. Renders
 * nothing while no provider is switched on (GET /auth-config).
 */
export const SocialSignIn = ({ returnTo, inviteToken }: SocialSignInProps) => {
  const { t } = useTranslation('auth');
  const providers = useSocialProviders();
  const [pending, setPending] = useState<SocialProvider | null>(null);
  const [error, setError] = useState<unknown>(null);

  if (providers.length === 0) return null;

  const start = async (provider: SocialProvider) => {
    setError(null);
    setPending(provider);
    rememberPendingSocialAuth({ provider, intent: 'sign-in', returnTo, ...(inviteToken ? { inviteToken } : {}) });
    // On success the browser leaves for the provider; only a failure comes back here.
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider,
      // Let someone with several Google accounts pick, e.g. after an invitation mismatch.
      options: { redirectTo: authCallbackUrl(), queryParams: { prompt: 'select_account' } },
    });
    if (oauthError) {
      setPending(null);
      setError(new LocalizedError({ key: 'auth:social.startFailed' }));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 text-xs font-medium tracking-wide text-slate-400 uppercase dark:text-slate-500" aria-hidden="true">
        <span className="h-px flex-1 bg-app-border" />
        {t('social.or')}
        <span className="h-px flex-1 bg-app-border" />
      </div>
      {providers.map((provider) => (
        <button
          key={provider}
          type="button"
          onClick={() => void start(provider)}
          disabled={pending !== null}
          className="flex h-11 w-full cursor-pointer items-center justify-center gap-3 rounded-xl bg-white px-4 text-sm font-medium text-[#1f1f1f] ring-1 ring-[#747775] ring-inset transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-wait disabled:opacity-70 dark:bg-[#131314] dark:text-[#e3e3e3] dark:ring-[#8e918f] dark:hover:bg-[#1f1f20]"
        >
          {pending === provider ? <Spinner className="size-[18px]" /> : PROVIDER_LOGO[provider]()}
          {t(`social.continueWith.${provider}`)}
        </button>
      ))}
      <ErrorNotice error={error} />
    </div>
  );
};
