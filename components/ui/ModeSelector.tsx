'use client';

import { GameMode, GAME_MODES } from '@/types/game';

interface ModeSelectorProps {
  selected: GameMode;
  onSelect: (mode: GameMode) => void;
  /** Modes this game offers. Defaults to all of them. */
  modes?: GameMode[];
}

export function ModeSelector({ selected, onSelect, modes: allowed }: ModeSelectorProps) {
  const modes = allowed ?? (Object.keys(GAME_MODES) as GameMode[]);
  // Exactly three modes fit one row, but three tiles across a phone leave no
  // room for the blurb — the ready screen describes the selected mode anyway.
  // Four modes stay on the roomier 2x2 grid.
  const compact = modes.length === 3;

  return (
    <div
      className={`grid gap-3 ${compact ? 'grid-cols-3' : 'grid-cols-2'}`}
      role="radiogroup"
      aria-label="게임 모드 선택"
    >
      {modes.map((mode) => {
        const config = GAME_MODES[mode];
        const isSelected = selected === mode;

        return (
          <button
            key={mode}
            role="radio"
            aria-checked={isSelected}
            onClick={() => onSelect(mode)}
            className={`press-tile ${isSelected ? 'press-tile-selected' : ''}
              ${compact ? 'py-3 px-2' : 'py-3 px-4'} touch-target text-center`}
            style={{ '--g': config.color } as React.CSSProperties}
          >
            <div className="flex flex-col items-center gap-1">
              <span className="text-2xl" aria-hidden="true">{config.icon}</span>
              <span className="font-display text-ink text-sm">{config.label}</span>
              {!compact && (
                <span className="text-[11px] text-ink-soft line-clamp-1">
                  {config.description}
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
