/**
 * The Google/Apple browser sign-in comes back through
 * servicecenter://auth-callback. expo-web-browser picks that URL up itself
 * (src/lib/social-sign-in.ts); on Android the system also hands it to the app,
 * so it must not navigate anywhere: stay on the current screen, or open the
 * app's start on a cold launch.
 */
export const redirectSystemPath = ({ path, initial }: { path: string; initial: boolean }): string | null => {
  try {
    if (/(^|\/)auth-callback([/?#]|$)/.test(path)) return initial ? '/' : null;
  } catch {
    // Fall through to the path as given.
  }
  return path;
};
