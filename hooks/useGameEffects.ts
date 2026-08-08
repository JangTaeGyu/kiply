'use client';

import { useCallback, useState } from 'react';
import { useAnimation } from 'framer-motion';
import confetti from 'canvas-confetti';
import { useAccessibilityStore } from '@/stores/accessibilityStore';

/**
 * Confetti, star bursts, floating scores and screen shake in one place.
 *
 * Every effect checks the "모션 줄이기" accessibility setting, so a game never
 * has to remember to — previously only math-pop had these at all, and none of
 * them respected the setting.
 */

export interface FloatingScore {
  id: number;
  value: number;
  x: number;
  y: number;
}

const hexToRgb = (hex: string): [number, number, number] => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)]
    : [255, 255, 255];
};

let floatingScoreId = 0;

export function useGameEffects() {
  const { settings } = useAccessibilityStore();
  const reducedMotion = settings.reducedMotion;

  const [floatingScores, setFloatingScores] = useState<FloatingScore[]>([]);
  const shakeControls = useAnimation();

  /** Origin is in viewport pixels; canvas-confetti wants 0..1 of the window. */
  const burst = useCallback((clientX: number, clientY: number, color = '#FFD700') => {
    if (reducedMotion) return;

    const rgb = hexToRgb(color);
    confetti({
      particleCount: 30,
      spread: 60,
      origin: { x: clientX / window.innerWidth, y: clientY / window.innerHeight },
      colors: [
        color,
        `rgb(${Math.min(255, rgb[0] + 50)}, ${Math.min(255, rgb[1] + 50)}, ${Math.min(255, rgb[2] + 50)})`,
        `rgb(${Math.max(0, rgb[0] - 50)}, ${Math.max(0, rgb[1] - 50)}, ${Math.max(0, rgb[2] - 50)})`,
      ],
      ticks: 50,
      gravity: 1.5,
      scalar: 0.8,
    });
  }, [reducedMotion]);

  const starBurst = useCallback((clientX: number, clientY: number) => {
    if (reducedMotion) return;

    confetti({
      particleCount: 15,
      spread: 360,
      origin: { x: clientX / window.innerWidth, y: clientY / window.innerHeight },
      shapes: ['star'],
      colors: ['#FFD700', '#FFA500', '#FFFF00'],
      ticks: 40,
      gravity: 0.8,
      scalar: 1,
    });
  }, [reducedMotion]);

  /** Celebrate a whole-board clear rather than a single tap. */
  const celebrate = useCallback(() => {
    if (reducedMotion) return;

    confetti({
      particleCount: 120,
      spread: 100,
      origin: { x: 0.5, y: 0.4 },
      colors: ['#2DD4BF', '#38BDF8', '#FFB637', '#3ECF8E', '#A78BFA', '#FF6B6B'],
      ticks: 120,
      scalar: 1.1,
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
