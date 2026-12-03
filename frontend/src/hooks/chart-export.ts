import { useMutation } from '@tanstack/react-query';
import type { ChartDocument } from '@service-center/shared';
import { exportChartPdf } from '../lib/chart-export';
import { exportServiceSongBookPdf, type SongBookExportInput, type SongBookExportResult } from '../lib/chart-export/song-book';

export interface ChartPdfExport {
  /** Builds the PDF and downloads it. Safe to call from an onClick. */
  download: (chart: ChartDocument) => void;
  /** True while the chart is being laid out and written. */
  isExporting: boolean;
  /** Whatever went wrong, for an `ErrorNotice`. */
  error: unknown;
}

/**
 * Downloading a chart as a PDF, with the state a button needs around it.
 *
 * The PDF writer chunk (~390 KB) loads on demand when the user exports rather
 * than eagerly on every arrangement or plan page visit.
 */
export const useChartPdfExport = (): ChartPdfExport => {
  const mutation = useMutation<void, Error, ChartDocument>({ mutationFn: exportChartPdf });

  return {
    download: mutation.mutate,
    isExporting: mutation.isPending,
    error: mutation.error,
  };
};

export interface SongBookPdfExport {
  /** Builds the song book PDF and downloads it. Safe to call from an onClick. */
  download: (input: SongBookExportInput) => void;
  /** True while the cover and charts are laid out and the files merged in. */
  isExporting: boolean;
  /** The last finished export: which attached files it had to leave out. */
  result: SongBookExportResult | undefined;
  /** Whatever went wrong, for an `ErrorNotice`. */
  error: unknown;
}

/** Downloading a plan's service song book as one PDF, with its button state. */
export const useSongBookPdfExport = (): SongBookPdfExport => {
  const mutation = useMutation<SongBookExportResult, Error, SongBookExportInput>({ mutationFn: exportServiceSongBookPdf });

  return {
    download: mutation.mutate,
    isExporting: mutation.isPending,
    result: mutation.data,
    error: mutation.error,
  };
};
