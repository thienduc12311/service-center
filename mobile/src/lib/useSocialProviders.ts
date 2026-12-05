import { Platform } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { SocialProvider } from '@service-center/shared';
import { api } from './api';
import { queryKeys } from './query-keys';
import { socialButtonOrder } from './social-auth';

/**
 * The social sign-in providers switched on (public GET /auth-config), in the
 * order and with the iOS rule of `socialButtonOrder`. Anything but a clear
 * answer shows no social buttons: email and password always work.
 */
export const useEnabledSocialProviders = (): readonly string[] => {
  const config = useQuery({
    queryKey: queryKeys.authConfig(),
    queryFn: () => api.authConfig(),
    staleTime: 60_000,
    retry: false,
  });
  return config.data?.social_providers ?? [];
};

export const useSocialButtons = (): SocialProvider[] => socialButtonOrder(useEnabledSocialProviders(), Platform.OS);
