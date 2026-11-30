/**
 * The service song book as one PDF: the landscape service-order cover, then
 * every scheduled song — its chart written exactly as the song's own
 * "Download PDF" writes it, followed by the files attached to the song:
 * PDFs page for page, images one to a page, and documents (text, Markdown,
 * in-app text documents, Word) as text pages.
 *
 * A song uploaded only as files (no chord chart) is represented by those
 * files alone; a song with neither gets a chart page saying what is missing.
 *
 * The cover and charts go through the same measure-and-write pipeline as a
 * single chart, so a song's pages in the book cannot drift from its own PDF.
 * Attached files are fetched with short-lived links (access rechecked per
 * file). Anything that cannot be included is reported, never dropped quietly.
 */

import {
  CHART_PAGE,
  SONG_BOOK_COVER_PAGE,
  chartPdfFilename,
  renderServiceSongBookCoverHtml,
  serviceSongBookChartDocument,
  serviceSongBookTitle,
  songBookAttachments,
  type SongBookAttachment,
  type ServiceSongBookDocument,
  type ServiceSongBookSong,
} from '@service-center/shared';
import type { PDFDocument } from 'pdf-lib';
import { api } from '../api';
import { chartPdfBytes, writeMeasuredPdf } from './index';
import { textPdfBytes } from './text-pdf';

export interface SongBookExportInput {
  planId: string;
  book: ServiceSongBookDocument;
}

/** An attached file that could not be put in the book. */
export interface SkippedSongBookFile {
  songTitle: string;
  fileTitle: string;
}

export interface SongBookExportResult {
  /** Attached files left out because they could not be fetched, read or converted. */
  skipped: SkippedSongBookFile[];
}

type PdfLib = typeof import('pdf-lib');

/** What an attached file contributes to the book, ready to be merged. */
type PreparedAttachment =
  | { kind: 'pdf'; bytes: ArrayBuffer }
  | { kind: 'image'; bytes: ArrayBuffer; type: 'png' | 'jpeg' };

/** One attached file after fetching and converting, or why it could not be. */
type PreparedResult =
  | { ok: true; attachment: SongBookAttachment; prepared: PreparedAttachment }
  | { ok: false; attachment: SongBookAttachment; error: unknown };

/** How long the download's object URL is kept for the browser to read it. */
const DOWNLOAD_URL_LIFETIME_MS = 60_000;

/** Images are placed inside the chart's own margins. */
const IMAGE_MARGIN_PT = CHART_PAGE.marginIn * 72;

/** A printable kind of file the browser has no converter for (Excel, PowerPoint, .doc). */
class UnsupportedAttachmentError extends Error {}

const fetchBytes = async ({ material }: SongBookAttachment): Promise<ArrayBuffer> => {
  const link = await api.fileDownload(material.file_id, {
    version_id: material.version_id ?? undefined,
    disposition: 'inline',
  });
  const response = await fetch(link.url);
  if (!response.ok) throw new Error(`The file could not be fetched (HTTP ${response.status}).`);
  return response.arrayBuffer();
};

/** WebP and GIF cannot be embedded in a PDF as they are; the browser re-encodes them as PNG. */
const toPng = async (bytes: ArrayBuffer): Promise<ArrayBuffer> => {
  const bitmap = await createImageBitmap(new Blob([bytes]));
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot convert images.');
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!png) throw new Error('The image could not be converted.');
  return png.arrayBuffer();
};

/** A Word document's text; the converter is loaded only when a book has one. */
const docxText = async (bytes: ArrayBuffer): Promise<string> => {
  const mammoth = await import('mammoth');
  const result = await mammoth.extractRawText({ arrayBuffer: bytes });
  return result.value;
};

const prepare = async (attachment: SongBookAttachment, songTitle: string): Promise<PreparedAttachment> => {
  const { material, format } = attachment;
  const textTitle = `${songTitle} — ${material.title}`;
  switch (format) {
    case 'pdf':
      return { kind: 'pdf', bytes: await fetchBytes(attachment) };
    case 'image': {
      const bytes = await fetchBytes(attachment);
      const type = material.mime_type?.toLowerCase() ?? '';
      if (type === 'image/png') return { kind: 'image', bytes, type: 'png' };
      if (type === 'image/jpeg') return { kind: 'image', bytes, type: 'jpeg' };
      return { kind: 'image', bytes: await toPng(bytes), type: 'png' };
    }
    case 'text': {
      const body = new TextDecoder().decode(await fetchBytes(attachment));
      return { kind: 'pdf', bytes: await textPdfBytes({ title: textTitle, body }) };
    }
    case 'document': {
      const document = await api.fileDocument(material.file_id, material.version_id ?? undefined);
      return { kind: 'pdf', bytes: await textPdfBytes({ title: textTitle, body: document.body }) };
    }
    case 'docx': {
      const body = await docxText(await fetchBytes(attachment));
      return { kind: 'pdf', bytes: await textPdfBytes({ title: textTitle, body }) };
    }
    case 'unsupported':
      throw new UnsupportedAttachmentError(`${material.filename ?? material.title} cannot be converted in the browser.`);
  }
};

const prepareSafely = async (attachment: SongBookAttachment, songTitle: string): Promise<PreparedResult> => {
  try {
    return { ok: true, attachment, prepared: await prepare(attachment, songTitle) };
  } catch (error) {
    return { ok: false, attachment, error };
  }
};

/** Copies every page of a PDF the app itself wrote onto the end of `book`. */
const appendOwnPdf = async (pdfLib: PdfLib, book: PDFDocument, bytes: ArrayBuffer): Promise<void> => {
  const part = await pdfLib.PDFDocument.load(bytes);
  const pages = await book.copyPages(part, part.getPageIndices());
  for (const page of pages) book.addPage(page);
};

/** Puts one image on its own letter page, turned to suit it and scaled to fit the margins. */
const appendImage = async (book: PDFDocument, bytes: ArrayBuffer, type: 'png' | 'jpeg'): Promise<void> => {
  const image = type === 'png' ? await book.embedPng(bytes) : await book.embedJpg(bytes);
  const portrait = image.height >= image.width;
  const pageWidth = (portrait ? CHART_PAGE.widthIn : CHART_PAGE.heightIn) * 72;
  const pageHeight = (portrait ? CHART_PAGE.heightIn : CHART_PAGE.widthIn) * 72;
  const scale = Math.min(
    (pageWidth - IMAGE_MARGIN_PT * 2) / image.width,
    (pageHeight - IMAGE_MARGIN_PT * 2) / image.height,
    1,
  );
  const width = image.width * scale;
  const height = image.height * scale;
  const page = book.addPage([pageWidth, pageHeight]);
  page.drawImage(image, { x: (pageWidth - width) / 2, y: (pageHeight - height) / 2, width, height });
};

/** Adds an attached file's pages to the end of `book`; false when it cannot be read. */
const appendAttachment = async (pdfLib: PdfLib, book: PDFDocument, prepared: PreparedAttachment): Promise<boolean> => {
  try {
    if (prepared.kind === 'image') {
      await appendImage(book, prepared.bytes, prepared.type);
      return true;
    }
    const part = await pdfLib.PDFDocument.load(prepared.bytes, { ignoreEncryption: true });
    // An encrypted file loads, but its pages would copy across unreadable.
    if (part.isEncrypted) return false;
    const pages = await book.copyPages(part, part.getPageIndices());
    for (const page of pages) book.addPage(page);
    return true;
  } catch (error) {
    console.warn('Song book: an attached file could not be read', error);
    return false;
  }
};

const downloadPdf = (bytes: Uint8Array, filename: string): void => {
  // Copied into a plain ArrayBuffer: a Blob cannot be made from shared memory.
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_LIFETIME_MS);
};

/** Builds the whole song book PDF and hands it to the browser as a download. */
export const exportServiceSongBookPdf = async ({ planId, book }: SongBookExportInput): Promise<SongBookExportResult> => {
  const title = serviceSongBookTitle(book);
  const [pdfLib, manifest] = await Promise.all([import('pdf-lib'), api.rehearsalManifest(planId)]);
  const attachmentsByItem = new Map(manifest.items.map((item) => [item.item_id, songBookAttachments(item)]));

  // Every attached file is fetched and converted at once while the charts are
  // laid out one at a time (each needs its own off-screen frame).
  const prepared = new Map<string, Promise<PreparedResult[]>>(
    book.songs.map((song) => [
      song.itemId,
      Promise.all((attachmentsByItem.get(song.itemId) ?? []).map((attachment) => prepareSafely(attachment, song.title))),
    ]),
  );

  const output = await pdfLib.PDFDocument.create();
  output.setTitle(title);
  const skipped: SkippedSongBookFile[] = [];

  const cover = await writeMeasuredPdf(renderServiceSongBookCoverHtml(book), title, SONG_BOOK_COVER_PAGE);
  await appendOwnPdf(pdfLib, output, cover.output('arraybuffer'));

  const appendSong = async (song: ServiceSongBookSong): Promise<void> => {
    const files = await (prepared.get(song.itemId) ?? Promise.resolve([]));
    const skip = ({ attachment }: PreparedResult) =>
      skipped.push({ songTitle: song.title, fileTitle: attachment.material.title });

    // A song uploaded only as files is those files; otherwise its chart comes
    // first, as the song page prints it.
    const chartPages = song.hasChart ? await chartPdfBytes(serviceSongBookChartDocument(song, book.locale)) : null;
    if (chartPages) await appendOwnPdf(pdfLib, output, chartPages);

    let appended = 0;
    for (const file of files) {
      if (!file.ok) {
        if (!(file.error instanceof UnsupportedAttachmentError)) {
          console.warn('Song book: an attached file could not be prepared', file.error);
        }
        skip(file);
      } else if (await appendAttachment(pdfLib, output, file.prepared)) {
        appended += 1;
      } else {
        skip(file);
      }
    }

    if (!chartPages && appended === 0) {
      await appendOwnPdf(pdfLib, output, await chartPdfBytes(serviceSongBookChartDocument(song, book.locale)));
    }
  };

  for (const song of book.songs) await appendSong(song);

  downloadPdf(await output.save(), chartPdfFilename(title));
  return { skipped };
};
