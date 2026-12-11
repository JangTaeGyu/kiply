'use client';

import { useEffect, useId, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Difficulty, GAMES } from '@/types/game';
import { CREATIVE_GAMES, CREATIVE_ROUND_SECONDS, CreativeGameId } from '@/types/creative';
import { DifficultySelector } from '@/components/ui';
import { ReadyOptionGroup, ReadySection } from '@/components/game';
import { ArrowRightIcon, BackIcon, BulbIcon } from '@/components/icons';
import { GameArt } from '@/components/art';
import { useCreativeStore } from '@/stores/creativeStore';
import { useUserStore } from '@/stores/userStore';
import { useActiveProfileId } from '@/lib/profileScope';

/** One cell of the record strip under the header. */
export interface CreativeRecord {
  label: string;
  /** undefined (or 0) shows the "아직 없어요" fallback */
  value: number | undefined;
  unit: string;
}

export interface CreativeReadyScreenProps {
  gameId: CreativeGameId;
  /** One line under the title. Default CREATIVE_GAMES[id].description. */
  description?: string;

  /** Pass both to show the difficulty row (the judged games). */
  difficulty?: Difficulty;
  onDifficultyChange?: (difficulty: Difficulty) => void;
  /** One line under the difficulty blocks, e.g. what the level changes ("목표 10 · 두 마리"). */
  difficultyNote?: ReactNode;

  /** Pass both to show the time row: "90초" (timed) / "시간 없이". Judged games only. */
  timed?: boolean;
  onTimedChange?: (timed: boolean) => void;

  /** "놀이 방법": short steps, one sentence each. */
  howTo: string[];
  /** Game-specific options, after the time row (ReadyOptionGroup / ReadySection). */
  children?: ReactNode;

  /**
   * The strip under the header. Default: this game's collected ideas for the
   * profile, and the profile's saved works (pictures and rhythms).
   */
  records?: [CreativeRecord, CreativeRecord];

  onStart: () => void;
  /** Default '만들기 시작' */
  startLabel?: string;
  startDisabled?: boolean;
  /** Back button target. Default '/'. */
  backHref?: string;
}

/**
 * Split a name at the space that gives the most even two lines:
 * "10 만들기 두더지" → "10 만들기" / "두더지", "식 만들기" → "식" / "만들기".
 */
export function splitTitle(name: string): [string, string?] {
  const words = name.split(' ');
  if (words.length < 2) return [name];
  let best = 1;
  let bestLength = Infinity;
  for (let i = 1; i < words.length; i++) {
    const longest = Math.max(words.slice(0, i).join(' ').length, words.slice(i).join(' ').length);
    if (longest < bestLength) {
      best = i;
      bestLength = longest;
    }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

/**
 * The profile's creative history for the strip. Null until mounted and the
 * stores have read localStorage: the server and the first client render both
 * show the fallback (CLAUDE.md hydration rule).
 */
function useCreativeHistory(gameId: CreativeGameId): { ideas: number; works: number } | null {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const profileId = useActiveProfileId();
  const usersHydrated = useUserStore((s) => s._hasHydrated);
  const creativeHydrated = useCreativeStore((s) => s._hasHydrated);
  const bucket = useCreativeStore((s) => s.byProfile[profileId]);

  if (!mounted || !usersHydrated || !creativeHydrated) return null;
  return {
    ideas: bucket?.ideas[gameId]?.length ?? 0,
    works: (bucket?.artworks.length ?? 0) + (bucket?.rhythms.length ?? 0),
  };
}

function RecordCell({ record, className }: { record: CreativeRecord; className: string }) {
  const { label, value, unit } = record;
  return (
    <div className={`px-5 py-3.5 ${className}`}>
      <dt>
        <span className="text-xs font-extrabold">{label}</span>
      </dt>
      <dd className="flex min-h-[38px] items-center gap-2">
        {value ? (
          <div className="flex items-baseline gap-1 font-display">
            <div className="text-[32px] leading-[38px] tabular-nums">{value}</div>
            <div className="text-base">{unit}</div>
          </div>
        ) : (
          <>
            <div className="font-display text-[32px] leading-[38px]" aria-hidden="true">
              —
            </div>
            <p className="text-xs font-extrabold leading-tight">아직 없어요</p>
          </>
        )}
      </dd>
    </div>
  );
}

const TIME_OPTIONS = [
  { value: 'timed', label: `${CREATIVE_ROUND_SECONDS}초`, caption: '시간 안에 많이' },
  { value: 'untimed', label: '시간 없이', caption: '천천히 생각해요' },
] as const;

/**
 * The ready screen of a creativity-mode game: the same structure and look as
 * GameReadyScreen (game-color header, record strip, option blocks, fixed ink
 * start bar), with the creative name and art, an ink "창의력 모드" tag, the
 * profile's creative history instead of best scores, a time choice instead of
 * modes, and the how-to steps.
 */
export function CreativeReadyScreen({
  gameId,
  description,
  difficulty,
  onDifficultyChange,
  difficultyNote,
  timed,
  onTimedChange,
  howTo,
  children,
  records,
  onStart,
  startLabel = '만들기 시작',
  startDisabled = false,
  backHref = '/',
}: CreativeReadyScreenProps) {
  const ids = useId();
  const difficultyHeadingId = `${ids}-difficulty`;

  const game = CREATIVE_GAMES[gameId];
  const index = GAMES.findIndex((g) => g.id === gameId);
  const [firstLine, secondLine] = splitTitle(game.nameKo);

  const history = useCreativeHistory(gameId);
  const [ideasRecord, worksRecord] = records ?? [
    { label: '모은 아이디어', value: history?.ideas, unit: '개' },
    { label: '내 작품', value: history?.works, unit: '개' },
  ];

  return (
    <div className="flex flex-1 flex-col bg-ground pb-[calc(76px+env(safe-area-inset-bottom)+24px)] text-ink">
      <header
        className="relative overflow-hidden px-5 pt-5 pb-6"
        style={{ backgroundColor: `var(--game-${gameId})` }}
      >
        <GameArt
          gameId={gameId}
          variant="create"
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

        <p className="relative mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-extrabold">
          <span>
            {String(index + 1).padStart(2, '0')} · {game.category}
          </span>
          <span className="bg-ink px-1.5 py-px text-2xs font-extrabold text-on-dark">창의력 모드</span>
        </p>
        <h1 className="relative mt-1 text-[clamp(48px,16vw,64px)] leading-[1.03] break-keep">
          {firstLine}
          {secondLine && (
            <>
              <br />
              {secondLine}
            </>
          )}
        </h1>
        <p className="relative mt-2 text-sm font-extrabold">{description ?? game.description}</p>
      </header>

      <dl className="grid grid-cols-2">
        <RecordCell record={ideasRecord} className="bg-block-yellow" />
        <RecordCell record={worksRecord} className="bg-block-pink" />
      </dl>

      <div className="flex flex-col gap-6 px-5 pt-5">
        {difficulty !== undefined && onDifficultyChange && (
          <ReadySection title="난이도" headingId={difficultyHeadingId}>
            <DifficultySelector
              selected={difficulty}
              onSelect={onDifficultyChange}
              labelledBy={difficultyHeadingId}
            />
            {difficultyNote && (
              <p className="text-xs font-extrabold leading-snug text-ink-soft" aria-live="polite">
                {difficultyNote}
              </p>
            )}
          </ReadySection>
        )}

        {timed !== undefined && onTimedChange && (
          <ReadyOptionGroup
            title="시간"
            options={TIME_OPTIONS.map((option) => ({ ...option }))}
            value={timed ? 'timed' : 'untimed'}
            onChange={(value) => onTimedChange(value === 'timed')}
          />
        )}

        {children}

        <ReadySection title="놀이 방법">
          <ol className="flex flex-col gap-2">
            {howTo.map((step, i) => (
              <li key={step} className="flex items-start gap-3 bg-surface px-4 py-3">
                <div aria-hidden="true" className="w-5 shrink-0 font-display text-xl leading-6">
                  {i + 1}
                </div>
                <p className="min-w-0 pt-0.5 text-sm font-extrabold leading-snug break-keep">{step}</p>
              </li>
            ))}
          </ol>
        </ReadySection>

        {/* The common rule of every creative game, in one line */}
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-round bg-block-yellow text-ink">
            <BulbIcon size={20} strokeWidth={2.6} />
          </div>
          <p className="min-w-0 pt-1 text-sm font-extrabold leading-snug break-keep">
            <strong className="font-display text-base">
              {game.kind === 'judged' ? '정답이 여러 개' : '정답이 없어요'}
            </strong>
            {' · '}
            {game.kind === 'judged'
              ? '틀려도 괜찮아요. 같은 아이디어는 한 번만 세요'
              : '마음대로 만들고 완성하면 내 작품이 돼요'}
          </p>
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
