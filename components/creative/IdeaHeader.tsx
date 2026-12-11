'use client';

import type { ReactNode } from 'react';
import { GameHeader } from '@/components/ui';

export interface IdeaHeaderAction {
  /** Display 20, e.g. "끝내기", "완성", "저장" */
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

export interface IdeaHeaderProps {
  /** Creative game name, the page's (visually hidden) h1 */
  title: string;
  /** Ideas so far (or cells, shapes, steps in the making games) */
  count: number;
  /** Word after the count. Default '아이디어'; e.g. '조합', '단어', '/ 9 칸'. */
  unit?: string;
  /** Seconds left in a timed round: shows GameHeader's timer chip */
  timeLeft?: number;
  /** Yellow block at the right end: "끝내기" in an untimed round, "완성" in a making game */
  action?: IdeaHeaderAction;
  /** Anything else for the right end (rendered after the action) */
  trailing?: ReactNode;
  /** Exit button target. Default '/'. */
  backHref?: string;
}

/**
 * The play header of a creative game: GameHeader itself (72px ink bar, round
 * exit button, timer chip), with the idea count in the score slot and an
 * optional yellow action block where the hearts would be.
 */
export function IdeaHeader({
  title,
  count,
  unit = '아이디어',
  timeLeft,
  action,
  trailing,
  backHref,
}: IdeaHeaderProps) {
  return (
    <GameHeader
      title={title}
      score={count}
      scoreUnit={unit}
      timeLeft={timeLeft}
      backHref={backHref}
      trailing={
        (action || trailing) && (
          <>
            {action && (
              <button
                type="button"
                onClick={action.onClick}
                disabled={action.disabled}
                className="press touch-target flex h-12 items-center bg-block-yellow px-4 font-display text-xl leading-none text-ink"
              >
                {action.label}
              </button>
            )}
            {trailing}
          </>
        )
      }
    />
  );
}
