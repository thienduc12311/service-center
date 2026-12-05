import { useQuery } from '@tanstack/react-query';
import type { SocialProvider } from '@service-center/shared';
import { api } from '../lib/api';

/**
 * Which social sign-in providers are switched on (public GET /auth-config).
 * Anything but a clear answer shows no social buttons: email and password
 * always work.
 */
export const useSocialProviders = (): readonly SocialProvider[] => {
  const config = useQuery({
    queryKey: ['auth-config'],
    queryFn: () => api.authConfig(),
    staleTime: 60_000,
    retry: false,
  });
  return config.data?.social_providers ?? [];
};
