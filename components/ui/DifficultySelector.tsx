'use client';

import { Difficulty, DIFFICULTIES } from '@/types/game';

interface DifficultySelectorProps {
  selected: Difficulty;
  onSelect: (difficulty: Difficulty) => void;
  /** Game accent color (CSS color). Defaults to brand primary. */
  color?: string;
}

export function DifficultySelector({ selected, onSelect, color }: DifficultySelectorProps) {
  const accent = color ?? 'var(--primary)';

  return (
    <div className="flex gap-3" role="radiogroup" aria-label="난이도 선택">
      {(Object.keys(DIFFICULTIES) as Difficulty[]).map((diff) => {
        const config = DIFFICULTIES[diff];
        const isSelected = selected === diff;

        return (
          <button
            key={diff}
            role="radio"
            aria-checked={isSelected}
            onClick={() => onSelect(diff)}
            className={`press-tile ${isSelected ? 'press-tile-selected' : ''}
              flex-1 py-3 px-2 touch-target text-center`}
            style={{ '--g': accent } as React.CSSProperties}
          >
            <div className="font-display text-base text-ink">{config.label}</div>
            {/* Star dots — filled count = difficulty level */}
            <div className="flex justify-center gap-1 my-1.5" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="w-2.5 h-2.5 rounded-full border-2 border-ink"
                  style={{ background: i < config.stars ? 'var(--accent)' : 'transparent' }}
                />
              ))}
            </div>
            <div className="text-[11px] text-ink-soft leading-tight">{config.description}</div>
          </button>
        );
      })}
    </div>
  );
}
