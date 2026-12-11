'use client';

import type { ReactNode } from 'react';

export interface ColorSwatchProps {
  /** Spoken name ("노랑", "지우개") */
  label: string;
  /** CSS color of the dot. Default surface (white), e.g. for the eraser. */
  color?: string;
  selected: boolean;
  onClick: () => void;
  /** Icon inside the dot (the eraser) */
  icon?: ReactNode;
}

/**
 * A palette dot of the picture games (색칠 놀이, 도형 그림 만들기; mockup
 * boards 06 and 09): a round block of the color in a 48px button that fills
 * its grid cell. The chosen one gets an ink ring with a cream gap, drawn as
 * nested flat circles, so even the ink dot shows it.
 */
export function ColorSwatch({ label, color, selected, onClick, icon }: ColorSwatchProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={selected}
      onClick={onClick}
      className="press touch-target flex h-12 w-full items-center justify-center"
    >
      <span
        aria-hidden="true"
        className={`flex h-12 w-12 items-center justify-center rounded-round ${selected ? 'bg-ink' : ''}`}
      >
        <span
          className={`flex h-[42px] w-[42px] items-center justify-center rounded-round ${selected ? 'bg-ground' : ''}`}
        >
          <span
            className="flex h-[38px] w-[38px] items-center justify-center rounded-round text-ink"
            style={{ backgroundColor: color ?? 'var(--surface)' }}
          >
            {icon}
          </span>
        </span>
      </span>
    </button>
  );
}
