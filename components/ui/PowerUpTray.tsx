'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { POWER_UPS, PowerUpId } from '@/types/powerup';
import { HeldPowerUp } from '@/hooks/usePowerUps';
import { PowerUpIcon } from '@/components/icons';

interface PowerUpTrayProps {
  held: HeldPowerUp[];
  active: { id: PowerUpId; key: number } | null;
  onActivate: (uid: number) => void;
  /** Slots drawn, held + empty. Default 3, the most usePowerUps lets a child hold. */
  slots?: number;
}

/** Block color per power-up (spec §7.3 "아이템별 블록 색"); ink content on all. */
const POWER_UP_BLOCK: Record<PowerUpId, string> = {
  freeze: 'bg-block-sky',
  bomb: 'bg-block-orange',
  heart: 'bg-block-pink',
  double: 'bg-block-yellow',
  peek: 'bg-block-lavender',
  hint: 'bg-block-green',
  skip: 'bg-block-blue',
};

/** usePowerUps shows an instant power-up as active for this long */
const INSTANT_SECONDS = 1;

const SLOT = 'flex h-16 w-16 shrink-0 flex-col items-center justify-center gap-0.5';

/**
 * Bottom cream bar (spec §7.3): "아이템" label, 64×64 square slots in each
 * power-up's block color, dashed ink outlines for empty slots, and the
 * running power-up as an ink block with a remaining-time bar. Kept in the
 * same place for the whole run so a child never has to hunt for it.
 */
export function PowerUpTray({ held, active, onActivate, slots = 3 }: PowerUpTrayProps) {
  const empty = Math.max(0, slots - held.length - (active ? 1 : 0));
  const activeConfig = active ? POWER_UPS[active.id] : null;

  return (
    <section
      aria-label="아이템"
      className="flex min-h-[calc(100px+env(safe-area-inset-bottom))] items-center gap-2 bg-ground px-5 pb-[env(safe-area-inset-bottom)] text-ink"
    >
      <div className="min-w-0 flex-1">
        <div className="font-display text-xl leading-tight">아이템</div>
        {held.length === 0 && !active && (
          <p className="mt-0.5 break-keep text-[11px] font-extrabold leading-snug text-ink-soft">
            3콤보마다 아이템을 받아요
          </p>
        )}
      </div>

      <AnimatePresence mode="popLayout" initial={false}>
        {active && activeConfig && (
          <motion.div
            key={`active-${active.key}`}
            layout
            role="status"
            aria-label={`${activeConfig.label} 사용 중`}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 24 }}
            className={`${SLOT} relative overflow-hidden bg-ink text-on-dark`}
          >
            <PowerUpIcon powerUp={active.id} size={24} strokeWidth={2.6} />
            <div className="text-[10px] font-extrabold leading-tight">{activeConfig.label}</div>
            {/* Remaining time. Width, not scaleX: reduced motion still shows it run down. */}
            <motion.div
              aria-hidden="true"
              className="absolute bottom-0 left-0 h-1.5 bg-block-yellow"
              initial={{ width: '100%' }}
              animate={{ width: '0%' }}
              transition={{ duration: activeConfig.duration ?? INSTANT_SECONDS, ease: 'linear' }}
            />
          </motion.div>
        )}

        {held.map((item) => {
          const config = POWER_UPS[item.id];

          return (
            <motion.button
              key={item.uid}
              type="button"
              layout
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 24 }}
              onClick={() => onActivate(item.uid)}
              className={`${SLOT} press ${POWER_UP_BLOCK[item.id]} text-ink`}
              aria-label={`${config.label} 사용 — ${config.description}`}
            >
              <PowerUpIcon powerUp={item.id} size={24} strokeWidth={2.6} />
              <div className="text-[10px] font-extrabold leading-tight">{config.label}</div>
            </motion.button>
          );
        })}

        {Array.from({ length: empty }).map((_, i) => (
          <motion.div
            key={`empty-${i}`}
            layout
            aria-hidden="true"
            className="h-16 w-16 shrink-0 border-2 border-dashed border-ink"
          />
        ))}
      </AnimatePresence>
    </section>
  );
}
