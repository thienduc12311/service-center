/**
 * Minimum supported mobile app version. The backend publishes it per platform
 * (`GET /api/v1/app-version`); an installed build older than it must update
 * from the store before it can be used.
 */

export type AppPlatform = 'ios' | 'android';

export interface AppPlatformVersionPolicy {
  /** Oldest store version still allowed to run, e.g. `1.0.2`; null when any version may run. */
  min_version: string | null;
  /** Where to send people to update; null when the platform has no store listing yet. */
  store_url: string | null;
}

export type AppVersionPolicy = Record<AppPlatform, AppPlatformVersionPolicy>;

/** A dotted numeric version: `1`, `1.0` or `1.0.2`. */
export const APP_VERSION_PATTERN = /^\d+(?:\.\d+){0,2}$/;

const parts = (version: string): number[] => version.split('.').map((part) => Number.parseInt(part, 10) || 0);

/** Negative when `a` is older than `b`, zero when equal, positive when newer. Missing parts count as 0. */
export const compareAppVersions = (a: string, b: string): number => {
  const left = parts(a);
  const right = parts(b);
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
};

/**
 * Whether `installed` must update before it can be used. An unknown installed
 * version or a missing/malformed minimum never blocks: the gate only closes
 * when both versions are known.
 */
export const appUpdateRequired = (installed: string | null | undefined, minimum: string | null | undefined): boolean => {
  if (!installed || !minimum) return false;
  if (!APP_VERSION_PATTERN.test(installed) || !APP_VERSION_PATTERN.test(minimum)) return false;
  return compareAppVersions(installed, minimum) < 0;
};
