'use client';

import { GameMode, GAME_MODES } from '@/types/game';

interface ModeSelectorProps {
  selected: GameMode;
  onSelect: (mode: GameMode) => void;
}

export function ModeSelector({ selected, onSelect }: ModeSelectorProps) {
  const modes = Object.keys(GAME_MODES) as GameMode[];

  return (
    <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="게임 모드 선택">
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
              py-3 px-4 touch-target text-center`}
            style={{ '--g': config.color } as React.CSSProperties}
          >
            <div className="flex flex-col items-center gap-1">
              <span className="text-2xl" aria-hidden="true">{config.icon}</span>
              <span className="font-display text-ink">{config.label}</span>
              <span className="text-[11px] text-ink-soft line-clamp-1">
                {config.description}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
