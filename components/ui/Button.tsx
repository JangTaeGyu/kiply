'use client';

import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';

/** Color-block variants (spec §1, §7) */
export type ButtonVariant = 'primary' | 'accent' | 'surface' | 'danger' | 'game';

/** legacy: removed in Phase 4 — sticker-book names, mapped onto the block variants */
type LegacyButtonVariant = 'secondary' | 'success' | 'ghost' | 'candy';

interface ButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'color'> {
  children: ReactNode;
  variant?: ButtonVariant | LegacyButtonVariant;
  /** sm 48 · md 56 · lg 64 px minimum height */
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  /** For variant="game": GAMES[].id — the block takes var(--game-<id>) */
  gameId?: string;
  /** Leading icon: an icon component element (e.g. <PlayIcon />) or, for now, an emoji string */
  icon?: ReactNode;
}

const LEGACY_VARIANTS: Record<LegacyButtonVariant, ButtonVariant> = {
  secondary: 'surface',
  ghost: 'surface',
  candy: 'primary',
  success: 'accent',
};

// Flat blocks: no border, no shadow, square corners. Text is ink on every
// color block; cream only on the ink block (spec §1 rule 4).
const variantStyles: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-on-dark',
  accent: 'bg-block-yellow text-ink',
  surface: 'bg-surface text-ink',
  danger: 'bg-block-red text-ink',
  game: 'text-ink',
};

const sizeStyles = {
  sm: 'min-h-12 px-5 text-lg',
  md: 'min-h-14 px-6 text-[22px]',
  lg: 'min-h-16 px-7 text-[28px]',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  type = 'button',
  gameId,
  icon,
  style,
  ...rest
}: ButtonProps) {
  const resolved: ButtonVariant =
    variant in LEGACY_VARIANTS ? LEGACY_VARIANTS[variant as LegacyButtonVariant] : (variant as ButtonVariant);

  const gameStyle: CSSProperties | undefined =
    resolved === 'game'
      ? { backgroundColor: gameId ? `var(--game-${gameId})` : 'var(--block-yellow)' }
      : undefined;

  return (
    <button
      type={type}
      className={[
        'press touch-target rounded-none inline-flex items-center justify-center gap-2',
        'font-display leading-none',
        variantStyles[resolved],
        sizeStyles[size],
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={gameStyle ? { ...gameStyle, ...style } : style}
      {...rest}
    >
      {icon && (
        <span className="inline-flex shrink-0" aria-hidden="true">
          {icon}
        </span>
      )}
      {children}
    </button>
  );
}
