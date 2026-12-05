import { useId, type ReactNode } from 'react';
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

const MARK_SIZES: Record<NonNullable<BrandMarkProps['size']>, string> = {
  sm: 'size-9 rounded-[22%]',
  md: 'size-11 rounded-[22%]',
  lg: 'size-14 rounded-[22%]',
};

/** The app icon (same artwork as `public/favicon.svg` and the PWA icons). */
export const BrandMark = ({ size = 'md' }: BrandMarkProps) => {
  const id = useId();
  const bg = `${id}-bg`;
  const gold = `${id}-gold`;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1024 1024"
      className={`shrink-0 shadow-[0_8px_20px_-4px_rgb(79_70_229/0.45)] ${MARK_SIZES[size]}`}
    >
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6366f1" />
          <stop offset="1" stopColor="#5b21b6" />
        </linearGradient>
        <linearGradient id={gold} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#f59e0b" />
          <stop offset="1" stopColor="#fbbf24" />
        </linearGradient>
      </defs>
      <rect width="1024" height="1024" rx="228" fill={`url(#${bg})`} />
      <g transform="translate(0 22)">
        <rect x="272" y="196" width="480" height="636" rx="64" fill="#ffffff" />
        <rect x="404" y="148" width="216" height="104" rx="36" fill="#c7d2fe" />
        <circle cx="380" cy="372" r="46" fill={`url(#${gold})`} />
        <path d="M356 372 l18 18 l32 -36" fill="none" stroke="#fff" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="456" y="352" width="232" height="40" rx="20" fill="#c7d2fe" />
        <circle cx="380" cy="512" r="46" fill={`url(#${gold})`} />
        <path d="M356 512 l18 18 l32 -36" fill="none" stroke="#fff" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="456" y="492" width="180" height="40" rx="20" fill="#c7d2fe" />
        <circle cx="380" cy="652" r="46" fill="none" stroke="#c7d2fe" strokeWidth="14" />
        <rect x="456" y="632" width="232" height="40" rx="20" fill="#e0e7ff" />
      </g>
    </svg>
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
