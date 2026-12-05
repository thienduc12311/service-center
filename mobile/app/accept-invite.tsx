import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  ApiError,
  externalLinkTokenSchema,
  type InvitationPreview,
} from '@service-center/shared';
import { api } from '../src/lib/api';
import { supabase } from '../src/lib/supabase';
import { useAuth } from '../src/providers/AuthProvider';
import { Button, Card, ErrorNotice, Field, Loading, Screen, ScreenHeader } from '../src/components/ui';
import { Reveal } from '../src/components/motion';
import type { Theme } from '../src/lib/theme';
import { useThemedStyles } from '../src/lib/useTheme';
import { useRecipientLanguage } from '../src/i18n';
import { localizeAuthError } from './(auth)/login';

type Stage =
  | 'loading'
  | 'already-signed-in'
  | 'preview'
  | 'invalid'
  | 'expired'
  | 'already-used'
  | 'existing-account'
  | 'join'
  | 'confirm-email';

type FailedStage = Extract<Stage, 'invalid' | 'expired' | 'already-used'>;

const STAGE_MESSAGE_KEY = {
  invalid: 'invite.invalid',
  expired: 'invite.expired',
  'already-used': 'invite.alreadyUsed',
} as const satisfies Record<FailedStage, string>;

/**
 * Reached via the servicecenter:// custom scheme today, and (once
 * Universal/App Links are configured with a real domain) the same
 * https://…/accept-invite link the invite email already sends for web.
 */
export default function AcceptInviteScreen() {
  const { t } = useTranslation(['auth', 'common']);
  const { session, refreshUser } = useAuth();
  const router = useRouter();
  const styles = useThemedStyles(makeStyles);
  const params = useLocalSearchParams<{ token?: string | string[] }>();
  const parsedToken = externalLinkTokenSchema.safeParse(params.token);
  const token = parsedToken.success ? parsedToken.data : null;

  const [stage, setStage] = useState<Stage>('loading');
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  // Once the token is verified, show the screen in the invited Person's saved language.
  useRecipientLanguage(preview ? preview.preferred_language : undefined);

  useEffect(() => {
    let active = true;

    const load = async (): Promise<void> => {
      if (session && !token) {
        setStage('already-signed-in');
        return;
      }
      if (!token) {
        setStage('invalid');
        return;
      }
      try {
        const result = await api.previewInvitation(token);
        if (!active) return;
        setPreview(result);
        if (session) {
          // Signed in as the invited address: join from this session (SEC-002).
          const signedInAsInvitee = session.user.email?.toLowerCase() === result.email.toLowerCase();
          setStage(signedInAsInvitee ? 'join' : 'already-signed-in');
          return;
        }
        setStage('preview');
      } catch (err) {
        if (!active) return;
        // Signed in and the link is spent: almost always this person just
        // accepted it (the session landing re-runs this check). Nothing is
        // left to do here, so go on into the app instead of a dead end.
        if (session && err instanceof ApiError && err.code === 'invitation_used') {
          router.replace('/(tabs)');
          return;
        }
        if (err instanceof ApiError && err.code === 'invitation_expired') setStage('expired');
        else if (err instanceof ApiError && err.code === 'invitation_used') setStage('already-used');
        else setStage('invalid');
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [session, token, router]);

  const submit = async (): Promise<void> => {
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      const result = await api.acceptInvitation(token, { password });
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: result.email,
        password,
      });
      // A login made from an invitation link stays unconfirmed until the inbox
      // owner opens the confirmation email (SEC-002).
      if (signInError?.code === 'email_not_confirmed') {
        setStage('confirm-email');
        return;
      }
      if (signInError) throw signInError;
      // This is a public route, so the root layout does not leave it on its
      // own once the session lands.
      router.replace('/(tabs)');
    } catch (err) {
      // The address already has a login: it joins from its own session.
      if (err instanceof ApiError && err.code === 'invitation_sign_in_required') {
        setStage('existing-account');
        return;
      }
      setError(localizeAuthError(err, 'signIn'));
    } finally {
      setBusy(false);
    }
  };

  const join = async (): Promise<void> => {
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      await api.acceptInvitation(token, {});
      // Load the new church into the account before showing the app.
      await refreshUser();
      router.replace('/(tabs)');
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const headline =
    stage === 'preview' && preview
      ? preview.person_first_name
        ? t('invite.invitedHeadline', { name: preview.person_first_name })
        : t('invite.invitedHeadlineGeneric')
      : t('invite.setUpTitle');

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Reveal>
            <ScreenHeader eyebrow={t('common:app.name')} title={headline} />
          </Reveal>

          {stage === 'loading' ? <Loading label={t('invite.checking')} /> : null}

          {stage === 'invalid' || stage === 'expired' || stage === 'already-used' ? (
            <Reveal index={1}>
              <Card>
                <Text style={styles.body}>{t(STAGE_MESSAGE_KEY[stage])}</Text>
                {session ? (
                  <Button title={t('invite.goToApp')} onPress={() => router.replace('/(tabs)')} />
                ) : (
                  <Button title={t('invite.goToSignIn')} onPress={() => router.replace('/(auth)/login')} />
                )}
              </Card>
            </Reveal>
          ) : null}

          {stage === 'already-signed-in' ? (
            <Reveal index={1}>
              <Card>
                <Text style={styles.body}>{t('invite.alreadySignedIn')}</Text>
                <Button title={t('invite.goToApp')} onPress={() => router.replace('/(tabs)')} />
              </Card>
            </Reveal>
          ) : null}

          {stage === 'existing-account' ? (
            <Reveal index={1}>
              <Card>
                <Text style={styles.body}>{t('invite.existingAccount')}</Text>
                <Button title={t('invite.goToSignIn')} onPress={() => router.replace('/(auth)/login')} />
              </Card>
            </Reveal>
          ) : null}

          {stage === 'confirm-email' ? (
            <Reveal index={1}>
              <Card>
                <Text style={styles.body}>{t('invite.confirmEmail', { email: preview?.email ?? '' })}</Text>
                <Button title={t('invite.goToSignIn')} onPress={() => router.replace('/(auth)/login')} />
              </Card>
            </Reveal>
          ) : null}

          {stage === 'join' && preview ? (
            <Reveal index={1}>
              <Card>
                <Text style={styles.body}>
                  {t('invite.joinSignedInPlain', {
                    organization: preview.organization_name,
                    role: t(`common:roles.${preview.role}`),
                  })}
                </Text>
                <ErrorNotice error={error} />
                <Button
                  title={t('invite.joinButton', { organization: preview.organization_name })}
                  onPress={() => void join()}
                  loading={busy}
                />
              </Card>
            </Reveal>
          ) : null}

          {stage === 'preview' && preview ? (
            <Reveal index={1}>
              <Card>
                <Text style={styles.body}>
                  {t('invite.invitedGenericPlain', {
                    organization: preview.organization_name,
                    role: t(`common:roles.${preview.role}`),
                    email: preview.email,
                  })}
                </Text>
                <Field
                  label={t('invite.password')}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  secureTextEntry
                  autoComplete="new-password"
                />
                <ErrorNotice error={error} />
                <Button title={t('invite.createAccount')} onPress={() => void submit()} loading={busy} />
              </Card>
            </Reveal>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    flex: { flex: 1 },
    container: {
      flexGrow: 1,
      justifyContent: 'center',
      padding: theme.space.xl,
      gap: theme.space.xxl,
    },
    body: { ...theme.type.body, color: theme.color.inkMuted },
  });
