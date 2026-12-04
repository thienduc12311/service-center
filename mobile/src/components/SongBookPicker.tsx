import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  isSongBookAttachmentIncludable,
  selectSongBookAttachments,
  setSongBookKeysIncluded,
  songBookAttachmentKey,
  songBookSelectableKeys,
  toggleSongBookExclusion,
  type RehearsalMaterialSource,
  type ServiceSongBookDocument,
  type ServiceSongBookSong,
  type SongBookAttachment,
  type SongBookAttachmentsByItem,
} from '@service-center/shared';
import { isPrintDismissal, type ChartPdfAction } from '../lib/chart-editing';
import type { SongBookPdfState } from '../lib/song-book';
import { printSongBookPdf, shareSongBookPdf } from '../lib/song-book-pdf';
import type { Theme } from '../lib/theme';
import { useTheme, useThemedStyles } from '../lib/useTheme';
import { Icon } from './icons';
import { PressableScale } from './motion';
import { Button, Card, screenPadding } from './ui';

export interface SongBookPickerProps {
  book: ServiceSongBookDocument;
  /** Every printable file attached to each song, from the rehearsal manifest. */
  attachments: SongBookAttachmentsByItem;
}

interface FileCheckRowProps {
  file: SongBookAttachment;
  checked: boolean;
  onPress: () => void;
}

interface SongFilesCardProps {
  song: ServiceSongBookSong;
  files: readonly SongBookAttachment[];
  excluded: ReadonlySet<string>;
  onToggle: (key: string) => void;
  onSetIncluded: (keys: readonly string[], included: boolean) => void;
}

/** Where a song's file hangs; only these sources reach the book (`songBookAttachments`). */
type SongFileSource = 'item' | 'song' | 'arrangement';
const SONG_FILE_SOURCES: Partial<Record<RehearsalMaterialSource, SongFileSource>> = {
  item: 'item',
  song: 'song',
  arrangement: 'arrangement',
};

/** A 44 pt checkbox row for one attached file; a file the phone cannot print is shown but cannot be ticked. */
const FileCheckRow = ({ file, checked, onPress }: FileCheckRowProps) => {
  const { t } = useTranslation('plans');
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const includable = isSongBookAttachmentIncludable(file);
  const source = SONG_FILE_SOURCES[file.material.source];
  const details = [
    t(`songBookExport.format.${file.format}`),
    file.material.filename && file.material.filename !== file.material.title ? file.material.filename : null,
    source ? t(`songBookExport.source.${source}`) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <PressableScale
      accessibilityRole="checkbox"
      accessibilityLabel={includable ? file.material.title : `${file.material.title}, ${t('songBookExport.unsupported')}`}
      accessibilityState={{ checked: includable && checked }}
      disabled={!includable}
      onPress={onPress}
      style={[styles.checkRow, !includable && styles.disabled]}
    >
      <View style={[styles.box, includable && checked && styles.boxOn]}>
        {includable && checked ? <Icon name="check" size={14} color={theme.color.onBrand} /> : null}
      </View>
      <View style={styles.flex}>
        <Text style={styles.body}>{file.material.title}</Text>
        <Text style={styles.muted}>
          {details}
          {includable ? '' : ` — ${t('songBookExport.unsupported')}`}
        </Text>
      </View>
    </PressableScale>
  );
};

const SongFilesCard = ({ song, files, excluded, onToggle, onSetIncluded }: SongFilesCardProps) => {
  const { t } = useTranslation('plans');
  const styles = useThemedStyles(makeStyles);
  const keys = songBookSelectableKeys(song.itemId, files);
  const selected = keys.filter((key) => !excluded.has(key)).length;

  return (
    <Card compact>
      <View style={styles.songHeader}>
        <Text style={styles.heading}>
          {song.title}
          {song.key ? <Text style={styles.muted}>{`  ${song.key}`}</Text> : null}
        </Text>
        {keys.length > 0 ? (
          <Text style={styles.muted}>{t('songBookExport.songSelected', { selected, count: keys.length })}</Text>
        ) : null}
      </View>
      {!song.hasChart ? <Text style={styles.warning}>{t('songBookExport.noChart')}</Text> : null}
      {keys.length > 0 ? (
        <View style={styles.row}>
          <Button
            title={t('songBookExport.selectAll')}
            accessibilityLabel={t('songBookExport.selectAllFor', { title: song.title })}
            variant="secondary"
            style={styles.flex}
            disabled={selected === keys.length}
            onPress={() => onSetIncluded(keys, true)}
          />
          <Button
            title={t('songBookExport.deselectAll')}
            accessibilityLabel={t('songBookExport.deselectAllFor', { title: song.title })}
            variant="secondary"
            style={styles.flex}
            disabled={selected === 0}
            onPress={() => onSetIncluded(keys, false)}
          />
        </View>
      ) : null}
      {files.length === 0 ? (
        <Text style={styles.muted}>{t('songBookExport.noFiles')}</Text>
      ) : (
        files.map((file) => {
          const key = songBookAttachmentKey(song.itemId, file);
          return <FileCheckRow key={key} file={file} checked={!excluded.has(key)} onPress={() => onToggle(key)} />;
        })
      )}
    </Card>
  );
};

/**
 * The phone's "Export song book": choose which attached files follow each
 * song, then share the book's PDF or open the OS print preview. Every
 * printable file starts ticked, so sharing straight away gives the whole book.
 */
export const SongBookPicker = ({ book, attachments }: SongBookPickerProps) => {
  const { t } = useTranslation(['plans', 'common']);
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  // Unticked files, so a file appears in the book unless somebody left it out.
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set());
  const [state, setState] = useState<SongBookPdfState>({ status: 'idle' });
  const busy = state.status === 'preparing';

  const allKeys = useMemo(
    () => book.songs.flatMap((song) => songBookSelectableKeys(song.itemId, attachments.get(song.itemId) ?? [])),
    [book.songs, attachments],
  );
  const selectedCount = allKeys.filter((key) => !excluded.has(key)).length;
  const toggle = (key: string) => setExcluded((current) => toggleSongBookExclusion(current, key));
  const setIncluded = (keys: readonly string[], included: boolean) =>
    setExcluded((current) => setSongBookKeysIncluded(current, keys, included));

  const run = async (action: ChartPdfAction) => {
    if (busy) return;
    setState({ status: 'preparing', action });
    const input = { book, attachments: selectSongBookAttachments(attachments, excluded) };
    try {
      const pdf = action === 'share' ? await shareSongBookPdf(input, t('mobileSongBook.shareTitle')) : await printSongBookPdf(input);
      setState({ status: 'done', action, pages: pdf.pages, skipped: pdf.skipped });
    } catch (error) {
      if (action === 'print' && isPrintDismissal(error)) setState({ status: 'idle' });
      else setState({ status: 'failed', action, error });
    }
  };

  const status =
    state.status === 'preparing'
      ? t('mobileSongBook.preparing')
      : state.status === 'failed'
        ? t('mobileSongBook.failed')
        : state.status === 'done'
          ? t('mobileSongBook.done', { count: state.pages })
          : null;
  const skipped = state.status === 'done' ? state.skipped : [];

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={screenPadding(theme)}>
        <Text style={styles.body}>{t('songBookExport.intro')}</Text>
        {book.songs.length === 0 ? (
          <Text style={styles.muted}>{t('songBookExport.noSongs')}</Text>
        ) : (
          <>
            {allKeys.length > 0 ? (
              <View style={styles.section}>
                <Text accessibilityLiveRegion="polite" style={styles.body}>
                  {t('songBookExport.totalSelected', { count: selectedCount })}
                </Text>
                <View style={styles.row}>
                  <Button
                    title={t('songBookExport.selectAll')}
                    accessibilityLabel={t('songBookExport.selectAllEverywhere')}
                    variant="secondary"
                    style={styles.flex}
                    disabled={selectedCount === allKeys.length}
                    onPress={() => setIncluded(allKeys, true)}
                  />
                  <Button
                    title={t('songBookExport.deselectAll')}
                    accessibilityLabel={t('songBookExport.deselectAllEverywhere')}
                    variant="secondary"
                    style={styles.flex}
                    disabled={selectedCount === 0}
                    onPress={() => setIncluded(allKeys, false)}
                  />
                </View>
              </View>
            ) : null}
            {book.songs.map((song) => (
              <SongFilesCard
                key={song.itemId}
                song={song}
                files={attachments.get(song.itemId) ?? []}
                excluded={excluded}
                onToggle={toggle}
                onSetIncluded={setIncluded}
              />
            ))}
          </>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.row}>
          <Button
            title={t('mobileSongBook.share')}
            icon="upload"
            style={styles.flex}
            disabled={busy && state.action !== 'share'}
            loading={busy && state.action === 'share'}
            onPress={() => void run('share')}
          />
          <Button
            title={t('mobileSongBook.print')}
            icon="document"
            variant="secondary"
            style={styles.flex}
            disabled={busy && state.action !== 'print'}
            loading={busy && state.action === 'print'}
            onPress={() => void run('print')}
          />
        </View>
        {status ? (
          <Text
            accessibilityLiveRegion="polite"
            accessibilityRole={state.status === 'failed' ? 'alert' : undefined}
            style={state.status === 'failed' ? styles.error : styles.muted}
          >
            {status}
          </Text>
        ) : null}
        {skipped.length > 0 ? (
          <Text accessibilityRole="alert" style={styles.warning}>
            {t('planDetail.songBookSkippedFiles', {
              count: skipped.length,
              files: skipped.map((file) => t('planDetail.songBookSkippedFile', { fileTitle: file.fileTitle, songTitle: file.songTitle })).join('; '),
            })}
          </Text>
        ) : null}
      </View>
    </View>
  );
};

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    flex: { flex: 1 },
    section: { gap: theme.space.sm },
    row: { flexDirection: 'row', gap: theme.space.sm },
    songHeader: { gap: theme.space.xs },
    heading: { ...theme.type.heading, color: theme.color.ink },
    body: { ...theme.type.body, color: theme.color.ink },
    muted: { ...theme.type.bodySmall, color: theme.color.inkMuted },
    warning: { ...theme.type.bodySmall, color: theme.accent.yellow.fg },
    error: { ...theme.type.bodySmall, color: theme.accent.red.fg },
    footer: {
      gap: theme.space.sm,
      paddingHorizontal: theme.space.lg,
      paddingVertical: theme.space.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.color.border,
    },
    checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space.md, minHeight: 44, paddingVertical: theme.space.sm },
    disabled: { opacity: 0.6 },
    box: {
      width: 22,
      height: 22,
      marginTop: 1,
      borderRadius: theme.radius.sm,
      borderWidth: 1.5,
      borderColor: theme.color.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    boxOn: { backgroundColor: theme.color.brand, borderColor: theme.color.brand },
  });
