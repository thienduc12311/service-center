import { memo, useCallback, useMemo, useState, type ReactElement } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View, type ListRenderItemInfo } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { chatStartableTeams, type ConversationSummary } from '@service-center/shared';
import { api } from '../lib/api';
import { useConversations } from '../lib/useConversations';
import { VIRTUALIZED_LIST_PROPS } from '../lib/list-performance';
import { queryKeys } from '../lib/query-keys';
import { useAuth } from '../providers/AuthProvider';
import { Button, Card, EmptyState, ErrorNotice, IconWell, ListRow, Loading, SectionHeader, Tag, screenPadding } from './ui';
import { useFormatters } from '../i18n';
import { conversationTitle } from '../lib/conversation-labels';
import { type Theme } from '../lib/theme';
import { useTheme, useThemedStyles } from '../lib/useTheme';
import { SearchableOptionPicker } from './SearchableOptionSheet';

const keyExtractor = (conversation: ConversationSummary): string => conversation.id;

interface ChatRowProps {
  item: ConversationSummary;
  isFirst: boolean;
  isLast: boolean;
  onOpen: (id: string) => void;
}

const ChatRow = memo(({ item, isFirst, isLast, onOpen }: ChatRowProps) => {
  const { t } = useTranslation(['messages', 'common']);
  const format = useFormatters();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const unread = item.unread_count > 0;
  const handlePress = useCallback(() => onOpen(item.id), [item.id, onOpen]);
  return (
    <View style={[styles.groupRow, isFirst && styles.groupFirst, isLast && styles.groupLast]}>
      <ListRow
        divided={!isFirst}
        showChevron
        onPress={handlePress}
        leading={
          <IconWell
            name={item.kind === 'plan' ? 'plans' : 'people'}
            accent={unread ? theme.accent.blue : theme.accent.neutral}
            size={40}
          />
        }
      >
        <View style={styles.row}>
          <Text style={[styles.title, unread && styles.unread]} numberOfLines={2}>
            {conversationTitle(item, t, format)}
          </Text>
          {unread ? (
            <View
              style={styles.badge}
              accessible
              accessibilityLabel={t('chatPage.unread', { count: item.unread_count })}
            >
              <Text style={styles.badgeText} maxFontSizeMultiplier={1.4}>{item.unread_count}</Text>
            </View>
          ) : null}
        </View>
        {item.last_message_at ? (
          <Text style={[styles.time, unread && styles.timeUnread]}>{format.dateTime(item.last_message_at)}</Text>
        ) : null}
        <View style={styles.tags}>
          <Tag label={t(`conversation.kinds.${item.kind}`)} accent={theme.accent.neutral} />
          {item.muted ? <Tag label={t('chatPage.muted')} accent={theme.accent.neutral} /> : null}
          {item.open_reports > 0 ? <Tag label={t('chatPage.reports', { count: item.open_reports })} accent={theme.accent.yellow} /> : null}
        </View>
      </ListRow>
    </View>
  );
});

export interface ChatListProps {
  /** Shown above the list's own header, e.g. the Messages tab's title and switch. */
  header?: ReactElement;
}

/**
 * MOB-019: the website's Chat list — team and plan conversations the server
 * says this person currently belongs to, with unread counts, mute and open
 * reports. Opening a team chat
 * uses `openConversation`; the server decides who may.
 */
export function ChatList({ header }: ChatListProps) {
  const { t } = useTranslation(['messages', 'common']);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { queryScope, user, can, generation, isCurrentGeneration } = useAuth();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [choosing, setChoosing] = useState(false);
  // Only a pull shows the spinner; background polls refresh silently.
  const [pulling, setPulling] = useState(false);

  const conversations = useConversations();
  const list = conversations.data ?? [];
  const teams = useQuery({
    queryKey: queryKeys.teams(queryScope),
    queryFn: () => api.listTeams(),
    enabled: Boolean(queryScope),
  });
  const startable = useMemo(
    () =>
      chatStartableTeams(teams.data ?? [], user?.profile.id, (team) =>
        can('scheduling.manage', { teamId: team.id, serviceTypeId: team.service_type_id })
        || can('teams.manage', { teamId: team.id, serviceTypeId: team.service_type_id })),
    [can, teams.data, user?.profile.id],
  );
  const startableOptions = useMemo(
    () => startable.map((team) => ({ value: team.id, label: team.name })),
    [startable],
  );

  const open = useMutation({
    mutationFn: (teamId: string) => api.openConversation({ kind: 'team', target_id: teamId }),
    onSuccess: async (conversation) => {
      if (!isCurrentGeneration(generation)) return;
      setChoosing(false);
      await queryClient.invalidateQueries({ queryKey: queryKeys.conversationsAll(queryScope) });
      router.push({ pathname: '/chat/[id]', params: { id: conversation.id } });
    },
  });

  const openConversation = useCallback(
    (id: string) => router.push({ pathname: '/chat/[id]', params: { id } }),
    [router],
  );
  const listLength = list.length;
  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<ConversationSummary>) => (
      <ChatRow item={item} isFirst={index === 0} isLast={index === listLength - 1} onOpen={openConversation} />
    ),
    [listLength, openConversation],
  );
  const contentContainerStyle = useMemo(() => [screenPadding(theme), styles.list], [styles.list, theme]);
  const handleEndReached = useCallback(() => {
    if (conversations.hasNextPage && !conversations.isFetching) void conversations.fetchNextPage();
  }, [conversations]);

  return (
    <FlatList
      {...VIRTUALIZED_LIST_PROPS}
      data={list}
      keyExtractor={keyExtractor}
      contentContainerStyle={contentContainerStyle}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          onRefresh={async () => {
            setPulling(true);
            await conversations.refetch();
            if (isCurrentGeneration(generation)) setPulling(false);
          }}
        />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          {header}
          <Text style={styles.muted}>{t('chatPage.subtitle')}</Text>
          <Card compact style={styles.entryCard}>
            <ListRow
              onPress={() => setChoosing((value) => !value)}
              showChevron
              leading={<IconWell name="plus" accent={theme.accent.blue} size={36} />}
            >
              <Text style={styles.entryTitle}>{t('mobileChat.openTeamChat')}</Text>
            </ListRow>
            {choosing ? (
              <View style={styles.choices}>
                {teams.isLoading ? (
                  <Loading />
                ) : startable.length === 0 ? (
                  <Text style={styles.muted}>{t('mobileChat.noTeams')}</Text>
                ) : (
                  <SearchableOptionPicker
                    title={t('mobileChat.openTeamChat')}
                    options={startableOptions}
                    selected={[]}
                    mode="single"
                    chooseLabel={t('mobileChat.chooseTeam')}
                    onChange={(next) => {
                      if (next[0]) open.mutate(next[0]);
                    }}
                  />
                )}
              </View>
            ) : null}
          </Card>
          <ErrorNotice error={open.error ?? conversations.error} />
          {list.length ? <SectionHeader title={t('common:nav.chat')} /> : null}
        </View>
      }
      ListEmptyComponent={
        conversations.isLoading ? (
          <Loading />
        ) : conversations.error ? null : (
          <EmptyState icon="chat" title={t('chatPage.noConversations')} />
        )
      }
      onEndReached={handleEndReached}
      onEndReachedThreshold={0.5}
      ListFooterComponent={
        conversations.hasNextPage ? (
          <Button
            title={t('chatPage.loadMore')}
            variant="quiet"
            loading={conversations.isFetchingNextPage}
            onPress={() => void conversations.fetchNextPage()}
          />
        ) : null
      }
      renderItem={renderItem}
    />
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    list: { gap: 0 },
    header: { gap: theme.space.lg, marginBottom: theme.space.md },
    entryCard: { paddingVertical: theme.space.xs },
    entryTitle: { ...theme.type.heading, color: theme.color.ink },
    choices: { paddingBottom: theme.space.md, gap: theme.space.sm },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm },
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
    row: { flexDirection: 'row', alignItems: 'center', gap: theme.space.sm },
    tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.space.xs, marginTop: theme.space.sm },
    title: { ...theme.type.heading, fontWeight: '500', color: theme.color.ink, flex: 1 },
    unread: { fontWeight: '700' },
    time: { ...theme.type.numeric, fontSize: 12.5, color: theme.color.inkFaint, marginTop: 2 },
    timeUnread: { color: theme.color.brandText, fontWeight: '600' },
    muted: { ...theme.type.bodySmall, color: theme.color.inkMuted },
    badge: {
      minWidth: 22,
      height: 22,
      paddingHorizontal: 6,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.color.brand,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeText: { ...theme.type.label, fontSize: 12, lineHeight: 16, color: theme.color.onBrand, fontWeight: '700' },
  });
