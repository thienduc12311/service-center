import { useMemo } from 'react';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  REHEARSAL_MANIFEST_TTL_SECONDS,
  serviceSongBookDocumentFromPlan,
  songBookAttachmentsFromManifest,
} from '@service-center/shared';
import { api } from '../../../src/lib/api';
import { queryKeys } from '../../../src/lib/query-keys';
import { useAuth } from '../../../src/providers/AuthProvider';
import { useLanguage } from '../../../src/i18n';
import { ErrorNotice, Loading, Screen } from '../../../src/components/ui';
import { SongBookPicker } from '../../../src/components/SongBookPicker';

/**
 * The website's "Export song book" on a phone: the plan's service-order cover
 * and every scheduled song's chart, followed by the attached files chosen
 * here. The files come from the same rehearsal manifest the website reads, so
 * the server decides which ones this person may see.
 */
export default function SongBookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation(['plans', 'common']);
  const { user, organizationId, queryScope } = useAuth();
  const { locale } = useLanguage();

  const plan = useQuery({
    queryKey: queryKeys.plan(queryScope, id),
    queryFn: () => api.getPlan(id!),
    enabled: Boolean(id && queryScope),
  });
  const manifest = useQuery({
    queryKey: queryKeys.rehearsal(queryScope, id),
    queryFn: () => api.rehearsalManifest(id!),
    enabled: Boolean(id && queryScope),
    staleTime: REHEARSAL_MANIFEST_TTL_SECONDS * 1000,
    refetchInterval: REHEARSAL_MANIFEST_TTL_SECONDS * 1000,
  });

  const organization = user?.memberships.find((item) => item.organization.id === organizationId)?.organization;
  const organizationName = organization?.name ?? '';
  // The plan screen's zone: the service's day where the organization is.
  const timeZone = organization?.timezone ?? 'UTC';
  const book = useMemo(
    () => (plan.data ? serviceSongBookDocumentFromPlan({ plan: plan.data, organizationName, timeZone, locale }) : null),
    [plan.data, organizationName, timeZone, locale],
  );
  const attachments = useMemo(
    () => (manifest.data ? songBookAttachmentsFromManifest(manifest.data) : null),
    [manifest.data],
  );

  if (!id) return null;
  return (
    <Screen>
      <Stack.Screen options={{ title: t('mobileSongBook.title') }} />
      {book && attachments ? (
        <SongBookPicker book={book} attachments={attachments} />
      ) : plan.error || manifest.error ? (
        <ErrorNotice error={plan.error ?? manifest.error} />
      ) : (
        <Loading label={plan.data ? t('songBookExport.loading') : t('mobileSongBook.planLoading')} />
      )}
    </Screen>
  );
}
