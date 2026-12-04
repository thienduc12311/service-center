import { describe, expect, it } from 'vitest';
import type { ServiceSongBookDocument } from '@service-center/shared';
import {
  embeddableImageType,
  songBookCoverPrintOptions,
  songBookLabelPrintOptions,
  songBookPdfName,
  songBookTextHtml,
  songBookTextPrintOptions,
} from './song-book';

const book: ServiceSongBookDocument = {
  locale: 'en',
  title: 'Sunday Service',
  dateLabel: 'Sunday, March 7, 2027',
  organizationName: 'Grace',
  location: null,
  songs: [],
};

describe('song book print parts', () => {
  it('prints the cover on landscape letter paper, edge to edge', () => {
    const cover = songBookCoverPrintOptions(book);
    expect([cover.width, cover.height]).toEqual([792, 612]);
    expect(cover.margins).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    expect(cover.html).toContain('Sunday Service');
  });

  it('sets a text document as escaped text on portrait letter pages inside the chart margins', () => {
    const page = songBookTextPrintOptions({ title: 'Amazing Grace — Lyrics', body: '<script>alert(1)</script>\nLine two' });
    expect([page.width, page.height]).toEqual([612, 792]);
    expect(page.margins.top).toBe(36);
    expect(page.html).not.toContain('<script>');
    expect(page.html).toContain('&lt;script&gt;');
    expect(songBookTextHtml({ title: 'A & B', body: '' })).toContain('<h1>A &amp; B</h1>');
  });

  it('prints the page label as a one-line strip, text only, escaped', () => {
    const strip = songBookLabelPrintOptions('Chúa Là <Tình Yêu>\n — Lead sheet');
    expect([strip.width, strip.height]).toEqual([468, 12]);
    expect(strip.html).toContain('Chúa Là &lt;Tình Yêu&gt; — Lead sheet');
    expect(strip.html).toContain('background: transparent');
    expect(strip.html).toContain('white-space: nowrap');
  });

  it('is named as the website names the same book', () => {
    expect(songBookPdfName(book)).toBe('Sunday Service - Song Book.pdf');
  });
});

describe('embeddableImageType', () => {
  it('recognises PNG and JPEG by their signatures, whatever the file is called', () => {
    expect(embeddableImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]))).toBe('png');
    expect(embeddableImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpeg');
  });

  it('leaves WebP, GIF and anything else to be re-encoded', () => {
    expect(embeddableImageType(new TextEncoder().encode('RIFF....WEBP'))).toBeNull();
    expect(embeddableImageType(new TextEncoder().encode('GIF89a'))).toBeNull();
    expect(embeddableImageType(new Uint8Array())).toBeNull();
  });
});
