'use client';

import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { BackIcon } from '@/components/icons';

/** Header band colors (spec §2.4). Cream text on ink/cobalt, ink text on the rest. */
export type PageHeaderTone =
  | 'cobalt'
  | 'ink'
  | 'yellow'
  | 'pink'
  | 'orange'
  | 'sky'
  | 'lavender'
  | 'green'
  | 'teal'
  | 'blue'
  | 'red';

const TONE_BG: Record<PageHeaderTone, string> = {
  cobalt: 'bg-block-cobalt',
  ink: 'bg-ink',
  yellow: 'bg-block-yellow',
  pink: 'bg-block-pink',
  orange: 'bg-block-orange',
  sky: 'bg-block-sky',
  lavender: 'bg-block-lavender',
  green: 'bg-block-green',
  teal: 'bg-block-teal',
  blue: 'bg-block-blue',
  red: 'bg-block-red',
};

const DARK_TONES: PageHeaderTone[] = ['cobalt', 'ink'];

export interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Band color. Default 'yellow'. Ignored when gameId is set. */
  tone?: PageHeaderTone;
  /** Paint the band with var(--game-<id>) instead of a tone (result screen) */
  gameId?: string;
  /** Back button target. Default '/'. null hides the button. */
  backHref?: string | null;
  /** Back button handler — renders a <button> instead of a link */
  onBack?: () => void;
  /** Back button accessible name. Default '뒤로 가기'. */
  backLabel?: string;
  /** Right side of the top row (e.g. a 48px round settings button) */
  action?: ReactNode;
  /** Shapes drawn behind the text, absolutely positioned inside the band (aria-hidden) */
  decoration?: ReactNode;
  className?: string;
}

/**
 * Page color band (spec §6): round cream back button (48), big Black Han
 * Sans title (34–44, clamp), optional subtitle, right action slot and a
 * decoration slot that sits behind the text.
 */
export function PageHeader({
  title,
  subtitle,
  tone = 'yellow',
  gameId,
  backHref = '/',
  onBack,
  backLabel = '뒤로 가기',
  action,
  decoration,
  className = '',
}: PageHeaderProps) {
  const dark = !gameId && DARK_TONES.includes(tone);
  const style: CSSProperties | undefined = gameId
    ? { backgroundColor: `var(--game-${gameId})` }
    : undefined;

  const backClass =
    'press touch-target flex h-12 w-12 items-center justify-center rounded-round bg-ground text-ink';

  const back = onBack ? (
    <button type="button" onClick={onBack} aria-label={backLabel} className={backClass}>
      <BackIcon size={22} strokeWidth={2.8} />
    </button>
  ) : backHref !== null ? (
    <Link href={backHref} aria-label={backLabel} className={backClass}>
      <BackIcon size={22} strokeWidth={2.8} />
    </Link>
  ) : null;

  return (
    <header
      className={[
        'relative overflow-hidden px-5 pt-5 pb-7',
        gameId ? '' : TONE_BG[tone],
        dark ? 'on-dark text-on-dark' : 'text-ink',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={style}
    >
      {decoration && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {decoration}
        </div>
      )}

      {(back || action) && (
        <div className="relative flex min-h-12 items-center justify-between gap-3">
          {back ?? <span />}
          {action}
        </div>
      )}

      <h1 className="relative mt-6 text-[clamp(34px,10vw,44px)] leading-[1.12] break-keep">
        {title}
      </h1>
      {subtitle && <p className="relative mt-2 text-sm font-extrabold">{subtitle}</p>}
    </header>
  );
}
