import { Router } from 'express';
import type { AppVersionPolicy } from '@service-center/shared';
import { config } from '../config.js';

/** The policy from the current settings: per platform, the oldest version allowed and where to update. */
export const appVersionPolicy = (): AppVersionPolicy => ({
  ios: { min_version: config.IOS_MIN_APP_VERSION ?? null, store_url: config.IOS_APP_STORE_URL },
  android: { min_version: config.ANDROID_MIN_APP_VERSION ?? null, store_url: config.ANDROID_PLAY_STORE_URL ?? null },
});

/**
 * Public, before sign-in: the mobile app asks on launch and on returning to
 * the foreground whether its installed version is still supported.
 */
export const appVersionRouter: Router = Router();

appVersionRouter.get('/', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=60');
  res.json(appVersionPolicy());
});
