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
      className={`relative flex flex-1 flex-col overflow-hidden text-ink transition-colors duration-150 ${className}`}
      style={{ backgroundColor: flash ? FLASH_COLOR[flash] : `var(--game-${gameId})`, ...style }}
    >
      {children}
    </div>
  );
}
