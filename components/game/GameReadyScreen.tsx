'use client';

import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Difficulty, GameMode, GAME_MODES, GAMES } from '@/types/game';
import { describeMode } from '@/types/gameMode';
import { DifficultySelector, ModeSelector } from '@/components/ui';
import { ArrowRightIcon, BackIcon, ModeIcon } from '@/components/icons';
import { GameArt } from '@/components/art';
import { useLeaderboardStore } from '@/stores/leaderboardStore';
import { useUserStore } from '@/stores/userStore';
import { useActiveProfileId } from '@/lib/profileScope';
import { ReadySection } from './ReadySection';

export interface GameReadyScreenProps {
  /** GAMES[].id — supplies the number, category, name, color and art */
  gameId: string;
  /** One line under the title. Default GAMES[].description. */
  description?: string;

  /** Modes this game offers, in display order (session.supportedModes) */
  modes: GameMode[];
  mode: GameMode;
  onModeChange: (mode: GameMode) => void;
  /** Caption under each mode label. Default: derived from the game's mode rules. */
  modeCaptions?: Partial<Record<GameMode, string>>;

  /** Pass both to show the difficulty row; leave out (e.g. in stage mode) to hide it. */
  difficulty?: Difficulty;
  onDifficultyChange?: (difficulty: Difficulty) => void;

  /** Game-specific options, rendered after difficulty (use ReadyOptionGroup / ReadySection) */
  children?: ReactNode;

  /** The selected mode's one-line description. Default describeMode(gameId, mode). */
  modeDescription?: ReactNode;
  /** Optional extra hint under the description (stage rules, difficulty effect…) */
  modeNote?: ReactNode;

  onStart: () => void;
  /** Default '시작하기' */
  startLabel?: string;
  startDisabled?: boolean;
  /** Back button target. Default '/'. */
  backHref?: string;
}

export interface BestRecord {
  score: number;
  combo: number;
}

/**
 * The current profile's best score and best combo in one game, from the
 * leaderboard (shared across profiles, so filtered by profileId here).
 * Returns null until mounted — the server and the first client render both
 * show the no-record fallback (CLAUDE.md hydration rule) — and when there is
 * no record yet.
 */
export function useBestRecord(gameId: string): BestRecord | null {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const profileId = useActiveProfileId();
  const usersHydrated = useUserStore((state) => state._hasHydrated);
  const entries = useLeaderboardStore((state) => state.entries);

  return useMemo(() => {
    if (!mounted || !usersHydrated) return null;

    const mine = entries.filter(
      // Entries from before profile scoping carry no profileId and cannot be
      // attributed to anyone, so they never count as this profile's record.
      (entry) => entry.gameId === gameId && entry.profileId === profileId
    );
    if (mine.length === 0) return null;

    return {
      score: Math.max(...mine.map((entry) => entry.score)),
      combo: Math.max(...mine.map((entry) => entry.maxCombo ?? 0)),
    };
  }, [mounted, usersHydrated, entries, gameId, profileId]);
}

function RecordCell({
  label,
  value,
  unit,
  className,
}: {
  label: string;
  value: number | undefined;
  unit: string;
  className: string;
}) {
  return (
    <div className={`px-5 py-3.5 ${className}`}>
      <dt>
        <span className="text-xs font-extrabold">{label}</span>
      </dt>
      <dd className="flex min-h-[38px] items-center gap-2">
        {value !== undefined ? (
          <div className="flex items-baseline gap-1 font-display">
            <div className="text-[32px] leading-[38px] tabular-nums">{value}</div>
            <div className="text-base">{unit}</div>
          </div>
        ) : (
          <>
            <div className="font-display text-[32px] leading-[38px]" aria-hidden="true">
              —
            </div>
            <p className="text-xs font-extrabold leading-tight">아직 기록이 없어요</p>
          </>
        )}
      </dd>
    </div>
  );
}

/**
 * The single ready screen for every game (spec §7.2, mockup C-Detail):
 * game-color header, record strip, mode blocks, difficulty blocks, the game's
 * own options, the selected mode's description and a fixed ink start bar.
 */
export function GameReadyScreen({
  gameId,
  description,
  modes,
  mode,
  onModeChange,
  modeCaptions,
  difficulty,
  onDifficultyChange,
  children,
  modeDescription,
  modeNote,
  onStart,
  startLabel = '시작하기',
  startDisabled = false,
  backHref = '/',
}: GameReadyScreenProps) {
  const ids = useId();
  const modeHeadingId = `${ids}-mode`;
  const difficultyHeadingId = `${ids}-difficulty`;

  const index = GAMES.findIndex((g) => g.id === gameId);
  const game = index >= 0 ? GAMES[index] : null;
  const name = game?.nameKo ?? gameId;
  // "순서 맞추기" → "순서" / "맞추기": the title reads as two big lines
  const [firstWord, ...restWords] = name.split(' ');

  const record = useBestRecord(gameId);

  return (
    <div className="flex flex-1 flex-col bg-ground pb-[calc(76px+env(safe-area-inset-bottom)+24px)] text-ink">
      <header
        className="relative overflow-hidden px-5 pt-5 pb-6"
        style={{ backgroundColor: `var(--game-${gameId})` }}
      >
        <GameArt
          gameId={gameId}
          size={180}
          className="pointer-events-none absolute right-5 top-[68px]"
        />

        <Link
          href={backHref}
          aria-label="홈으로"
          className="press touch-target relative flex h-12 w-12 items-center justify-center rounded-round bg-ground text-ink"
        >
          <BackIcon size={22} strokeWidth={2.8} />
        </Link>

        {game && (
          <p className="relative mt-6 text-xs font-extrabold">
            {String(index + 1).padStart(2, '0')} · {game.category}
          </p>
        )}
        {/* Size marked important: the large-text mode forces every h1 to 2rem,
            which would shrink this 64px title instead of enlarging it */}
        <h1 className="relative mt-1 text-[clamp(48px,16vw,64px)]! leading-[1.03] break-keep">
          {firstWord}
          {restWords.length > 0 && (
            <>
              <br />
              {restWords.join(' ')}
            </>
          )}
        </h1>
        <p className="relative mt-2 text-sm font-extrabold">{description ?? game?.description}</p>
      </header>

      <dl className="grid grid-cols-2">
        <RecordCell label="최고 기록" value={record?.score} unit="점" className="bg-block-yellow" />
        <RecordCell label="최고 콤보" value={record?.combo} unit="연속" className="bg-block-pink" />
      </dl>

      <div className="flex flex-col gap-6 px-5 pt-5">
        <ReadySection title="모드" headingId={modeHeadingId}>
          <ModeSelector
            selected={mode}
            onSelect={onModeChange}
            modes={modes}
            gameId={gameId}
            captions={modeCaptions}
            labelledBy={modeHeadingId}
          />
        </ReadySection>

        {difficulty !== undefined && onDifficultyChange && (
          <ReadySection title="난이도" headingId={difficultyHeadingId}>
            <DifficultySelector
              selected={difficulty}
              onSelect={onDifficultyChange}
              labelledBy={difficultyHeadingId}
            />
          </ReadySection>
        )}

        {children}

        {/* Selected mode in one line */}
        <div className="flex items-start gap-3" aria-live="polite">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-round text-ink"
            style={{ backgroundColor: GAME_MODES[mode].color }}
          >
            <ModeIcon mode={mode} size={20} strokeWidth={2.6} />
          </div>
          <div className="min-w-0 pt-1">
            <p className="text-sm font-extrabold leading-snug">
              <strong className="font-display text-base">{GAME_MODES[mode].label}</strong>
              {' · '}
              {modeDescription ?? describeMode(gameId, mode)}
            </p>
            {modeNote && (
              <p className="mt-1 text-xs font-extrabold leading-snug text-ink-soft">{modeNote}</p>
            )}
          </div>
        </div>
      </div>

      {/* Fixed start bar (76 + safe area), inside the app column */}
      <div className="app-column fixed inset-x-0 bottom-0 z-30">
        <button
          type="button"
          onClick={onStart}
          disabled={startDisabled}
          className="press flex h-[calc(76px+env(safe-area-inset-bottom))] w-full items-center justify-between bg-ink px-6 pb-[env(safe-area-inset-bottom)] text-block-yellow"
        >
          <div className="font-display text-[28px] leading-none">{startLabel}</div>
          <ArrowRightIcon size={28} strokeWidth={2.8} />
        </button>
      </div>
    </div>
  );
}
