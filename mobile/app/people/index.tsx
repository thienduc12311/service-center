import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Switch, Text, TextInput, View, type ListRenderItemInfo } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { flattenPeoplePages, PEOPLE_PAGE_SIZE, type RosterPerson } from '@service-center/shared';
import { api } from '../../src/lib/api';
import { queryKeys } from '../../src/lib/query-keys';
import { VIRTUALIZED_LIST_PROPS } from '../../src/lib/list-performance';
import { canOpenPeopleDetails, canOpenPerson, directoryBadges, directoryName, directorySearchPlaceholderKey, ownPersonId } from '../../src/lib/directory';
import { useAuth } from '../../src/providers/AuthProvider';
import { Avatar, Button, Card, EmptyState, ErrorNotice, ListRow, Loading, Screen, ScreenHeader, SectionHeader, Tag, screenPadding } from '../../src/components/ui';
import { Icon } from '../../src/components/icons';
import type { Theme } from '../../src/lib/theme';
import { useTheme, useThemedStyles } from '../../src/lib/useTheme';

const keyExtractor = (row: RosterPerson): string => row.id;

interface PersonRowProps {
  item: RosterPerson;
  isFirst: boolean;
  isLast: boolean;
  isMe: boolean;
  canOpen: boolean;
  onOpen: (personId: string) => void;
}

const PersonRow = memo(({ item, isFirst, isLast, isMe, canOpen, onOpen }: PersonRowProps) => {
  const { t } = useTranslation(['people', 'common']);
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const name = directoryName(item) ?? t('common:fallback.unnamed');
  const handlePress = useCallback(() => {
    if (item.person_id) onOpen(item.person_id);
  }, [item.person_id, onOpen]);
  const badgeLabel = useMemo(
    () => ({ archived: t('list.archived'), inviteSent: t('list.inviteSent'), noLogin: t('list.noLogin') }) as const,
    [t],
  );
  const body = (
    <View style={styles.row}>
      <Avatar name={name} url={item.avatar_url} size={40} />
      <View style={styles.flex}>
        <Text style={styles.title}>
          {name}
          {isMe ? ` · ${t('mobileDirectory.you')}` : ''}
        </Text>
        {/* Contact only when the server returned it for this caller. */}
        {item.email && item.email !== name ? <Text style={styles.muted}>{item.email}</Text> : null}
        {item.phone ? <Text style={styles.muted}>{item.phone}</Text> : null}
        {item.campus ? <Text style={styles.muted}>{item.campus}</Text> : null}
        <View style={styles.tags}>
          {item.role ? <Tag label={t(`common:roles.${item.role}`)} accent={theme.accent.blue} /> : null}
          {directoryBadges(item).map((badge) => (
            <Tag key={badge} label={badgeLabel[badge]} accent={badge === 'archived' ? theme.accent.yellow : theme.accent.neutral} />
          ))}
        </View>
      </View>
    </View>
  );
  return (
    <View style={[styles.groupRow, isFirst && styles.groupFirst, isLast && styles.groupLast]}>
      {canOpen ? (
        <ListRow divided={!isFirst} showChevron onPress={handlePress}>
          {body}
        </ListRow>
      ) : (
        <ListRow divided={!isFirst}>{body}</ListRow>
      )}
    </View>
  );
});

/**
 * MOB-031: the website's People list on `listPeople`. Only the owner gets
 * contact details and can open a record; everyone else gets names, pictures
 * and campus (plus their own contact), and rows are not links — as on the
 * website. This screen shows exactly what came back.
 */
export default function DirectoryScreen() {
  const { t } = useTranslation(['people', 'common']);
  const { queryScope, user, role } = useAuth();
  const owner = canOpenPeopleDetails(role);
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [query, setQuery] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);

  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  // Keyset pages of 25; search and the archived switch are applied by the server.
  const people = useInfiniteQuery({
    queryKey: queryKeys.directoryPage(queryScope, includeArchived, search),
    queryFn: ({ pageParam }) =>
      api.listPeoplePage({
        limit: PEOPLE_PAGE_SIZE,
        cursor: pageParam,
        ...(search ? { q: search } : {}),
        ...(includeArchived ? { include_archived: true } : {}),
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled: Boolean(queryScope),
  });
  const rows = useMemo(
    () => (people.data ? flattenPeoplePages(people.data.pages) : []),
    [people.data],
  );
  // A failed first page shows the error with a retry; a failed later page keeps what loaded.
  const firstPageFailed = Boolean(people.error && !people.data);
  const myPersonId = useMemo(() => ownPersonId(rows, user?.profile.id), [rows, user?.profile.id]);

  const openPerson = useCallback(
    (personId: string) => router.push({ pathname: '/people/[id]', params: { id: personId } }),
    [router],
  );
  const rowCount = rows.length;
  const renderRow = useCallback(
    ({ item, index }: ListRenderItemInfo<RosterPerson>) => (
      <PersonRow
        item={item}
        isFirst={index === 0}
        isLast={index === rowCount - 1}
        isMe={Boolean(item.person_id && item.person_id === myPersonId)}
        canOpen={owner && canOpenPerson(item)}
        onOpen={openPerson}
      />
    ),
    [myPersonId, openPerson, owner, rowCount],
  );
  const contentContainerStyle = useMemo(() => [screenPadding(theme), styles.list], [styles.list, theme]);
  const handleEndReached = useCallback(() => {
    if (people.hasNextPage && !people.isFetching) void people.fetchNextPage();
  }, [people]);

  return (
    <Screen>
      <Stack.Screen options={{ title: t('list.title') }} />
      <FlatList
        {...VIRTUALIZED_LIST_PROPS}
        data={rows}
        keyExtractor={keyExtractor}
        renderItem={renderRow}
        contentContainerStyle={contentContainerStyle}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.5}
        ListFooterComponent={
          people.hasNextPage ? (
            <Button title={t('list.loadMore')} variant="quiet" loading={people.isFetchingNextPage} onPress={() => void people.fetchNextPage()} />
          ) : null
        }
        refreshControl={<RefreshControl refreshing={people.isRefetching} onRefresh={() => void people.refetch()} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <ScreenHeader title={t('list.title')} description={t('list.subtitle')} />
            <View style={styles.search}>
              <Icon name="search" size={17} color={theme.color.inkFaint} />
              <TextInput
                accessibilityLabel={t('mobileDirectory.searchLabel')}
                value={query}
                onChangeText={setQuery}
                placeholder={t(directorySearchPlaceholderKey(role))}
                placeholderTextColor={theme.color.inkFaint}
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
                style={styles.searchInput}
              />
            </View>
            <Card compact style={styles.optionsCard}>
              <View style={styles.switchRow}>
                <Text style={[styles.body, styles.flex]}>{t('list.showArchived')}</Text>
                <Switch accessibilityLabel={t('list.showArchived')} value={includeArchived} onValueChange={setIncludeArchived} />
              </View>
              <Text style={styles.muted}>{owner ? t('mobileDirectory.privacyNote') : t('mobileDirectory.ownerOnlyNote')}</Text>
            </Card>
            {firstPageFailed ? (
              <View style={styles.retry}>
                <ErrorNotice error={people.error} />
                <Button title={t('common:actions.retry')} variant="secondary" loading={people.isFetching} onPress={() => void people.refetch()} />
              </View>
            ) : (
              <ErrorNotice error={people.error} />
            )}
            {rows.length ? <SectionHeader title={t('list.title')} /> : null}
          </View>
        }
        ListEmptyComponent={
          people.isLoading ? (
            <Loading />
          ) : firstPageFailed ? null : (
            <EmptyState icon={search ? 'search' : 'people'} title={search ? t('mobileDirectory.noMatch') : t('list.empty')} />
          )
        }
      />
    </Screen>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    flex: { flex: 1 },
    header: { gap: theme.space.lg, marginBottom: theme.space.md },
    list: { gap: 0 },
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
    search: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.space.sm,
      minHeight: 46,
      borderWidth: 1,
      borderColor: theme.color.border,
      borderRadius: theme.radius.md,
      backgroundColor: theme.color.surfaceInset,
      paddingHorizontal: theme.space.md,
    },
    searchInput: { ...theme.type.body, lineHeight: undefined, flex: 1, color: theme.color.ink, paddingVertical: theme.space.sm + 2 },
    optionsCard: { gap: theme.space.sm },
    retry: { gap: theme.space.md, paddingVertical: theme.space.md },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space.md },
    tags: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.xs, marginTop: theme.space.xs },
    switchRow: { flexDirection: 'row', alignItems: 'center', gap: theme.space.md, minHeight: 44 },
    title: { ...theme.type.heading, color: theme.color.ink },
    body: { ...theme.type.body, color: theme.color.ink },
    muted: { ...theme.type.bodySmall, color: theme.color.inkMuted },
  });
