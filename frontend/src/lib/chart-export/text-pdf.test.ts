import { describe, expect, it } from 'vitest';
import { layoutLabelPdf, layoutTextPdf, type MeasureText } from './text-pdf';

/** Every character is half its font size wide: easy to reason about. */
const measure: MeasureText = (text, size) => text.length * size * 0.5;

describe('layoutTextPdf', () => {
  it('sets the title in bold, then the body line by line on letter paper', () => {
    const doc = layoutTextPdf({ title: 'Amazing Grace — Lyrics', body: 'Verse one\n\nVerse two' }, measure);

    expect(doc).toMatchObject({ title: 'Amazing Grace — Lyrics', widthPt: 612, heightPt: 792 });
    expect(doc.pages).toHaveLength(1);
    const texts = doc.pages[0]!.texts;
    expect(texts.map((run) => [run.text, run.style.bold])).toEqual([
      ['Amazing Grace — Lyrics', true],
      ['Verse one', false],
      ['Verse two', false],
    ]);
    // The blank line is kept as space between the verses.
    expect(texts[2]!.baseline - texts[1]!.baseline).toBe(30);
  });

  it('wraps long lines within the margins and breaks words longer than a line', () => {
    const word = 'x'.repeat(120);
    const doc = layoutTextPdf({ title: 'T', body: `${'word '.repeat(40)}\n${word}` }, measure);
    const textWidth = 612 - 72;

    for (const run of doc.pages[0]!.texts) {
      expect(measure(run.text, run.style.size, run.style.bold)).toBeLessThanOrEqual(textWidth);
    }
    expect(doc.pages[0]!.texts.map((run) => run.text).join('')).toContain(word.slice(0, 90));
  });

  it('continues onto new pages when the text runs long', () => {
    const doc = layoutTextPdf({ title: 'T', body: Array.from({ length: 120 }, (_, index) => `Line ${index}`).join('\n') }, measure);

    expect(doc.pages.length).toBeGreaterThan(1);
    for (const page of doc.pages) {
      for (const run of page.texts) expect(run.baseline).toBeLessThanOrEqual(792 - 36);
    }
    expect(doc.pages.flatMap((page) => page.texts).filter((run) => run.text.startsWith('Line '))).toHaveLength(120);
  });
});

describe('layoutLabelPdf', () => {
  it('sets the label on one line of a strip the size the book stamps', () => {
    const doc = layoutLabelPdf('Amazing Grace — Lead sheet', measure);
    expect(doc).toMatchObject({ widthPt: 468, heightPt: 12 });
    expect(doc.pages[0]!.texts.map((run) => [run.text, run.style.size])).toEqual([['Amazing Grace — Lead sheet', 8]]);
  });

  it('cuts a label too long for the strip back to fit, with an ellipsis', () => {
    const doc = layoutLabelPdf(`Song — ${'very long file name '.repeat(20)}`, measure);
    const [run] = doc.pages[0]!.texts;
    expect(run!.text.endsWith('…')).toBe(true);
    expect(measure(run!.text, 8, false)).toBeLessThanOrEqual(468);
  });
});
