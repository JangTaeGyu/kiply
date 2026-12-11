'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotionConfig } from 'framer-motion';
import { useSound } from '@/hooks';
import { useCreativeStore, type CreativeProfile } from '@/stores/creativeStore';

/** Pad notes (useSound's pentatonic) for the toggle chime: rising when on, falling when off */
const CHIME_ON = [0, 3];
const CHIME_OFF = [3, 0];
const CHIME_GAP_MS = 110;

const countIdeas = (profile: CreativeProfile | undefined): number =>
  profile ? Object.values(profile.ideas).reduce((sum, keys) => sum + (keys?.length ?? 0), 0) : 0;

export interface CreativeHome {
  /** Creativity mode is on for the active profile (always false before hydration or without the release flag) */
  on: boolean;
  /**
   * The last change came from the toggle in this profile and motion is
   * allowed: hero colors fade and the bands flip. False for a restored state.
   */
  flip: boolean;
  /** Every idea this profile has had accepted, all games */
  ideaCount: number;
  toggle: () => void;
}

/**
 * Home state for the creativity-mode toggle (plan §3).
 *
 * @param profileId the active profile (useActiveProfileId())
 * @param ready the user store is hydrated and the page has mounted; until
 *   then the home renders the off state, exactly like the server did
 */
export function useCreativeHome(profileId: string, ready: boolean): CreativeHome {
  const storeHydrated = useCreativeStore((s) => s._hasHydrated);
  const enabled = useCreativeStore((s) => s.byProfile[profileId]?.enabled ?? false);
  const ideaCount = useCreativeStore((s) => countIdeas(s.byProfile[profileId]));
  const setEnabled = useCreativeStore((s) => s.setEnabled);
  const reduceMotion = useReducedMotionConfig();
  const { playSound } = useSound();

  // The release flag inline (lib/creativeFlag.ts), so flag-off bundles fold it away
  const on = process.env.NEXT_PUBLIC_CREATIVE_MODE === 'on' && ready && storeHydrated && enabled;

  // What the toggle last set, and for whom. A profile switch forgets it, so
  // switching back to this profile later restores without motion.
  const [intent, setIntent] = useState<{ profileId: string; on: boolean } | null>(null);
  if (intent && intent.profileId !== profileId) setIntent(null);
  const flip = !reduceMotion && intent?.profileId === profileId && intent.on === on;

  const chimeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (chimeTimer.current) clearTimeout(chimeTimer.current);
    },
    []
  );

  const toggle = useCallback(() => {
    if (!ready || !storeHydrated) return;
    const next = !on;
    setEnabled(next);
    setIntent({ profileId, on: next });

    // A short two-note chime; useSound stays silent when sound is off
    const [first, second] = next ? CHIME_ON : CHIME_OFF;
    playSound('note', { noteIndex: first });
    if (chimeTimer.current) clearTimeout(chimeTimer.current);
    chimeTimer.current = setTimeout(() => playSound('note', { noteIndex: second }), CHIME_GAP_MS);
  }, [ready, storeHydrated, on, setEnabled, profileId, playSound]);

  return { on, flip, ideaCount, toggle };
}
