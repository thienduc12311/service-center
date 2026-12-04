import { describe, expect, it } from 'vitest';
import type { PlanDetail, PlanItemDetail } from '../types/domain.js';
import type { RehearsalMaterial } from '../types/rehearsal.js';
import { chartDocumentMarkup } from './chart-html.js';
import {
  renderServiceSongBookCoverHtml,
  serviceSongBookChartDocument,
  serviceSongBookDocumentFromPlan,
  serviceSongBookTitle,
  selectSongBookAttachments,
  setSongBookKeysIncluded,
  songBookImagePlacement,
  songBookLabelPlacement,
  songBookPageLabel,
  SONG_BOOK_LABEL,
  songBookAttachmentKey,
  songBookSelectableKeys,
  songBookAttachments,
  songBookAttachmentsFromManifest,
  toggleSongBookExclusion,
  type ServiceSongBookDocument,
} from './service-song-book.js';

const songItem = (overrides: Partial<PlanItemDetail> = {}): PlanItemDetail => ({
  id: 'item-1',
  plan_id: 'plan-1',
  item_type: 'song',
  title: 'Amazing Grace',
  song_id: 'song-1',
  arrangement_id: 'arrangement-1',
  key_override: 'D',
  length_seconds: 305,
  description: null,
  sort_order: 0,
  created_at: '2026-08-01T12:00:00.000Z',
  updated_at: '2026-08-01T12:00:00.000Z',
  song: {
    id: 'song-1',
    title: 'Amazing Grace',
    author: 'John Newton',
    copyright: 'Public domain',
    default_key: 'C',
    default_bpm: 72,
  },
  arrangement: {
    id: 'arrangement-1',
    song_id: 'song-1',
    name: 'Default Arrangement',
    song_key: 'C',
    bpm: 76,
    sequence: ['Intro', 'V1', 'C1'],
    chord_chart: '[C]Amazing [F]grace',
    chart_columns: 1,
    chart_font: null,
    chart_font_size: null,
    chart_chord_color: null,
    is_default: true,
    length_seconds: null,
  },
  sequence_override: null,
  leader_person_id: null,
  leader_position_id: null,
  service_segment: 'service',
  ...overrides,
});

const plan = (items: PlanItemDetail[]): PlanDetail => ({
  id: 'plan-1',
  organization_id: 'org-1',
  service_type_id: 'service-type-1',
  title: 'Sunday Service',
  service_date: '2026-08-16T14:00:00.000Z',
  location: 'Main Auditorium',
  status: 'published',
  notes: null,
  created_by: 'user-1',
  created_at: '2026-08-01T12:00:00.000Z',
  updated_at: '2026-08-01T12:00:00.000Z',
  service_type: { id: 'service-type-1', name: 'Sunday Service', recurrence: 'weekly' },
  times: [],
  counts: {
    items: items.length,
    songs: items.filter((item) => item.item_type === 'song').length,
    confirmed: 0,
    unconfirmed: 0,
    declined: 0,
    prepared: 0,
  },
  items,
  assignments: [],
  position_needs: [],
  total_length_seconds: items.reduce((sum, item) => sum + item.length_seconds, 0),
});

describe('serviceSongBookDocumentFromPlan', () => {
  it('keeps scheduled songs in order and transposes charts to their plan keys', () => {
    const header = songItem({
      id: 'header-1',
      item_type: 'header',
      title: 'Worship set',
      song_id: null,
      arrangement_id: null,
      song: null,
      arrangement: null,
    });
    const document = serviceSongBookDocumentFromPlan({
      plan: plan([header, songItem()]),
      organizationName: 'Grace Church',
      timeZone: 'UTC',
    });

    expect(document.songs).toHaveLength(1);
    expect(document.songs[0]).toMatchObject({
      title: 'Amazing Grace',
      key: 'D',
      arrangementName: 'Default Arrangement',
      bpm: 76,
      sequence: ['Intro', 'V1', 'C1'],
      hasChart: true,
    });
    expect(document.songs[0]?.chordpro).toBe('[D]Amazing [G]grace');
  });

  it('retains songs without charts so the export can explain what is missing', () => {
    const document = serviceSongBookDocumentFromPlan({
      plan: plan([songItem({ arrangement: null, arrangement_id: null })]),
      organizationName: 'Grace Church',
      timeZone: 'UTC',
    });

    expect(document.songs[0]).toMatchObject({
      title: 'Amazing Grace',
      key: 'D',
      hasChart: false,
      chordpro: '',
    });
  });
});

describe('serviceSongBookDocumentFromPlan — F11 effective chart context', () => {
  const inC = {
    id: 'arrangement-c',
    song_id: 'song-1',
    name: 'Acoustic in C',
    song_key: 'C',
    bpm: 70,
    sequence: ['V1', 'C'],
    chord_chart: '[C]Amazing [G]grace',
    chart_columns: 1 as const,
    chart_font: null,
    chart_font_size: null,
    chart_chord_color: null,
    is_default: false,
    length_seconds: null,
  };

  it('prints a non-default C arrangement in the plan key D, chords and label agreeing, once', () => {
    const book = serviceSongBookDocumentFromPlan({
      plan: plan([songItem({ arrangement_id: 'arrangement-c', arrangement: inC, key_override: 'D' })]),
      organizationName: 'Grace Church',
      timeZone: 'UTC',
    });
    expect(book.songs[0]).toMatchObject({ key: 'D', arrangementName: 'Acoustic in C', hasChart: true });
    expect(book.songs[0]?.chordpro).toBe('[D]Amazing [A]grace');
  });

  it('uses the item sequence override and leaves the arrangement sequence alone', () => {
    const item = songItem({ sequence_override: ['C', 'V1', 'C'] });
    const book = serviceSongBookDocumentFromPlan({ plan: plan([item]), organizationName: 'x', timeZone: 'UTC' });
    expect(book.songs[0]?.sequence).toEqual(['C', 'V1', 'C']);
    expect(item.arrangement?.sequence).toEqual(['Intro', 'V1', 'C1']);
  });

  it('plays the inherited default arrangement when the item chose none', () => {
    const book = serviceSongBookDocumentFromPlan({
      plan: plan([songItem({ arrangement_id: null, arrangement: null, key_override: 'E', default_arrangement: { ...inC, is_default: true } })]),
      organizationName: 'x',
      timeZone: 'UTC',
    });
    expect(book.songs[0]).toMatchObject({ key: 'E', arrangementName: 'Acoustic in C', hasChart: true });
    expect(book.songs[0]?.chordpro).toBe('[E]Amazing [B]grace');
  });

  it('explains an arrangement of a different song instead of printing it', () => {
    const book = serviceSongBookDocumentFromPlan({
      plan: plan([songItem({ arrangement: { ...inC, id: 'arrangement-1', song_id: 'song-2' } })]),
      organizationName: 'x',
      timeZone: 'UTC',
    });
    expect(book.songs[0]).toMatchObject({ hasChart: false, chordpro: '' });
    expect(book.songs[0]?.unavailableMessage).toMatch(/no longer available/);
  });

  it('refuses to put a transposed label over untransposed chords when the written key is unknown', () => {
    const book = serviceSongBookDocumentFromPlan({
      plan: plan([songItem({ arrangement: { ...inC, id: 'arrangement-1', song_key: null }, song: { ...songItem().song!, default_key: null } })]),
      organizationName: 'x',
      timeZone: 'UTC',
    });
    expect(book.songs[0]).toMatchObject({ hasChart: false, chordpro: '' });
    expect(book.songs[0]?.unavailableMessage).toMatch(/cannot be shown in D/);
    expect(serviceSongBookChartDocument(book.songs[0]!, 'en').chordpro).toMatch(/^\{comment: .*cannot be shown in D\.\}$/);
  });
});

const document = (): ServiceSongBookDocument => ({
  locale: 'en',
  title: 'Sunday <Service>',
  dateLabel: 'August 16, 2026',
  organizationName: 'Grace Church',
  location: 'Main Auditorium',
  songs: serviceSongBookDocumentFromPlan({
    plan: plan([songItem()]),
    organizationName: 'Grace Church',
    timeZone: 'UTC',
  }).songs,
});

describe('renderServiceSongBookCoverHtml', () => {
  it('renders a self-contained landscape cover of measurable pages', () => {
    const html = renderServiceSongBookCoverHtml(document());

    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('@page { size: 11in 8.5in; margin: 0; }');
    expect(html).toContain('class="page cover-page"');
    expect(html).toContain('<h1>Sunday &lt;Service&gt;</h1>');
    expect(html).toContain('<h2>August 16, 2026</h2>');
    expect(html).toContain('<p>Grace Church | Main Auditorium</p>');
    expect(html).toContain('class="key-badge">D</span>');
    expect(html).toContain('Default Arrangement at 76bpm');
    expect(html).toContain('Intro, V1, C1');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('<link');
    expect(html).not.toContain('src=');
  });

  it('continues long service orders on additional landscape pages', () => {
    const long = document();
    long.songs = Array.from({ length: 8 }, (_, index) => ({
      ...long.songs[0]!,
      title: `Song ${index + 1}`,
    }));

    const html = renderServiceSongBookCoverHtml(long);
    expect(html.match(/class="page cover-page"/g)).toHaveLength(2);
    expect(html).toContain('Song order continued');
  });

  it('names the book after the plan', () => {
    expect(serviceSongBookTitle(document())).toBe('Sunday <Service> - Song Book');
  });
});

describe('serviceSongBookChartDocument', () => {
  it('is the chart the song page downloads, in the service key', () => {
    const song = document().songs[0]!;
    expect(serviceSongBookChartDocument(song, 'en')).toEqual({
      title: 'Amazing Grace',
      key: 'D',
      arrangementName: 'Default Arrangement',
      author: 'John Newton',
      sequence: ['Intro', 'V1', 'C1'],
      copyright: 'Public domain',
      chordpro: '[D]Amazing [G]grace',
      formatting: song.formatting,
      locale: 'en',
    });
  });

  it('prints a visible missing-chart page rather than silently dropping a song', () => {
    const song = { ...document().songs[0]!, chordpro: '', hasChart: false, unavailableMessage: null };
    const chart = serviceSongBookChartDocument(song, 'en');

    expect(chartDocumentMarkup(chart).header).toContain('Amazing Grace [D]');
    expect(chartDocumentMarkup(chart).body).toContain('No chord chart has been added for this song.');
  });

  it('keeps a reason from being read as further ChordPro', () => {
    const song = { ...document().songs[0]!, hasChart: false, unavailableMessage: 'Gone}\n{title: X' };
    expect(serviceSongBookChartDocument(song, 'en').chordpro).toBe('{comment: Gone title: X}');
  });
});

describe('songBookAttachments', () => {
  const material = (overrides: Partial<RehearsalMaterial> = {}): RehearsalMaterial => ({
    file_id: 'file-1',
    version_id: 'version-1',
    version_number: 1,
    title: 'Lead sheet',
    filename: 'lead-sheet.pdf',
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
  const formats = (materials: RehearsalMaterial[]) =>
    songBookAttachments({ materials }).map(({ material: { file_id }, format }) => [file_id, format]);

  it('keeps the printable files on the item, its song and its arrangement, each once, in order', () => {
    expect(
      formats([
        material({ file_id: 'item-pdf', source: 'item' }),
        material({ file_id: 'arrangement-png', source: 'arrangement', mime_type: 'image/png', filename: 'chart.png' }),
        material({ file_id: 'item-pdf', source: 'song' }),
        material({ file_id: 'no-type', mime_type: null, filename: 'Chart.JPG' }),
        material({ file_id: 'lyrics', mime_type: 'text/plain', filename: 'lyrics.txt' }),
        material({ file_id: 'notes', kind: 'document', version_id: null, mime_type: null, filename: null }),
        material({ file_id: 'word', mime_type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', filename: 'x.docx' }),
        material({ file_id: 'slides', mime_type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', filename: 'x.pptx' }),
      ]),
    ).toEqual([
      ['item-pdf', 'pdf'],
      ['arrangement-png', 'image'],
      ['no-type', 'image'],
      ['lyrics', 'text'],
      ['notes', 'document'],
      ['word', 'docx'],
      ['slides', 'unsupported'],
    ]);
  });

  it('leaves out plan-wide files, audio, video, links and unfinished uploads', () => {
    expect(
      formats([
        material({ file_id: 'plan-pdf', source: 'plan' }),
        material({ file_id: 'audio', mime_type: 'audio/mpeg', filename: 'song.mp3' }),
        material({ file_id: 'video', mime_type: 'video/mp4', filename: 'song.mp4' }),
        material({ file_id: 'link', kind: 'link', version_id: null, mime_type: null, filename: null }),
        material({ file_id: 'pending', version_id: null }),
      ]),
    ).toEqual([]);
  });

  describe('choosing which files go in', () => {
    const attachments = songBookAttachmentsFromManifest({
      items: [
        { item_id: 'opener', materials: [material({ file_id: 'lead' }), material({ file_id: 'photo', mime_type: 'image/png', filename: 'chart.png' })] },
        { item_id: 'closer', materials: [material({ file_id: 'lead' }), material({ file_id: 'slides', mime_type: 'application/vnd.ms-powerpoint', filename: 'x.ppt' })] },
      ] as Parameters<typeof songBookAttachmentsFromManifest>[0]['items'],
    });
    const chosen = (excluded: string[]) =>
      [...selectSongBookAttachments(attachments, new Set(excluded))].map(([itemId, files]) => [itemId, files.map((file) => file.material.file_id)]);

    it('keeps every printable file when nothing was unticked, and never an unconvertible one', () => {
      expect(chosen([])).toEqual([
        ['opener', ['lead', 'photo']],
        ['closer', ['lead']],
      ]);
    });

    it('drops an unticked file from that song only, and a song with nothing left', () => {
      const [lead] = attachments.get('opener') ?? [];
      expect(lead && songBookAttachmentKey('opener', lead)).toBe('opener:lead');
      expect(chosen(['opener:lead'])).toEqual([
        ['opener', ['photo']],
        ['closer', ['lead']],
      ]);
      expect(chosen(['closer:lead'])).toEqual([['opener', ['lead', 'photo']]]);
    });

    it("selects and deselects one song's files without touching another song's choices", () => {
      const opener = songBookSelectableKeys('opener', attachments.get('opener') ?? []);
      const closer = songBookSelectableKeys('closer', attachments.get('closer') ?? []);
      expect(opener).toEqual(['opener:lead', 'opener:photo']);
      expect(closer).toEqual(['closer:lead']);

      const noneForOpener = setSongBookKeysIncluded(new Set(['closer:lead']), opener, false);
      expect([...noneForOpener].sort()).toEqual(['closer:lead', 'opener:lead', 'opener:photo']);
      expect([...setSongBookKeysIncluded(noneForOpener, opener, true)]).toEqual(['closer:lead']);
      expect([...toggleSongBookExclusion(noneForOpener, 'opener:photo')].sort()).toEqual(['closer:lead', 'opener:lead']);
    });
  });
});

describe('songBookImagePlacement', () => {
  it('puts a tall image on a portrait letter page, scaled into the margins and centred', () => {
    const placed = songBookImagePlacement(1000, 2000);
    expect([placed.pageWidth, placed.pageHeight]).toEqual([612, 792]);
    expect(placed.height).toBeCloseTo(792 - 72);
    expect(placed.x).toBeCloseTo((612 - placed.width) / 2);
  });

  it('turns the page for a wide image and never enlarges a small one', () => {
    const wide = songBookImagePlacement(3000, 1000);
    expect([wide.pageWidth, wide.pageHeight]).toEqual([792, 612]);
    expect(songBookImagePlacement(100, 50)).toMatchObject({ width: 100, height: 50, x: 346, y: 281 });
  });
});

describe('serviceSongBookDocumentFromPlan — service date', () => {
  // 7:30 PM on Tuesday, December 8 in Los Angeles is already Wednesday in UTC.
  const evening = { ...plan([songItem()]), service_date: '2026-12-09T03:30:00Z' };

  it("dates the cover by the organization's own day, not the UTC day", () => {
    expect(
      serviceSongBookDocumentFromPlan({ plan: evening, organizationName: 'x', timeZone: 'America/Los_Angeles' }).dateLabel,
    ).toBe('December 8, 2026');
    expect(serviceSongBookDocumentFromPlan({ plan: evening, organizationName: 'x', timeZone: 'Asia/Ho_Chi_Minh' }).dateLabel).toBe(
      'December 9, 2026',
    );
  });
});

describe('songBookLabelPlacement', () => {
  /** Where a point of the page's own space appears once a reader applies `/Rotate` (origin bottom-left). */
  const shown = (turn: number, w: number, h: number, px: number, py: number): [number, number] => {
    if (turn === 90) return [py, w - px];
    if (turn === 180) return [w - px, h - py];
    if (turn === 270) return [h - py, px];
    return [px, py];
  };
  const radians = (degrees: number) => (degrees * Math.PI) / 180;

  it.each([0, 90, 180, 270])('puts an upright strip at the shown top-left of a page stored at /Rotate %i', (rotation) => {
    const [w, h, cropX, cropY] = [612, 792, 10, 20];
    const placed = songBookLabelPlacement({ cropX, cropY, cropWidth: w, cropHeight: h, rotation });
    const shownHeight = rotation % 180 === 0 ? h : w;
    const inset = SONG_BOOK_LABEL.insetPt;

    // The strip's corner lands inset from the shown top-left...
    const [u, v] = shown(rotation, w, h, placed.x - cropX, placed.y - cropY);
    expect(u).toBeCloseTo(inset);
    expect(v).toBeCloseTo(shownHeight - inset - placed.height);
    // ...and its text runs left to right, its top facing up.
    const along = shown(rotation, w, h, Math.cos(radians(placed.rotate)), Math.sin(radians(placed.rotate)));
    const origin = shown(rotation, w, h, 0, 0);
    expect(along[0] - origin[0]).toBeCloseTo(1);
    expect(along[1] - origin[1]).toBeCloseTo(0);
  });

  it('shrinks the strip on a page narrower than it, and keeps it whole on a wide one', () => {
    expect(songBookLabelPlacement({ cropX: 0, cropY: 0, cropWidth: 248, cropHeight: 400, rotation: 0 }).width).toBeCloseTo(220);
    expect(songBookLabelPlacement({ cropX: 0, cropY: 0, cropWidth: 792, cropHeight: 612, rotation: 0 }).width).toBe(SONG_BOOK_LABEL.widthPt);
  });

  it('names the song and the file', () => {
    expect(songBookPageLabel('Amazing Grace', 'Lead sheet')).toBe('Amazing Grace — Lead sheet');
  });

  it('shortens a long song title so the file title still shows', () => {
    const label = songBookPageLabel(`Chúa Là Tình Yêu ${'Đời Đời '.repeat(10)}`, 'Bản nhạc');
    expect(label.endsWith('… — Bản nhạc')).toBe(true);
    expect(Array.from(label.split(' — ')[0]!)).toHaveLength(40);
  });
});
