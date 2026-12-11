'use client';

import { motion } from 'framer-motion';
import { CheckIcon, CloseIcon } from '@/components/icons';

interface MemoryCardProps {
  emoji: string;
  /** Turned over: flipped by the child, matched, or revealed by a power-up */
  faceUp: boolean;
  matched: boolean;
  /** One of the two cards of a pair that just failed to match */
  missed: boolean;
  disabled: boolean;
  /** App "모션 줄이기": the card swaps sides instead of turning over */
  reducedMotion: boolean;
  onFlip: (element: HTMLButtonElement) => void;
  /** Picked (creative 나만의 짝꿍): an ink face with a yellow check, aria-pressed. Default: not a toggle. */
  selected?: boolean;
  /** Accessible name instead of "<emoji> 카드" (e.g. the picture's Korean name) */
  label?: string;
}

const FLIP = { duration: 0.3, ease: 'easeOut' } as const;

/**
 * One card of the board (spec §7.3): an ink back with a yellow dot, a cream
 * face with the picture, green once its pair is found. The card turns over in
 * 3D; MotionConfig and the app setting both make that an instant swap under
 * reduced motion. Sizes are in container units of the card, so the grid alone
 * decides how big it is.
 */
export function MemoryCard({
  emoji,
  faceUp,
  matched,
  missed,
  disabled,
  reducedMotion,
  onFlip,
  selected,
  label: name,
}: MemoryCardProps) {
  const picture = name ?? `${emoji} 카드`;
  const label = !faceUp ? '뒤집힌 카드' : matched ? `${picture}, 맞춤` : picture;

  return (
    <button
      type="button"
      onClick={(event) => onFlip(event.currentTarget)}
      disabled={disabled}
      aria-label={label}
      aria-pressed={selected}
      className="relative h-full w-full touch-target transition-transform duration-75 [container-type:size] [perspective:600px] enabled:active:translate-y-[2px] disabled:cursor-default"
    >
      <motion.div
        aria-hidden="true"
        initial={false}
        animate={{ rotateY: faceUp ? 180 : 0 }}
        transition={reducedMotion ? { duration: 0 } : FLIP}
        className="absolute inset-0 [transform-style:preserve-3d]"
      >
        {/* Back: ink block with a yellow dot, like the cards of the game art */}
        <div className="absolute inset-0 flex items-center justify-center bg-ink [backface-visibility:hidden]">
          <div className="h-[30cqw] w-[30cqw] rounded-round bg-block-yellow" />
        </div>

        {/* Face: the picture on cream, on green once matched, on ink when picked */}
        <div
          className={`absolute inset-0 flex items-center justify-center transition-colors duration-150 [backface-visibility:hidden] [transform:rotateY(180deg)] ${
            matched ? 'bg-block-green' : selected ? 'bg-ink' : 'bg-ground'
          }`}
        >
          <div className="text-[56cqw] leading-none">{emoji}</div>

          {/* Picked: a yellow check in the corner, so the state is not color only */}
          {selected && !matched && !missed && (
            <div className="absolute right-0 top-0 flex h-[32cqw] min-h-4 w-[32cqw] min-w-4 items-center justify-center bg-block-yellow text-ink">
              <CheckIcon size="78%" strokeWidth={3.4} />
            </div>
          )}

          {/* Matched / missed tag in the corner, so the state is not color only */}
          {(matched || missed) && (
            <div className="absolute right-0 top-0 flex h-[32cqw] min-h-4 w-[32cqw] min-w-4 items-center justify-center bg-ink text-on-dark">
              {matched ? (
                <CheckIcon size="78%" strokeWidth={3.4} />
              ) : (
                <CloseIcon size="70%" strokeWidth={3.4} />
              )}
            </div>
          )}
        </div>
      </motion.div>
    </button>
  );
}
