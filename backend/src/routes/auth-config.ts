import { Router } from 'express';
import type { AuthConfig } from '@service-center/shared';
import { config } from '../config.js';

/**
 * `GET /api/v1/auth-config`: public, read before anyone signs in. Which social
 * sign-in buttons to show.
 */
export const authConfigRouter: Router = Router();

authConfigRouter.get('/', (_req, res) => {
  const body: AuthConfig = {
    social_providers: [...config.AUTH_SOCIAL_PROVIDERS],
  };
  // Short, so switching a provider off takes effect within a minute.
  res.set('Cache-Control', 'public, max-age=60');
  res.json(body);
});
