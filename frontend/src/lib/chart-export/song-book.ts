/**
 * The service song book as one PDF: the landscape service-order cover, then
 * every scheduled song — its chart written exactly as the song's own
 * "Download PDF" writes it, followed by the files attached to the song:
 * PDFs page for page, images one to a page, and documents (text, Markdown,
 * in-app text documents, Word) as text pages. Every page copied from a PDF
 * or made from an image is labelled with its song and file at the top-left;
 * text pages carry the same words as their heading.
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
  SONG_BOOK_COVER_PAGE,
  chartPdfFilename,
  renderServiceSongBookCoverHtml,
  serviceSongBookChartDocument,
  serviceSongBookTitle,
  songBookImagePlacement,
  songBookFileHeading,
  SONG_BOOK_LABEL,
  songBookLabelPlacement,
  songBookPageLabel,
  type ServiceSongBookSong,
  type SkippedSongBookFile,
  type SongBookAttachment,
  type SongBookExportInput,
} from '@service-center/shared';
import type { PDFDocument, PDFPage } from 'pdf-lib';
import { api } from '../api';
import { chartPdfBytes, writeMeasuredPdf } from './index';
import { labelPdfBytes, textPdfBytes } from './text-pdf';

export interface SongBookExportResult {
  /** Attached files left out because they could not be fetched, read or converted. */
  skipped: SkippedSongBookFile[];
}

type PdfLib = typeof import('pdf-lib');

/**
 * What an attached file contributes to the book, ready to be merged. Pages
 * copied from a PDF or made from an image carry `label`, a strip naming the
 * song and file; text pages already open with the same words as a heading.
 */
type PreparedAttachment =
  | { kind: 'pdf'; bytes: ArrayBuffer; label: ArrayBuffer | null }
  | { kind: 'image'; bytes: ArrayBuffer; type: 'png' | 'jpeg'; label: ArrayBuffer | null };

/** One attached file after fetching and converting, or why it could not be. */
type PreparedResult =
  | { ok: true; attachment: SongBookAttachment; prepared: PreparedAttachment }
  | { ok: false; attachment: SongBookAttachment; error: unknown };

/** How long the download's object URL is kept for the browser to read it. */
const DOWNLOAD_URL_LIFETIME_MS = 60_000;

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

/** The page label strip; without it the file still goes in, just unlabelled. */
const labelOrNull = async (label: string): Promise<ArrayBuffer | null> => {
  try {
    return await labelPdfBytes(label);
  } catch (error) {
    console.warn('Song book: a page label could not be written', error);
    return null;
  }
};

const prepare = async (attachment: SongBookAttachment, songTitle: string): Promise<PreparedAttachment> => {
  const { material, format } = attachment;
  const heading = songBookFileHeading(songTitle, material.title);
  const labelText = songBookPageLabel(songTitle, material.title);
  switch (format) {
    case 'pdf': {
      const [bytes, label] = await Promise.all([fetchBytes(attachment), labelOrNull(labelText)]);
      return { kind: 'pdf', bytes, label };
    }
    case 'image': {
      const [bytes, label] = await Promise.all([fetchBytes(attachment), labelOrNull(labelText)]);
      const type = material.mime_type?.toLowerCase() ?? '';
      if (type === 'image/png') return { kind: 'image', bytes, type: 'png', label };
      if (type === 'image/jpeg') return { kind: 'image', bytes, type: 'jpeg', label };
      return { kind: 'image', bytes: await toPng(bytes), type: 'png', label };
    }
    case 'text': {
      const body = new TextDecoder().decode(await fetchBytes(attachment));
      return { kind: 'pdf', bytes: await textPdfBytes({ title: heading, body }), label: null };
    }
    case 'document': {
      const document = await api.fileDocument(material.file_id, material.version_id ?? undefined);
      return { kind: 'pdf', bytes: await textPdfBytes({ title: heading, body: document.body }), label: null };
    }
    case 'docx': {
      const body = await docxText(await fetchBytes(attachment));
      return { kind: 'pdf', bytes: await textPdfBytes({ title: heading, body }), label: null };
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
const appendImage = async (book: PDFDocument, bytes: ArrayBuffer, type: 'png' | 'jpeg'): Promise<PDFPage> => {
  const image = type === 'png' ? await book.embedPng(bytes) : await book.embedJpg(bytes);
  const { pageWidth, pageHeight, ...placement } = songBookImagePlacement(image.width, image.height);
  const page = book.addPage([pageWidth, pageHeight]);
  page.drawImage(image, placement);
  return page;
};

/** Stamps the song/file label at the shown top-left of each page, upright whatever its rotation. */
const stampLabel = async (pdfLib: PdfLib, book: PDFDocument, pages: readonly PDFPage[], label: ArrayBuffer): Promise<void> => {
  const [strip] = await book.embedPdf(label);
  if (!strip) return;
  for (const page of pages) {
    // Fence the page's own drawing in a saved graphics state first, so a
    // transform it leaves behind (common in scans) cannot move the label.
    page.translateContent(0, 0);
    const crop = page.getCropBox();
    const { rotate, ...box } = songBookLabelPlacement({
      cropX: crop.x,
      cropY: crop.y,
      cropWidth: crop.width,
      cropHeight: crop.height,
      rotation: page.getRotation().angle,
    });
    // A white wash first, so the grey words read over a dark part of the page
    // while its content still shows through; then Multiply, so the strip's own
    // background (if a renderer painted one) leaves the wash as it is and only
    // the label's words are added to it.
    page.drawRectangle({
      ...box,
      rotate: pdfLib.degrees(rotate),
      color: pdfLib.rgb(1, 1, 1),
      opacity: SONG_BOOK_LABEL.backdropOpacity,
    });
    page.drawPage(strip, { ...box, rotate: pdfLib.degrees(rotate), blendMode: pdfLib.BlendMode.Multiply });
  }
};

/** Adds an attached file's pages to the end of `book`; false when it cannot be read. */
const appendAttachment = async (pdfLib: PdfLib, book: PDFDocument, prepared: PreparedAttachment): Promise<boolean> => {
  try {
    if (prepared.kind === 'image') {
      const page = await appendImage(book, prepared.bytes, prepared.type);
      if (prepared.label) await stampLabel(pdfLib, book, [page], prepared.label);
      return true;
    }
    const part = await pdfLib.PDFDocument.load(prepared.bytes, { ignoreEncryption: true });
    // An encrypted file loads, but its pages would copy across unreadable.
    if (part.isEncrypted) return false;
    const pages = await book.copyPages(part, part.getPageIndices());
    for (const page of pages) book.addPage(page);
    if (prepared.label) await stampLabel(pdfLib, book, pages, prepared.label);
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
export const exportServiceSongBookPdf = async ({ book, attachments }: SongBookExportInput): Promise<SongBookExportResult> => {
  const title = serviceSongBookTitle(book);
  const pdfLib = await import('pdf-lib');

  // Every attached file is fetched and converted at once while the charts are
  // laid out one at a time (each needs its own off-screen frame).
  const prepared = new Map<string, Promise<PreparedResult[]>>(
    book.songs.map((song) => [
      song.itemId,
      Promise.all((attachments.get(song.itemId) ?? []).map((attachment) => prepareSafely(attachment, song.title))),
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
