import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export interface AuthLayoutProps {
  children: ReactNode;
  /** Shown in the top-right corner (e.g. the language switcher). */
  corner?: ReactNode;
  /** Hide the brand mark and app name above the card. */
  hideBrand?: boolean;
  /** Card width: `sm` for sign-in forms, `md` for richer standalone pages. */
  width?: 'sm' | 'md' | 'lg';
}

const WIDTHS: Record<NonNullable<AuthLayoutProps['width']>, string> = {
  sm: 'max-w-[26rem]',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
};

export interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
}

const MARK_SIZES: Record<NonNullable<BrandMarkProps['size']>, { box: string; glyph: string }> = {
  sm: { box: 'size-9 rounded-xl', glyph: 'size-5' },
  md: { box: 'size-11 rounded-xl', glyph: 'size-6' },
  lg: { box: 'size-14 rounded-2xl', glyph: 'size-7' },
};

/** Luminous geometric emblem used across the app shell and standalone pages. */
export const BrandMark = ({ size = 'md' }: BrandMarkProps) => {
  const { box, glyph } = MARK_SIZES[size];
  return (
    <span
      aria-hidden="true"
      className={`relative grid shrink-0 place-items-center overflow-hidden bg-gradient-to-br from-brand-500 via-brand-600 to-violet-700 text-white
        shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_8px_20px_-4px_rgb(79_70_229/0.45)] ring-1 ring-inset ring-white/20 ${box}`}
    >
      <svg viewBox="0 0 24 24" className={glyph} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 16.5C5 12.4 8.1 9 12 9s7 3.4 7 7.5" />
        <path d="M8.5 16.5c0-2 1.6-3.7 3.5-3.7s3.5 1.7 3.5 3.7" opacity="0.7" />
        <path d="M12 4.5v2" />
        <path d="M4.5 19h15" />
      </svg>
    </span>
  );
};

/**
 * Full-page frame for screens shown outside the app shell (sign-in,
 * onboarding, invitations, public responses): an architectural dot-grid with
 * layered ambient lighting and the content centered in a single column.
 */
export const AuthLayout = ({ children, corner, hideBrand = false, width = 'sm' }: AuthLayoutProps) => {
  const { t } = useTranslation('common');
  return (
    <div className="relative isolate min-h-full overflow-hidden bg-app-canvas">
      <div
        aria-hidden="true"
        className="bg-dot-grid pointer-events-none absolute inset-0 -z-20 [mask-image:radial-gradient(ellipse_at_50%_20%,#000_25%,transparent_75%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(64rem_34rem_at_50%_-12%,rgb(99_102_241/0.20),transparent_68%)] dark:bg-[radial-gradient(64rem_34rem_at_50%_-12%,rgb(99_102_241/0.24),transparent_68%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(36rem_24rem_at_95%_100%,rgb(139_92_246/0.12),transparent_70%)] dark:bg-[radial-gradient(36rem_24rem_at_95%_100%,rgb(139_92_246/0.16),transparent_70%)]"
      />
      {corner && <div className="absolute top-4 right-4 z-10 sm:top-6 sm:right-6">{corner}</div>}
      <div className={`mx-auto flex min-h-full w-full flex-col justify-center px-4 py-12 sm:py-16 ${WIDTHS[width]}`}>
        {!hideBrand && (
          <div className="mb-8 flex flex-col items-center text-center">
            <BrandMark size="lg" />
            <p className="mt-4 font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">{t('app.name')}</p>
          </div>
        )}
        {children}
      </div>
    </div>
  );
};
