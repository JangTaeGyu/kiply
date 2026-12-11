'use client';

import type { ReactNode } from 'react';
import { motion, useReducedMotionConfig } from 'framer-motion';
import { PowerUpIcon } from '@/components/icons';
import type { MathPopPowerUp } from './PowerUpBar';

export interface BalloonButtonProps {
  /** Answer on the balloon (ignored for power-ups) */
  value: number;
  /** Drawn in the circle instead of the number, e.g. an operator glyph in creative 식 만들기 */
  content?: ReactNode;
  /** Top-left of the hit box inside the play area, in px */
  x: number;
  y: number;
  /** Spec §2.2 block color as hex — balloons are colored from JS (spec §2.7) */
  color: string;
  powerUp?: MathPopPowerUp | null;
  label: string;
  /** Circle diameter: BALLOON_SIZE_CONFIG[size].width */
  diameter: number;
  /** Hit box height: BALLOON_SIZE_CONFIG[size].height (circle + string room) */
  height: number;
  /** Extra hit area on every side (enlarged touch area setting) */
  touchPadding: number;
  /** 1–9 badge for keyboard play; undefined hides it */
  keyNumber?: number;
  /** Ink edge for high contrast (body .high-contrast or the high-contrast balloon colors) */
  edged: boolean;
  /** Power-up pulse; off under reduced motion */
  pulse: boolean;
  onTap: () => void;
}

/**
 * Flat balloon from mockup C-Play: a solid block-color circle with an ink
 * number in the display font and a 2px ink string, no gloss or shadow.
 * Power-ups carry their icon instead of a number inside a thick ink ring, so
 * they read as special without relying on color.
 *
 * The <button> keeps the exact hit box the game lays out (BalloonLayout), so
 * its own outlines are switched off — a rectangle around a round balloon —
 * and the focus ring is drawn on the circle instead.
 */
export function BalloonButton({
  value,
  content,
  x,
  y,
  color,
  powerUp,
  label,
  diameter,
  height,
  touchPadding,
  keyNumber,
  edged,
  pulse,
  onTap,
}: BalloonButtonProps) {
  const isPowerUp = powerUp != null;
  const reduceMotion = useReducedMotionConfig();
  const ring = isPowerUp ? 'border-[5px] border-ink' : edged ? 'border-2 border-ink' : '';
  // Mockup proportions: 34px digits and a 40px string on an 86px balloon
  const fontSize = Math.round(diameter * 0.4);
  const stringLength = Math.round(diameter * 0.45);

  return (
    <motion.button
      type="button"
      initial={reduceMotion ? false : { scale: 0, opacity: 0 }}
      animate={isPowerUp && pulse ? { scale: [1, 1.08, 1], opacity: 1 } : { scale: 1, opacity: 1 }}
      exit={{
        scale: [1, 1.3, 0],
        opacity: [1, 1, 0],
        rotate: [0, 15, -15],
        transition: { duration: 0.3 },
      }}
      transition={
        isPowerUp && pulse
          ? { scale: { repeat: Infinity, duration: 1, ease: 'easeInOut' } }
          : undefined
      }
      whileTap={{ scale: 0.8 }}
      onClick={onTap}
      aria-label={label}
      className={`group touch-target absolute flex cursor-pointer items-start justify-center text-ink outline-none! shadow-none! ${
        isPowerUp ? 'z-20' : 'z-10'
      }`}
      style={{
        left: x,
        top: y,
        width: diameter + touchPadding * 2,
        height: height + touchPadding * 2,
        padding: touchPadding,
      }}
    >
      <div
        className={`relative flex shrink-0 items-center justify-center rounded-round group-focus-visible:outline-[3px] group-focus-visible:outline-offset-2 group-focus-visible:outline-focus group-focus-visible:outline-solid ${ring}`}
        style={{ width: diameter, height: diameter, backgroundColor: color }}
      >
        {isPowerUp ? (
          <PowerUpIcon powerUp={powerUp} size={Math.round(diameter * 0.46)} strokeWidth={2.8} />
        ) : (
          <div className="font-display leading-none tabular-nums" style={{ fontSize }}>
            {content ?? value}
          </div>
        )}

        {keyNumber !== undefined && (
          <div
            aria-hidden="true"
            className="absolute -right-1.5 -bottom-1.5 flex h-6 w-6 items-center justify-center rounded-round bg-ink font-display text-sm leading-none text-on-dark tabular-nums"
          >
            {keyNumber}
          </div>
        )}
      </div>

      {/* String */}
      <div
        aria-hidden="true"
        className="absolute left-1/2 w-0.5 -translate-x-1/2 bg-ink"
        style={{ top: touchPadding + diameter, height: stringLength }}
      />
    </motion.button>
  );
}
