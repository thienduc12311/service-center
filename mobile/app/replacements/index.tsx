import { memo, useCallback, useMemo, useState } from 'react';
import { RefreshControl, SectionList, StyleSheet, Text, View, type SectionListProps, type SectionListRenderItemInfo } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useQueries, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { type PlanDetail, type ReplacementRequestDetail, type ServiceCenterAccentName, type TeamWithPositions } from '@service-center/shared';
import { api } from '../../src/lib/api';
import { queryKeys } from '../../src/lib/query-keys';
import { VIRTUALIZED_LIST_PROPS } from '../../src/lib/list-performance';
import { useAuth } from '../../src/providers/AuthProvider';
import { Card, EmptyState, ErrorNotice, IconWell, ListRow, Loading, Screen, ScreenHeader, SectionHeader, Tag, screenPadding } from '../../src/components/ui';
import type { IconName } from '../../src/components/icons';
import { replacementSection, requestAccent, type ReplacementSection } from '../../src/lib/replacements';
import { useMyPersonId, useReplacementRequests } from '../../src/lib/useReplacements';
import { type Theme } from '../../src/lib/theme';
import { useTheme, useThemedStyles } from '../../src/lib/useTheme';
import { useFormatters } from '../../src/i18n';

const SECTIONS: readonly ReplacementSection[] = ['forYou', 'toReview', 'yours', 'past'];
/** A section's glyph and tint. */
interface SectionLook {
  icon: IconName;
  accent: ServiceCenterAccentName;
}

/** How each section looks, so what needs the person's attention stands out. */
const SECTION_LOOK: Record<ReplacementSection, SectionLook> = {
  forYou: { icon: 'bell', accent: 'blue' },
  toReview: { icon: 'person', accent: 'yellow' },
  yours: { icon: 'search', accent: 'blue' },
  past: { icon: 'clock', accent: 'neutral' },
};
/** Earlier requests shown; the endpoint returns the latest 200. */
const PAST_LIMIT = 20;

interface ReplacementSectionData {
  key: ReplacementSection;
  data: ReplacementRequestDetail[];
}

interface ReplacementRowProps {
  request: ReplacementRequestDetail;
  section: ReplacementSection;
  labelText: string;
  planTitle: string | null;
  planServiceDate: string | null;
  isFirst: boolean;
  isLast: boolean;
  onOpen: (id: string) => void;
}

const ReplacementRow = memo(({
  request,
  section,
  labelText,
  planTitle,
  planServiceDate,
  isFirst,
  isLast,
  onOpen,
}: ReplacementRowProps) => {
  const { t } = useTranslation(['staffing', 'common']);
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const format = useFormatters();
  const handlePress = useCallback(() => onOpen(request.id), [onOpen, request.id]);
  const look = SECTION_LOOK[section];
  return (
    <View style={[styles.groupRow, isFirst && styles.groupFirst, isLast && styles.groupLast]}>
      <ListRow
        divided={!isFirst}
        showChevron
        onPress={handlePress}
        leading={<IconWell name={look.icon} accent={theme.accent[look.accent]} />}
      >
        <View style={styles.rowText}>
          <Text style={styles.title} numberOfLines={2}>{labelText}</Text>
          {planTitle && planServiceDate ? (
            <Text style={styles.muted} numberOfLines={1}>{`${planTitle} · ${format.calendarDate(planServiceDate, 'medium')}`}</Text>
          ) : null}
          <Tag label={t(`replacements.requestStatus.${request.status}`)} accent={theme.accent[requestAccent(request.status)]} />
        </View>
      </ListRow>
    </View>
  );
});

const requestKeyExtractor = (request: ReplacementRequestDetail): string => request.id;

const combinePlanQueries = (results: readonly UseQueryResult<PlanDetail, Error>[]): PlanDetail[] => {
  const loaded: PlanDetail[] = [];
  for (const result of results) if (result.data) loaded.push(result.data);
  return loaded;
};

type ReplacementSectionHeaderRenderer = NonNullable<
  SectionListProps<ReplacementRequestDetail, ReplacementSectionData>['renderSectionHeader']
>;

/**
 * MOB-010 Pass B: every replacement request this Person may see (RLS: their
 * own, ones they were asked to fill, and ones on teams they schedule), grouped
 * by what they can do about it.
 */
export default function ReplacementsScreen() {
  const { t } = useTranslation(['staffing', 'common']);
  const { can, queryScope, generation, isCurrentGeneration } = useAuth();
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const myPersonId = useMyPersonId();
  const [refreshing, setRefreshing] = useState(false);

  const requests = useReplacementRequests();
  const teams = useQuery({
    queryKey: queryKeys.teams(queryScope),
    queryFn: () => api.listTeams(),
    enabled: Boolean(queryScope),
  });
  const planIds = useMemo(() => [...new Set((requests.data ?? []).map((request) => request.plan_id))], [requests.data]);
  const loadedPlans = useQueries({
    queries: planIds.map((planId) => ({
      queryKey: queryKeys.plan(queryScope, planId),
      queryFn: () => api.getPlan(planId),
      enabled: Boolean(queryScope),
    })),
    combine: combinePlanQueries,
  });
  const planById = useMemo(() => {
    const map = new Map<string, PlanDetail>();
    for (const plan of loadedPlans) map.set(plan.id, plan);
    return map;
  }, [loadedPlans]);

  const { teamNameById, positionNameById } = useMemo(() => {
    const teamNames = new Map<string, string>();
    const positionNames = new Map<string, string>();
    for (const team of teams.data ?? []) {
      teamNames.set(team.id, team.name);
      for (const position of team.positions) {
        positionNames.set(position.id, position.name);
      }
    }
    return { teamNameById: teamNames, positionNameById: positionNames };
  }, [teams.data]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await requests.refetch();
    if (isCurrentGeneration(generation)) setRefreshing(false);
  }, [generation, isCurrentGeneration, requests]);

  const sections = useMemo<ReplacementSectionData[]>(() => {
    const grouped = new Map<ReplacementSection, ReplacementRequestDetail[]>(SECTIONS.map((section) => [section, []]));
    for (const request of requests.data ?? []) {
      const mayLead = can('scheduling.manage', { teamId: request.team_id, serviceTypeId: planById.get(request.plan_id)?.service_type_id ?? null });
      grouped.get(replacementSection(request, myPersonId, mayLead))!.push(request);
    }
    grouped.set('past', grouped.get('past')!.slice(0, PAST_LIMIT));
    return SECTIONS
      .map((key) => ({ key, data: grouped.get(key)! }))
      .filter((section) => section.data.length > 0);
  }, [can, myPersonId, planById, requests.data]);

  const openReplacement = useCallback(
    (id: string) => router.push({ pathname: '/replacements/[id]', params: { id } }),
    [router],
  );
  const contentContainerStyle = useMemo(() => [screenPadding(theme), styles.list], [styles.list, theme]);

  const renderSectionHeader = useCallback<ReplacementSectionHeaderRenderer>(
    ({ section }) => (
      <View style={styles.sectionHeader}>
        <SectionHeader title={t(`replacements.sections.${section.key}`)} count={section.data.length} />
      </View>
    ),
    [styles.sectionHeader, t],
  );

  const renderItem = useCallback(
    ({ item, index, section }: SectionListRenderItemInfo<ReplacementRequestDetail, ReplacementSectionData>) => {
      const plan = planById.get(item.plan_id);
      const teamName = teamNameById.get(item.team_id) ?? t('common:fallback.team');
      const position = positionNameById.get(item.position_id)
        ?? plan?.plan_positions.find((pos) => pos.id === item.position_id)?.name
        ?? '';
      const labelText = t('common:format.teamPosition', { team: teamName, position });
      return (
        <ReplacementRow
          request={item}
          section={section.key}
          labelText={labelText}
          planTitle={plan?.title ?? null}
          planServiceDate={plan?.service_date ?? null}
          isFirst={index === 0}
          isLast={index === section.data.length - 1}
          onOpen={openReplacement}
        />
      );
    },
    [openReplacement, planById, positionNameById, t, teamNameById],
  );

  return (
    <Screen>
      <Stack.Screen options={{ title: t('replacements.title') }} />
      <SectionList
        {...VIRTUALIZED_LIST_PROPS}
        sections={requests.error ? [] : sections}
        keyExtractor={requestKeyExtractor}
        renderSectionHeader={renderSectionHeader}
        renderItem={renderItem}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={contentContainerStyle}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.color.inkFaint} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <ScreenHeader title={t('replacements.title')} description={t('replacements.description')} />
            <ErrorNotice error={requests.error} />
          </View>
        }
        ListEmptyComponent={
          requests.isLoading ? (
            <Loading label={t('replacements.loading')} />
          ) : requests.error ? null : (
            <EmptyState icon="people" title={t('replacements.empty')} />
          )
        }
      />
    </Screen>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    list: { gap: 0 },
    header: { gap: theme.space.lg },
    sectionHeader: { marginTop: theme.space.xl, marginBottom: theme.space.sm },
    groupRow: {
      backgroundColor: theme.color.surface,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: theme.color.border,
      paddingHorizontal: theme.space.md,
    },
    groupFirst: {
      borderTopWidth: 1,
      borderTopLeftRadius: theme.radius.lg + 2,
      borderTopRightRadius: theme.radius.lg + 2,
    },
    groupLast: {
      borderBottomWidth: 1,
      borderBottomLeftRadius: theme.radius.lg + 2,
      borderBottomRightRadius: theme.radius.lg + 2,
    },
    rowText: { flex: 1, gap: theme.space.xs, alignItems: 'flex-start' },
    title: { ...theme.type.heading, color: theme.color.ink },
    muted: { ...theme.type.bodySmall, color: theme.color.inkMuted },
  });
