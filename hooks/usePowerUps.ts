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
/** How long an instant power-up stays in the tray's "active" chip. */
const INSTANT_DISPLAY_SECONDS = 1;

export interface HeldPowerUp {
  uid: number;
  id: PowerUpId;
}

/** The power-up shown in the tray's "active" chip. `startedAt` and `seconds`
 *  are for display only (the remaining-time bar); the hook's own timers
 *  decide when an effect ends. */
export interface ActivePowerUp {
  id: PowerUpId;
  /** Activation order, also the React key of the "active" chip */
  key: number;
  /** Date.now() when this activation started */
  startedAt: number;
  /** How long the chip runs in total */
  seconds: number;
}

interface RunningPowerUp {
  key: number;
  startedAt: number;
  seconds: number;
  timer: ReturnType<typeof setTimeout>;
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
  const [active, setActive] = useState<ActivePowerUp | null>(null);

  // Mirrors `held` so taps and drops can read the tray synchronously and keep
  // their side effects out of state updaters (StrictMode runs those twice).
  const heldRef = useRef<HeldPowerUp[]>([]);
  const uidRef = useRef(0);
  const activationRef = useRef(0);
  const lastDropComboRef = useRef(0);
  // One expiry timer per power-up id. Activating an id that is still running
  // restarts its timer instead of stacking a second one: the effects are
  // on/off switches (frozen, ×2), so a second timer would switch the effect
  // off while the newer activation still had time left. `onExpire` fires once,
  // when the latest activation of that id runs out.
  const runningRef = useRef(new Map<PowerUpId, RunningPowerUp>());
  const callbacks = useRef({ onActivate, onExpire });
  callbacks.current = { onActivate, onExpire };

  const commitHeld = useCallback((next: HeldPowerUp[]) => {
    heldRef.current = next;
    setHeld(next);
  }, []);

  /** Show the most recently activated power-up that is still running, if any. */
  const showLatestRunning = useCallback(() => {
    let latest: ActivePowerUp | null = null;
    for (const [id, { key, startedAt, seconds }] of runningRef.current) {
      if (!latest || key > latest.key) latest = { id, key, startedAt, seconds };
    }
    setActive(latest);
  }, []);

  const clearAllTimers = useCallback(() => {
    runningRef.current.forEach((running) => clearTimeout(running.timer));
    runningRef.current.clear();
  }, []);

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

    if (heldRef.current.length < MAX_HELD) {
      uidRef.current += 1;
      const id = available[Math.floor(Math.random() * available.length)];
      commitHeld([...heldRef.current, { uid: uidRef.current, id }]);
    }
    playSound('levelUp');
  }, [combo, enabled, available, playSound, commitHeld]);

  const activate = useCallback((uid: number) => {
    const target = heldRef.current.find((p) => p.uid === uid);
    if (!target) return;
    commitHeld(heldRef.current.filter((p) => p.uid !== uid));

    const { id } = target;
    activationRef.current += 1;
    const key = activationRef.current;

    const previous = runningRef.current.get(id);
    if (previous) clearTimeout(previous.timer);

    const seconds = POWER_UPS[id].duration ?? INSTANT_DISPLAY_SECONDS;
    const timer = setTimeout(() => {
      runningRef.current.delete(id);
      callbacks.current.onExpire?.(id);
      // Another power-up may still be running; keep showing it rather than
      // clearing the chip
      showLatestRunning();
    }, seconds * 1000);
    const startedAt = Date.now();
    runningRef.current.set(id, { key, startedAt, seconds, timer });

    playSound('pop');
    setActive({ id, key, startedAt, seconds });
    callbacks.current.onActivate(id);
  }, [commitHeld, playSound, showLatestRunning]);

  /** Drops every held and running power-up without calling `onExpire`: callers
   *  reset right before `session.start()`, which clears freeze and ×2 itself. */
  const reset = useCallback(() => {
    clearAllTimers();
    lastDropComboRef.current = 0;
    commitHeld([]);
    setActive(null);
  }, [clearAllTimers, commitHeld]);

  useEffect(() => clearAllTimers, [clearAllTimers]);

  return { held, active, activate, reset, hasPowerUps: available.length > 0 };
}
