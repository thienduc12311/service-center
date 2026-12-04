/**
 * A service song book: a landscape service-order cover followed by each
 * scheduled song exactly as the song's own "Download PDF" makes it, and then
 * the files attached to that song (PDFs, images and documents).
 *
 * This module holds the pure parts: what goes in the book, the cover as a
 * self-contained HTML document (text escaped, no script, a CSP that refuses
 * everything but inline styles), and which attached files can go in it. The app
 * measures the cover and charts into PDF pages and merges in the files.
 */

import type { PlanDetail } from '../types/domain.js';
import type {
  RehearsalManifest,
  RehearsalManifestItem,
  RehearsalMaterial,
  RehearsalMaterialSource,
} from '../types/rehearsal.js';
import type { ChartDocument, ChartFormatting } from './chart-html.js';
import { CHART_PAGE, chartFormattingFromRow, escapeHtml } from './chart-html.js';
import { renderChartContext, resolvePlanItemChartContext } from './chart-context.js';
import { formatDuration } from './dates.js';
import { translatorFor, type FixedTranslator } from '../i18n/engine.js';
import { formatInstantDate } from '../i18n/format.js';
import type { SupportedLocale } from '../i18n/locales.js';

type SongsTranslator = FixedTranslator<'songs'>;

const SONGS_PER_COVER_PAGE = 7;

export interface ServiceSongBookSong {
  /** The plan item this song is scheduled as; joins it to the item's files. */
  itemId: string;
  title: string;
  durationSeconds: number;
  description: string | null;
  key: string | null;
  arrangementName: string | null;
  bpm: number | null;
  author: string | null;
  sequence: readonly string[];
  copyright: string | null;
  chordpro: string;
  formatting: ChartFormatting;
  hasChart: boolean;
  /** Why a chart that exists cannot be printed correctly; null otherwise. */
  unavailableMessage: string | null;
}

export interface ServiceSongBookDocument {
  /** Language of application-owned labels; songs and charts stay as authored. */
  locale: SupportedLocale;
  title: string;
  dateLabel: string;
  organizationName: string;
  location: string | null;
  songs: readonly ServiceSongBookSong[];
}

export interface ServiceSongBookDocumentInput {
  plan: PlanDetail;
  organizationName: string;
  /**
   * The organization's IANA zone. `service_date` is an instant, so the day on
   * the cover is the day the service happens there, not the UTC day.
   */
  timeZone: string;
  /** Defaults to English. */
  locale?: SupportedLocale;
}

/** Resolves the scheduled key and selected arrangement for every song item. */
export const serviceSongBookDocumentFromPlan = ({
  plan,
  organizationName,
  timeZone,
  locale = 'en',
}: ServiceSongBookDocumentInput): ServiceSongBookDocument => {
  const t = translatorFor(locale, 'songs');
  return {
  locale,
  title: plan.title,
  // The service's own day, in the organization's zone (an evening service
  // west of UTC is already the next day in UTC).
  dateLabel: formatInstantDate(plan.service_date, locale, 'longDate', { timeZone }),
  organizationName,
  location: plan.location,
  songs: plan.items.flatMap((item): ServiceSongBookSong[] => {
    if (item.item_type !== 'song' || !item.song) return [];

    // The same resolver as rehearsal and mobile: the item's arrangement (or
    // the default it inherits), its service key and its own sequence.
    const context = resolvePlanItemChartContext(item);
    const ready = context.status === 'ready' ? context : null;
    const arrangement = ready?.arrangement ?? null;
    const rendered = ready ? renderChartContext(ready) : null;
    const unavailableMessage =
      context.status === 'unavailable'
        ? t('songBook.arrangementUnavailable')
        : rendered?.status === 'unavailable' && rendered.reason === 'key_unknown'
          ? ready?.displayKey
            ? t('songBook.keyUnknown', { key: ready.displayKey })
            : t('songBook.keyUnknownNoKey')
          : null;

    return [
      {
        itemId: item.id,
        title: item.title || item.song.title,
        durationSeconds: item.length_seconds,
        description: item.description,
        key: rendered?.status === 'ready' ? (rendered.key ?? ready?.displayKey ?? null) : (ready?.displayKey ?? item.key_override),
        arrangementName: arrangement?.name ?? null,
        bpm: arrangement?.bpm ?? item.song.default_bpm,
        author: item.song.author,
        sequence: ready?.sequence ?? [],
        copyright: item.song.copyright,
        chordpro: rendered?.status === 'ready' ? rendered.chordpro : '',
        formatting: chartFormattingFromRow(arrangement ?? {}),
        hasChart: rendered?.status === 'ready',
        unavailableMessage,
      },
    ];
  }),
  };
};

const chunks = <T>(values: readonly T[], size: number): T[][] => {
  if (values.length === 0) return [[]];
  const result: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    result.push(values.slice(index, index + size));
  }
  return result;
};

const coverMetadata = (song: ServiceSongBookSong, t: SongsTranslator): string => {
  const bpm = song.bpm !== null ? t('songBook.bpm', { bpm: song.bpm }) : null;
  if (song.arrangementName && bpm) return t('songBook.arrangementAtBpm', { arrangement: song.arrangementName, bpm });
  return song.arrangementName ?? bpm ?? '';
};

const renderCoverRow = (song: ServiceSongBookSong, t: SongsTranslator): string => {
  const metadata = coverMetadata(song, t);
  const sequence = song.sequence.filter(Boolean).join(', ');
  return `<li class="cover-row">
        <span class="cover-duration">${escapeHtml(formatDuration(song.durationSeconds))}</span>
        <div class="cover-song">
          <div class="cover-song-heading"><span>${escapeHtml(song.title)}</span>${song.key ? `<span class="key-badge">${escapeHtml(song.key)}</span>` : ''}</div>
          ${metadata ? `<div class="cover-meta">${escapeHtml(metadata)}</div>` : ''}
          ${sequence ? `<div class="cover-sequence">${escapeHtml(sequence)}</div>` : ''}
          ${song.description ? `<div class="cover-description">${escapeHtml(song.description)}</div>` : ''}
        </div>
      </li>`;
};

const renderCoverPage = (
  doc: ServiceSongBookDocument,
  songs: readonly ServiceSongBookSong[],
  pageIndex: number,
  t: SongsTranslator,
): string => {
  const details = [doc.organizationName, doc.location].filter(Boolean).join(' | ');
  const rows = songs.length
    ? `<ol class="cover-order">${songs.map((song) => renderCoverRow(song, t)).join('\n')}</ol>`
    : `<div class="cover-empty">${escapeHtml(t('songBook.noSongs'))}</div>`;

  return `<article class="page cover-page">
      <header class="cover-header">
        <h1>${escapeHtml(pageIndex > 0 ? t('songBook.continued', { title: doc.title }) : doc.title)}</h1>
        <h2>${escapeHtml(doc.dateLabel)}</h2>
        <p>${escapeHtml(details)}</p>
      </header>
      ${rows}
    </article>`;
};

/** The cover's paper, in inches: US Letter on its side. */
export const SONG_BOOK_COVER_PAGE = { widthIn: 11, heightIn: 8.5 } as const;

/**
 * Cover styles. The PDF is read back from filled boxes and text, never from
 * borders, so every rule line here is a 1px gap showing a darker background.
 */
const coverStyles = (): string => `
    @page { size: ${SONG_BOOK_COVER_PAGE.widthIn}in ${SONG_BOOK_COVER_PAGE.heightIn}in; margin: 0; }

    * { box-sizing: border-box; }

    html, body { margin: 0; padding: 0; background: #ffffff; color: #111111; }
    body { font-family: Arial, Helvetica, sans-serif; }

    .cover-page {
      position: relative;
      overflow: hidden;
      width: ${SONG_BOOK_COVER_PAGE.widthIn}in;
      height: ${SONG_BOOK_COVER_PAGE.heightIn}in;
      padding: 0.45in;
      background: #ffffff;
      break-after: page;
    }

    /* A print renderer (the phone's) would otherwise add a blank last page. */
    .cover-page:last-child { break-after: auto; }

    .cover-header h1 { margin: 0; font-size: 26pt; font-weight: 500; line-height: 1.12; letter-spacing: 0.01em; }
    .cover-header h2 { margin: 0.04in 0 0; font-size: 17pt; font-weight: 700; line-height: 1.15; }
    .cover-header p { margin: 0.03in 0 0; font-size: 10.5pt; line-height: 1.25; }

    .cover-order {
      display: flex;
      flex-direction: column;
      gap: 1px;
      margin: 0.34in 0 0;
      padding: 1px;
      list-style: none;
      background: #d9d9d9;
    }

    .cover-row {
      min-height: 0.67in;
      display: grid;
      grid-template-columns: 0.78in 1fr;
      gap: 1px;
      background: #dedede;
    }

    .cover-duration {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0.12in 0.08in;
      background: #fafafa;
      color: #30343b;
      font-size: 10.5pt;
      font-variant-numeric: tabular-nums;
    }

    .cover-song { padding: 0.11in 0.12in 0.1in; min-width: 0; background: #fafafa; }

    .cover-song-heading {
      display: flex;
      align-items: center;
      gap: 0.07in;
      font-size: 11.5pt;
      font-weight: 700;
      line-height: 1.2;
    }

    .key-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 0.27in;
      height: 0.27in;
      padding: 0 0.06in;
      background: #eeeeee;
      font-size: 10.5pt;
      line-height: 1;
    }

    .cover-meta,
    .cover-sequence,
    .cover-description { margin-top: 0.035in; color: #30343b; line-height: 1.2; }

    .cover-meta { font-size: 10.5pt; }
    .cover-sequence, .cover-description { font-size: 9.5pt; }

    .cover-empty {
      margin-top: 0.34in;
      padding: 0.35in;
      background: #fafafa;
      color: #666666;
      font-size: 11pt;
      text-align: center;
    }
  `;

/**
 * Renders the service-order cover — seven songs to a page — as a standalone
 * document of `.page` elements at true paper size, ready to be measured.
 */
export const renderServiceSongBookCoverHtml = (doc: ServiceSongBookDocument): string => {
  const t = translatorFor(doc.locale, 'songs');
  const coverPages = chunks(doc.songs, SONGS_PER_COVER_PAGE)
    .map((songs, index) => renderCoverPage(doc, songs, index, t))
    .join('\n');

  return `<!doctype html>
<html lang="${doc.locale}">
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'" />
    <title>${escapeHtml(serviceSongBookTitle(doc))}</title>
    <style>${coverStyles()}</style>
  </head>
  <body>
    ${coverPages}
  </body>
</html>
`;
};

/** `Sunday Service - Song Book`: the PDF's title and the basis of its filename. */
export const serviceSongBookTitle = (doc: Pick<ServiceSongBookDocument, 'locale' | 'title'>): string =>
  translatorFor(doc.locale, 'songs')('songBook.documentTitle', { title: doc.title });

/**
 * The chart a song contributes to the book: the same `ChartDocument` the
 * song's own page downloads, so its pages come out identical. A song with no
 * printable chart gets a page saying why, in the same chart format.
 */
export const serviceSongBookChartDocument = (song: ServiceSongBookSong, locale: SupportedLocale): ChartDocument => {
  const t = translatorFor(locale, 'songs');
  // One line, so the reason cannot be read as further ChordPro directives.
  const reason = (song.unavailableMessage ?? t('songBook.noChart')).replace(/[{}\r\n]+/g, ' ').trim();
  return {
    title: song.title,
    key: song.key,
    arrangementName: song.arrangementName,
    author: song.author,
    sequence: song.sequence,
    copyright: song.copyright,
    chordpro: song.hasChart ? song.chordpro : `{comment: ${reason}}`,
    formatting: song.formatting,
    locale,
  };
};

/** Files attached to the song itself — the item, its song or its arrangement — not the whole plan. */
const SONG_FILE_SOURCES: ReadonlySet<RehearsalMaterialSource> = new Set(['item', 'song', 'arrangement']);

/**
 * How an attached file goes into the book:
 * - `pdf`: its pages are copied in;
 * - `image`: one image to a page;
 * - `text`: a plain-text or Markdown upload, set as text pages;
 * - `document`: a text document written in the app (fetched as text);
 * - `docx`: a Word document, its text set as text pages;
 * - `unsupported`: a printable kind of file the browser cannot convert, so
 *   the book says it was left out rather than dropping it silently.
 */
export type SongBookAttachmentFormat = 'pdf' | 'image' | 'text' | 'document' | 'docx' | 'unsupported';

export interface SongBookAttachment {
  material: RehearsalMaterial;
  format: SongBookAttachmentFormat;
}

const EXTENSION_MIME_TYPES: Readonly<Record<string, string>> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  txt: 'text/plain',
  md: 'text/markdown',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  musicxml: 'application/vnd.recordare.musicxml+xml',
};

const mimeTypeOf = (material: RehearsalMaterial): string => {
  if (material.mime_type) return material.mime_type.toLowerCase();
  const extension = material.filename?.toLowerCase().split('.').pop() ?? '';
  return EXTENSION_MIME_TYPES[extension] ?? '';
};

/** The images a browser can decode and the book can place on a page. */
const BOOK_IMAGE_TYPES: ReadonlySet<string> = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

/** Null for a file that is not printed matter at all (audio, video, links). */
export const songBookAttachmentFormat = (material: RehearsalMaterial): SongBookAttachmentFormat | null => {
  if (material.kind === 'link') return null;
  if (material.kind === 'document') return 'document';
  if (!material.version_id) return null;

  const mimeType = mimeTypeOf(material);
  if (mimeType === 'application/pdf') return 'pdf';
  if (BOOK_IMAGE_TYPES.has(mimeType)) return 'image';
  if (mimeType === 'text/plain' || mimeType === 'text/markdown') return 'text';
  if (mimeType === EXTENSION_MIME_TYPES.docx) return 'docx';
  if (mimeType.startsWith('audio/') || mimeType.startsWith('video/') || !mimeType) return null;
  return 'unsupported';
};

/**
 * The printable files attached to a scheduled song, in the manifest's order
 * (most specific first), each file once.
 */
export const songBookAttachments = (item: Pick<RehearsalManifestItem, 'materials'>): SongBookAttachment[] => {
  const seen = new Set<string>();
  return item.materials.flatMap((material): SongBookAttachment[] => {
    if (!SONG_FILE_SOURCES.has(material.source) || seen.has(material.file_id)) return [];
    const format = songBookAttachmentFormat(material);
    if (!format) return [];
    seen.add(material.file_id);
    return [{ material, format }];
  });
};

/**
 * Identifies one attached file under one scheduled song. The same file can
 * hang off a song that is scheduled twice, and each time it is chosen apart.
 */
export const songBookAttachmentKey = (itemId: string, attachment: SongBookAttachment): string =>
  `${itemId}:${attachment.material.file_id}`;

/** Whether the book can print this file at all; the rest are shown but cannot be chosen. */
export const isSongBookAttachmentIncludable = (attachment: SongBookAttachment): boolean =>
  attachment.format !== 'unsupported';

/** The keys of the files under one song that can actually be chosen. */
export const songBookSelectableKeys = (itemId: string, files: readonly SongBookAttachment[]): string[] =>
  files.filter(isSongBookAttachmentIncludable).map((file) => songBookAttachmentKey(itemId, file));

/** Ticks or unticks one file: its key leaves or joins the exclusions. */
export const toggleSongBookExclusion = (excludedKeys: ReadonlySet<string>, key: string): Set<string> => {
  const next = new Set(excludedKeys);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return next;
};

/** Select all (`included`) or deselect all of the given files, leaving every other choice alone. */
export const setSongBookKeysIncluded = (
  excludedKeys: ReadonlySet<string>,
  keys: readonly string[],
  included: boolean,
): Set<string> => {
  const next = new Set(excludedKeys);
  for (const key of keys) {
    if (included) next.delete(key);
    else next.add(key);
  }
  return next;
};

/** The printable files attached to each scheduled song, keyed by plan item id. */
export type SongBookAttachmentsByItem = ReadonlyMap<string, readonly SongBookAttachment[]>;

/** Every item's printable files, read from the plan's rehearsal manifest. */
export const songBookAttachmentsFromManifest = (manifest: Pick<RehearsalManifest, 'items'>): SongBookAttachmentsByItem =>
  new Map(manifest.items.map((item) => [item.item_id, songBookAttachments(item)]));

/** What a song book is built from, on the website and the phone alike. */
export interface SongBookExportInput {
  book: ServiceSongBookDocument;
  /**
   * The attached files chosen to follow each song, keyed by plan item id
   * (see `selectSongBookAttachments`). A song missing here gets its chart only.
   */
  attachments: SongBookAttachmentsByItem;
}

/** An attached file that could not be put in the book. */
export interface SkippedSongBookFile {
  songTitle: string;
  fileTitle: string;
}

/**
 * The files that go into the book: every includable file attached to each
 * song except those the reader left out (by `songBookAttachmentKey`). Choices
 * are recorded as exclusions so a file is in the book unless somebody
 * unticked it, and a song with no files left keeps no entry.
 */
export const selectSongBookAttachments = (
  attachments: SongBookAttachmentsByItem,
  excludedKeys: ReadonlySet<string>,
): Map<string, SongBookAttachment[]> => {
  const selected = new Map<string, SongBookAttachment[]>();
  for (const [itemId, files] of attachments) {
    const chosen = files.filter(
      (attachment) =>
        isSongBookAttachmentIncludable(attachment) && !excludedKeys.has(songBookAttachmentKey(itemId, attachment)),
    );
    if (chosen.length > 0) selected.set(itemId, chosen);
  }
  return selected;
};

/** Where an image goes on its own page of the book, in PDF points (origin bottom-left). */
export interface SongBookImagePlacement {
  pageWidth: number;
  pageHeight: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

const PT_PER_IN = 72;

/**
 * One image to a letter page, turned to suit it (landscape for a wide image)
 * and scaled down, never up, to fit inside the chart's own margins, centred.
 */
export const songBookImagePlacement = (imageWidth: number, imageHeight: number): SongBookImagePlacement => {
  const portrait = imageHeight >= imageWidth;
  const pageWidth = (portrait ? CHART_PAGE.widthIn : CHART_PAGE.heightIn) * PT_PER_IN;
  const pageHeight = (portrait ? CHART_PAGE.heightIn : CHART_PAGE.widthIn) * PT_PER_IN;
  const margin = CHART_PAGE.marginIn * PT_PER_IN;
  const scale = Math.min((pageWidth - margin * 2) / imageWidth, (pageHeight - margin * 2) / imageHeight, 1);
  const width = imageWidth * scale;
  const height = imageHeight * scale;
  return { pageWidth, pageHeight, x: (pageWidth - width) / 2, y: (pageHeight - height) / 2, width, height };
};

/**
 * The label stamped on every page that comes from an attached PDF or image,
 * so a loose printed page still says which song it belongs to. Text pages
 * open with `songBookFileHeading` instead.
 */
export const songBookPageLabel = (songTitle: string, fileTitle: string): string => {
  // A long song title would fill the one-line label on its own, leaving two
  // files of the same song indistinguishable; it gives way to the file title.
  const characters = Array.from(songTitle.trim());
  const song =
    characters.length > SONG_BOOK_LABEL_SONG_CHARACTERS
      ? `${characters.slice(0, SONG_BOOK_LABEL_SONG_CHARACTERS - 1).join('').trimEnd()}…`
      : characters.join('');
  return `${song} — ${fileTitle}`;
};

/** The heading a text page opens with: the song and file in full. */
export const songBookFileHeading = (songTitle: string, fileTitle: string): string => `${songTitle} — ${fileTitle}`;

/** How much of the song title a page label keeps before the file title. */
const SONG_BOOK_LABEL_SONG_CHARACTERS = 40;

/**
 * The label is drawn once as a small strip (by each app's own text renderer,
 * so any script prints) and stamped onto the pages. Sizes in PDF points.
 */
export const SONG_BOOK_LABEL = {
  /** The strip's own size: a single line, clipped to fit. */
  widthPt: 468,
  heightPt: 12,
  fontSizePt: 8,
  /** Distance from the page's visible top and left edges. */
  insetPt: 14,
  /**
   * How opaque the white wash drawn under the strip is. The strip's own words
   * are grey, so without a wash they vanish into a dark part of the page
   * (W11-SBK-D3, W11-NAT-D1); with one the label reads on any background and
   * the page's own content still shows through it (W11-SBK-D1's fix stands).
   */
  backdropOpacity: 0.72,
} as const;

/** A page as pdf-lib reports it: its crop box (what a reader shows) and `/Rotate`. */
export interface SongBookLabelTarget {
  cropX: number;
  cropY: number;
  cropWidth: number;
  cropHeight: number;
  /** Degrees clockwise, as stored; anything but a multiple of 90 counts as 0. */
  rotation: number;
}

/** Where to draw the strip in the page's own (unrotated) space, and how to turn it. */
export interface SongBookLabelPlacement {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Counter-clockwise degrees, as pdf-lib's `rotate` takes them. */
  rotate: 0 | 90 | 180 | 270;
}

/**
 * Places the strip at the top-left of the page as it is displayed, reading
 * left to right, whatever the page's `/Rotate` — a scanned sheet stored
 * sideways still gets an upright label. A page narrower than the strip
 * shrinks it to fit.
 */
export const songBookLabelPlacement = (page: SongBookLabelTarget): SongBookLabelPlacement => {
  const turn = ((Math.round(page.rotation / 90) % 4) + 4) % 4;
  const { cropX, cropY, cropWidth: w, cropHeight: h } = page;
  const shownWidth = turn % 2 === 0 ? w : h;
  const shownHeight = turn % 2 === 0 ? h : w;
  const inset = SONG_BOOK_LABEL.insetPt;
  const scale = Math.max(0, Math.min(1, (shownWidth - inset * 2) / SONG_BOOK_LABEL.widthPt));
  const width = SONG_BOOK_LABEL.widthPt * scale;
  const height = SONG_BOOK_LABEL.heightPt * scale;

  // The strip's bottom-left corner as displayed (origin bottom-left).
  const u = inset;
  const v = shownHeight - inset - height;
  // Back into the page's own space: a reader turns the page clockwise by `/Rotate`.
  switch (turn) {
    case 1:
      return { x: cropX + w - v, y: cropY + u, width, height, rotate: 90 };
    case 2:
      return { x: cropX + w - u, y: cropY + h - v, width, height, rotate: 180 };
    case 3:
      return { x: cropX + v, y: cropY + h - u, width, height, rotate: 270 };
    default:
      return { x: cropX + u, y: cropY + v, width, height, rotate: 0 };
  }
};
