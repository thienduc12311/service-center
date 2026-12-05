import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import * as AppleAuthentication from 'expo-apple-authentication';
import Svg, { Path } from 'react-native-svg';
import type { SocialProvider } from '@service-center/shared';
import { usesNativeApple } from '../lib/social-auth';
import { signInWithProvider, type SocialFlowResult } from '../lib/social-sign-in';
import { useSocialButtons } from '../lib/useSocialProviders';
import type { Theme } from '../lib/theme';
import { useTheme, useThemedStyles } from '../lib/useTheme';
import { ErrorNotice } from './ui';

/** Google's "G", in its brand colours (Google sign-in branding guidelines). */
export const GoogleLogo = ({ size = 18 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityElementsHidden importantForAccessibility="no">
    <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </Svg>
);

/** The Apple logo, for Apple's button outside iOS (where the native button isn't available). */
export const AppleLogo = ({ size = 18, color }: { size?: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
    <Path
      fill={color}
      d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"
    />
  </Svg>
);

const BUTTON_HEIGHT = 48;

interface ProviderButtonProps {
  provider: SocialProvider;
  pending: boolean;
  disabled: boolean;
  onPress: () => void;
}

/**
 * One provider's button. Apple on iOS is Apple's own native button; elsewhere
 * Apple is black (white in dark mode) and Google follows its light/dark
 * neutral button.
 */
const ProviderButton = ({ provider, pending, disabled, onPress }: ProviderButtonProps) => {
  const { t } = useTranslation('auth');
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const dark = theme.scheme === 'dark';

  if (usesNativeApple(provider, Platform.OS)) {
    return (
      <View style={[styles.nativeWrap, disabled && styles.disabled]} pointerEvents={disabled ? 'none' : 'auto'}>
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={dark ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
          cornerRadius={theme.radius.md}
          style={styles.native}
          onPress={onPress}
        />
        {pending ? <ActivityIndicator style={StyleSheet.absoluteFill} color={dark ? '#000' : '#fff'} /> : null}
      </View>
    );
  }

  const apple = provider === 'apple';
  const background = apple ? (dark ? '#fff' : '#000') : dark ? '#131314' : '#fff';
  const foreground = apple ? (dark ? '#000' : '#fff') : dark ? '#e3e3e3' : '#1f1f1f';
  const label = t(`social.continueWith.${provider}`);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy: pending }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: background, borderColor: apple ? background : dark ? '#8e918f' : '#747775' },
        (pressed || disabled) && styles.dimmed,
      ]}
    >
      {pending ? (
        <ActivityIndicator color={foreground} />
      ) : apple ? (
        <AppleLogo color={foreground} />
      ) : (
        <GoogleLogo />
      )}
      <Text style={[styles.label, { color: foreground }]}>{label}</Text>
    </Pressable>
  );
};

interface SocialSignInProps {
  /** Before the flow starts (e.g. remember an invitation to come back to). */
  onStart?: (provider: SocialProvider) => void;
  /** After the flow ends without signing in (cancelled or failed). */
  onAbandon?: () => void;
}

/**
 * An "or" divider, then a button per switched-on provider (GET
 * /auth-config), below an email form. Renders nothing while none is on, and
 * on iOS while Apple is off (App Store Review Guideline 4.8). A successful
 * sign-in only sets the session; the root layout moves on from there.
 */
export const SocialSignIn = ({ onStart, onAbandon }: SocialSignInProps) => {
  const { t } = useTranslation('auth');
  const styles = useThemedStyles(makeStyles);
  const providers = useSocialButtons();
  const [pending, setPending] = useState<SocialProvider | null>(null);
  const [error, setError] = useState<unknown>(null);

  if (providers.length === 0) return null;

  const start = async (provider: SocialProvider) => {
    setError(null);
    setPending(provider);
    onStart?.(provider);
    let result: SocialFlowResult = 'cancelled';
    try {
      result = await signInWithProvider(provider);
    } catch (err) {
      setError(err);
    } finally {
      setPending(null);
      if (result !== 'done') onAbandon?.();
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.divider} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.rule} />
        <Text style={styles.or}>{t('social.or')}</Text>
        <View style={styles.rule} />
      </View>
      {providers.map((provider) => (
        <ProviderButton
          key={provider}
          provider={provider}
          pending={pending === provider}
          disabled={pending !== null}
          onPress={() => void start(provider)}
        />
      ))}
      <ErrorNotice error={error} />
    </View>
  );
};

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    wrap: { gap: theme.space.md },
    divider: { flexDirection: 'row', alignItems: 'center', gap: theme.space.md },
    rule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: theme.color.border },
    or: { ...theme.type.eyebrow, color: theme.color.inkFaint },
    nativeWrap: { height: BUTTON_HEIGHT, justifyContent: 'center' },
    native: { width: '100%', height: BUTTON_HEIGHT },
    disabled: { opacity: 0.6 },
    button: {
      height: BUTTON_HEIGHT,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.space.md,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      paddingHorizontal: theme.space.lg,
    },
    dimmed: { opacity: 0.7 },
    label: { fontFamily: theme.type.body.fontFamily, fontSize: 16, fontWeight: '500' },
  });
