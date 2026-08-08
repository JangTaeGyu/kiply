'use client';

import { motion, AnimatePresence } from 'framer-motion';
import type { FloatingScore } from '@/hooks/useGameEffects';

interface FloatingScoresProps {
  scores: FloatingScore[];
}

/** "+15" labels that drift up from where the child scored. */
export function FloatingScores({ scores }: FloatingScoresProps) {
  return (
    <AnimatePresence>
      {scores.map((score) => (
        <motion.div
          key={score.id}
          initial={{ opacity: 1, y: 0, scale: 0.5 }}
          animate={{ opacity: 0, y: -60, scale: 1.2 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className="fixed pointer-events-none z-40 font-display text-2xl tabular-nums"
          style={{ left: score.x, top: score.y }}
        >
          <span className={score.value > 10 ? 'text-accent-deep' : 'text-success'}>
            +{score.value}
          </span>
        </motion.div>
      ))}
    </AnimatePresence>
  );
}
