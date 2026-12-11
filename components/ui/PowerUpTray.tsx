'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { POWER_UPS, PowerUpId } from '@/types/powerup';
import type { ActivePowerUp, HeldPowerUp } from '@/hooks/usePowerUps';
import { PowerUpIcon } from '@/components/icons';

interface PowerUpTrayProps {
  held: HeldPowerUp[];
  /** usePowerUps().active. Without startedAt/seconds the bar runs the
   *  power-up's full duration from the moment the chip appears. */
  active: (Pick<ActivePowerUp, 'id' | 'key'> & Partial<ActivePowerUp>) | null;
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
 * Remaining-time bar of the active chip. usePowerUps shows an older power-up
 * again when a newer one ends first, which re-mounts the chip: the bar picks
 * up from the time actually left instead of starting from full. Width, not
 * scaleX: reduced motion still shows it run down.
 */
function TimeBar({ startedAt, seconds }: { startedAt?: number; seconds: number }) {
  // Read once per mount; re-renders must not move the starting point
  const [left] = useState(() =>
    startedAt === undefined ? seconds : Math.max(0, seconds - (Date.now() - startedAt) / 1000)
  );

  return (
    <motion.div
      aria-hidden="true"
      className="absolute bottom-0 left-0 h-1.5 bg-block-yellow"
      initial={{ width: `${(left / seconds) * 100}%` }}
      animate={{ width: '0%' }}
      transition={{ duration: left, ease: 'linear' }}
    />
  );
}

/**
 * Bottom cream bar (spec §7.3): "아이템" label, 64×64 square slots in each
 * power-up's block color, dashed ink outlines for empty slots, and the
 * running power-up as an ink block with a remaining-time bar. Kept in the
 * same place for the whole run so a child never has to hunt for it.
 */
export function PowerUpTray({ held, active, onActivate, slots = 3 }: PowerUpTrayProps) {
  const filled = held.length + (active ? 1 : 0);
  const empty = Math.max(0, slots - filled);
  const activeConfig = active ? POWER_UPS[active.id] : null;
  // A full tray plus a running one is four 64px slots: 280px of a 320px
  // phone. Below 400px the label then has no room and would run onto the
  // first slot, so it goes screen-reader only.
  const crowded = filled > slots;

  return (
    <section
      aria-label="아이템"
      className="flex min-h-[calc(100px+env(safe-area-inset-bottom))] items-center justify-end gap-2 bg-ground px-5 pb-[env(safe-area-inset-bottom)] text-ink"
    >
      <div className={`min-w-0 flex-1 ${crowded ? 'max-[400px]:sr-only' : ''}`}>
        <div className="font-display text-xl leading-tight">아이템</div>
        {held.length === 0 && !active && (
          <p className="mt-0.5 break-keep text-2xs font-extrabold leading-snug text-ink-soft">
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
            <div className="text-3xs font-extrabold leading-tight">{activeConfig.label}</div>
            <TimeBar
              startedAt={active.startedAt}
              seconds={active.seconds ?? activeConfig.duration ?? INSTANT_SECONDS}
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
              <div className="text-3xs font-extrabold leading-tight">{config.label}</div>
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
