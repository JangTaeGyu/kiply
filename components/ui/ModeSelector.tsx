'use client';

import { GameMode, GAME_MODES } from '@/types/game';
import { getModeRules } from '@/types/gameMode';
import { CheckIcon, ModeIcon } from '@/components/icons';

interface ModeSelectorProps {
  selected: GameMode;
  onSelect: (mode: GameMode) => void;
  /** Modes this game offers. Defaults to all of them. */
  modes?: GameMode[];
  /**
   * Game id. With it, each block's caption is read from that game's mode
   * rules (라이프 3개 · 60초 도전 · 10문제씩); without it the generic
   * GAME_MODES description is shown.
   */
  gameId?: string;
  /** Per-mode caption override, e.g. a game whose rules live outside types/gameMode.ts */
  captions?: Partial<Record<GameMode, string>>;
  /** id of a visible heading that names the group; otherwise aria-label "게임 모드 선택" */
  labelledBy?: string;
}

/** Short caption under a mode label, from the game's own rules (spec mockup C-Detail). */
export function modeCaption(gameId: string | undefined, mode: GameMode): string {
  if (!gameId) return GAME_MODES[mode].description;

  const rules = getModeRules(gameId, mode);
  if (mode === 'stage') {
    return rules.questionsPerStage ? `${rules.questionsPerStage}문제씩` : '한 판씩 클리어';
  }
  if (rules.duration) return `${rules.duration}초 도전`;
  if (rules.lives) return `라이프 ${rules.lives}개`;
  if (mode === 'endless') return '끝없이 도전';
  return '끝까지 도전해요';
}

/**
 * Mode blocks on a 2-column grid (spec §2.5, §7.2): each unselected block is
 * its mode color with ink text; the selected one turns ink with cream text
 * and a yellow check circle.
 */
export function ModeSelector({
  selected,
  onSelect,
  modes: allowed,
  gameId,
  captions,
  labelledBy,
}: ModeSelectorProps) {
  const modes = allowed ?? (Object.keys(GAME_MODES) as GameMode[]);

  return (
    <div
      className="grid grid-cols-2 gap-2"
      role="radiogroup"
      {...(labelledBy ? { 'aria-labelledby': labelledBy } : { 'aria-label': '게임 모드 선택' })}
    >
      {modes.map((mode) => {
        const config = GAME_MODES[mode];
        const isSelected = selected === mode;

        return (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onSelect(mode)}
            className={`press relative flex min-h-[88px] flex-col items-start justify-center gap-1 px-3.5 py-3 text-left ${
              isSelected ? 'bg-ink text-on-dark' : 'text-ink'
            }`}
            style={isSelected ? undefined : { backgroundColor: config.color }}
          >
            <ModeIcon mode={mode} size={22} strokeWidth={2.6} />
            <div className="font-display text-xl leading-6">{config.label}</div>
            <span className="text-xs font-extrabold leading-tight">
              {captions?.[mode] ?? modeCaption(gameId, mode)}
            </span>

            {isSelected && (
              <div
                aria-hidden="true"
                className="absolute right-2.5 top-2.5 flex h-[22px] w-[22px] items-center justify-center rounded-round bg-block-yellow text-ink"
              >
                <CheckIcon size={14} strokeWidth={3.2} />
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}
