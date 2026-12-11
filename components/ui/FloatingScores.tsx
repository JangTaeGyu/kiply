'use client';

import { motion, AnimatePresence } from 'framer-motion';
import type { FloatingScore } from '@/hooks/useGameEffects';

interface FloatingScoresProps {
  scores: FloatingScore[];
  /** 'ink' (default) on color blocks; 'cream' over ink or cobalt surfaces. */
  tone?: 'ink' | 'cream';
}

/** "+15" labels that drift up from where the child scored. */
export function FloatingScores({ scores, tone = 'ink' }: FloatingScoresProps) {
  return (
    <AnimatePresence>
      {scores.map((score) => (
        <motion.div
          key={score.id}
          aria-hidden="true"
          initial={{ opacity: 1, y: 0, scale: 0.6 }}
          animate={{ opacity: 0, y: -60, scale: 1.15 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className={`pointer-events-none fixed z-40 font-display text-[34px] leading-none tabular-nums ${
            tone === 'cream' ? 'text-on-dark' : 'text-ink'
          }`}
          style={{ left: score.x, top: score.y }}
        >
          {score.value >= 0 ? `+${score.value}` : `−${Math.abs(score.value)}`}
        </motion.div>
      ))}
    </AnimatePresence>
  );
}
