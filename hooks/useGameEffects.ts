'use client';

import { useCallback, useState } from 'react';
import { useAnimation, useReducedMotionConfig } from 'framer-motion';
import confetti from 'canvas-confetti';

/**
 * Confetti, star bursts, floating scores and screen shake in one place.
 *
 * Every effect checks the "모션 줄이기" accessibility setting, so a game never
 * has to remember to — previously only math-pop had these at all, and none of
 * them respected the setting. Confetti also skips itself when the OS asks
 * for reduced motion, matching the app's MotionConfig.
 */

export interface FloatingScore {
  id: number;
  value: number;
  x: number;
  y: number;
}

/**
 * Spec §2.2 block palette. canvas-confetti draws on a canvas and cannot read
 * CSS variables, so these are the one place the literals are repeated
 * (allowed for JS-computed particle colors, spec §2.7).
 */
const BLOCK_COLORS = {
  yellow: '#FFC83D',
  pink: '#FF8FB8',
  orange: '#FF8A3D',
  sky: '#4CC3FF',
  lavender: '#B9A4FF',
  green: '#3DD47A',
  teal: '#12B5A5',
  blue: '#7FB2FF',
  red: '#FF6B6B',
  cobalt: '#2B44E8',
} as const;

const PALETTE: string[] = Object.values(BLOCK_COLORS);

const hexToRgb = (hex: string): [number, number, number] | null => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)]
    : null;
};

/**
 * Snap any color to the nearest block color, so callers that still pass an
 * old hex (or a game's own palette) never put off-palette particles on screen.
 */
const toBlockColor = (color: string): string => {
  const rgb = hexToRgb(color);
  if (!rgb) return BLOCK_COLORS.yellow;

  let best: string = BLOCK_COLORS.yellow;
  let bestDistance = Infinity;
  for (const candidate of PALETTE) {
    const [r, g, b] = hexToRgb(candidate)!;
    const distance = (r - rgb[0]) ** 2 + (g - rgb[1]) ** 2 + (b - rgb[2]) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = candidate;
    }
  }
  return best;
};

let floatingScoreId = 0;

export function useGameEffects() {
  // The app's "애니메이션 줄이기" or the OS setting: AccessibilityProvider's
  // MotionConfig folds both into one flag (the app setting alone missed the OS)
  const reducedMotion = useReducedMotionConfig() ?? false;

  const [floatingScores, setFloatingScores] = useState<FloatingScore[]>([]);
  const shakeControls = useAnimation();

  /** Origin is in viewport pixels; canvas-confetti wants 0..1 of the window. */
  const burst = useCallback((clientX: number, clientY: number, color: string = BLOCK_COLORS.yellow) => {
    if (reducedMotion) return;

    const base = toBlockColor(color);
    const partner = base === BLOCK_COLORS.yellow ? BLOCK_COLORS.pink : BLOCK_COLORS.yellow;
    confetti({
      particleCount: 30,
      spread: 60,
      origin: { x: clientX / window.innerWidth, y: clientY / window.innerHeight },
      // Mostly the tapped thing's own color, with a yellow (or pink) accent
      colors: [base, base, partner],
      ticks: 50,
      gravity: 1.5,
      scalar: 0.8,
      disableForReducedMotion: true,
    });
  }, [reducedMotion]);

  const starBurst = useCallback((clientX: number, clientY: number) => {
    if (reducedMotion) return;

    confetti({
      particleCount: 15,
      spread: 360,
      origin: { x: clientX / window.innerWidth, y: clientY / window.innerHeight },
      shapes: ['star'],
      colors: [BLOCK_COLORS.yellow, BLOCK_COLORS.orange, BLOCK_COLORS.pink],
      ticks: 40,
      gravity: 0.8,
      scalar: 1,
      disableForReducedMotion: true,
    });
  }, [reducedMotion]);

  /** Celebrate a whole-board clear rather than a single tap. */
  const celebrate = useCallback(() => {
    if (reducedMotion) return;

    confetti({
      particleCount: 120,
      spread: 100,
      origin: { x: 0.5, y: 0.4 },
      colors: PALETTE,
      ticks: 120,
      scalar: 1.1,
      disableForReducedMotion: true,
    });
  }, [reducedMotion]);

  const shake = useCallback(async () => {
    if (reducedMotion) return;
    await shakeControls.start({
      x: [0, -10, 10, -10, 10, 0],
      transition: { duration: 0.4 },
    });
  }, [shakeControls, reducedMotion]);

  /** Convenience: burst from an element the child just tapped. */
  const burstFromElement = useCallback((element: Element | null, color?: string) => {
    if (!element) return;
    const rect = element.getBoundingClientRect();
    burst(rect.left + rect.width / 2, rect.top + rect.height / 2, color);
  }, [burst]);

  const addFloatingScore = useCallback((value: number, x: number, y: number) => {
    if (reducedMotion) return;

    floatingScoreId += 1;
    const id = floatingScoreId;
    setFloatingScores((prev) => [...prev, { id, value, x, y }]);
    setTimeout(() => {
      setFloatingScores((prev) => prev.filter((s) => s.id !== id));
    }, 800);
  }, [reducedMotion]);

  return {
    burst,
    burstFromElement,
    starBurst,
    celebrate,
    shake,
    shakeControls,
    floatingScores,
    addFloatingScore,
    reducedMotion,
  };
}
