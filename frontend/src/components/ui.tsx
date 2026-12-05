import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode, RefObject, SelectHTMLAttributes } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isOneOf } from '@service-center/shared';
import { avatarColor, initials } from '../lib/format';
import { useErrorText } from '../i18n';
import { usePopupMenu } from '../hooks/usePopupMenu';
import { Icon, type IconName } from './icons';
import { Select } from './Select';

/* -------------------------------------------------------------------------
 * Actions
 * ---------------------------------------------------------------------- */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-b from-brand-500 to-brand-600 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_1px_2px_rgb(79_70_229/0.35),0_4px_12px_-4px_rgb(79_70_229/0.4)] hover:from-brand-500 hover:to-brand-700 hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_2px_4px_rgb(79_70_229/0.35),0_8px_18px_-6px_rgb(79_70_229/0.45)] focus-visible:outline-brand-600 active:scale-[0.985]',
  secondary:
    'bg-app-surface text-slate-700 shadow-[0_1px_2px_rgb(15_23_42/0.05)] ring-1 ring-inset ring-slate-300/90 hover:bg-slate-50 hover:text-slate-900 hover:ring-slate-400/70 active:scale-[0.985] dark:bg-slate-900/90 dark:text-slate-200 dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.05)] dark:ring-white/[0.12] dark:hover:bg-slate-800/90 dark:hover:text-white dark:hover:ring-white/20',
  ghost:
    'text-slate-600 hover:bg-slate-100/90 hover:text-slate-900 active:scale-[0.985] dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white',
  danger:
    'bg-gradient-to-b from-rose-500 to-app-danger text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.2),0_1px_2px_rgb(225_29_72/0.35)] hover:from-rose-600 hover:to-app-danger-pressed active:scale-[0.985]',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[13px] gap-1.5',
  md: 'h-9 px-3.5 text-sm gap-2',
  lg: 'h-11 px-5 text-[15px] gap-2',
};

const ICON_SIZES: Record<ButtonSize, string> = { sm: 'size-3.5', md: 'size-4', lg: 'size-[18px]' };

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  /** A leading glyph; the label stays the accessible name. */
  icon?: IconName;
}

export const Button = ({
  variant = 'primary',
  size = 'md',
  className = '',
  loading = false,
  icon,
  children,
  ...props
}: ButtonProps) => (
  <button
    {...props}
    disabled={props.disabled || loading}
    className={`button inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap font-medium
      outline-offset-2 transition-all duration-150 focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100
      ${SIZES[size]} ${VARIANTS[variant]} ${className}`}
  >
    {loading ? <Spinner className={ICON_SIZES[size]} /> : icon ? <Icon name={icon} className={ICON_SIZES[size]} /> : null}
    {children}
  </button>
);

export interface CopyButtonProps {
  value: string;
  size?: ButtonSize;
  variant?: ButtonVariant;
  className?: string;
}

/** Copies text to the clipboard and briefly confirms with a check icon. */
export const CopyButton = ({ value, size = 'sm', variant = 'secondary', className = '' }: CopyButtonProps) => {
  const { t } = useTranslation('common');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      icon={copied ? 'check' : 'copy'}
      className={copied ? `!text-emerald-700 !ring-emerald-500/30 dark:!text-emerald-300 ${className}` : className}
      onClick={() => {
        void navigator.clipboard.writeText(value).then(() => setCopied(true));
      }}
    >
      {copied ? t('actions.copied') : t('actions.copy')}
    </Button>
  );
};

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  /** Required: an icon alone has no accessible name. */
  label: string;
  size?: 'sm' | 'md';
}

/** A square, borderless target for a single glyph (toolbars, row actions). */
export const IconButton = ({ icon, label, size = 'md', className = '', ...props }: IconButtonProps) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    {...props}
    className={`inline-grid shrink-0 cursor-pointer place-items-center rounded-xl text-slate-500 transition-all duration-150
      hover:bg-slate-100 hover:text-slate-900 active:scale-95
      focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-40
      dark:text-slate-400 dark:hover:bg-white/[0.07] dark:hover:text-white ${size === 'sm' ? 'size-8' : 'size-9'} ${className}`}
  >
    <Icon name={icon} className={size === 'sm' ? 'size-4' : 'size-[18px]'} />
  </button>
);

export const Spinner = ({ className = 'size-5' }: { className?: string }) => (
  <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle className="opacity-20" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3.5" />
    <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v3.5A4.5 4.5 0 007.5 12H4z" />
  </svg>
);

/* -------------------------------------------------------------------------
 * Data display
 * ---------------------------------------------------------------------- */

export const Badge = ({ tone, children }: { tone: string; children: ReactNode }) => (
  <span
    className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.01em] ring-1 ring-inset ${tone}`}
  >
    {children}
  </span>
);

export const Avatar = ({
  name,
  url,
  size = 'md',
}: {
  name: string | null | undefined;
  url?: string | null;
  size?: 'sm' | 'md' | 'lg';
}) => {
  const dimensions = { sm: 'size-7 text-[11px]', md: 'size-9 text-xs', lg: 'size-12 text-sm' }[size];
  if (url) {
    return (
      <img
        src={url}
        alt={name ?? ''}
        className={`${dimensions} shrink-0 rounded-full object-cover ring-2 ring-white shadow-xs dark:ring-slate-900`}
      />
    );
  }
  return (
    <span
      className={`${dimensions} ${avatarColor(name ?? '?')} inline-flex shrink-0 items-center justify-center rounded-full font-semibold ring-2 ring-white dark:ring-slate-900`}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
};

export interface DateTileProps {
  /** ISO instant or date. */
  value: string;
  /** Muted styling, for past dates. */
  muted?: boolean;
  className?: string;
  /** IANA zone to read an instant in (the organization's); the viewer's when absent. */
  timeZone?: string;
}

/** A calendar-page tile (month over day) that anchors a dated row or card. */
export const DateTile = ({ value, muted = false, className = '', timeZone }: DateTileProps) => {
  const { i18n } = useTranslation();
  const date = new Date(value);
  const zone = timeZone ? { timeZone } : {};
  const month = new Intl.DateTimeFormat(i18n.language, { month: 'short', ...zone }).format(date);
  const day = new Intl.DateTimeFormat(i18n.language, { day: 'numeric', ...zone }).format(date);
  const weekday = new Intl.DateTimeFormat(i18n.language, { weekday: 'short', ...zone }).format(date);
  return (
    <div
      aria-hidden="true"
      className={`flex w-14 shrink-0 flex-col items-center overflow-hidden rounded-xl text-center ring-1 ring-inset shadow-xs ${
        muted
          ? 'bg-slate-50 ring-slate-200/90 dark:bg-slate-800/50 dark:ring-white/[0.08]'
          : 'bg-white ring-brand-200/80 dark:bg-brand-500/[0.09] dark:ring-brand-400/25'
      } ${className}`}
    >
      <span
        className={`w-full py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] ${
          muted
            ? 'bg-slate-200/80 text-slate-500 dark:bg-slate-700/60 dark:text-slate-300'
            : 'bg-gradient-to-r from-brand-600 to-violet-600 text-white'
        }`}
      >
        {month}
      </span>
      <span
        className={`pt-1 font-display text-xl leading-none font-bold tabular-nums ${
          muted ? 'text-slate-500 dark:text-slate-400' : 'text-slate-900 dark:text-white'
        }`}
      >
        {day}
      </span>
      <span className="pb-1.5 pt-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {weekday}
      </span>
    </div>
  );
};

type StatTone = 'brand' | 'green' | 'amber' | 'rose' | 'slate';

const STAT_TONES: Record<StatTone, { icon: string; glow: string }> = {
  brand: {
    icon: 'bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-200/70 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-400/25',
    glow: 'from-brand-500/12 via-brand-500/5 to-transparent dark:from-brand-400/15',
  },
  green: {
    icon: 'bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25',
    glow: 'from-emerald-500/12 via-emerald-500/5 to-transparent dark:from-emerald-400/15',
  },
  amber: {
    icon: 'bg-amber-50 text-amber-600 ring-1 ring-inset ring-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/25',
    glow: 'from-amber-500/14 via-amber-500/5 to-transparent dark:from-amber-400/15',
  },
  rose: {
    icon: 'bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/25',
    glow: 'from-rose-500/12 via-rose-500/5 to-transparent dark:from-rose-400/15',
  },
  slate: {
    icon: 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:ring-white/10',
    glow: 'from-slate-400/10 via-slate-400/5 to-transparent dark:from-slate-400/10',
  },
};

export interface StatCardProps {
  label: string;
  value: ReactNode;
  icon: IconName;
  tone?: StatTone;
  /** Short supporting copy under the value. */
  hint?: ReactNode;
  /** Makes the whole tile a link. */
  to?: string;
}

/** A headline number with its label, for dashboard and report summaries. */
export const StatCard = ({ label, value, icon, tone = 'brand', hint, to }: StatCardProps) => {
  const palette = STAT_TONES[tone];
  const body = (
    <div className="relative flex items-start gap-3.5 overflow-hidden p-4 sm:p-5">
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-8 -right-8 size-28 rounded-full bg-radial ${palette.glow}`}
      />
      <span className={`relative grid size-11 shrink-0 place-items-center rounded-xl ${palette.icon}`}>
        <Icon name={icon} className="size-5" />
      </span>
      <div className="relative min-w-0 flex-1">
        <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <p className="mt-1 font-display text-[26px] leading-none font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">
          {value}
        </p>
        {hint && <p className="mt-1.5 truncate text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
      </div>
      {to && (
        <Icon
          name="chevronRight"
          className="relative mt-1 size-4 shrink-0 text-slate-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-brand-600 dark:text-slate-600 dark:group-hover:text-brand-300"
        />
      )}
    </div>
  );
  return to ? (
    <Link to={to} className="card card-interactive group block overflow-hidden">
      {body}
    </Link>
  ) : (
    <div className="card overflow-hidden">{body}</div>
  );
};

/* -------------------------------------------------------------------------
 * Structure
 * ---------------------------------------------------------------------- */

export interface PageHeaderProps {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** Small context line above the title (a section or count). */
  eyebrow?: ReactNode;
  /** A "back" link shown above the title, for detail pages. */
  back?: { to: string; label: string };
}

export const PageHeader = ({ title, subtitle, actions, eyebrow, back }: PageHeaderProps) => (
  <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 sm:mb-8">
    <div className="min-w-0 max-w-3xl">
      {back && (
        <Link
          to={back.to}
          className="group mb-2.5 inline-flex items-center gap-1 rounded-lg text-sm font-medium text-slate-500 transition hover:text-brand-700 dark:text-slate-400 dark:hover:text-brand-200"
        >
          <Icon name="chevronLeft" className="size-4 transition-transform duration-150 group-hover:-translate-x-0.5" />
          {back.label}
        </Link>
      )}
      {eyebrow && (
        <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-brand-700 ring-1 ring-inset ring-brand-200/70 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-400/25">
          {eyebrow}
        </p>
      )}
      <h1 className="font-display text-2xl font-bold tracking-[-0.025em] text-balance text-slate-900 sm:text-[30px] sm:leading-[2.25rem] dark:text-white">
        {title}
      </h1>
      {subtitle && <p className="mt-1.5 text-sm leading-relaxed text-pretty text-slate-500 sm:text-[15px] dark:text-slate-400">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </header>
);

export interface SectionHeaderProps {
  title: string;
  /** A count or short note beside the title. */
  meta?: ReactNode;
  action?: ReactNode;
  id?: string;
  className?: string;
}

/** Heading for a block of cards or rows within a page. */
export const SectionHeader = ({ title, meta, action, id, className = '' }: SectionHeaderProps) => (
  <div className={`mb-3 flex min-h-8 items-center justify-between gap-3 ${className}`}>
    <div className="flex min-w-0 items-center gap-2.5">
      <h2 id={id} className="section-label truncate font-sans">
        {title}
      </h2>
      {meta !== undefined && meta !== null && (
        <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums dark:bg-white/[0.08] dark:text-slate-300">
          {meta}
        </span>
      )}
    </div>
    {action}
  </div>
);

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Inner padding: `none` for cards that are a list of rows. */
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const CARD_PADDING: Record<NonNullable<CardProps['padding']>, string> = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export const Card = ({ padding = 'md', className = '', ...props }: CardProps) => (
  <div {...props} className={`card ${CARD_PADDING[padding]} ${className}`} />
);

export interface TabItem<T extends string> {
  value: T;
  label: ReactNode;
  /** Optional count shown after the label. */
  count?: number;
}

export interface TabsProps<T extends string> {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}

/** Which ends of a horizontally scrolling strip have content out of view. */
export interface ScrollOverflow {
  start: boolean;
  end: boolean;
}

const NO_OVERFLOW: ScrollOverflow = { start: false, end: false };

/** Fades a strip's hidden ends, so a clipped item reads as "scroll for more". */
export const overflowMask = ({ start, end }: ScrollOverflow): string | undefined =>
  start || end
    ? `linear-gradient(to right, ${start ? 'transparent, #000 2.5rem' : '#000'}, ${end ? '#000 calc(100% - 2.5rem), transparent' : '#000'})`
    : undefined;

/** Measures whether a horizontally scrolling element hides content past either end; re-measures when `itemCount` changes. */
const useScrollOverflow = (ref: RefObject<HTMLElement | null>, itemCount: number): ScrollOverflow => {
  const [overflow, setOverflow] = useState<ScrollOverflow>(NO_OVERFLOW);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () => {
      const start = element.scrollLeft > 1;
      const end = element.scrollLeft + element.clientWidth < element.scrollWidth - 1;
      setOverflow((current) => (current.start === start && current.end === end ? current : { start, end }));
    };
    update();
    element.addEventListener('scroll', update, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(element);
    return () => {
      element.removeEventListener('scroll', update);
      observer?.disconnect();
    };
  }, [ref, itemCount]);
  return overflow;
};

/**
 * Underlined, horizontally scrolling tab strip for switching page sections.
 * When the tabs don't fit, each hidden end fades out (the scroll cue) and the
 * selected tab is scrolled into view.
 */
export function Tabs<T extends string>({ items, value, onChange, label, className = '' }: TabsProps<T>) {
  const ref = useRef<HTMLDivElement>(null);
  const overflow = useScrollOverflow(ref, items.length);
  const mask = overflowMask(overflow);

  useLayoutEffect(() => {
    const strip = ref.current;
    const active = strip?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!strip || !active) return;
    const bounds = strip.getBoundingClientRect();
    const tab = active.getBoundingClientRect();
    if (tab.left < bounds.left) strip.scrollLeft -= bounds.left - tab.left + 40;
    else if (tab.right > bounds.right) strip.scrollLeft += tab.right - bounds.right + 40;
  }, [value]);

  return (
    <div
      ref={ref}
      role="tablist"
      aria-label={label}
      data-overflow-start={overflow.start || undefined}
      data-overflow-end={overflow.end || undefined}
      style={mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined}
      className={`scrollbar-none -mx-1 flex gap-1 overflow-x-auto border-b border-app-border px-1 ${className}`}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={`relative -mb-px inline-flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap border-b-2 px-3.5 pt-1.5 pb-2.5 text-sm font-medium outline-none transition-colors
              focus-visible:text-brand-700 ${
                active
                  ? 'border-brand-600 text-brand-700 dark:border-brand-400 dark:text-brand-200'
                  : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-900 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-slate-100'
              }`}
          >
            {item.label}
            {item.count !== undefined && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none font-semibold tabular-nums ${
                  active
                    ? 'bg-brand-100 text-brand-700 dark:bg-brand-500/25 dark:text-brand-200'
                    : 'bg-slate-100 text-slate-500 dark:bg-white/[0.08] dark:text-slate-400'
                }`}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export interface SegmentedProps<T extends string> {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
  /** Stretch to the container width, splitting it evenly and centering each label. */
  fullWidth?: boolean;
}

/** Pill-style switch for a small set of mutually exclusive filters. */
export function Segmented<T extends string>({ items, value, onChange, label, className = '', fullWidth = false }: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`${fullWidth ? 'flex w-full' : 'inline-flex'} rounded-xl bg-slate-100/90 p-1 ring-1 ring-inset ring-slate-200/80 dark:bg-slate-900/80 dark:ring-white/[0.08] ${className}`}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(item.value)}
            className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg ${fullWidth ? 'flex-1 justify-center' : ''} px-3 py-1.5 text-[13px] font-medium transition-all duration-150
              focus-visible:outline-2 focus-visible:outline-brand-500 ${
                active
                  ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-900/[0.06] dark:bg-slate-800 dark:text-white dark:ring-white/[0.08]'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
          >
            {item.label}
            {item.count !== undefined && (
              <span className={`text-xs tabular-nums ${active ? 'text-brand-600 dark:text-brand-300' : 'text-slate-400'}`}>
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export interface ChoiceSelectProps<T extends string>
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'value' | 'onChange' | 'children' | 'size'> {
  value: T;
  /** Every value the select offers, in display order. */
  options: readonly T[];
  /** The visible text for one option. */
  optionLabel: (value: T) => string;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
}

/** A design-system dropdown over a fixed list; `onChange` only ever receives one of `options`. */
export function ChoiceSelect<T extends string>({
  value,
  options,
  optionLabel,
  onChange,
  id,
  name,
  disabled,
  className,
  size,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
}: ChoiceSelectProps<T>) {
  return (
    <Select<T>
      id={id}
      name={name}
      value={value}
      disabled={disabled}
      size={size}
      className={className}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      options={options.map((option) => ({ value: option, label: optionLabel(option) }))}
      onChange={(next) => {
        if (isOneOf(options, next)) onChange(next);
      }}
    />
  );
}

/* -------------------------------------------------------------------------
 * States
 * ---------------------------------------------------------------------- */

export const EmptyState = ({
  title,
  description,
  action,
  icon = 'sparkle',
  compact = false,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: IconName;
  /** Smaller, borderless variant for use inside an existing card. */
  compact?: boolean;
}) => (
  <div
    className={`relative flex flex-col items-center overflow-hidden text-center ${
      compact ? 'gap-1.5 px-4 py-8' : 'card gap-2 border-dashed px-6 py-14'
    }`}
  >
    {!compact && (
      <div
        aria-hidden="true"
        className="bg-dot-grid pointer-events-none absolute inset-0 opacity-70 [mask-image:radial-gradient(circle_at_50%_40%,#000_10%,transparent_70%)]"
      />
    )}
    <span
      className={`relative mb-2 grid place-items-center rounded-2xl bg-gradient-to-b from-brand-50 to-white text-brand-600 shadow-sm ring-1 ring-inset ring-brand-200/80 dark:from-brand-500/20 dark:to-brand-500/5 dark:text-brand-200 dark:ring-brand-400/25 ${
        compact ? 'size-11' : 'size-14'
      }`}
    >
      <Icon name={icon} className={compact ? 'size-5' : 'size-6'} />
    </span>
    <p className="relative font-display text-[15px] font-semibold text-slate-900 dark:text-white">{title}</p>
    {description && <p className="relative max-w-md text-sm leading-relaxed text-pretty text-slate-500 dark:text-slate-400">{description}</p>}
    {action && <div className="relative mt-3.5">{action}</div>}
  </div>
);

export interface ErrorNoticeProps {
  error: unknown;
  /** Offers a "Try again" action, e.g. a failed list query's `refetch`. */
  onRetry?: () => void;
  /** Shows the retry action as busy (and disabled) while it runs. */
  retrying?: boolean;
}

/** Shows any thrown value as localized, user-safe text (never raw database/provider errors). */
export const ErrorNotice = ({ error, onRetry, retrying = false }: ErrorNoticeProps) => {
  const errorText = useErrorText();
  const { t } = useTranslation();
  if (!error) return null;
  const message = errorText(error);
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl bg-rose-50/90 px-4 py-3 text-sm text-rose-800 ring-1 ring-inset ring-rose-600/20 dark:bg-rose-500/12 dark:text-rose-200 dark:ring-rose-400/25"
    >
      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-rose-500/15 text-rose-600 dark:bg-rose-400/20 dark:text-rose-300">
        <Icon name="alert" className="size-3.5" />
      </span>
      <span className="min-w-0 flex-1 leading-relaxed">{message}</span>
      {onRetry && (
        <Button variant="secondary" size="sm" loading={retrying} onClick={onRetry} className="-my-1">
          {t('actions.retry')}
        </Button>
      )}
    </div>
  );
};

/** The query fields `ListErrorNotice` reads; any TanStack Query result fits. */
export interface ListQueryState {
  error: unknown;
  data: unknown;
  isFetching: boolean;
  /** Offline: the request waits for the connection (TanStack `fetchStatus === 'paused'`). */
  isPaused: boolean;
  /** The rows shown belong to an earlier key (e.g. the previous search), kept while the new one loads. */
  isPlaceholderData: boolean;
  refetch: () => unknown;
}

/**
 * True when a list query is waiting for the connection and has nothing of its
 * own to show: no rows yet, or only the previous search's rows. TanStack
 * pauses (not fails) an offline fetch, so it has neither data nor an error.
 */
export const listOffline = (query: Pick<ListQueryState, 'data' | 'isPaused' | 'isPlaceholderData'>): boolean =>
  query.isPaused && (query.data === undefined || query.isPlaceholderData);

/**
 * True when a list did not load: it failed before it loaded any data, or it
 * is paused offline. Show `ListErrorNotice`, never the empty state.
 */
export const listFailed = (query: Pick<ListQueryState, 'error' | 'data' | 'isPaused' | 'isPlaceholderData'>): boolean =>
  (Boolean(query.error) && query.data === undefined) || listOffline(query);

/**
 * A list that did not load: the localized error (or an offline notice) plus
 * "Try again". Render it in place of the list's empty state, which would
 * otherwise claim there is nothing to show when the list simply did not load.
 * An offline list also loads by itself once the connection returns.
 */
export const ListErrorNotice = ({ query }: { query: ListQueryState }) => {
  const { t } = useTranslation();
  if (listOffline(query)) {
    return (
      <div
        role="status"
        className="flex items-start gap-3 rounded-xl bg-amber-50/90 px-4 py-3 text-sm text-amber-900 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-500/12 dark:text-amber-200 dark:ring-amber-400/25"
      >
        <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-amber-500/15 text-amber-700 dark:bg-amber-400/20 dark:text-amber-300">
          <Icon name="alert" className="size-3.5" />
        </span>
        <span className="min-w-0 flex-1 leading-relaxed">{t('states.offlineList')}</span>
        <Button variant="secondary" size="sm" onClick={() => void query.refetch()} className="-my-1">
          {t('actions.retry')}
        </Button>
      </div>
    );
  }
  return <ErrorNotice error={query.error} retrying={query.isFetching} onRetry={() => void query.refetch()} />;
};

type NoticeTone = 'info' | 'warning' | 'success';

const NOTICE_TONES: Record<NoticeTone, { box: string; badge: string; icon: IconName }> = {
  info: {
    box: 'bg-brand-50/90 text-brand-900 ring-brand-600/15 dark:bg-brand-500/12 dark:text-brand-100 dark:ring-brand-400/25',
    badge: 'bg-brand-500/15 text-brand-700 dark:bg-brand-400/20 dark:text-brand-200',
    icon: 'info',
  },
  warning: {
    box: 'bg-amber-50/90 text-amber-950 ring-amber-600/20 dark:bg-amber-500/12 dark:text-amber-200 dark:ring-amber-400/25',
    badge: 'bg-amber-500/15 text-amber-700 dark:bg-amber-400/20 dark:text-amber-300',
    icon: 'alert',
  },
  success: {
    box: 'bg-emerald-50/90 text-emerald-950 ring-emerald-600/20 dark:bg-emerald-500/12 dark:text-emerald-200 dark:ring-emerald-400/25',
    badge: 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300',
    icon: 'check',
  },
};

/** An inline callout for non-error guidance or warnings. */
export const Notice = ({
  tone = 'info',
  children,
  className = '',
}: {
  tone?: NoticeTone;
  children: ReactNode;
  className?: string;
}) => (
  <div
    role={tone === 'warning' ? 'alert' : 'status'}
    className={`flex items-start gap-3 rounded-xl px-4 py-3 text-sm ring-1 ring-inset ${NOTICE_TONES[tone].box} ${className}`}
  >
    <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${NOTICE_TONES[tone].badge}`}>
      <Icon name={NOTICE_TONES[tone].icon} className="size-3.5" />
    </span>
    <div className="min-w-0 flex-1 leading-relaxed">{children}</div>
  </div>
);

export const Loading = ({ label }: { label?: string }) => {
  const { t } = useTranslation();
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-16 text-slate-400">
      <Spinner className="size-5 text-brand-500" />
      <span className="text-sm font-medium">{label ?? t('states.loading')}</span>
    </div>
  );
};

/** Placeholder rows shown while a list loads, so the layout doesn't jump. */
export const SkeletonList = ({ rows = 3 }: { rows?: number }) => {
  const { t } = useTranslation();
  return (
    <div role="status" aria-label={t('states.loading')} className="space-y-3">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="card flex items-center gap-4 p-4">
          <div className="skeleton-shimmer size-12 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2.5">
            <div className="skeleton-shimmer h-3.5 w-1/3 rounded-md" />
            <div className="skeleton-shimmer h-3 w-1/2 rounded-md" />
          </div>
          <div className="skeleton-shimmer hidden h-6 w-20 rounded-full sm:block" />
        </div>
      ))}
    </div>
  );
};

/* -------------------------------------------------------------------------
 * Overlays
 * ---------------------------------------------------------------------- */

/**
 * How wide the dialog is. `wide` is for the two-pane dialogs, e.g. Sequence;
 * `side` is a full-height panel on the right (a bottom sheet on phones) for
 * reviewing one record beside the list it came from.
 */
type ModalSize = 'default' | 'wide' | 'side';

const MODAL_WIDTHS: Record<ModalSize, string> = {
  default: 'max-w-lg',
  wide: 'max-w-3xl',
  side: 'sm:max-w-md',
};

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'object',
  'embed',
  '[contenteditable="true"]',
  '[tabindex]',
].join(',');

interface ModalStackEntry {
  dialog: HTMLDivElement | null;
  opener: HTMLElement | null;
}

const modalStack: ModalStackEntry[] = [];
let modalBodyOverflow: string | undefined;

const topModal = (): ModalStackEntry | undefined => modalStack.at(-1);

const isAvailableForFocus = (element: HTMLElement): boolean => {
  if (!element.isConnected || element.matches(':disabled') || element.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
  if (getComputedStyle(element).visibility !== 'visible') return false;
  for (let ancestor: HTMLElement | null = element; ancestor; ancestor = ancestor.parentElement) {
    if (getComputedStyle(ancestor).display === 'none') return false;
  }
  return true;
};

const tabOrder = (element: HTMLElement): number => element.tabIndex || Number.POSITIVE_INFINITY;

export const tabbableElements = (dialog: HTMLElement): HTMLElement[] => {
  const candidates = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
    .filter((element) => element.tabIndex >= 0 && isAvailableForFocus(element));

  return candidates.filter((element) => {
    if (!(element instanceof HTMLInputElement) || element.type !== 'radio' || !element.name || element.checked) return true;
    return !candidates.some((other) =>
      other instanceof HTMLInputElement && other.type === 'radio' && other.checked
      && other.name === element.name && other.form === element.form
    );
  }).sort((a, b) => tabOrder(a) - tabOrder(b));
};

const focusInside = (dialog: HTMLDivElement): void => {
  (tabbableElements(dialog)[0] ?? dialog).focus({ preventScroll: true });
};

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: ModalSize;
}

export const Modal = ({
  open,
  title,
  onClose,
  children,
  footer,
  size = 'default',
}: ModalProps) => {
  const { t } = useTranslation();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const [activeEntry, setActiveEntry] = useState<ModalStackEntry | null>(null);

  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useLayoutEffect(() => {
    if (!open) {
      setActiveEntry(null);
      return;
    }

    // Register before mounting the children so their autoFocus can run
    // without the previous dialog pulling focus back.
    const entry: ModalStackEntry = {
      dialog: null,
      opener: document.activeElement instanceof HTMLElement ? document.activeElement : null,
    };
    modalStack.push(entry);

    if (modalStack.length === 1) {
      modalBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }

    setActiveEntry(entry);

    const onKey = (event: KeyboardEvent) => {
      const dialog = entry.dialog;
      if (!dialog || topModal() !== entry || event.defaultPrevented || event.isComposing) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;

      const elements = tabbableElements(dialog);
      if (!elements.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = elements[0];
      const last = elements.at(-1);
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === dialog || !dialog.contains(active))) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault();
        first?.focus();
      }
    };

    const onFocus = (event: FocusEvent) => {
      const dialog = entry.dialog;
      if (!dialog || topModal() !== entry || (event.target instanceof Node && dialog.contains(event.target))) return;
      focusInside(dialog);
    };

    // Bubble like the previous Escape listener so an inner widget can consume
    // Escape first (for example, to close its own popup).
    window.addEventListener('keydown', onKey);
    document.addEventListener('focusin', onFocus, true);

    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('focusin', onFocus, true);

      const wasTopModal = topModal() === entry;
      const entryIndex = modalStack.indexOf(entry);
      if (entryIndex !== -1) modalStack.splice(entryIndex, 1);

      // If a parent modal disappears before a child, preserve the parent's
      // opener as the child's eventual restoration target.
      for (const remainingEntry of modalStack) {
        if (remainingEntry.opener && entry.dialog?.contains(remainingEntry.opener)) {
          remainingEntry.opener = entry.opener;
        }
      }

      if (!modalStack.length) {
        document.body.style.overflow = modalBodyOverflow ?? '';
        modalBodyOverflow = undefined;
      }

      if (!wasTopModal) return;
      const nextModal = topModal();
      const opener = entry.opener;
      if (opener && isAvailableForFocus(opener) && (!nextModal || nextModal.dialog?.contains(opener))) {
        opener.focus({ preventScroll: true });
      }
      if (nextModal?.dialog && !nextModal.dialog.contains(document.activeElement)) focusInside(nextModal.dialog);
    };
  }, [open]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!activeEntry || !dialog || !open) return;
    activeEntry.dialog = dialog;
    if (topModal() === activeEntry && !dialog.contains(document.activeElement)) focusInside(dialog);
  }, [activeEntry, open]);

  if (!open || !activeEntry) return null;
  return (
    <div
      className={`fixed inset-0 z-50 flex items-end p-0 ${
        size === 'side' ? 'sm:items-stretch sm:justify-end' : 'justify-center sm:items-center sm:p-4'
      }`}
    >
      <div
        className="animate-fade-in absolute inset-0 bg-slate-950/55 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`relative z-10 flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl border border-app-border bg-app-surface
          shadow-[0_24px_60px_-16px_rgb(15_23_42/0.35)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.07),0_28px_70px_-16px_rgb(0_0_0/0.8)] ${
            size === 'side'
              ? 'animate-slide-in-right sm:max-h-none sm:rounded-none sm:border-y-0 sm:border-r-0'
              : 'animate-pop-in sm:max-h-[85vh] sm:rounded-2xl'
          } ${MODAL_WIDTHS[size]}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-app-border px-6 pt-5 pb-4">
          <h2 id={titleId} className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            {title}
          </h2>
          <IconButton icon="close" label={t('actions.close')} size="sm" onClick={onClose} className="-mr-2 -mt-1" />
        </div>
        <div className="scrollbar-thin overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-app-border bg-slate-50/80 px-6 py-4 dark:bg-white/[0.02]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

interface MenuProps {
  label: ReactNode;
  children: (close: () => void) => ReactNode;
  align?: 'left' | 'right';
  icon?: IconName;
}

/**
 * A small click-to-open menu following the W3C APG menu-button pattern
 * (see `usePopupMenu`): Enter/Space/arrows open it, arrows/Home/End move
 * between items, Escape closes and refocuses the trigger, Tab closes it.
 */
export const Menu = ({ label, children, align = 'right', icon }: MenuProps) => {
  const menu = usePopupMenu();
  const close = () => menu.close(true);

  return (
    <div {...menu.rootProps} className="relative">
      <button
        ref={menu.triggerRef}
        id={menu.triggerId}
        type="button"
        onClick={menu.toggle}
        aria-haspopup="menu"
        aria-expanded={menu.open}
        aria-controls={menu.open ? menu.menuId : undefined}
        className="button inline-flex h-9 cursor-pointer items-center gap-1.5 bg-app-surface px-3 text-sm font-medium text-slate-700 shadow-[0_1px_2px_rgb(15_23_42/0.05)]
          ring-1 ring-inset ring-slate-300/90 transition-all duration-150 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500
          dark:bg-slate-900/90 dark:text-slate-200 dark:ring-white/[0.12] dark:hover:bg-slate-800"
      >
        {icon && <Icon name={icon} className="size-4" />}
        {label}
        <Icon name="chevronDown" className={`size-3.5 text-slate-400 transition-transform duration-150 ${menu.open ? 'rotate-180' : ''}`} />
      </button>

      {menu.open && (
        <div
          {...menu.menuProps}
          role="menu"
          className={`popover-surface animate-pop-in absolute z-50 mt-2 w-60 overflow-hidden p-1.5 text-sm ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {children(close)}
        </div>
      )}
    </div>
  );
};

export const MenuItem = ({
  onClick,
  disabled = false,
  tone = 'default',
  icon,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  tone?: 'default' | 'danger';
  icon?: IconName;
  children: ReactNode;
}) => (
  <button
    type="button"
    role="menuitem"
    tabIndex={-1}
    disabled={disabled}
    onClick={onClick}
    className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
      tone === 'danger'
        ? 'text-rose-600 hover:bg-rose-50 focus-visible:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/12 dark:focus-visible:bg-rose-500/12'
        : 'text-slate-700 hover:bg-slate-100/90 focus-visible:bg-slate-100/90 dark:text-slate-200 dark:hover:bg-white/[0.07] dark:focus-visible:bg-white/[0.07]'
    }`}
  >
    {icon && <Icon name={icon} className="size-4 text-current opacity-75" />}
    {children}
  </button>
);

/** A labelled divider between groups of menu items. */
export const MenuSection = ({ label }: { label: string }) => (
  <p className="px-3 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-[0.09em] text-slate-400 dark:text-slate-500">{label}</p>
);

export { ConfirmDialog, PromptDialog, useConfirmDialog, usePromptDialog } from './dialogs';
export type { ConfirmDialogProps, ConfirmRequest, PromptDialogProps, PromptRequest } from './dialogs';
export { Select } from './Select';
export type { SelectOption, SelectProps } from './Select';
