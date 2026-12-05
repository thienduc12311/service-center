import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { isAuthError, type User, type UserIdentity } from '@supabase/supabase-js';
import { LocalizedError, type QualifiedTranslationKey, type SocialProvider } from '@service-center/shared';
import { supabase } from '../src/lib/supabase';
import { queryKeys } from '../src/lib/query-keys';
import { accountHasPassword, connectableProviders, isSocialProvider } from '../src/lib/social-auth';
import { connectProvider } from '../src/lib/social-sign-in';
import { useEnabledSocialProviders } from '../src/lib/useSocialProviders';
import { useAuth } from '../src/providers/AuthProvider';
import { AppleLogo, GoogleLogo } from '../src/components/SocialSignIn';
import { SetPasswordForm } from '../src/components/SetPasswordForm';
import { Button, Card, Divider, ErrorNotice, Loading, Screen, screenPadding } from '../src/components/ui';
import { Icon } from '../src/components/icons';
import type { Theme } from '../src/lib/theme';
import { useTheme, useThemedStyles } from '../src/lib/useTheme';

const UNLINK_ERROR_KEYS: Readonly<Record<string, QualifiedTranslationKey>> = {
  single_identity_not_deletable: 'settings:account.signInMethods.lastMethod',
  manual_linking_disabled: 'auth:callback.linkingOff',
};

const ProviderMark = ({ provider }: { provider: string }) => {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.mark}>
      {provider === 'google' ? (
        <GoogleLogo />
      ) : provider === 'apple' ? (
        <AppleLogo color={theme.color.ink} />
      ) : (
        <Icon name="mail" size={18} color={theme.color.inkMuted} />
      )}
    </View>
  );
};

interface MethodRowProps {
  provider: string;
  detail: string | null;
  action: React.ReactNode;
  divided: boolean;
}

const MethodRow = ({ provider, detail, action, divided }: MethodRowProps) => {
  const { t } = useTranslation('settings');
  const styles = useThemedStyles(makeStyles);
  return (
    <>
      {divided ? <Divider /> : null}
      <View style={styles.row}>
        <ProviderMark provider={provider} />
        <View style={styles.rowText}>
          <Text style={styles.rowTitle}>
            {t(`account.signInMethods.provider.${isSocialProvider(provider) ? provider : 'email'}`)}
          </Text>
          {detail ? <Text style={styles.rowDetail} numberOfLines={1}>{detail}</Text> : null}
        </View>
        {action}
      </View>
    </>
  );
};

/**
 * Account → Sign-in methods: the login's password and connected providers,
 * with connect, disconnect and add/change password, as on the web
 * (docs/specs/social-login.md). A login always keeps at least one method.
 */
export default function SignInMethodsScreen() {
  const { t } = useTranslation(['settings', 'auth', 'common']);
  const styles = useThemedStyles(makeStyles);
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id;
  const enabled = useEnabledSocialProviders();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);

  // Read from the server: the session object isn't replaced when only identities change.
  const user = useQuery({
    queryKey: queryKeys.authUser(userId),
    queryFn: async (): Promise<User> => {
      const { data, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      return data.user;
    },
    enabled: Boolean(userId),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.authUser(userId) });
  const providerLabel = (provider: string) =>
    isSocialProvider(provider) ? t(`auth:social.providerName.${provider}`) : provider;

  if (user.isLoading) return <Screen><Loading /></Screen>;
  if (!user.data) {
    return (
      <Screen>
        <View style={styles.content}><ErrorNotice error={user.error} /></View>
      </Screen>
    );
  }

  const identities = user.data.identities ?? [];
  const socialIdentities = identities.filter((identity) => isSocialProvider(identity.provider));
  const hasPassword = accountHasPassword(user.data);
  const methodCount = socialIdentities.length + (hasPassword ? 1 : 0);
  // Supabase only lets an identity go while another remains; a password set
  // later is not an identity, so it does not count here.
  const canDisconnect = identities.length > 1;
  const connectable = connectableProviders(enabled, Platform.OS, socialIdentities.map((identity) => identity.provider));

  const connect = async (provider: SocialProvider): Promise<void> => {
    setError(null);
    setSuccess(null);
    setBusy(`connect:${provider}`);
    try {
      const result = await connectProvider(provider);
      if (result === 'done') {
        await refresh();
        setSuccess(t('account.signInMethods.linked', { provider: providerLabel(provider) }));
      }
    } catch (err) {
      setError(err);
    } finally {
      setBusy(null);
    }
  };

  const disconnect = async (identity: UserIdentity): Promise<void> => {
    setError(null);
    setSuccess(null);
    setBusy(`disconnect:${identity.identity_id}`);
    const { error: unlinkError } = await supabase.auth.unlinkIdentity(identity);
    if (unlinkError) {
      setBusy(null);
      const key = isAuthError(unlinkError) ? UNLINK_ERROR_KEYS[unlinkError.code ?? ''] : undefined;
      setError(new LocalizedError({ key: key ?? 'settings:account.signInMethods.disconnectFailed' }));
      return;
    }
    // The session still lists the old identity until it refreshes.
    await supabase.auth.refreshSession();
    await refresh();
    setBusy(null);
    setSuccess(t('account.signInMethods.disconnected', { provider: providerLabel(identity.provider) }));
  };

  const confirmDisconnect = (identity: UserIdentity): void => {
    const provider = providerLabel(identity.provider);
    Alert.alert(
      t('account.signInMethods.disconnectTitle', { provider }),
      t('account.signInMethods.disconnectBody', { provider }),
      [
        { text: t('common:actions.cancel'), style: 'cancel' },
        { text: t('account.signInMethods.disconnect'), style: 'destructive', onPress: () => void disconnect(identity) },
      ],
    );
  };

  return (
    <Screen>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.intro}>{t('account.signInMethods.description')}</Text>
          <Card compact>
            <MethodRow
              provider="email"
              divided={false}
              detail={hasPassword ? user.data.email ?? null : t('account.password.none')}
              action={
                passwordOpen ? null : (
                  <Button
                    variant="secondary"
                    title={hasPassword ? t('account.password.change') : t('account.password.add')}
                    onPress={() => {
                      setSuccess(null);
                      setPasswordOpen(true);
                    }}
                  />
                )
              }
            />
            {passwordOpen ? (
              <View style={styles.passwordForm}>
                {!hasPassword ? <Text style={styles.hint}>{t('account.password.addHintEmail')}</Text> : null}
                <SetPasswordForm
                  email={user.data.email ?? null}
                  onCancel={() => setPasswordOpen(false)}
                  onSaved={() => {
                    setPasswordOpen(false);
                    setSuccess(t('account.password.saved'));
                    void refresh();
                  }}
                />
              </View>
            ) : null}
            {socialIdentities.map((identity) => (
              <MethodRow
                key={identity.identity_id}
                divided
                provider={identity.provider}
                detail={typeof identity.identity_data?.email === 'string' ? identity.identity_data.email : null}
                action={
                  canDisconnect ? (
                    <Button
                      variant="secondary"
                      title={t('account.signInMethods.disconnect')}
                      loading={busy === `disconnect:${identity.identity_id}`}
                      disabled={busy !== null}
                      onPress={() => confirmDisconnect(identity)}
                    />
                  ) : (
                    <Text style={styles.connected}>{t('account.signInMethods.connected')}</Text>
                  )
                }
              />
            ))}
            {connectable.map((provider) => (
              <MethodRow
                key={provider}
                divided
                provider={provider}
                detail={t('account.signInMethods.notConnected')}
                action={
                  <Button
                    variant="secondary"
                    title={t('account.signInMethods.connect')}
                    loading={busy === `connect:${provider}`}
                    disabled={busy !== null}
                    onPress={() => void connect(provider)}
                  />
                }
              />
            ))}
          </Card>

          {methodCount === 1 && socialIdentities.length === 1 ? (
            <Text style={styles.hint}>
              {t('account.signInMethods.lastMethodHint', { provider: providerLabel(socialIdentities[0]?.provider ?? '') })}
            </Text>
          ) : null}
          <ErrorNotice error={error} />
          {success ? <Text style={styles.success} accessibilityLiveRegion="polite">{success}</Text> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    flex: { flex: 1 },
    content: { ...screenPadding(theme), gap: theme.space.lg },
    intro: { ...theme.type.bodySmall, color: theme.color.inkMuted },
    row: { flexDirection: 'row', alignItems: 'center', gap: theme.space.md, paddingVertical: theme.space.md },
    rowText: { flex: 1, gap: 2 },
    rowTitle: { ...theme.type.heading, color: theme.color.ink },
    rowDetail: { ...theme.type.bodySmall, color: theme.color.inkMuted },
    mark: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.color.surfaceInset,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.color.border,
    },
    connected: { ...theme.type.label, color: theme.color.inkFaint },
    passwordForm: { gap: theme.space.md, paddingBottom: theme.space.md },
    hint: { ...theme.type.bodySmall, color: theme.color.inkMuted },
    success: {
      ...theme.type.bodySmall,
      color: theme.accent.green.fg,
      backgroundColor: theme.accent.green.bg,
      borderRadius: theme.radius.md,
      padding: theme.space.md,
    },
  });
