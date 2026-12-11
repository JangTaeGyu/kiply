'use client';

import { useEffect, useRef, useState } from 'react';
import { useAnimate } from 'framer-motion';
import type { GameArtVariant } from '@/components/art';
import { GameCard } from '@/components/ui';
import { GameConfig } from '@/types/game';

/** Each half of the flip (edge-on at the midpoint), in seconds */
const HALF = 0.18;
/** Delay per band, top to bottom: 7 bands end at 6 × 40ms + 2 × 180ms = 0.6s */
const STAGGER = 0.04;

interface FlipBandProps {
  game: GameConfig;
  index: number;
  /** The face the band should show */
  variant: GameArtVariant;
  /**
   * Flip to a new variant: turn edge-on around the X axis, swap the content
   * at the midpoint, turn back. When false a change swaps at once (page load,
   * profile switch, reduced motion).
   */
  flip: boolean;
}

/**
 * A home band that flips once when creativity mode is toggled (plan §3
 * "전환 모션"). The 3D turn is on a wrapper so GameCard's own press
 * transform is untouched.
 */
export function FlipBand({ game, index, variant, flip }: FlipBandProps) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  // The face on screen while a flip runs; it catches up with `variant` at the midpoint
  const [shown, setShown] = useState(variant);
  const shownRef = useRef(variant);
  const runRef = useRef(0);

  useEffect(() => {
    const el = scope.current;
    if (!el) return;
    const run = ++runRef.current;
    const show = (next: GameArtVariant) => {
      shownRef.current = next;
      setShown(next);
    };

    if (!flip) {
      if (el.style.transform) animate(el, { rotateX: 0 }, { duration: 0 });
      show(variant);
      return;
    }

    if (variant === shownRef.current) {
      // Toggled back before the midpoint: turn face-on again
      animate(el, { rotateX: 0 }, { duration: HALF, ease: 'easeOut' });
      return;
    }

    void (async () => {
      await animate(el, { rotateX: 90 }, { duration: HALF, delay: index * STAGGER, ease: 'easeIn' });
      if (run !== runRef.current) return;
      show(variant);
      await animate(el, { rotateX: [-90, 0] }, { duration: HALF, ease: 'easeOut' });
    })();
  }, [variant, flip, index, animate, scope]);

  return (
    <div className="flex flex-col [perspective:600px]">
      <div ref={scope} className="flex flex-col">
        <GameCard game={game} index={index} variant={flip ? shown : variant} />
      </div>
    </div>
  );
}
