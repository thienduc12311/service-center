import {
  CHART_PAGE,
  SONG_BOOK_COVER_PAGE,
  SONG_BOOK_LABEL,
  chartPdfFilename,
  escapeHtml,
  renderServiceSongBookCoverHtml,
  serviceSongBookTitle,
  type ServiceSongBookDocument,
  type SkippedSongBookFile,
} from '@service-center/shared';
import type { ChartPdfAction } from './chart-editing';

/**
 * The pure parts of the phone's service song book (the website's "Export song
 * book"): what the OS print renderer is handed for the cover and for text
 * documents, and how a downloaded image is recognised. `song-book-pdf.ts`
 * does the device I/O and merges the parts into one PDF.
 */

/** Points per inch: the PDF's own unit. */
const PT_PER_IN = 72;

/** What `expo-print` is handed for one part of the book. */
export interface SongBookPrintOptions {
  html: string;
  width: number;
  height: number;
  margins: { top: number; right: number; bottom: number; left: number };
}

const NO_MARGINS = { top: 0, right: 0, bottom: 0, left: 0 } as const;

/** The landscape service-order cover, the same document the website measures. */
export const songBookCoverPrintOptions = (book: ServiceSongBookDocument): SongBookPrintOptions => ({
  html: renderServiceSongBookCoverHtml(book),
  width: SONG_BOOK_COVER_PAGE.widthIn * PT_PER_IN,
  height: SONG_BOOK_COVER_PAGE.heightIn * PT_PER_IN,
  margins: NO_MARGINS,
});

/** A text document attached to a song, headed by the song and file it came from. */
export interface SongBookTextPage {
  title: string;
  body: string;
}

/**
 * Plain text set on letter pages like the website's text pages: a bold title,
 * then the text as written (line breaks kept, long lines wrapped). No script
 * and a CSP that refuses everything but inline styles, so a document's
 * content is only ever text.
 */
export const songBookTextHtml = ({ title, body }: SongBookTextPage): string => `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'" />
    <title>${escapeHtml(title)}</title>
    <style>
      @page { size: ${CHART_PAGE.widthIn}in ${CHART_PAGE.heightIn}in; margin: ${CHART_PAGE.marginIn}in; }
      html, body { margin: 0; padding: 0; background: #ffffff; color: #111111; }
      body { font-family: Helvetica, Arial, sans-serif; font-size: 11pt; line-height: 15pt; }
      h1 { margin: 0 0 10pt; font-size: 14pt; line-height: 18pt; }
      .body { white-space: pre-wrap; overflow-wrap: anywhere; }
    </style>
  </head>
  <body>
    <h1>${escapeHtml(title)}</h1>
    <div class="body">${escapeHtml(body)}</div>
  </body>
</html>
`;

export const songBookTextPrintOptions = (page: SongBookTextPage): SongBookPrintOptions => {
  // iOS applies `margins`; Android lays the page out from the `@page` rule.
  const margin = CHART_PAGE.marginIn * PT_PER_IN;
  return {
    html: songBookTextHtml(page),
    width: CHART_PAGE.widthIn * PT_PER_IN,
    height: CHART_PAGE.heightIn * PT_PER_IN,
    margins: { top: margin, right: margin, bottom: margin, left: margin },
  };
};

/**
 * The page label (`Song — File`) as a one-line strip the size of
 * `SONG_BOOK_LABEL`, stamped onto pages copied from attached PDFs and images.
 * iOS prints it on an opaque white page whatever the CSS says, so the strip
 * is stamped with a Multiply blend (`stampLabel`); a label too long for the
 * strip ends in an ellipsis.
 */
export const songBookLabelHtml = (label: string): string => `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'" />
    <style>
      @page { size: ${SONG_BOOK_LABEL.widthPt}pt ${SONG_BOOK_LABEL.heightPt}pt; margin: 0; }
      html, body { margin: 0; padding: 0; background: transparent; }
      body {
        width: ${SONG_BOOK_LABEL.widthPt}pt;
        height: ${SONG_BOOK_LABEL.heightPt}pt;
        overflow: hidden;
        color: #555555;
        font-family: Helvetica, Arial, sans-serif;
        font-size: ${SONG_BOOK_LABEL.fontSizePt}pt;
        line-height: ${SONG_BOOK_LABEL.heightPt}pt;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
    </style>
  </head>
  <body>${escapeHtml(label.replace(/\s+/g, ' ').trim())}</body>
</html>
`;

export const songBookLabelPrintOptions = (label: string): SongBookPrintOptions => ({
  html: songBookLabelHtml(label),
  width: SONG_BOOK_LABEL.widthPt,
  height: SONG_BOOK_LABEL.heightPt,
  margins: NO_MARGINS,
});

/** The image encodings a PDF can embed as they are. */
export type EmbeddableImageType = 'png' | 'jpeg';

/**
 * Reads the image's own signature rather than trusting its name or stated
 * type; anything else (WebP, GIF, HEIC) is re-encoded as PNG first.
 */
export const embeddableImageType = (bytes: Uint8Array): EmbeddableImageType | null => {
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png';
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  return null;
};

/** `Sunday Service - Song Book.pdf`, as the website names the same book. */
export const songBookPdfName = (book: ServiceSongBookDocument): string => chartPdfFilename(serviceSongBookTitle(book));

/** The book written to the device, ready for the share sheet or the print preview. */
export interface SongBookPdfFile {
  uri: string;
  pages: number;
  /** Chosen files that could not be fetched, read or converted. */
  skipped: SkippedSongBookFile[];
}

/** The share/print buttons' state; `done` carries what the finished book left out. */
export type SongBookPdfState =
  | { status: 'idle' }
  | { status: 'preparing'; action: ChartPdfAction }
  | { status: 'done'; action: ChartPdfAction; pages: number; skipped: SkippedSongBookFile[] }
  | { status: 'failed'; action: ChartPdfAction; error: unknown };
