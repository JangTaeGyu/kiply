'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { POWER_UPS, PowerUpId } from '@/types/powerup';
import { HeldPowerUp } from '@/hooks/usePowerUps';

interface PowerUpTrayProps {
  held: HeldPowerUp[];
  active: { id: PowerUpId; key: number } | null;
  onActivate: (uid: number) => void;
}

/**
 * The earned-power-up strip. Kept deliberately large and always in the same
 * place so a child can find it without hunting.
 */
export function PowerUpTray({ held, active, onActivate }: PowerUpTrayProps) {
  return (
    <div className="flex items-center justify-center gap-2 min-h-[56px] px-4 py-1">
      <AnimatePresence mode="popLayout">
        {held.map((item) => {
          const config = POWER_UPS[item.id];

          return (
            <motion.button
              key={item.uid}
              layout
              initial={{ scale: 0, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0, opacity: 0 }}
              whileTap={{ scale: 0.88 }}
              transition={{ type: 'spring', stiffness: 500, damping: 22 }}
              onClick={() => onActivate(item.uid)}
              className="chip-sticker touch-target flex items-center gap-1.5 px-3 py-1.5"
              style={{
                borderColor: config.color,
                boxShadow: `0 3px 0 ${config.glowColor}`,
              }}
              aria-label={`${config.label} 사용 — ${config.description}`}
            >
              <span className="text-xl" aria-hidden="true">{config.icon}</span>
              <span className="text-xs font-display text-ink">{config.label}</span>
            </motion.button>
          );
        })}
      </AnimatePresence>

      {held.length === 0 && !active && (
        <span className="text-xs text-ink-faint">3콤보마다 아이템을 받아요</span>
      )}

      <AnimatePresence>
        {active && (
          <motion.div
            key={active.key}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            className="chip-sticker flex items-center gap-1.5 px-3 py-1.5"
            style={{ borderColor: POWER_UPS[active.id].color }}
          >
            <span className="text-lg" aria-hidden="true">{POWER_UPS[active.id].icon}</span>
            <span className="text-xs font-display text-ink">
              {POWER_UPS[active.id].label}!
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
