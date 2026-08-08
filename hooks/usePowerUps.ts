'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getGamePowerUps, POWER_UPS, PowerUpId } from '@/types/powerup';
import { useSound } from './useSound';

/**
 * Power-ups are earned, not spawned: every `COMBO_PER_DROP` combo the child
 * receives one at random from the game's set, up to `MAX_HELD`. They sit in a
 * tray until tapped, which keeps a six-year-old in control instead of having to
 * hit a moving target.
 */

const COMBO_PER_DROP = 3;
const MAX_HELD = 3;

export interface HeldPowerUp {
  uid: number;
  id: PowerUpId;
}

interface UsePowerUpsOptions {
  gameId: string;
  /** Current combo from the session; drops are granted as it crosses milestones */
  combo: number;
  /** Runs the game-specific effect. Timed effects are ended by `onExpire`. */
  onActivate: (id: PowerUpId) => void;
  onExpire?: (id: PowerUpId) => void;
  enabled?: boolean;
}

export function usePowerUps({
  gameId,
  combo,
  onActivate,
  onExpire,
  enabled = true,
}: UsePowerUpsOptions) {
  const { playSound } = useSound();
  const available = getGamePowerUps(gameId);

  const [held, setHeld] = useState<HeldPowerUp[]>([]);
  const [active, setActive] = useState<{ id: PowerUpId; key: number } | null>(null);

  const uidRef = useRef(0);
  const lastDropComboRef = useRef(0);
  const expiryRef = useRef<NodeJS.Timeout | null>(null);
  const callbacks = useRef({ onActivate, onExpire });
  callbacks.current = { onActivate, onExpire };

  // Grant a drop each time the combo passes another multiple of COMBO_PER_DROP.
  useEffect(() => {
    if (!enabled || available.length === 0) return;

    if (combo === 0) {
      lastDropComboRef.current = 0;
      return;
    }

    const milestone = Math.floor(combo / COMBO_PER_DROP);
    if (milestone === 0 || milestone <= Math.floor(lastDropComboRef.current / COMBO_PER_DROP)) {
      lastDropComboRef.current = combo;
      return;
    }
    lastDropComboRef.current = combo;

    setHeld((prev) => {
      if (prev.length >= MAX_HELD) return prev;
      uidRef.current += 1;
      const id = available[Math.floor(Math.random() * available.length)];
      return [...prev, { uid: uidRef.current, id }];
    });
    playSound('levelUp');
  }, [combo, enabled, available, playSound]);

  const activate = useCallback((uid: number) => {
    setHeld((prev) => {
      const target = prev.find((p) => p.uid === uid);
      if (!target) return prev;

      const config = POWER_UPS[target.id];
      playSound('pop');
      setActive({ id: target.id, key: uid });
      callbacks.current.onActivate(target.id);

      if (expiryRef.current) clearTimeout(expiryRef.current);
      expiryRef.current = setTimeout(() => {
        callbacks.current.onExpire?.(target.id);
        setActive(null);
      }, (config.duration ?? 1) * 1000);

      return prev.filter((p) => p.uid !== uid);
    });
  }, [playSound]);

  const reset = useCallback(() => {
    if (expiryRef.current) clearTimeout(expiryRef.current);
    lastDropComboRef.current = 0;
    setHeld([]);
    setActive(null);
  }, []);

  useEffect(() => () => {
    if (expiryRef.current) clearTimeout(expiryRef.current);
  }, []);

  return { held, active, activate, reset, hasPowerUps: available.length > 0 };
}
