import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import type {
  RehearsalManifest,
  RehearsalManifestItem,
  RehearsalMaterial,
  ServiceSongBookDocument,
  ServiceSongBookSong,
  SongBookAttachmentsByItem,
} from '@service-center/shared';
import { LanguageProvider } from '../../i18n/LanguageProvider';
import { api } from '../../lib/api';
import { SongBookExportModal } from './SongBookExportModal';

vi.mock('../../lib/api', () => ({ api: { rehearsalManifest: vi.fn() } }));
vi.mock('../../lib/supabase', () => ({ supabase: {} }));
vi.mock('../../providers/AuthProvider', () => ({ useAuth: () => ({ organizationId: 'org-1' }) }));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const song = (itemId: string, title: string, hasChart = true): ServiceSongBookSong => ({
  itemId,
  title,
  durationSeconds: 240,
  description: null,
  key: 'G',
  arrangementName: null,
  bpm: null,
  author: null,
  sequence: [],
  copyright: null,
  chordpro: '',
  formatting: {} as ServiceSongBookSong['formatting'],
  hasChart,
  unavailableMessage: null,
});

const material = (overrides: Partial<RehearsalMaterial>): RehearsalMaterial => ({
  file_id: 'file',
  version_id: 'version',
  version_number: 1,
  title: 'File',
  filename: 'file.pdf',
  kind: 'upload',
  category: 'chart',
  mime_type: 'application/pdf',
  size_bytes: 1024,
  source: 'song',
  external_url: null,
  playback: 'view',
  rights: { stream: false, download: true, offline: true },
  playback_rights: 'download',
  pinned: false,
  newer_version_available: false,
  ...overrides,
});

const manifestItem = (itemId: string, materials: RehearsalMaterial[]): RehearsalManifestItem =>
  ({ item_id: itemId, materials }) as RehearsalManifestItem;

const book: ServiceSongBookDocument = {
  locale: 'en',
  title: 'Sunday',
  dateLabel: 'Sunday, March 7, 2027',
  organizationName: 'Grace',
  location: null,
  songs: [song('i-1', 'Amazing Grace'), song('i-2', 'Holy Forever', false), song('i-3', 'Doxology')],
};

const manifest = {
  items: [
    manifestItem('i-1', [
      material({ file_id: 'lead', title: 'Lead sheet' }),
      material({ file_id: 'photo', title: 'Chord photo', filename: 'chords.png', mime_type: 'image/png', source: 'arrangement' }),
      material({ file_id: 'notes', title: 'Band notes', kind: 'document', version_id: null, mime_type: null, filename: null, source: 'item' }),
    ]),
    manifestItem('i-2', [
      material({ file_id: 'scan', title: 'Scanned chart', filename: 'scan.jpg', mime_type: 'image/jpeg' }),
      material({ file_id: 'slides', title: 'Slides', filename: 'slides.pptx', mime_type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }),
    ]),
    manifestItem('i-3', []),
  ],
} as unknown as RehearsalManifest;

const renderModal = () => {
  vi.mocked(api.rehearsalManifest).mockResolvedValue(manifest);
  const onExport = vi.fn<(attachments: SongBookAttachmentsByItem) => void>();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <LanguageProvider>
        <SongBookExportModal planId="plan-1" book={book} onExport={onExport} onClose={vi.fn()} />
      </LanguageProvider>
    </QueryClientProvider>,
  );
  return onExport;
};

const exported = (onExport: ReturnType<typeof renderModal>): Record<string, string[]> => {
  const attachments: SongBookAttachmentsByItem = onExport.mock.calls[0]?.[0] ?? new Map();
  return Object.fromEntries([...attachments].map(([itemId, files]) => [itemId, files.map((file) => file.material.file_id)]));
};

const checkbox = (name: string) => screen.getByRole('checkbox', { name: new RegExp(name) }) as HTMLInputElement;

it('lists each song with its files, every printable one ticked, PNGs and documents included', async () => {
  const user = userEvent.setup();
  const onExport = renderModal();

  expect(await screen.findByText('4 attached files will be added')).toBeTruthy();
  expect(checkbox('Lead sheet').checked).toBe(true);
  expect(checkbox('Chord photo').checked).toBe(true);
  expect(checkbox('Band notes').checked).toBe(true);
  expect(checkbox('Scanned chart').checked).toBe(true);
  expect(checkbox('Slides').disabled).toBe(true);
  expect(screen.getByText('No attached files.')).toBeTruthy();

  await user.click(screen.getByRole('button', { name: 'Export' }));
  expect(exported(onExport)).toEqual({ 'i-1': ['lead', 'photo', 'notes'], 'i-2': ['scan'] });
});

it("selects and deselects all of one song's files without touching the others", async () => {
  const user = userEvent.setup();
  const onExport = renderModal();
  await screen.findByText('4 attached files will be added');

  await user.click(screen.getByRole('button', { name: 'Deselect all files for Amazing Grace' }));
  expect(checkbox('Lead sheet').checked).toBe(false);
  expect(checkbox('Chord photo').checked).toBe(false);
  expect(checkbox('Scanned chart').checked).toBe(true);
  expect(screen.getByText('0 of 3 files')).toBeTruthy();

  await user.click(checkbox('Chord photo'));
  expect(screen.getByText('1 of 3 files')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Export' }));
  expect(exported(onExport)).toEqual({ 'i-1': ['photo'], 'i-2': ['scan'] });
});

it('selects all again after everything was deselected', async () => {
  const user = userEvent.setup();
  const onExport = renderModal();
  await screen.findByText('4 attached files will be added');

  await user.click(screen.getByRole('button', { name: 'Deselect all files for every song' }));
  expect(screen.getByText('0 attached files will be added')).toBeTruthy();
  const holyForever = screen.getByText('Holy Forever').closest('li') as HTMLElement;
  await user.click(within(holyForever).getByRole('button', { name: 'Select all files for Holy Forever' }));
  await user.click(screen.getByRole('button', { name: 'Export' }));
  expect(exported(onExport)).toEqual({ 'i-2': ['scan'] });
});
