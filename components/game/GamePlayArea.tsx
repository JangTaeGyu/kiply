'use client';

import type { HTMLAttributes, ReactNode } from 'react';

/** Answer feedback painted over the whole play area */
export type PlayFlash = 'correct' | 'wrong' | null;

export interface GamePlayAreaProps extends HTMLAttributes<HTMLDivElement> {
  /** GAMES[].id — the background is var(--game-<id>) */
  gameId: string;
  /** 'correct' turns the area green, 'wrong' red, until it goes back to null */
  flash?: PlayFlash;
  children?: ReactNode;
}

const FLASH_COLOR: Record<Exclude<PlayFlash, null>, string> = {
  correct: 'var(--block-green)',
  wrong: 'var(--block-red)',
};

/**
 * The game-colored play field between the question block and the item tray
 * (spec §7.3). Fills the remaining height; game elements sit inside as flat
 * blocks with ink content.
 *
 * min-h-0: on game routes the page is exactly one screen tall (AppShell), so
 * the area shrinks to what is left between the question block and the item
 * tray rather than pushing the tray off-screen. Its own height then comes
 * from flexing; content that must size from it should sit in an absolutely
 * placed size container (see mole-math, memory-match), or scroll inside.
 */
export function GamePlayArea({
  gameId,
  flash = null,
  className = '',
  style,
  children,
  ...rest
}: GamePlayAreaProps) {
  return (
    <div
      {...rest}
      data-flash={flash ?? undefined}
      className={`relative flex min-h-0 flex-1 flex-col overflow-hidden text-ink transition-colors duration-150 ${className}`}
      style={{ backgroundColor: flash ? FLASH_COLOR[flash] : `var(--game-${gameId})`, ...style }}
    >
      {children}
    </div>
  );
}
