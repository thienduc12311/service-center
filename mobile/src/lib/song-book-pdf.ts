import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { BlendMode, PDFDocument, degrees, rgb, type PDFPage } from 'pdf-lib';
import {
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
import { api } from './api';
import { chartPdfPrintOptions } from './chart-editing';
import { newIdempotencyKey } from './idempotency';
import {
  embeddableImageType,
  songBookCoverPrintOptions,
  songBookLabelPrintOptions,
  songBookPdfName,
  songBookTextPrintOptions,
  type SongBookPdfFile,
  type SongBookPrintOptions,
} from './song-book';

/**
 * The website's "Export song book" on a phone: the landscape service-order
 * cover, then each song's chart (printed exactly as the song's own PDF is),
 * followed by the files chosen for it — PDFs page for page, images one to a
 * page, documents (text, Markdown, in-app documents, Word) as text pages.
 * Every page copied from a PDF or made from an image is labelled with its
 * song and file at the top-left; text pages carry the same words as a heading.
 *
 * The OS web view prints the cover, charts and text pages; pdf-lib merges them
 * with the downloaded files. Everything lives in a private temporary folder
 * only while the share sheet or print preview is open, and nothing is
 * uploaded or recorded on the server. A chosen file that cannot be added is
 * reported, never dropped quietly.
 */

const bookRoot = (): Directory => new Directory(Paths.cache, 'song-books');

/** Removes every temporary song book file (after each action, and before the next). */
export const clearSongBooks = (): void => {
  try {
    const root = bookRoot();
    if (root.exists) root.delete();
  } catch {
    // Cache storage: the OS clears it too. Nothing else depends on it.
  }
};

/** A printable kind of file the phone has no converter for (never chosen in the picker). */
class UnsupportedAttachmentError extends Error {}

/** Prints one HTML part of the book and reads it back as PDF bytes. */
const printPart = async (options: SongBookPrintOptions): Promise<Uint8Array> => {
  const { uri } = await Print.printToFileAsync(options);
  const file = new File(uri);
  try {
    return await file.bytes();
  } finally {
    if (file.exists) file.delete();
  }
};

/** Downloads the exact version the plan uses, with a short-lived link (access rechecked). */
const download = async (folder: Directory, { material }: SongBookAttachment): Promise<File> => {
  const link = await api.fileDownload(material.file_id, {
    version_id: material.version_id ?? undefined,
    disposition: 'inline',
  });
  return File.downloadFileAsync(link.url, new File(folder, newIdempotencyKey()));
};

/** A Word document's text; the converter loads only when a book has one. */
const docxText = async (bytes: Uint8Array): Promise<string> => {
  const mammoth = await import('mammoth');
  // A copy in a plain ArrayBuffer, exactly the file's bytes.
  const arrayBuffer = new Uint8Array(bytes).buffer;
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value;
};

/**
 * What a chosen file contributes, ready to be merged. Pages copied from a PDF
 * or made from an image carry `label`, a strip naming the song and file; text
 * pages already open with the same words as a heading.
 */
type PreparedAttachment =
  | { kind: 'pdf'; bytes: Uint8Array; label: Uint8Array | null }
  | { kind: 'image'; bytes: Uint8Array; type: 'png' | 'jpeg'; label: Uint8Array | null };

/** The page label strip; without it the file still goes in, just unlabelled. */
const labelOrNull = async (label: string): Promise<Uint8Array | null> => {
  try {
    return await printPart(songBookLabelPrintOptions(label));
  } catch (error) {
    console.warn('Song book: a page label could not be written', error);
    return null;
  }
};

const prepareImage = async (file: File, label: Uint8Array | null): Promise<PreparedAttachment> => {
  const bytes = await file.bytes();
  const type = embeddableImageType(bytes);
  if (type) return { kind: 'image', bytes, type, label };
  // WebP and GIF cannot go into a PDF as they are; the OS re-encodes them as PNG.
  const rendered = await ImageManipulator.manipulate(file.uri).renderAsync();
  const png = await rendered.saveAsync({ format: SaveFormat.PNG });
  const converted = new File(png.uri);
  try {
    return { kind: 'image', bytes: await converted.bytes(), type: 'png', label };
  } finally {
    if (converted.exists) converted.delete();
  }
};

const prepare = async (folder: Directory, attachment: SongBookAttachment, songTitle: string): Promise<PreparedAttachment> => {
  const { material, format } = attachment;
  const heading = songBookFileHeading(songTitle, material.title);
  const labelText = songBookPageLabel(songTitle, material.title);
  switch (format) {
    case 'pdf': {
      const bytes = await (await download(folder, attachment)).bytes();
      return { kind: 'pdf', bytes, label: await labelOrNull(labelText) };
    }
    case 'image': {
      const file = await download(folder, attachment);
      return prepareImage(file, await labelOrNull(labelText));
    }
    case 'text': {
      const body = await (await download(folder, attachment)).text();
      return { kind: 'pdf', bytes: await printPart(songBookTextPrintOptions({ title: heading, body })), label: null };
    }
    case 'document': {
      const document = await api.fileDocument(material.file_id, material.version_id ?? undefined);
      const bytes = await printPart(songBookTextPrintOptions({ title: heading, body: document.body }));
      return { kind: 'pdf', bytes, label: null };
    }
    case 'docx': {
      const body = await docxText(await (await download(folder, attachment)).bytes());
      return { kind: 'pdf', bytes: await printPart(songBookTextPrintOptions({ title: heading, body })), label: null };
    }
    case 'unsupported':
      throw new UnsupportedAttachmentError(`${material.filename ?? material.title} cannot be converted on this device.`);
  }
};

/** Copies every page of a PDF onto the end of `book`; null for an encrypted file. */
const appendPdf = async (book: PDFDocument, bytes: Uint8Array): Promise<PDFPage[] | null> => {
  const part = await PDFDocument.load(bytes, { ignoreEncryption: true });
  // An encrypted file loads, but its pages would copy across unreadable.
  if (part.isEncrypted) return null;
  const pages = await book.copyPages(part, part.getPageIndices());
  for (const page of pages) book.addPage(page);
  return pages;
};

/** Stamps the song/file label at the shown top-left of each page, upright whatever its rotation. */
const stampLabel = async (book: PDFDocument, pages: readonly PDFPage[], label: Uint8Array): Promise<void> => {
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
    // while its content still shows through; then Multiply, because iOS prints
    // the strip on an opaque white page and white multiplied leaves the wash
    // as it is, so only the label's words are added to it.
    page.drawRectangle({ ...box, rotate: degrees(rotate), color: rgb(1, 1, 1), opacity: SONG_BOOK_LABEL.backdropOpacity });
    page.drawPage(strip, { ...box, rotate: degrees(rotate), blendMode: BlendMode.Multiply });
  }
};

const appendPrepared = async (book: PDFDocument, prepared: PreparedAttachment): Promise<boolean> => {
  let pages: PDFPage[] | null;
  if (prepared.kind === 'pdf') {
    pages = await appendPdf(book, prepared.bytes);
  } else {
    const image = prepared.type === 'png' ? await book.embedPng(prepared.bytes) : await book.embedJpg(prepared.bytes);
    const { pageWidth, pageHeight, ...placement } = songBookImagePlacement(image.width, image.height);
    const page = book.addPage([pageWidth, pageHeight]);
    page.drawImage(image, placement);
    pages = [page];
  }
  if (!pages) return false;
  if (prepared.label) await stampLabel(book, pages, prepared.label);
  return true;
};

/** Adds one chosen file to the book; false (and a warning) when it could not be. */
const appendAttachment = async (
  folder: Directory,
  book: PDFDocument,
  attachment: SongBookAttachment,
  songTitle: string,
): Promise<boolean> => {
  try {
    return await appendPrepared(book, await prepare(folder, attachment, songTitle));
  } catch (error) {
    if (!(error instanceof UnsupportedAttachmentError)) {
      console.warn('Song book: an attached file could not be added', error);
    }
    return false;
  }
};

/** Builds the whole book into a fresh private folder, named as the website names it. */
export const writeSongBookPdf = async ({ book, attachments }: SongBookExportInput): Promise<SongBookPdfFile> => {
  clearSongBooks();
  const folder = new Directory(bookRoot(), newIdempotencyKey());
  folder.create({ intermediates: true, idempotent: true });

  const output = await PDFDocument.create();
  output.setTitle(serviceSongBookTitle(book));
  const skipped: SkippedSongBookFile[] = [];

  await appendPdf(output, await printPart(songBookCoverPrintOptions(book)));

  const chartPages = (song: ServiceSongBookSong): Promise<Uint8Array> =>
    printPart(chartPdfPrintOptions(serviceSongBookChartDocument(song, book.locale)));

  // One part at a time: the OS print renderer lays out one document at once.
  for (const song of book.songs) {
    // A song uploaded only as files is those files; otherwise its chart comes first.
    if (song.hasChart) await appendPdf(output, await chartPages(song));

    let appended = 0;
    for (const attachment of attachments.get(song.itemId) ?? []) {
      if (await appendAttachment(folder, output, attachment, song.title)) appended += 1;
      else skipped.push({ songTitle: song.title, fileTitle: attachment.material.title });
    }

    // Neither a chart nor a file: a page saying what is missing, never a silent gap.
    if (!song.hasChart && appended === 0) await appendPdf(output, await chartPages(song));
  }

  const written = new File(folder, `${newIdempotencyKey()}.pdf`);
  written.create();
  written.write(await output.save());
  // `rename` takes the name as written; joining it into a `File` path would
  // percent-encode it (a share sheet then reads "Sunday%20Service.pdf").
  written.rename(songBookPdfName(book));
  return { uri: written.uri, pages: output.getPageCount(), skipped };
};

/** Writes the book, opens the share sheet with it, and deletes it once the sheet closes. */
export const shareSongBookPdf = async (input: SongBookExportInput, dialogTitle: string): Promise<SongBookPdfFile> => {
  try {
    const pdf = await writeSongBookPdf(input);
    await Sharing.shareAsync(pdf.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle });
    return pdf;
  } finally {
    clearSongBooks();
  }
};

/** Writes the book and opens the OS print preview of its pages (print or save from there). */
export const printSongBookPdf = async (input: SongBookExportInput): Promise<SongBookPdfFile> => {
  try {
    const pdf = await writeSongBookPdf(input);
    await Print.printAsync({ uri: pdf.uri });
    return pdf;
  } finally {
    clearSongBooks();
  }
};
