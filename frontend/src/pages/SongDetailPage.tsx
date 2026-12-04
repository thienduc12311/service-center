import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import type { ArrangementRow, SongRow } from '@service-center/shared';
import { api } from '../lib/api';
import { useSong, useInvalidateOrg } from '../hooks/queries';
import { useAuth } from '../providers/AuthProvider';
import { Button, EmptyState, ErrorNotice, Notice, SkeletonList, useConfirmDialog } from '../components/ui';
import { SongWorkspaceHeader } from '../components/song/SongWorkspaceHeader';
import { SongArrangementSidebar } from '../components/song/SongArrangementSidebar';
import { ArrangementCurationPanel } from '../components/song/ArrangementCurationPanel';
import { SongMergePanel } from '../components/song/SongMergePanel';
import { ArrangementPanel } from '../components/song/ArrangementPanel';
import { AllArrangementsPanel } from '../components/song/AllArrangementsPanel';
import { SongSchedulePanel } from '../components/song/SongSchedulePanel';
import { SongTagsPanel } from '../components/song/SongTagsPanel';
import { SongNotesPanel } from '../components/song/SongNotesPanel';
import { FilesPanel } from '../components/files/FilesPanel';
import { SongInformationModal } from '../components/song/SongInformationModal';
import { ArrangementModal } from '../components/song/ArrangementModal';
import { ALL_ARRANGEMENTS, resolveArrangement, type SongPane } from '../components/song/types';

/** Which dialog, if any, is on top of the workspace. */
type SongDialog = 'song-information' | 'arrangement';

export const SongDetailPage = () => {
  const { t } = useTranslation(['songs', 'common']);
  const { songId } = useParams<{ songId: string }>();
  const { canAnywhere } = useAuth();
  const confirm = useConfirmDialog();
  // The song library is organization-wide; leading a team never implies it.
  const navigate = useNavigate();
  const invalidate = useInvalidateOrg();
  const song = useSong(songId);
  const canManage = canAnywhere('songs.manage') && !song.data?.merged_into_song_id;

  const [pane, setPane] = useState<SongPane>(ALL_ARRANGEMENTS);
  const [dialog, setDialog] = useState<SongDialog | null>(null);
  /** The arrangement the dialog is editing; null means it is adding one. */
  const [editingArrangement, setEditingArrangement] = useState<ArrangementRow | null>(null);

  const removeSong = useMutation({
    mutationFn: (id: string) => api.deleteSong(id),
    onSuccess: async () => {
      await invalidate();
      navigate('/songs');
    },
  });

  const removeArrangement = useMutation({
    mutationFn: (id: string) => api.deleteArrangement(id),
    onSuccess: async () => {
      await invalidate();
      setPane(ALL_ARRANGEMENTS);
    },
  });

  const archive = useMutation({
    mutationFn: (current: SongRow) => api.archiveSong(current.id, { expected_revision: current.revision, archived: !current.archived_at }),
    onSuccess: () => invalidate(),
    onError: () => { void invalidate(); },
  });
  const archiveArrangement = useMutation({
    mutationFn: (row: ArrangementRow) => api.archiveArrangement(row.id, { expected_revision: row.revision, archived: !row.archived_at }),
    onSuccess: () => invalidate(),
    onError: () => { void invalidate(); },
  });

  if (song.isLoading) return <SkeletonList rows={4} />;
  if (song.error) return <ErrorNotice error={song.error} />;
  if (!song.data) return <EmptyState icon="music" title={t('songDetail.notFound')} />;

  const detail = song.data;
  const arrangement = resolveArrangement(detail.arrangements, pane);
  // "All Arrangements" counts every service; one arrangement counts only its own.
  const scheduleArrangementId = pane.kind === 'arrangement' ? (arrangement?.id ?? null) : null;

  const openArrangementDialog = (target: ArrangementRow | null) => {
    setEditingArrangement(target);
    setDialog('arrangement');
  };

  return (
    <div>
      <SongWorkspaceHeader
        song={detail}
        paneLabel={
          pane.kind === 'all' ? t('songDetail.allArrangements') : (arrangement?.name ?? t('songDetail.allArrangements'))
        }
        canManage={canManage}
        onEditInformation={() => setDialog('song-information')}
        onAddArrangement={() => openArrangementDialog(null)}
        deleting={removeSong.isPending}
        onDelete={() => {
          if (removeSong.isPending) return;
          void confirm.ask({
            title: t('common:actions.delete'),
            message: t('songDetail.deleteSongConfirm', { title: detail.title }),
            confirmLabel: t('common:actions.delete'),
            onConfirm: () => removeSong.mutate(detail.id),
          });
        }}
      />

      <div className="mt-5 space-y-3 empty:hidden">
          {detail.merged_into_song_id && (
            <Notice tone="info">
              <a className="font-medium underline underline-offset-2" href={`/songs/${detail.merged_into_song_id}`}>{t('songDetail.mergedInto')}</a>
            </Notice>
          )}
          {detail.archived_at && <Notice tone="warning">{t('songDetail.archivedSong')}</Notice>}
          {pane.kind === 'arrangement' && arrangement?.archived_at && <Notice tone="warning">{t('songDetail.archivedArrangement')}</Notice>}
          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" disabled={archive.isPending} onClick={() => archive.mutate(detail)}>{detail.archived_at ? t('songDetail.restoreSong') : t('songDetail.archiveSong')}</Button>
              {pane.kind === 'arrangement' && arrangement && <Button size="sm" variant="secondary" disabled={archiveArrangement.isPending} onClick={() => archiveArrangement.mutate(arrangement)}>{arrangement.archived_at ? t('songDetail.restoreArrangement') : t('songDetail.archiveArrangement')}</Button>}
            </div>
          )}
          <ErrorNotice error={archive.error ?? archiveArrangement.error} />
          <ErrorNotice error={removeSong.error ?? removeArrangement.error} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
        <SongArrangementSidebar
          arrangements={detail.arrangements}
          pane={pane}
          canManage={canManage}
          onSelect={setPane}
          onAdd={() => openArrangementDialog(null)}
        />

        <div className="min-w-0 space-y-8">
          {pane.kind === 'arrangement' && arrangement ? (
            <ArrangementPanel
              song={detail}
              arrangement={arrangement}
              canManage={canManage}
              onEdit={() => openArrangementDialog(arrangement)}
              deleting={removeArrangement.isPending}
              onDelete={() => {
                if (removeArrangement.isPending) return;
                void confirm.ask({
                  title: t('common:actions.delete'),
                  message: t('songDetail.deleteArrangementConfirm', { name: arrangement.name }),
                  confirmLabel: t('common:actions.delete'),
                  onConfirm: () => removeArrangement.mutate(arrangement.id),
                });
              }}
            />
          ) : (
            <AllArrangementsPanel
              song={detail}
              canManage={canManage}
              onSelect={(arrangementId) => setPane({ kind: 'arrangement', arrangementId })}
              onAdd={() => openArrangementDialog(null)}
            />
          )}

          {pane.kind === 'arrangement' && arrangement && (
            <FilesPanel
              owner={{ kind: 'arrangement', id: arrangement.id }}
              title={t('songDetail.arrangementFiles', { name: arrangement.name })}
              description={t('songDetail.arrangementFilesDescription')}
            />
          )}
          {pane.kind === 'arrangement' && arrangement && <ArrangementCurationPanel arrangement={arrangement} canManage={canManage && !detail.archived_at && !arrangement.archived_at} onDuplicated={(id) => setPane({ kind: 'arrangement', arrangementId: id })} />}
          {canManage && !detail.archived_at && <SongMergePanel song={detail} />}
          <FilesPanel
            owner={{ kind: 'song', id: detail.id }}
            title={t('songDetail.songFiles')}
            description={t('songDetail.songFilesDescription')}
          />

          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            <SongSchedulePanel songId={detail.id} arrangementId={scheduleArrangementId} />
            <SongTagsPanel song={detail} canManage={canManage} />
            <SongNotesPanel song={detail} canManage={canManage} />
          </div>
        </div>
      </div>

      <SongInformationModal
        open={dialog === 'song-information'}
        song={detail}
        onClose={() => setDialog(null)}
      />

      <ArrangementModal
        open={dialog === 'arrangement'}
        song={detail}
        arrangement={editingArrangement}
        onClose={() => setDialog(null)}
        onSaved={(saved) => setPane({ kind: 'arrangement', arrangementId: saved.id })}
      />
      {confirm.dialog}
    </div>
  );
};
