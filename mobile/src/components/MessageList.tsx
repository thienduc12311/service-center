import { memo, useCallback, useMemo, useState, type ReactElement } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View, type ListRenderItemInfo } from 'react-native';
import { router } from 'expo-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { OperationalMessageSummary } from '@service-center/shared';
import { api } from '../lib/api';
import { queryKeys } from '../lib/query-keys';
import { VIRTUALIZED_LIST_PROPS } from '../lib/list-performance';
import { MESSAGE_PAGE_SIZE, flattenMessagePages, nextMessagesCursor } from '../lib/message-paging';
import { useAuth } from '../providers/AuthProvider';
import { Button, EmptyState, ErrorNotice, IconWell, ListRow, Loading, SectionHeader, SegmentedControl, screenPadding } from './ui';
import { useFormatters } from '../i18n';
import { type Theme } from '../lib/theme';
import { useTheme, useThemedStyles } from '../lib/useTheme';

type MessageBox = 'sent' | 'received';

const keyExtractor = (message: OperationalMessageSummary): string => message.id;

interface MessageRowProps {
  item: OperationalMessageSummary;
  isFirst: boolean;
  isLast: boolean;
  onOpen: (id: string) => void;
}

const MessageRow = memo(({ item, isFirst, isLast, onOpen }: MessageRowProps) => {
  const { t } = useTranslation(['messages', 'common']);
  const format = useFormatters();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const handlePress = useCallback(() => onOpen(item.id), [item.id, onOpen]);
  const metaText = t('messagesPage.listMeta', {
    summary: item.sent_by_me && item.recipient_count !== undefined
      ? t('messagesPage.recipients', { count: item.recipient_count })
      : item.sender_name
        ? t('messagesPage.from', { name: item.sender_name })
        : t('messagesPage.fromUnknown'),
    date: format.dateTime(item.created_at),
  });
  return (
    <View style={[styles.groupRow, isFirst && styles.groupFirst, isLast && styles.groupLast]}>
      <ListRow
        divided={!isFirst}
        showChevron
        onPress={handlePress}
        leading={<IconWell name="mail" accent={item.sent_by_me ? theme.accent.neutral : theme.accent.blue} size={40} />}
      >
        <Text style={styles.subject} numberOfLines={2}>{item.subject}</Text>
        <Text style={styles.muted}>{metaText}</Text>
      </ListRow>
    </View>
  );
});

export interface MessageListProps {
  /** Shown above the list's own header, e.g. the Messages tab's title and switch. */
  header?: ReactElement;
}

/**
 * MOB-018: the website's Messages page — messages sent to me, and for
 * senders the messages they sent (administrators: everyone's), newest first.
 */
export function MessageList({ header }: MessageListProps) {
  const { t } = useTranslation(['messages', 'common']);
  const { canAnywhere, queryScope } = useAuth();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const isSender = canAnywhere('scheduling.manage') || canAnywhere('teams.manage');
  const [box, setBox] = useState<MessageBox>(isSender ? 'sent' : 'received');

  // Keyset pages on the `before` cursor: older messages load as the list nears its end.
  const messages = useInfiniteQuery({
    queryKey: queryKeys.messageList(queryScope, box),
    queryFn: ({ pageParam }) =>
      api.listMessages({ box, limit: MESSAGE_PAGE_SIZE, ...(pageParam ? { before: pageParam } : {}) }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => nextMessagesCursor(last, MESSAGE_PAGE_SIZE),
    enabled: Boolean(queryScope),
  });
  const rows = useMemo(
    () => (messages.data ? flattenMessagePages(messages.data.pages) : []),
    [messages.data],
  );
  // A failed first page shows the error alone; a failed later page keeps what loaded.
  const firstPageFailed = Boolean(messages.error && !messages.data);

  const openMessage = useCallback(
    (id: string) => router.push({ pathname: '/messages/[id]', params: { id } }),
    [],
  );
  const rowCount = rows.length;
  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<OperationalMessageSummary>) => (
      <MessageRow item={item} isFirst={index === 0} isLast={index === rowCount - 1} onOpen={openMessage} />
    ),
    [openMessage, rowCount],
  );
  const contentContainerStyle = useMemo(() => [screenPadding(theme), styles.list], [styles.list, theme]);
  const handleEndReached = useCallback(() => {
    if (messages.hasNextPage && !messages.isFetching) void messages.fetchNextPage();
  }, [messages]);

  return (
    <FlatList
      {...VIRTUALIZED_LIST_PROPS}
      data={rows}
      keyExtractor={keyExtractor}
      contentContainerStyle={contentContainerStyle}
      refreshControl={<RefreshControl refreshing={messages.isRefetching} onRefresh={() => void messages.refetch()} />}
      ListHeaderComponent={
        <View style={styles.header}>
          {header}
          <Text style={styles.muted}>{t('messagesPage.subtitle')}</Text>
          {isSender ? (
            <>
              <Button title={t('messagesPage.compose')} icon="plus" onPress={() => router.push('/messages/compose')} />
              <SegmentedControl
                options={[
                  { value: 'sent', label: t('messagesPage.tabs.sent') },
                  { value: 'received', label: t('messagesPage.tabs.received') },
                ]}
                value={box}
                onChange={setBox}
              />
            </>
          ) : null}
          {messages.error ? <ErrorNotice error={messages.error} /> : null}
          {rows.length ? (
            <SectionHeader
              title={isSender ? t(`messagesPage.tabs.${box}`) : t('common:nav.messages')}
              count={messages.hasNextPage ? undefined : rows.length}
            />
          ) : null}
        </View>
      }
      ListEmptyComponent={
        messages.isLoading ? (
          <Loading />
        ) : firstPageFailed ? null : (
          <EmptyState
            icon="mail"
            title={box === 'sent' ? t('messagesPage.empty.sentTitle') : t('messagesPage.empty.receivedTitle')}
            description={box === 'sent' ? t('messagesPage.empty.sentDescription') : undefined}
          />
        )
      }
      onEndReached={handleEndReached}
      onEndReachedThreshold={0.5}
      ListFooterComponent={
        messages.hasNextPage ? (
          <Button
            title={t('mobileMessages.loadOlder')}
            variant="quiet"
            loading={messages.isFetchingNextPage}
            onPress={() => void messages.fetchNextPage()}
          />
        ) : rows.length > MESSAGE_PAGE_SIZE ? (
          <Text style={[styles.muted, styles.end]}>{t('mobileMessages.allLoaded')}</Text>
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
    subject: { ...theme.type.heading, color: theme.color.ink, marginBottom: 2 },
    muted: { ...theme.type.bodySmall, color: theme.color.inkMuted },
    end: { textAlign: 'center', paddingVertical: theme.space.md },
  });
