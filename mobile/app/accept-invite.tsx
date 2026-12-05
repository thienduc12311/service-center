import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  ApiError,
  externalLinkTokenSchema,
  newPasswordError,
  ServiceCenterApi,
  type InvitationAcceptResult,
  type InvitationPreview,
} from '@service-center/shared';
import { api } from '../src/lib/api';
import { env } from '../src/lib/env';
import { dropPendingInvite, holdPendingInvite } from '../src/lib/pending-invite';
import { supabase } from '../src/lib/supabase';
import { useAuth } from '../src/providers/AuthProvider';
import { Button, Card, ErrorNotice, Field, Loading, Screen, ScreenHeader } from '../src/components/ui';
import { Reveal } from '../src/components/motion';
import { SocialSignIn } from '../src/components/SocialSignIn';
import { isAppleRelayEmail } from '../src/lib/social-auth';
import type { Theme } from '../src/lib/theme';
import { useThemedStyles } from '../src/lib/useTheme';
import { useRecipientLanguage } from '../src/i18n';
import { localizeAuthError } from '../src/lib/auth-errors';
import { outcomeAfterPreviewError, outcomeForExistingLogin, stageAfterPreview } from '../src/lib/invite-flow';

type Stage =
  | 'loading'
  | 'already-signed-in'
  | 'signed-in-as-other'
  | 'preview'
  | 'invalid'
  | 'expired'
  | 'already-used'
  | 'existing-account'
  | 'join'
  | 'confirm-email';

/**
 * Accepts as a login that has just signed in. The shared client only gets the
 * new token after the account reloads, which also remounts this screen, so
 * the fresh token is passed directly instead.
 */
const acceptAs = (accessToken: string, token: string): Promise<InvitationAcceptResult> =>
  new ServiceCenterApi({ baseUrl: env.apiUrl, getRequestContext: () => ({ accessToken, organizationId: null }) })
    .acceptInvitation(token, {});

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
  const { session, refreshUser, switchOrganization, signOut } = useAuth();
  const router = useRouter();
  const styles = useThemedStyles(makeStyles);
  const params = useLocalSearchParams<{ token?: string | string[]; social?: string | string[] }>();
  // Back from signing in with Google or Apple on this invitation.
  const cameFromSocial = params.social === '1';
  const parsedToken = externalLinkTokenSchema.safeParse(params.token);
  const token = parsedToken.success ? parsedToken.data : null;

  const [stage, setStage] = useState<Stage>('loading');
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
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
        // Signed in as the invited address: join from this session (SEC-002).
        setStage(stageAfterPreview(session?.user.email, result.email, Boolean(session)));
      } catch (err) {
        if (!active) return;
        const outcome = outcomeAfterPreviewError(Boolean(session), err instanceof ApiError ? err.code : undefined);
        // Re-run when the session lands right after accepting: nothing is left
        // to do here, so go on into the app instead of a dead end.
        if (outcome === 'go-to-app') router.replace('/(tabs)');
        else setStage(outcome);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [session, token, router]);

  const submit = async (): Promise<void> => {
    if (!token) return;
    const problem = newPasswordError(password, confirmation);
    setError(problem);
    if (problem) return;
    setBusy(true);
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
      // They may have typed that login's password, so try it first.
      if (err instanceof ApiError && err.code === 'invitation_sign_in_required' && preview) {
        await signInExisting(preview.email);
        return;
      }
      setError(localizeAuthError(err, 'signIn'));
    } finally {
      setBusy(false);
    }
  };

  /** Load the church just joined into the account and open it. */
  const enterChurch = async (organizationId: string): Promise<void> => {
    await refreshUser();
    await switchOrganization(organizationId).catch((switchError: unknown) => {
      console.warn('[invite] could not open the church just joined', switchError);
    });
    router.replace('/(tabs)');
  };

  /** Signs in the login the address already has, then joins with it. */
  const signInExisting = async (email: string): Promise<void> => {
    if (!token) return;
    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    const outcome = outcomeForExistingLogin(signInError?.code);
    if (outcome === 'confirm-email') {
      setStage('confirm-email');
      return;
    }
    if (outcome === 'ask-password' || !data.session) {
      // Only an error on the second try: the first was their new-account password.
      if (stage === 'existing-account') setError(localizeAuthError(signInError, 'signIn'));
      setPassword('');
      setStage('existing-account');
      return;
    }
    const result = await acceptAs(data.session.access_token, token);
    await enterChurch(result.organization_id);
  };

  const submitExisting = async (): Promise<void> => {
    if (!preview) return;
    setBusy(true);
    setError(null);
    try {
      await signInExisting(preview.email);
    } catch (err) {
      setError(localizeAuthError(err, 'signIn'));
    } finally {
      setBusy(false);
    }
  };

  const signOutToContinue = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      // The root layout reopens the invite once the account is signed out.
      if (token) holdPendingInvite(token);
      await signOut();
    } catch (err) {
      dropPendingInvite();
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  /**
   * Signing in with Google or Apple reloads the account, which drops this
   * screen: the root layout reopens the invitation once it has loaded, to
   * join (same email) or explain a different one.
   */
  const holdForSocial = (): void => {
    setError(null);
    if (token) holdPendingInvite(token, true);
  };

  const join = async (): Promise<void> => {
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      const result = await api.acceptInvitation(token, {});
      // Open the church just joined, not the one they were already in.
      await enterChurch(result.organization_id);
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

          {stage === 'existing-account' && preview ? (
            <Reveal index={1}>
              <Card>
                <Text style={styles.body}>
                  {t('invite.existingAccountSignIn', { email: preview.email, organization: preview.organization_name })}
                </Text>
                <Field
                  label={t('invite.password')}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  secureTextEntry
                  autoComplete="current-password"
                />
                <ErrorNotice error={error} />
                <Button title={t('invite.signInToJoin')} onPress={() => void submitExisting()} loading={busy} disabled={!password} />
                <Button variant="secondary" title={t('invite.goToSignIn')} onPress={() => router.replace('/(auth)/login')} />
                <SocialSignIn onStart={holdForSocial} onAbandon={dropPendingInvite} />
              </Card>
            </Reveal>
          ) : null}

          {stage === 'signed-in-as-other' && preview ? (
            <Reveal index={1}>
              <Card>
                {cameFromSocial ? (
                  <>
                    <Text accessibilityRole="header" style={styles.heading}>
                      {t('invite.mismatchTitle', { email: preview.email })}
                    </Text>
                    <Text style={styles.body}>
                      {t('invite.mismatchBody', { current: session?.user.email ?? '', email: preview.email })}
                    </Text>
                    {isAppleRelayEmail(session?.user.email) ? (
                      <Text style={styles.body}>{t('invite.mismatchAppleRelay')}</Text>
                    ) : null}
                    <Text style={styles.body}>{t('invite.mismatchAdmin')}</Text>
                  </>
                ) : (
                  <Text style={styles.body}>
                    {t('invite.signedInAsOther', { current: session?.user.email ?? '', email: preview.email })}
                  </Text>
                )}
                <ErrorNotice error={error} />
                <Button
                  title={cameFromSocial ? t('invite.useDifferentAccount') : t('invite.signOutAndContinue')}
                  onPress={() => void signOutToContinue()}
                  loading={busy}
                />
                <Button variant="secondary" title={t('invite.goToApp')} onPress={() => router.replace('/(tabs)')} />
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
                <Field
                  label={t('login.fields.confirmPassword')}
                  value={confirmation}
                  onChangeText={setConfirmation}
                  placeholder="••••••••"
                  secureTextEntry
                  autoComplete="new-password"
                />
                <ErrorNotice error={error} />
                <Button title={t('invite.createAccount')} onPress={() => void submit()} loading={busy} />
                <SocialSignIn onStart={holdForSocial} onAbandon={dropPendingInvite} />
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
    heading: { ...theme.type.heading, color: theme.color.ink },
  });
