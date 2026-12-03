/**
 * Locale-aware presentation of dates, times and numbers.
 *
 * Language changes only how a value is *displayed*. Stored instants, the
 * organization timezone, recurrence and week-start rules, `<input type=date>`
 * values and machine exports (CSV, ICS) are untouched: callers keep passing
 * the same instants and zones they already use, plus a display locale.
 */

import { formatLocaleFor, isSupportedLocale, type SupportedLocale } from './locales.js';

/** A supported language or an explicit `Intl` locale tag. */
export type DisplayLocale = SupportedLocale | (string & {});

const intlLocale = (locale: DisplayLocale): string => (isSupportedLocale(locale) ? formatLocaleFor(locale) : locale);

const MAX_CACHE_ENTRIES = 128;

const cachedGet = <V>(cache: Map<string, V>, key: string, create: () => V): V => {
  const existing = cache.get(key);
  if (existing !== undefined) return existing;
  const value = create();
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, value);
  return value;
};

const dateTimeFormatterCache = new Map<string, Intl.DateTimeFormat>();
const numberFormatterCache = new Map<string, Intl.NumberFormat>();
const weekdayNamesCache = new Map<string, readonly string[]>();
const monthNamesCache = new Map<string, readonly string[]>();

type ListFormatter = { format(list: readonly string[]): string };
const listFormatterCache = new Map<string, ListFormatter>();

const getDateTimeFormatter = (
  locale: string,
  cacheKey: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat =>
  cachedGet(dateTimeFormatterCache, `${locale}|${cacheKey}`, () => new Intl.DateTimeFormat(locale, options));

const getNumberFormatter = (locale: string, options: Intl.NumberFormatOptions): Intl.NumberFormat => {
  const key = `${locale}|${JSON.stringify(options)}`;
  return cachedGet(numberFormatterCache, key, () => new Intl.NumberFormat(locale, options));
};

/** Named presets so call sites never assemble `Intl` option bags ad hoc. */
export type DateStyle =
  /** "Sun, Oct 25" */
  | 'short'
  /** "Sunday, October 25, 2026" */
  | 'long'
  /** "Oct 25, 2026" */
  | 'medium'
  /** "October 2026" */
  | 'monthYear'
  /** "Sun" */
  | 'weekday'
  /** "Oct 25" */
  | 'dayMonth'
  /** "October 25, 2026" */
  | 'longDate';

const DATE_OPTIONS: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  short: { weekday: 'short', month: 'short', day: 'numeric' },
  long: { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' },
  medium: { month: 'short', day: 'numeric', year: 'numeric' },
  monthYear: { month: 'long', year: 'numeric' },
  weekday: { weekday: 'short' },
  dayMonth: { month: 'short', day: 'numeric' },
  longDate: { month: 'long', day: 'numeric', year: 'numeric' },
};

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Formats a calendar date (`YYYY-MM-DD`, e.g. `plans.service_date`) without
 * shifting it: the date is built in UTC and formatted in UTC, so a viewer
 * west of Greenwich never sees the previous day. Invalid input is returned
 * unchanged rather than rendered as "Invalid Date".
 */
export const formatCalendarDate = (value: string, locale: DisplayLocale, style: DateStyle = 'short'): string => {
  const match = DATE_ONLY.exec(value.slice(0, 10));
  if (!match) return value;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(date.getTime())) return value;
  const resolved = intlLocale(locale);
  return getDateTimeFormatter(resolved, `cal:${style}`, { ...DATE_OPTIONS[style], timeZone: 'UTC' }).format(date);
};

/** Options for formatting an instant. Omit `timeZone` to use the viewer's zone. */
export interface InstantFormatOptions {
  timeZone?: string;
}

const toInstant = (value: string | number | Date): Date => (value instanceof Date ? new Date(value.getTime()) : new Date(value));

const effectiveTimeZone = (explicit?: string): string =>
  explicit ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';

/** The date part of an instant in a zone (organization zone for schedules). */
export const formatInstantDate = (
  value: string | number | Date,
  locale: DisplayLocale,
  style: DateStyle = 'short',
  options: InstantFormatOptions = {},
): string => {
  const date = toInstant(value);
  if (Number.isNaN(date.getTime())) return '';
  const resolved = intlLocale(locale);
  const tz = effectiveTimeZone(options.timeZone);
  return getDateTimeFormatter(resolved, `date:${style}:${tz}`, {
    ...DATE_OPTIONS[style],
    ...(tz ? { timeZone: tz } : {}),
  }).format(date);
};

/** "9:00 AM" / "09:00" in a zone. */
export const formatInstantTime = (value: string | number | Date, locale: DisplayLocale, options: InstantFormatOptions = {}): string => {
  const date = toInstant(value);
  if (Number.isNaN(date.getTime())) return '';
  const resolved = intlLocale(locale);
  const tz = effectiveTimeZone(options.timeZone);
  return getDateTimeFormatter(resolved, `time:${tz}`, {
    hour: 'numeric',
    minute: '2-digit',
    ...(tz ? { timeZone: tz } : {}),
  }).format(date);
};

/** "Sun, Oct 25 · 9:00 AM" in a zone. */
export const formatInstantDateTime = (
  value: string | number | Date,
  locale: DisplayLocale,
  options: InstantFormatOptions & { dateStyle?: DateStyle } = {},
): string => {
  const date = formatInstantDate(value, locale, options.dateStyle ?? 'short', options);
  const time = formatInstantTime(value, locale, options);
  return date && time ? `${date} · ${time}` : date || time;
};

export const formatNumber = (value: number, locale: DisplayLocale, options: Intl.NumberFormatOptions = {}): string =>
  getNumberFormatter(intlLocale(locale), options).format(value);

const PERCENT_OPTIONS: Intl.NumberFormatOptions = { style: 'percent', maximumFractionDigits: 0 };

export const formatPercent = (fraction: number, locale: DisplayLocale): string =>
  getNumberFormatter(intlLocale(locale), PERCENT_OPTIONS).format(fraction);

/**
 * Short weekday names starting on Sunday — the week start stays the
 * application's scheduling rule, independent of language.
 */
export const weekdayNames = (locale: DisplayLocale, width: 'short' | 'narrow' | 'long' = 'short'): string[] => {
  const resolved = intlLocale(locale);
  const cached = cachedGet(weekdayNamesCache, `${resolved}|${width}`, () => {
    const formatter = getDateTimeFormatter(resolved, `weekday:${width}`, { weekday: width, timeZone: 'UTC' });
    // 2026-01-04 is a Sunday.
    return Array.from({ length: 7 }, (_, index) => formatter.format(new Date(Date.UTC(2026, 0, 4 + index))));
  });
  return [...cached];
};

/** Month names, January first. */
export const monthNames = (locale: DisplayLocale, width: 'short' | 'long' = 'long'): string[] => {
  const resolved = intlLocale(locale);
  const cached = cachedGet(monthNamesCache, `${resolved}|${width}`, () => {
    const formatter = getDateTimeFormatter(resolved, `month:${width}`, { month: width, timeZone: 'UTC' });
    return Array.from({ length: 12 }, (_, index) => formatter.format(new Date(Date.UTC(2026, index, 1))));
  });
  return [...cached];
};

/**
 * Joins already-translated items as a list. Uses `Intl.ListFormat` where the
 * runtime has it (Hermes may not) and a comma join otherwise.
 */
export const formatList = (items: readonly string[], locale: DisplayLocale): string => {
  const ListFormat = (Intl as typeof Intl & { ListFormat?: new (locale: string, options: { type: 'conjunction' }) => ListFormatter }).ListFormat;
  if (ListFormat) {
    const resolved = intlLocale(locale);
    return cachedGet(listFormatterCache, resolved, () => new ListFormat(resolved, { type: 'conjunction' })).format(items);
  }
  return items.join(', ');
};
