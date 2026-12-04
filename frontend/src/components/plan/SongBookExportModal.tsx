import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  isSongBookAttachmentIncludable,
  selectSongBookAttachments,
  setSongBookKeysIncluded,
  songBookAttachmentKey,
  songBookAttachmentsFromManifest,
  songBookSelectableKeys,
  toggleSongBookExclusion,
  type RehearsalMaterialSource,
  type ServiceSongBookDocument,
  type ServiceSongBookSong,
  type SongBookAttachment,
  type SongBookAttachmentsByItem,
} from '@service-center/shared';
import { useRehearsalManifest } from '../../hooks/queries';
import { Button, ErrorNotice, Loading, Modal } from '../ui';

export interface SongBookExportModalProps {
  planId: string;
  book: ServiceSongBookDocument;
  /** Called with the files chosen to follow each song; the caller builds the PDF. */
  onExport: (attachments: SongBookAttachmentsByItem) => void;
  onClose: () => void;
}

interface SongAttachmentsSectionProps {
  song: ServiceSongBookSong;
  files: readonly SongBookAttachment[];
  excluded: ReadonlySet<string>;
  onToggle: (key: string) => void;
  onSetIncluded: (keys: readonly string[], included: boolean) => void;
}

const EMPTY_ATTACHMENTS: SongBookAttachmentsByItem = new Map();

/** Where a song's file hangs; only these sources reach the book (`songBookAttachments`). */
type SongFileSource = 'item' | 'song' | 'arrangement';
const SONG_FILE_SOURCES: Partial<Record<RehearsalMaterialSource, SongFileSource>> = {
  item: 'item',
  song: 'song',
  arrangement: 'arrangement',
};

const SongAttachmentsSection = ({ song, files, excluded, onToggle, onSetIncluded }: SongAttachmentsSectionProps) => {
  const { t } = useTranslation('plans');
  const keys = songBookSelectableKeys(song.itemId, files);
  const selected = keys.filter((key) => !excluded.has(key)).length;

  return (
    <li className="rounded-xl border border-app-border p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium text-slate-900 dark:text-white">
            {song.title}
            {song.key && <span className="ml-2 text-xs font-normal text-slate-500 dark:text-slate-400">{song.key}</span>}
          </p>
          {keys.length > 0 && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('songBookExport.songSelected', { selected, count: keys.length })}
            </p>
          )}
        </div>
        {keys.length > 0 && (
          <div className="flex shrink-0 gap-1">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={selected === keys.length}
              aria-label={t('songBookExport.selectAllFor', { title: song.title })}
              onClick={() => onSetIncluded(keys, true)}
            >
              {t('songBookExport.selectAll')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={selected === 0}
              aria-label={t('songBookExport.deselectAllFor', { title: song.title })}
              onClick={() => onSetIncluded(keys, false)}
            >
              {t('songBookExport.deselectAll')}
            </Button>
          </div>
        )}
      </div>

      {!song.hasChart && <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">{t('songBookExport.noChart')}</p>}

      {files.length === 0 ? (
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{t('songBookExport.noFiles')}</p>
      ) : (
        <ul className="mt-2 space-y-1">
          {files.map((file) => {
            const key = songBookAttachmentKey(song.itemId, file);
            const includable = isSongBookAttachmentIncludable(file);
            const source = SONG_FILE_SOURCES[file.material.source];
            const details = [
              t(`songBookExport.format.${file.format}`),
              file.material.filename && file.material.filename !== file.material.title ? file.material.filename : null,
              source ? t(`songBookExport.source.${source}`) : null,
            ].filter(Boolean);
            return (
              <li key={key}>
                <label className={`flex items-start gap-2 text-sm ${includable ? '' : 'text-slate-500 dark:text-slate-400'}`}>
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={includable && !excluded.has(key)}
                    disabled={!includable}
                    onChange={() => onToggle(key)}
                  />
                  <span className="min-w-0">
                    <span className="block break-words">{file.material.title}</span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">{details.join(' · ')}</span>
                    {!includable && (
                      <span className="block text-xs font-medium text-amber-700 dark:text-amber-300">
                        {t('songBookExport.unsupported')}
                      </span>
                    )}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
};

/**
 * Chooses which attached files follow each song in the service song book.
 * Every printable file starts ticked, so exporting straight away gives the
 * whole book; files the browser cannot convert are listed but cannot be ticked.
 */
export const SongBookExportModal = ({ planId, book, onExport, onClose }: SongBookExportModalProps) => {
  const { t } = useTranslation(['plans', 'common']);
  const manifest = useRehearsalManifest(planId);
  // Unticked files, so a file appears in the book unless somebody left it out.
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set());

  const attachments = useMemo(
    () => (manifest.data ? songBookAttachmentsFromManifest(manifest.data) : EMPTY_ATTACHMENTS),
    [manifest.data],
  );
  const allKeys = useMemo(
    () => book.songs.flatMap((song) => songBookSelectableKeys(song.itemId, attachments.get(song.itemId) ?? [])),
    [book.songs, attachments],
  );
  const selectedCount = allKeys.filter((key) => !excluded.has(key)).length;

  const toggle = (key: string) => setExcluded((current) => toggleSongBookExclusion(current, key));
  const setIncluded = (keys: readonly string[], included: boolean) =>
    setExcluded((current) => setSongBookKeysIncluded(current, keys, included));

  const ready = manifest.isSuccess;
  const exportBook = () => {
    if (!ready) return;
    onExport(selectSongBookAttachments(attachments, excluded));
  };

  return (
    <Modal
      open
      size="wide"
      title={t('songBookExport.title')}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="button" icon="music" disabled={!ready} onClick={exportBook}>
            {t('songBookExport.export')}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <p className="text-slate-600 dark:text-slate-300">{t('songBookExport.intro')}</p>

        {manifest.isPending ? (
          <Loading label={t('songBookExport.loading')} />
        ) : manifest.error ? (
          <ErrorNotice error={manifest.error} />
        ) : book.songs.length === 0 ? (
          <p className="text-slate-500 dark:text-slate-400">{t('songBookExport.noSongs')}</p>
        ) : (
          <>
            {allKeys.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p role="status" className="text-slate-600 dark:text-slate-300">
                  {t('songBookExport.totalSelected', { count: selectedCount })}
                </p>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={selectedCount === allKeys.length}
                    aria-label={t('songBookExport.selectAllEverywhere')}
                    onClick={() => setIncluded(allKeys, true)}
                  >
                    {t('songBookExport.selectAll')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={selectedCount === 0}
                    aria-label={t('songBookExport.deselectAllEverywhere')}
                    onClick={() => setIncluded(allKeys, false)}
                  >
                    {t('songBookExport.deselectAll')}
                  </Button>
                </div>
              </div>
            )}
            <ol className="space-y-3">
              {book.songs.map((song) => (
                <SongAttachmentsSection
                  key={song.itemId}
                  song={song}
                  files={attachments.get(song.itemId) ?? []}
                  excluded={excluded}
                  onToggle={toggle}
                  onSetIncluded={setIncluded}
                />
              ))}
            </ol>
          </>
        )}
      </div>
    </Modal>
  );
};
