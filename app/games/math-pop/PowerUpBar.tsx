'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { PowerUpIcon } from '@/components/icons';

/** The power-ups that ride in math-pop's balloons (same ids as types/powerup.ts) */
export type MathPopPowerUp = 'freeze' | 'bomb' | 'heart' | 'double';

export interface RunningPowerUp {
  id: MathPopPowerUp;
  label: string;
  /** Changes when the power-up is popped again, restarting the time bar */
  startKey: number;
  /** How long the time bar runs */
  seconds: number;
}

/**
 * math-pop's bottom item bar, in PowerUpTray's language (spec §7.3): cream
 * bar, "아이템" label, 64×64 ink blocks with the icon, label and a yellow
 * remaining-time bar. PowerUpTray itself is not used because it draws held
 * inventory and empty slots, and math-pop has no inventory — a popped
 * power-up works at once, so this bar only shows what is running.
 *
 * The page lays it over the bottom of the play field (className), under the
 * balloons, so the field keeps its full height.
 */
export function PowerUpBar({ running, className = '' }: { running: RunningPowerUp[]; className?: string }) {
  return (
    <section
      aria-label="아이템"
      className={`flex h-[calc(100px+env(safe-area-inset-bottom))] items-center gap-2 bg-ground px-5 pb-[env(safe-area-inset-bottom)] text-ink ${className}`}
    >
      <div className="min-w-0 flex-1">
        <div className="font-display text-xl leading-tight">아이템</div>
        {running.length === 0 && (
          <p className="mt-0.5 break-keep text-[11px] font-extrabold leading-snug text-ink-soft">
            풍선 속 아이템을 터뜨려 보세요
          </p>
        )}
      </div>

      <AnimatePresence mode="popLayout" initial={false}>
        {running.map((item) => (
          <motion.div
            key={item.id}
            layout
            role="status"
            aria-label={`${item.label} 사용 중`}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 24 }}
            className="relative flex h-16 w-16 shrink-0 flex-col items-center justify-center gap-0.5 overflow-hidden bg-ink text-on-dark"
          >
            <PowerUpIcon powerUp={item.id} size={24} strokeWidth={2.6} />
            <div className="text-[10px] font-extrabold leading-tight">{item.label}</div>
            {/* Remaining time. Width, not scaleX: reduced motion still shows it run down. */}
            <motion.div
              key={item.startKey}
              aria-hidden="true"
              className="absolute bottom-0 left-0 h-1.5 bg-block-yellow"
              initial={{ width: '100%' }}
              animate={{ width: '0%' }}
              transition={{ duration: item.seconds, ease: 'linear' }}
            />
          </motion.div>
        ))}
      </AnimatePresence>
    </section>
  );
}
