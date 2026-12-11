'use client';

import { motion } from 'framer-motion';

interface ComboBadgeProps {
  combo: number;
  /** Combo count at which the badge appears. */
  threshold?: number;
  /**
   * 'yellow' (default, spec §7.3). 'ink' (ink block, yellow text) for a
   * yellow play area, where a yellow badge would lose its edge.
   */
  tone?: 'yellow' | 'ink';
  /** Positioning from the parent, e.g. QuestionBlock hangs it bottom-right. */
  className?: string;
}

/** Flat "콤보 ×N" block. Re-keyed on every combo so it bumps once per hit. */
export function ComboBadge({ combo, threshold = 3, tone = 'yellow', className = '' }: ComboBadgeProps) {
  if (combo < threshold) return null;

  return (
    <motion.div
      key={combo}
      initial={{ scale: 0.7 }}
      animate={{ scale: 1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 20 }}
      className={`inline-flex h-10 items-center px-4 font-display text-lg leading-none tabular-nums ${
        tone === 'ink' ? 'bg-ink text-block-yellow' : 'bg-block-yellow text-ink'
      } ${className}`}
    >
      콤보 ×{combo}
    </motion.div>
  );
}
