'use client';

import { motion } from 'framer-motion';

interface ComboBadgeProps {
  combo: number;
  /** Combo count at which the badge appears. */
  threshold?: number;
}

/** The 🔥 N 콤보! chip, previously re-implemented in every game. */
export function ComboBadge({ combo, threshold = 3 }: ComboBadgeProps) {
  if (combo < threshold) return null;

  return (
    <motion.div
      key={combo}
      initial={{ scale: 0, rotate: -6 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 500, damping: 20 }}
      className="inline-flex items-center chip-sticker px-3 py-0.5"
    >
      <span className="text-lg font-display tabular-nums bg-gradient-to-r from-orange-500 via-red-500 to-yellow-500 bg-clip-text text-transparent">
        🔥 {combo} 콤보!{combo >= 10 ? ' ⚡' : combo >= 5 ? ' ✨' : ''}
      </span>
    </motion.div>
  );
}
