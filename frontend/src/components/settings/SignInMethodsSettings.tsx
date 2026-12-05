import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isAuthError, type UserIdentity } from '@supabase/supabase-js';
import { LocalizedError, SOCIAL_PROVIDERS, type QualifiedTranslationKey, type SocialProvider } from '@service-center/shared';
import { supabase } from '../../lib/supabase';
import { authCallbackUrl, rememberPendingSocialAuth } from '../../lib/social-auth';
import { accountHasPassword } from '../../lib/account-password';
import { useSocialProviders } from '../../hooks/useAuthConfig';
import { useAuthUser, useRefreshAuthUser } from '../../hooks/useAuthUser';
import type { LinkedProviderState } from '../../pages/AuthCallbackPage';
import { PROVIDER_LOGO } from '../auth/SocialSignIn';
import { SetPasswordForm } from '../auth/SetPasswordForm';
import { Button, ErrorNotice, Modal, Notice, Spinner } from '../ui';
import { Icon } from '../icons';

/** Where connecting a provider returns to. */
export const SIGN_IN_METHODS_PATH = '/settings?section=account';

const isSocialProvider = (provider: string): provider is SocialProvider =>
  (SOCIAL_PROVIDERS as readonly string[]).includes(provider);

const UNLINK_ERROR_KEYS: Readonly<Record<string, QualifiedTranslationKey>> = {
  single_identity_not_deletable: 'settings:account.signInMethods.lastMethod',
  manual_linking_disabled: 'auth:callback.linkingOff',
};

const ProviderMark = ({ provider }: { provider: string }) => (
  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-slate-50 ring-1 ring-inset ring-app-border dark:bg-white/[0.04]">
    {isSocialProvider(provider) ? PROVIDER_LOGO[provider]() : <Icon name="mail" className="size-4 text-slate-500" />}
  </span>
);

interface MethodRowProps {
  provider: string;
  detail: string | null;
  action: ReactNode;
}

const MethodRow = ({ provider, detail, action }: MethodRowProps) => {
  const { t } = useTranslation('settings');
  return (
    <li className="flex items-center gap-3 py-3">
      <ProviderMark provider={provider} />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-slate-900 dark:text-white">{t(`account.signInMethods.provider.${isSocialProvider(provider) ? provider : 'email'}`)}</p>
        {detail && <p className="truncate text-xs text-slate-500 dark:text-slate-400">{detail}</p>}
      </div>
      {action}
    </li>
  );
};

/**
 * Settings → Account & privacy → Sign-in methods: the login's password and
 * connected providers, with connect, disconnect and add/change password
 * (docs/specs/social-login.md). A login always keeps at least one method.
 */
export const SignInMethodsSettings = () => {
  const { t } = useTranslation(['settings', 'auth', 'common']);
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthUser();
  const providerLabel = (provider: string) =>
    isSocialProvider(provider) ? t(`auth:social.providerName.${provider}`) : provider;
  const refreshUser = useRefreshAuthUser();
  const enabledProviders = useSocialProviders();
  const [confirming, setConfirming] = useState<UserIdentity | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Back from a successful connect: say so once, then drop the state.
  const linked = (location.state as Partial<LinkedProviderState> | null)?.linkedProvider;
  useEffect(() => {
    if (!linked) return;
    setSuccess(t('account.signInMethods.linked', { provider: providerLabel(linked) }));
    void refreshUser();
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [linked, location.pathname, location.search, navigate, refreshUser, t]);

  if (user.isLoading) return <section className="card p-5"><Spinner className="size-5" /></section>;
  if (!user.data) return <section className="card p-5"><ErrorNotice error={user.error} /></section>;

  const identities = user.data.identities ?? [];
  const socialIdentities = identities.filter((identity) => isSocialProvider(identity.provider));
  const hasPassword = accountHasPassword(user.data);
  const methodCount = socialIdentities.length + (hasPassword ? 1 : 0);
  // Supabase only lets an identity go while another remains; a password set
  // later is not an identity, so it does not count here.
  const canDisconnect = identities.length > 1;
  const connectable = SOCIAL_PROVIDERS.filter((provider) => enabledProviders.includes(provider)).filter((provider) => !socialIdentities.some((identity) => identity.provider === provider));

  const connect = async (provider: SocialProvider) => {
    setError(null);
    setSuccess(null);
    setBusy(`connect:${provider}`);
    rememberPendingSocialAuth({ provider, intent: 'link', returnTo: SIGN_IN_METHODS_PATH });
    const { error: linkError } = await supabase.auth.linkIdentity({ provider, options: { redirectTo: authCallbackUrl() } });
    if (linkError) {
      setBusy(null);
      const key = UNLINK_ERROR_KEYS[linkError.code ?? ''];
      setError(new LocalizedError(key ? { key } : { key: 'auth:social.startFailed', values: { provider: providerLabel(provider) } }));
    }
  };

  const disconnect = async (identity: UserIdentity) => {
    setError(null);
    setSuccess(null);
    setBusy(`disconnect:${identity.identity_id}`);
    const { error: unlinkError } = await supabase.auth.unlinkIdentity(identity);
    setBusy(null);
    setConfirming(null);
    if (unlinkError) {
      const key = isAuthError(unlinkError) ? UNLINK_ERROR_KEYS[unlinkError.code ?? ''] : undefined;
      setError(new LocalizedError({ key: key ?? 'settings:account.signInMethods.disconnectFailed' }));
      return;
    }
    // The session still lists the old identity until it refreshes.
    await supabase.auth.refreshSession();
    await refreshUser();
    setSuccess(t('account.signInMethods.disconnected', { provider: providerLabel(identity.provider) }));
  };

  const confirmingName = confirming ? providerLabel(confirming.provider) : '';

  return (
    <section className="card p-5" aria-labelledby="sign-in-methods-heading" id="sign-in-methods">
      <h2 id="sign-in-methods-heading" className="font-semibold text-slate-900 dark:text-white">{t('account.signInMethods.title')}</h2>
      <p className="mt-1 text-sm text-pretty text-slate-500 dark:text-slate-400">{t('account.signInMethods.description')}</p>

      <ul className="mt-2 divide-y divide-app-border">
        <MethodRow
          provider="email"
          detail={hasPassword ? user.data.email ?? null : t('account.password.none')}
          action={
            <Button variant="secondary" size="sm" onClick={() => setPasswordOpen(true)}>
              {hasPassword ? t('account.password.change') : t('account.password.add')}
            </Button>
          }
        />
        {socialIdentities.map((identity) => (
          <MethodRow
            key={identity.identity_id}
            provider={identity.provider}
            detail={typeof identity.identity_data?.email === 'string' ? identity.identity_data.email : null}
            action={
              canDisconnect ? (
                <Button variant="secondary" size="sm" onClick={() => setConfirming(identity)}>
                  {t('account.signInMethods.disconnect')}
                </Button>
              ) : (
                <span className="text-xs text-slate-400 dark:text-slate-500">{t('account.signInMethods.connected')}</span>
              )
            }
          />
        ))}
        {connectable.map((provider) => (
          <MethodRow
            key={provider}
            provider={provider}
            detail={t('account.signInMethods.notConnected')}
            action={
              <Button variant="secondary" size="sm" loading={busy === `connect:${provider}`} onClick={() => void connect(provider)}>
                {t('account.signInMethods.connect')}
              </Button>
            }
          />
        ))}
      </ul>

      {methodCount === 1 && socialIdentities.length === 1 && (
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{t('account.signInMethods.lastMethodHint', { provider: providerLabel(socialIdentities[0]!.provider) })}</p>
      )}
      <ErrorNotice error={error} />
      {success && <Notice tone="success" className="mt-3">{success}</Notice>}

      <Modal
        open={confirming !== null}
        title={t('account.signInMethods.disconnectTitle', { provider: confirmingName })}
        onClose={() => setConfirming(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirming(null)}>{t('common:actions.cancel')}</Button>
            <Button
              variant="danger"
              loading={confirming !== null && busy === `disconnect:${confirming.identity_id}`}
              onClick={() => confirming && void disconnect(confirming)}
            >
              {t('account.signInMethods.disconnect')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">{t('account.signInMethods.disconnectBody', { provider: confirmingName })}</p>
      </Modal>

      <Modal
        open={passwordOpen}
        title={hasPassword ? t('account.password.change') : t('account.password.add')}
        onClose={() => setPasswordOpen(false)}
      >
        {!hasPassword && <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">{t('account.password.addHint')}</p>}
        <SetPasswordForm
          email={user.data.email ?? null}
          onCancel={() => setPasswordOpen(false)}
          onSaved={() => {
            setPasswordOpen(false);
            setSuccess(t('account.password.saved'));
            void refreshUser();
          }}
        />
      </Modal>
    </section>
  );
};
