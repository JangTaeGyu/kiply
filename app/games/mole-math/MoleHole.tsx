'use client';

import type { CSSProperties } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckIcon, CloseIcon } from '@/components/icons';

export interface MoleHoleMole {
  id: number;
  value: number;
  isVisible: boolean;
  isHit: boolean;
}

interface MoleHoleProps {
  mole: MoleHoleMole;
  /** Mole width as a CSS length in the hole's container units (balloon size setting) */
  moleWidth: string;
  /** The freeze power-up is running: the holes ice over */
  frozen: boolean;
  /** Answer feedback over this hole, keyed so a repeat tap replays it */
  mark: { type: 'correct' | 'wrong'; key: number } | null;
  /** 1-based key shown in the corner when keyboard play is on */
  keyHint?: number;
  /** App "모션 줄이기": the mole snaps up and down instead of sliding */
  reducedMotion: boolean;
  onHit: (element: HTMLButtonElement) => void;
  /**
   * Toggle-style picking (10 만들기 두더지): the sign turns yellow and the hole
   * reports aria-pressed. Leave undefined for the classic tap-to-answer game.
   */
  selected?: boolean;
}

// Mole of the home band art (spec §2.3): an ink dome with cream eyes. The
// dome sits on a body here so it can hold the answer sign in front of it.
const MOLE_PATH = 'M0 104V50a50 50 0 0 1 100 0v54z';

const POP = { type: 'spring', stiffness: 500, damping: 30 } as const;

/**
 * One hole of the 3×3 field: a darker slot standing on a cream ground line,
 * with the mole rising out of it holding its number on a cream sign. The
 * whole cell is the tap target. Sizes are in container units of the cell,
 * so the field scales to whatever height the play area has.
 */
export function MoleHole({ mole, moleWidth, frozen, mark, keyHint, reducedMotion, onHit, selected }: MoleHoleProps) {
  // A caught mole stays up under its check mark until the next problem
  const up = mole.isVisible;
  const label = !up
    ? '빈 구멍'
    : mole.isHit
      ? `두더지 ${mole.value}, 정답`
      : selected
        ? `두더지 ${mole.value}, 골랐어요`
        : `두더지 ${mole.value}`;

  return (
    <button
      type="button"
      id={`mole-${mole.id}`}
      onClick={(event) => onHit(event.currentTarget)}
      aria-label={label}
      aria-pressed={selected === undefined ? undefined : up && selected}
      className="relative h-full w-full touch-target overflow-hidden transition-transform duration-75 [container-type:size] active:translate-y-[2px]"
      style={
        {
          '--m': moleWidth,
          // Hole and ground line: a little wider than the mole, like the art
          '--w': `min(100%, calc(${moleWidth} * 1.22))`,
          '--g': 'max(4px, 6cqh)',
        } as CSSProperties
      }
    >
      {/* Hole: a darker slot on the ground line; it ices over while frozen */}
      <div
        aria-hidden="true"
        className={`absolute left-1/2 -translate-x-1/2 transition-colors duration-150 ${
          frozen ? 'bg-block-sky' : 'bg-ink/25'
        }`}
        style={{ bottom: 'var(--g)', width: 'var(--w)', height: 'calc(var(--m) * 0.4)' }}
      />

      {/* Ground line, as in the home band art: as wide as the hole, so each
          hole reads as its own unit rather than one long shelf per row */}
      <div
        aria-hidden="true"
        className="absolute bottom-0 left-1/2 -translate-x-1/2 bg-ground"
        style={{ width: 'var(--w)', height: 'var(--g)' }}
      />

      {/* Everything above the ground: a mole sinking below it is gone */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 flex items-end justify-center overflow-hidden"
        style={{ bottom: 'var(--g)' }}
      >
        <AnimatePresence initial={false}>
          {up && (
            <motion.div
              key="mole"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={reducedMotion ? { duration: 0 } : POP}
              className="relative aspect-[100/104]"
              style={{ width: 'var(--m)' }}
            >
              <svg viewBox="0 0 100 104" className="absolute inset-0 h-full w-full">
                <path d={MOLE_PATH} style={{ fill: 'var(--ink)' }} />
                <circle cx="35" cy="30" r="6" style={{ fill: 'var(--ground)' }} />
                <circle cx="65" cy="30" r="6" style={{ fill: 'var(--ground)' }} />
              </svg>
              {/* The answer sign: ink on cream, display type */}
              <div
                className={`absolute inset-x-[12%] top-[50%] bottom-[8%] flex items-center justify-center font-display leading-none tabular-nums text-ink ${
                  selected ? 'bg-block-yellow' : 'bg-ground'
                }`}
                style={{ fontSize: 'calc(var(--m) * 0.42)' }}
              >
                {mole.value}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Answer feedback: a cream disc with a check or a cross over the hole */}
      <AnimatePresence>
        {mark && (
          <div
            key={mark.key}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-[3%] flex justify-center"
          >
            <motion.div
              initial={reducedMotion ? false : { scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 520, damping: 22 }}
              className="flex items-center justify-center rounded-round bg-ground text-ink"
              style={{
                width: 'max(32px, calc(var(--m) * 0.5))',
                height: 'max(32px, calc(var(--m) * 0.5))',
              }}
            >
              {mark.type === 'correct' ? (
                <CheckIcon size="62%" strokeWidth={3.2} />
              ) : (
                <CloseIcon size="56%" strokeWidth={3.2} />
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {keyHint !== undefined && (
        <div
          aria-hidden="true"
          className="absolute left-0 top-0 flex h-6 w-6 items-center justify-center bg-ink text-xs font-extrabold text-on-dark"
        >
          {keyHint}
        </div>
      )}
    </button>
  );
}
