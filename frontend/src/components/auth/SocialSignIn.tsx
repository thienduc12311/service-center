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

/** Apple's logo, in the button's text colour (Sign in with Apple guidelines). */
export const AppleLogo = ({ className = 'size-[18px]' }: { className?: string }) => (
  <svg viewBox="0 0 814 1000" className={className} fill="currentColor" aria-hidden="true">
    <path d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105.6-57-155.5-127C46.7 790.7 0 663 0 541.8c0-194.4 126.4-297.5 250.8-297.5 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z" />
  </svg>
);

export const PROVIDER_LOGO: Record<SocialProvider, () => ReactElement> = {
  google: () => <GoogleLogo />,
  apple: () => <AppleLogo />,
};

/** Web order: Google first, then Apple (docs/specs/social-login.md). */
const WEB_ORDER: readonly SocialProvider[] = ['google', 'apple'];

const BUTTON_BASE =
  'flex h-11 w-full cursor-pointer items-center justify-center gap-3 rounded-xl px-4 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-wait disabled:opacity-70';

/** Each provider's own button style: Google's neutral button, Apple's black (white in dark mode). */
const BUTTON_STYLE: Record<SocialProvider, string> = {
  google:
    'bg-white text-[#1f1f1f] ring-1 ring-[#747775] ring-inset hover:bg-slate-50 dark:bg-[#131314] dark:text-[#e3e3e3] dark:ring-[#8e918f] dark:hover:bg-[#1f1f20]',
  apple: 'bg-black text-white hover:bg-[#1c1c1e] dark:bg-white dark:text-black dark:hover:bg-slate-100',
};

interface SocialSignInProps {
  /** In-app path to land on once signed in. */
  returnTo: string;
  /** Set on the invite page, so a mismatched email can be explained back there. */
  inviteToken?: string;
}

/**
 * An "or" divider, then "Continue with Google" / "Continue with Apple", below an email form. Renders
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
      options: {
        redirectTo: authCallbackUrl(),
        // Let someone with several Google accounts pick, e.g. after an invitation mismatch.
        ...(provider === 'google' ? { queryParams: { prompt: 'select_account' } } : {}),
      },
    });
    if (oauthError) {
      setPending(null);
      setError(new LocalizedError({ key: 'auth:social.startFailed', values: { provider: t(`social.providerName.${provider}`) } }));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 text-xs font-medium tracking-wide text-slate-400 uppercase dark:text-slate-500" aria-hidden="true">
        <span className="h-px flex-1 bg-app-border" />
        {t('social.or')}
        <span className="h-px flex-1 bg-app-border" />
      </div>
      {WEB_ORDER.filter((provider) => providers.includes(provider)).map((provider) => (
        <button
          key={provider}
          type="button"
          onClick={() => void start(provider)}
          disabled={pending !== null}
          className={`${BUTTON_BASE} ${BUTTON_STYLE[provider]}`}
        >
          {pending === provider ? <Spinner className="size-[18px]" /> : PROVIDER_LOGO[provider]()}
          {t(`social.continueWith.${provider}`)}
        </button>
      ))}
      <ErrorNotice error={error} />
    </div>
  );
};
