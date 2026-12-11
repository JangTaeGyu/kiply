'use client';

import { useEffect, useState } from 'react';
import { motion, useReducedMotionConfig } from 'framer-motion';

const STEP_MS = 250;

/**
 * The yellow remaining-time bar along the bottom of a running power-up slot.
 * Starts from what is left (`startedAt`, ms), so a slot shown again partway
 * through does not refill. Without `startedAt` it starts full on mount; key
 * it to restart.
 *
 * Under reduced motion Framer jumps a width animation straight to its end,
 * which would show an empty bar for the whole run. The time left is
 * information, not decoration, so there the bar steps down every 250ms
 * instead of gliding.
 */
export function PowerUpTimeBar({ startedAt, seconds }: { startedAt?: number; seconds: number }) {
  const reduceMotion = useReducedMotionConfig();
  // Read once per mount; re-renders must not move the starting point
  const [start] = useState(() => startedAt ?? Date.now());
  const [now, setNow] = useState(() => Date.now());
  const left = Math.max(0, seconds - (now - start) / 1000);

  useEffect(() => {
    if (!reduceMotion) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t - start >= seconds * 1000) window.clearInterval(id);
    }, STEP_MS);
    return () => window.clearInterval(id);
  }, [reduceMotion, start, seconds]);

  const className = 'absolute bottom-0 left-0 h-1.5 bg-block-yellow';
  if (reduceMotion) {
    return <div aria-hidden="true" className={className} style={{ width: `${(left / seconds) * 100}%` }} />;
  }
  return (
    <motion.div
      aria-hidden="true"
      className={className}
      initial={{ width: `${(left / seconds) * 100}%` }}
      animate={{ width: '0%' }}
      transition={{ duration: left, ease: 'linear' }}
    />
  );
}
