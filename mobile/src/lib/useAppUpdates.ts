import { useEffect, useRef } from 'react';
import { Alert, AppState, Platform } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import * as Application from 'expo-application';
import * as Updates from 'expo-updates';
import { appUpdateRequired } from '@service-center/shared';
import { api } from './api';
import { queryKeys } from './query-keys';

export interface RequiredUpdate {
  required: boolean;
  /** The store listing to update from, when the platform has one. */
  storeUrl: string | null;
}

/**
 * Whether this installed build is older than the backend's minimum for its
 * platform. Re-asked when the app returns to the foreground (React Query's
 * focus manager follows AppState). A failed request never blocks the app.
 */
export const useRequiredUpdate = (): RequiredUpdate => {
  const platform = Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : null;
  const { data } = useQuery({
    queryKey: queryKeys.appVersionPolicy(),
    queryFn: () => api.appVersionPolicy(),
    enabled: platform !== null,
    staleTime: 5 * 60_000,
    retry: 1,
  });
  const policy = platform && data ? data[platform] : null;
  return {
    required: appUpdateRequired(Application.nativeApplicationVersion, policy?.min_version),
    storeUrl: policy?.store_url ?? null,
  };
};

/** At most one over-the-air check per this many milliseconds. */
const OTA_CHECK_INTERVAL_MS = 10 * 60_000;

/**
 * Over-the-air JavaScript updates (EAS Update). On launch and on returning to
 * the foreground, downloads a newer update for this build's channel, then
 * offers to restart into it. Declining is fine: the next cold start loads it.
 * Off in development and in builds without updates (Expo Go).
 */
export const useOtaUpdates = (): void => {
  const { t } = useTranslation('common');
  const lastCheck = useRef(0);
  const checking = useRef(false);
  const offered = useRef<string | null>(null);

  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;

    const check = async (): Promise<void> => {
      const now = Date.now();
      if (checking.current || now - lastCheck.current < OTA_CHECK_INTERVAL_MS) return;
      checking.current = true;
      lastCheck.current = now;
      try {
        const available = await Updates.checkForUpdateAsync();
        if (!available.isAvailable) return;
        const fetched = await Updates.fetchUpdateAsync();
        const updateId = fetched.manifest?.id ?? 'unknown';
        if (!fetched.isNew || offered.current === updateId) return;
        offered.current = updateId;
        Alert.alert(t('appUpdate.readyTitle'), t('appUpdate.readyBody'), [
          { text: t('appUpdate.later'), style: 'cancel' },
          { text: t('appUpdate.restartNow'), onPress: () => void Updates.reloadAsync() },
        ]);
      } catch {
        // Offline or the update server is unreachable: try again next time.
      } finally {
        checking.current = false;
      }
    };

    void check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    return () => subscription.remove();
  }, [t]);
};
