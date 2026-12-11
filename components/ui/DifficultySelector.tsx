'use client';

import { Difficulty, DIFFICULTIES } from '@/types/game';

interface DifficultySelectorProps {
  selected: Difficulty;
  onSelect: (difficulty: Difficulty) => void;
  /**
   * @deprecated Ignored since the color-block redesign — the selected block
   * is always ink (spec §2.5). Kept so unmigrated pages still compile.
   */
  color?: string;
  /** id of a visible heading that names the group; otherwise aria-label "난이도 선택" */
  labelledBy?: string;
}

/** Dot color per level (spec §2.5): easy 1 green, medium 2 yellow, hard 3 orange. */
const DOT_COLOR: Record<Difficulty, string> = {
  easy: 'bg-block-green',
  medium: 'bg-block-yellow',
  hard: 'bg-block-orange',
};

/** Three blocks: surface when unselected, ink with cream text when selected. */
export function DifficultySelector({ selected, onSelect, labelledBy }: DifficultySelectorProps) {
  return (
    <div
      className="grid grid-cols-3 gap-2"
      role="radiogroup"
      {...(labelledBy ? { 'aria-labelledby': labelledBy } : { 'aria-label': '난이도 선택' })}
    >
      {(Object.keys(DIFFICULTIES) as Difficulty[]).map((diff) => {
        const config = DIFFICULTIES[diff];
        const isSelected = selected === diff;

        return (
          <button
            key={diff}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onSelect(diff)}
            className={`press flex min-h-[64px] flex-col items-center justify-center gap-1.5 px-2 py-2 text-center ${
              isSelected ? 'bg-ink text-on-dark' : 'bg-surface text-ink'
            }`}
          >
            <div className="font-display text-lg leading-none">{config.label}</div>
            <div className="flex gap-1" aria-hidden="true">
              {Array.from({ length: config.stars }).map((_, i) => (
                <div key={i} className={`h-2.5 w-2.5 rounded-round ${DOT_COLOR[diff]}`} />
              ))}
            </div>
            {/* The mockup drops the blurb from the block; screen readers keep it */}
            <span className="sr-only">{config.description}</span>
          </button>
        );
      })}
    </div>
  );
}
