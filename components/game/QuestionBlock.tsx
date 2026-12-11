'use client';

import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ComboBadge } from '@/components/ui';

export interface QuestionBlockProps {
  /** The question or instruction, Black Han Sans. Plain text or divs — a
   *  <span> inside would be forced to 1.1rem by the large-text mode. */
  children: ReactNode;
  /** Small 12px line above (e.g. "패턴 길이: 3") */
  label?: ReactNode;
  /** Row under the question (progress dots, an answer slot…) */
  footer?: ReactNode;
  /** Current combo; shows the hanging "콤보 ×N" badge from comboThreshold up */
  combo?: number;
  /** Default 3, same as ComboBadge */
  comboThreshold?: number;
  /** 'ink' for a yellow play area, where a yellow badge would lose its edge */
  comboTone?: 'yellow' | 'ink';
  /** 'lg' (default) 48–64px for short problems; 'md' 48px for sentences */
  size?: 'md' | 'lg';
  /** Changing it replays the entrance of the question (new problem) */
  contentKey?: string | number;
  className?: string;
}

/**
 * The cream question/instruction block under the header (spec §7.3, mockup
 * C-Play). Announces its text politely and hangs the combo badge over its
 * bottom-right edge into the play area.
 */
export function QuestionBlock({
  children,
  label,
  footer,
  combo,
  comboThreshold = 3,
  comboTone = 'yellow',
  size = 'lg',
  contentKey,
  className = '',
}: QuestionBlockProps) {
  return (
    <div
      className={`relative z-10 flex min-h-32 flex-col items-center justify-center gap-1.5 bg-ground px-5 py-4 text-center text-ink ${className}`}
    >
      {label && <p className="text-xs font-extrabold">{label}</p>}

      {/* Stable live region; the keyed child inside replays its entrance */}
      <div aria-live="polite" aria-atomic="true">
        <motion.div
          key={contentKey}
          initial={contentKey === undefined ? false : { scale: 0.92, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 420, damping: 26 }}
          className={`font-display leading-[1.08] break-keep ${
            size === 'md' ? 'text-[48px]' : 'text-[clamp(48px,16vw,64px)]'
          }`}
        >
          {children}
        </motion.div>
      </div>

      {footer}

      {combo !== undefined && (
        <ComboBadge
          combo={combo}
          threshold={comboThreshold}
          tone={comboTone}
          className="absolute -bottom-5 right-0"
        />
      )}
    </div>
  );
}
