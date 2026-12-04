/**
 * Plain text set as letter-size PDF pages, for documents attached to a song
 * (a `.txt` or Markdown upload, an in-app text document, a Word file's text).
 *
 * The pages are built in the same intermediate shape the chart measurer
 * produces, so they go through the same writer and get the same Unicode font
 * fallback: a Vietnamese lyric sheet comes out readable, not as boxes.
 */

import { CHART_PAGE, SONG_BOOK_LABEL } from '@service-center/shared';
import { loadUnicodeChartFonts, unicodeChartFamilies } from './fonts';
import type { ChartPdfDocument, ChartPdfPage, ChartPdfText, ChartPdfTextStyle } from './types';

export interface TextPdfInput {
  /** Printed at the top of the first page, and the PDF's title. */
  title: string;
  body: string;
}

/** How wide a run of text is, in points, at a size in points. */
export type MeasureText = (text: string, size: number, bold: boolean) => number;

const MARGIN_PT = CHART_PAGE.marginIn * 72;
const TITLE_SIZE = 14;
const BODY_SIZE = 11;
const BODY_LINE_PT = 15;
const TITLE_GAP_PT = 10;
const INK = { r: 17, g: 17, b: 17 };

const titleStyle: ChartPdfTextStyle = { family: 'helvetica', bold: true, size: TITLE_SIZE, color: INK };
const bodyStyle: ChartPdfTextStyle = { family: 'helvetica', bold: false, size: BODY_SIZE, color: INK };

/** Canvas text metrics, in a sans face close to the PDF's Helvetica. */
const canvasMeasure = (): MeasureText => {
  const context = document.createElement('canvas').getContext('2d');
  return (text, size, bold) => {
    if (!context) return text.length * size * 0.55;
    context.font = `${bold ? 'bold ' : ''}${size}px Helvetica, Arial, sans-serif`;
    return context.measureText(text).width;
  };
};

/** Splits one paragraph into lines no wider than `width`, breaking long words if it must. */
const wrapParagraph = (paragraph: string, width: number, measure: (text: string) => number): string[] => {
  const words = paragraph.replace(/\t/g, '    ').split(/(\s+)/);
  const lines: string[] = [];
  let line = '';

  const pushWord = (word: string) => {
    let rest = word;
    while (measure(rest) > width && rest.length > 1) {
      let cut = rest.length - 1;
      while (cut > 1 && measure(rest.slice(0, cut)) > width) cut -= 1;
      lines.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    line = rest;
  };

  for (const word of words) {
    if (!word) continue;
    const candidate = line + word;
    if (measure(candidate.trimEnd()) <= width) {
      line = candidate;
    } else if (/^\s+$/.test(word)) {
      lines.push(line.trimEnd());
      line = '';
    } else {
      if (line.trim()) lines.push(line.trimEnd());
      pushWord(word);
    }
  }
  lines.push(line.trimEnd());
  return lines;
};

/** Lays the text out on as many pages as it needs. */
export const layoutTextPdf = ({ title, body }: TextPdfInput, measure: MeasureText = canvasMeasure()): ChartPdfDocument => {
  const widthPt = CHART_PAGE.widthIn * 72;
  const heightPt = CHART_PAGE.heightIn * 72;
  const textWidth = widthPt - MARGIN_PT * 2;
  const bottom = heightPt - MARGIN_PT;

  const pages: ChartPdfPage[] = [];
  let texts: ChartPdfText[] = [];
  let baseline = MARGIN_PT;

  const newPage = () => {
    texts = [];
    pages.push({ boxes: [], texts });
    baseline = MARGIN_PT;
  };
  newPage();

  for (const line of wrapParagraph(title, textWidth, (text) => measure(text, TITLE_SIZE, true))) {
    baseline += TITLE_SIZE * 1.25;
    texts.push({ text: line, x: MARGIN_PT, baseline, width: 0, style: titleStyle });
  }
  baseline += TITLE_GAP_PT;

  const paragraphs = body.replace(/\r\n?/g, '\n').split('\n');
  for (const paragraph of paragraphs) {
    for (const line of wrapParagraph(paragraph, textWidth, (text) => measure(text, BODY_SIZE, false))) {
      if (baseline + BODY_LINE_PT > bottom) newPage();
      baseline += BODY_LINE_PT;
      if (line) texts.push({ text: line, x: MARGIN_PT, baseline, width: 0, style: bodyStyle });
    }
  }

  return { title, widthPt, heightPt, pages };
};

/** The text as PDF bytes, written by the chart PDF writer. */
export const textPdfBytes = async (input: TextPdfInput): Promise<ArrayBuffer> => {
  const laidOut = layoutTextPdf(input);
  const fonts = await loadUnicodeChartFonts(unicodeChartFamilies(laidOut));
  const { writeChartPdf } = await import('./pdf');
  return writeChartPdf(laidOut, fonts).output('arraybuffer');
};

const LABEL_INK = { r: 85, g: 85, b: 85 };
const labelStyle: ChartPdfTextStyle = { family: 'helvetica', bold: false, size: SONG_BOOK_LABEL.fontSizePt, color: LABEL_INK };

/** Cuts the text back, word by word if it can, until it fits with an ellipsis. */
const fitOnOneLine = (text: string, width: number, measure: (value: string) => number): string => {
  const line = text.replace(/\s+/g, ' ').trim();
  if (measure(line) <= width) return line;
  let cut = line.length;
  while (cut > 0 && measure(`${line.slice(0, cut).trimEnd()}…`) > width) cut -= 1;
  return `${line.slice(0, cut).trimEnd()}…`;
};

/**
 * The song book's page label (`Song — File`) as a one-line strip the size of
 * `SONG_BOOK_LABEL`, to be stamped onto pages copied from attached files.
 */
export const layoutLabelPdf = (label: string, measure: MeasureText = canvasMeasure()): ChartPdfDocument => {
  const text = fitOnOneLine(label, SONG_BOOK_LABEL.widthPt, (value) => measure(value, SONG_BOOK_LABEL.fontSizePt, false));
  return {
    title: label,
    widthPt: SONG_BOOK_LABEL.widthPt,
    heightPt: SONG_BOOK_LABEL.heightPt,
    // A baseline that leaves room for descenders inside the strip.
    pages: [{ boxes: [], texts: [{ text, x: 0, baseline: SONG_BOOK_LABEL.fontSizePt, width: 0, style: labelStyle }] }],
  };
};

/** The label strip as PDF bytes, with the same Unicode fonts as every other page. */
export const labelPdfBytes = async (label: string): Promise<ArrayBuffer> => {
  const laidOut = layoutLabelPdf(label);
  const fonts = await loadUnicodeChartFonts(unicodeChartFamilies(laidOut));
  const { writeChartPdf } = await import('./pdf');
  return writeChartPdf(laidOut, fonts).output('arraybuffer');
};
