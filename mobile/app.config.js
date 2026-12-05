require('dotenv/config');

// Universal Links (iOS) / App Links (Android) let the accept-invite email's
// https:// link open this app directly instead of a browser. They only take
// effect in a real native build (EAS build / `expo prebuild`), not
// `expo start`, and require WEB_APP_DOMAIN to point at a real domain that
// hosts the verification files under frontend/public/.well-known/ — so this
// is left unset (and the associated-domain config omitted) for local dev.
const webAppDomain = process.env.EXPO_PUBLIC_WEB_APP_DOMAIN || process.env.WEB_APP_DOMAIN;

if (webAppDomain && !/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(webAppDomain)) {
  throw new Error('EXPO_PUBLIC_WEB_APP_DOMAIN must be a hostname without a protocol or path.');
}

/** @type {import('expo/config').ExpoConfig} */
const EAS_PROJECT_ID = '31103a65-05de-4a27-bc00-3cb9a1c830a0';

const config = {
  name: 'Service Center',
  slug: 'service-center',
  owner: 'thienduc12311',
  // The App Store's marketing version; it must rise above the last store release.
  // 1.0.3 adds native modules (Sign in with Apple), so it needs a new build, not an OTA update.
  version: '1.0.3',
  // Over-the-air JavaScript updates (EAS Update). The fingerprint changes
  // whenever native code does, so an update only reaches builds that can run it.
  runtimeVersion: { policy: 'fingerprint' },
  updates: { url: `https://u.expo.dev/${EAS_PROJECT_ID}` },
  orientation: 'portrait',
  scheme: 'servicecenter',
  userInterfaceStyle: 'automatic',
  icon: './assets/images/icon.png',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.servicecenter.app',
    // Sign in with Apple (docs/specs/social-login.md): adds the entitlement.
    usesAppleSignIn: true,
    // HTTPS only — exempt from export-compliance documentation, so TestFlight
    // doesn't ask on every build.
    config: { usesNonExemptEncryption: false },
    infoPlist: {
      NSCameraUsageDescription: 'Take a photo of a chord sheet to import it.',
      NSPhotoLibraryUsageDescription: 'Choose a photo of a chord sheet to import it.',
    },
    ...(webAppDomain ? { associatedDomains: [`applinks:${webAppDomain}`] } : {}),
  },
  android: {
    package: 'com.servicecenter.app',
    adaptiveIcon: { foregroundImage: './assets/images/adaptive-icon.png', backgroundColor: '#5b5bd6' },
    ...(webAppDomain
      ? {
          intentFilters: [
            {
              action: 'VIEW',
              autoVerify: true,
              data: [
                { scheme: 'https', host: webAppDomain, path: '/accept-invite' },
                { scheme: 'https', host: webAppDomain, path: '/respond' },
              ],
              category: ['BROWSABLE', 'DEFAULT'],
            },
          ],
        }
      : {}),
  },
  plugins: [
    'expo-router',
    'expo-updates',
    'expo-apple-authentication',
    // The notification icon/colour only apply to a native build; in Expo Go
    // the default OS presentation is used.
    ['expo-notifications', { icon: './assets/images/notification-icon.png', color: '#4f46e5' }],
    // MOB-024 rehearsal player: foreground playback only. Background playback
    // is off so the iOS `audio` background mode is not declared (App Review
    // rejected it under guideline 2.5.4); re-enable it only together with a
    // review-notes screen recording of audio continuing on the Home Screen.
    // Playback only — the app never records, so no microphone permission.
    // Applies to a native build; Expo Go ships its own configuration.
    ['expo-audio', { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: false }],
    'expo-status-bar',
    [
      'expo-splash-screen',
      {
        image: './assets/images/splash-icon.png',
        imageWidth: 160,
        backgroundColor: '#f8fafc',
        dark: { image: './assets/images/splash-icon.png', backgroundColor: '#020617' },
      },
    ],
    // MOB-033: one iOS WidgetKit extension fed by snapshots the app writes into
    // the shared app group (no network or sign-in inside the extension). Needs a
    // development/release build; Expo Go has no widget extension. Android
    // widgets are a separate, unselected stage.
    [
      'expo-widgets',
      {
        groupIdentifier: 'group.com.servicecenter.app',
        widgets: [
          {
            name: 'ServiceCenterSchedule',
            displayName: 'Next serving',
            description: 'Your next services and a rehearsal shortcut.',
            ios: { supportedFamilies: ['systemSmall', 'systemMedium', 'accessoryRectangular'] },
          },
        ],
      },
    ],
    // iOS 27 refuses to launch apps without the UIScene life cycle; opt in to
    // Expo's scene delegate.
    './plugins/withSceneLifecycle',
  ],
  experiments: { typedRoutes: false },
  extra: {
    supabaseUrl: 'http://127.0.0.1:54321',
    supabaseAnonKey: '',
    apiUrl: 'http://localhost:4000',
    webAppDomain,
    eas: { projectId: EAS_PROJECT_ID },
  },
};

module.exports = { expo: config };
