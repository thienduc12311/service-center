import 'react-native-url-polyfill/auto';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { createClient, isAuthError, type Session } from '@supabase/supabase-js';
import { LocalizedError, ServiceCenterApi, type AppleTokenInput, type SocialProvider } from '@service-center/shared';
import { env } from './env';
import { supabase } from './supabase';
import { installWebCrypto } from './web-crypto-polyfill';
import { appleFullName, isCancellation, parseAuthRedirect, socialErrorKey, toHex, usesNativeApple } from './social-auth';

/**
 * Social sign-in flows on mobile (docs/specs/social-login.md, phase 2).
 *
 * - Apple on iOS: the native sheet, then `signInWithIdToken` (or
 *   `linkIdentity` with the token, to connect it).
 * - Google everywhere and Apple on Android: the in-app browser with PKCE,
 *   back through `servicecenter://auth-callback`.
 *
 * The app's own Supabase client stays on the implicit flow, because the
 * password-reset emails it sends open the web app, which can't finish a PKCE
 * code started on the phone. Browser flows therefore run on a separate PKCE
 * client that keeps nothing on disk; the session it gets is handed to the
 * app's client.
 *
 * Every function resolves `'done'` or `'cancelled'` (the person closed the
 * sheet or browser; show nothing) and throws a LocalizedError otherwise.
 */

export type SocialFlowResult = 'done' | 'cancelled';

/** Where the provider round trip comes back to (servicecenter://auth-callback, or exp://… in Expo Go). */
export const authCallbackUrl = (): string => Linking.createURL('auth-callback');

const pkceClient = () => {
  installWebCrypto();
  return createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      flowType: 'pkce',
      // Memory only: the code verifier lives as long as this one flow.
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storage: AsyncStorage,
      storageKey: 'service-center.social-auth',
    },
  });
};

/** Brand names, the same in every language; the messages say which provider failed. */
const PROVIDER_NAMES: Record<SocialProvider, string> = { google: 'Google', apple: 'Apple' };

const failure = (provider: SocialProvider, code: string | null | undefined) =>
  new LocalizedError({ key: socialErrorKey(code), values: { provider: PROVIDER_NAMES[provider] } });

const errorCodeOf = (error: unknown): string | null => {
  if (isAuthError(error)) return error.code ?? null;
  if (error && typeof error === 'object' && 'code' in error && typeof error.code === 'string') return error.code;
  return null;
};

/** An API client for a session that has just landed, before the app's own client has its token. */
const apiFor = (accessToken: string) =>
  new ServiceCenterApi({ baseUrl: env.apiUrl, getRequestContext: () => ({ accessToken, organizationId: null }) });

/**
 * Hands the API what Apple gave us, so deleting the account can revoke
 * Apple's access (App Store Review Guideline 5.1.1(v)). Best effort.
 */
const saveAppleToken = async (accessToken: string, input: AppleTokenInput): Promise<void> => {
  try {
    await apiFor(accessToken).saveAppleToken(input);
  } catch (error) {
    console.warn('[apple] could not store the Apple token', error);
  }
};

/** Apple sends the name only on the very first sign-in: keep it when the profile has none. Best effort. */
const saveAppleName = async (accessToken: string, fullName: string | null): Promise<void> => {
  if (!fullName) return;
  try {
    const client = apiFor(accessToken);
    const me = await client.me();
    if (!me.profile.full_name?.trim()) await client.updateMe({ full_name: fullName });
  } catch (error) {
    console.warn('[apple] could not save the name Apple shared', error);
  }
};

/** Runs the native Apple sheet with a hashed nonce; null when cancelled. */
const appleCredential = async () => {
  const rawNonce = toHex(Crypto.getRandomBytes(32));
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
    if (!credential.identityToken) throw failure('apple', null);
    return { credential, identityToken: credential.identityToken, rawNonce };
  } catch (error) {
    if (isCancellation(errorCodeOf(error))) return null;
    if (error instanceof LocalizedError) throw error;
    throw failure('apple', errorCodeOf(error));
  }
};

const afterNativeApple = async (
  session: Session | null,
  credential: AppleAuthentication.AppleAuthenticationCredential,
): Promise<void> => {
  if (!session) return;
  if (credential.authorizationCode) {
    await saveAppleToken(session.access_token, { authorization_code: credential.authorizationCode });
  }
  await saveAppleName(session.access_token, appleFullName(credential.fullName));
};

/**
 * Opens the provider in the in-app browser and exchanges the returned code
 * on the PKCE client. `start` asks Supabase for the provider URL.
 */
const browserFlow = async (
  provider: SocialProvider,
  client: ReturnType<typeof pkceClient>,
  start: (redirectTo: string) => Promise<{ url: string | null; errorCode: string | null }>,
): Promise<Session | null> => {
  const redirectTo = authCallbackUrl();
  const { url, errorCode } = await start(redirectTo);
  if (!url) throw failure(provider, errorCode);
  const result = await WebBrowser.openAuthSessionAsync(url, redirectTo);
  if (result.type !== 'success') return null;
  const redirect = parseAuthRedirect(result.url);
  if (redirect.errorCode) {
    if (isCancellation(redirect.errorCode)) return null;
    throw failure(provider, redirect.errorCode);
  }
  if (!redirect.code) throw failure(provider, null);
  const { data, error } = await client.auth.exchangeCodeForSession(redirect.code);
  if (error || !data.session) throw failure(provider, errorCodeOf(error));
  return data.session;
};

/** Gives the app's own client the session a browser flow produced. */
const adoptSession = async (provider: SocialProvider, session: Session): Promise<void> => {
  const { error } = await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  });
  if (error) throw failure(provider, errorCodeOf(error));
};

const afterBrowserFlow = async (provider: SocialProvider, session: Session): Promise<void> => {
  await adoptSession(provider, session);
  if (provider === 'apple' && session.provider_refresh_token) {
    await saveAppleToken(session.access_token, { refresh_token: session.provider_refresh_token });
  }
};

/** Signs in (or signs up) with the provider. */
export const signInWithProvider = async (provider: SocialProvider): Promise<SocialFlowResult> => {
  if (usesNativeApple(provider, Platform.OS)) {
    const apple = await appleCredential();
    if (!apple) return 'cancelled';
    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: 'apple',
      token: apple.identityToken,
      nonce: apple.rawNonce,
    });
    if (error) throw failure('apple', errorCodeOf(error));
    await afterNativeApple(data.session, apple.credential);
    return 'done';
  }

  const client = pkceClient();
  const session = await browserFlow(provider, client, async (redirectTo) => {
    const { data, error } = await client.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo,
        skipBrowserRedirect: true,
        // Let someone with several Google accounts pick one.
        ...(provider === 'google' ? { queryParams: { prompt: 'select_account' } } : {}),
      },
    });
    return { url: data.url ?? null, errorCode: errorCodeOf(error) };
  });
  if (!session) return 'cancelled';
  await afterBrowserFlow(provider, session);
  return 'done';
};

/** Connects the provider to the signed-in login (Sign-in methods). */
export const connectProvider = async (provider: SocialProvider): Promise<SocialFlowResult> => {
  if (usesNativeApple(provider, Platform.OS)) {
    const apple = await appleCredential();
    if (!apple) return 'cancelled';
    const { data, error } = await supabase.auth.linkIdentity({
      provider: 'apple',
      token: apple.identityToken,
      nonce: apple.rawNonce,
    });
    if (error) throw failure('apple', errorCodeOf(error));
    await afterNativeApple(data.session, apple.credential);
    return 'done';
  }

  // linkIdentity needs the signed-in session. getSession() refreshes it first
  // if it is about to expire, so the PKCE client never refreshes (and so
  // never rotates) the app's refresh token itself.
  const { data: current, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !current.session) throw failure(provider, errorCodeOf(sessionError));
  const client = pkceClient();
  const { error: setError } = await client.auth.setSession({
    access_token: current.session.access_token,
    refresh_token: current.session.refresh_token,
  });
  if (setError) throw failure(provider, errorCodeOf(setError));

  const session = await browserFlow(provider, client, async (redirectTo) => {
    const { data, error } = await client.auth.linkIdentity({
      provider,
      options: {
        redirectTo,
        skipBrowserRedirect: true,
        ...(provider === 'google' ? { queryParams: { prompt: 'select_account' } } : {}),
      },
    });
    return { url: data.url ?? null, errorCode: errorCodeOf(error) };
  });
  if (!session) return 'cancelled';
  await afterBrowserFlow(provider, session);
  return 'done';
};

/** Whether the native Apple sheet can run here (iOS 13+ with Apple sign-in). */
export const appleSignInAvailable = (): Promise<boolean> =>
  Platform.OS === 'ios' ? AppleAuthentication.isAvailableAsync() : Promise.resolve(false);
