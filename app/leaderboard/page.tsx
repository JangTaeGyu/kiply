'use client';

import { useEffect, useId, useState, type ReactNode } from 'react';
import { PageHeader } from '@/components/ui';
import { LeaderboardTable } from '@/components/leaderboard';
import { useLeaderboardStore } from '@/stores/leaderboardStore';
import { useActiveProfileId } from '@/lib/profileScope';
import { GAMES, Difficulty } from '@/types/game';
import { LeaderboardFilter } from '@/types/leaderboard';

type TimeRange = 'all' | 'day' | 'week' | 'month';

const TIME_RANGES: { value: TimeRange; label: string }[] = [
  { value: 'day', label: '오늘' },
  { value: 'week', label: '이번 주' },
  { value: 'month', label: '이번 달' },
  { value: 'all', label: '전체' },
];

const DIFFICULTIES: { value: Difficulty | 'all'; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'easy', label: '쉬움' },
  { value: 'medium', label: '보통' },
  { value: 'hard', label: '어려움' },
];

/** Flat filter chip: white block, selected = ink block + cream text.
 *  `compact` for the 4-column grids: 4px sides, so a large-text label like
 *  "어려움" still fits a 64px cell; break-keep wraps only between words. */
function FilterChip({
  selected,
  onClick,
  children,
  compact = false,
  className = '',
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  compact?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`press touch-target inline-flex min-h-12 items-center justify-center gap-2 font-display text-lg leading-none break-keep ${
        compact ? 'px-1' : 'px-4'
      } ${
        selected ? 'bg-ink text-on-dark' : 'bg-surface text-ink'
      } ${className}`}
    >
      {children}
    </button>
  );
}

function FilterGroup({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id}>
      <div id={id} className="text-xs font-extrabold text-ink">
        {label}
      </div>
      {children}
    </div>
  );
}

export default function LeaderboardPage() {
  const { getFilteredEntries } = useLeaderboardStore();
  const activeProfileId = useActiveProfileId();
  const [selectedGame, setSelectedGame] = useState<string>('all');
  const [timeRange, setTimeRange] = useState<TimeRange>('day');
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty | 'all'>('all');

  // The store getter reads the persisted entries straight from localStorage,
  // which the server render never sees. Hold the list back until after the
  // first client render so both renders match (CLAUDE.md, Hydration).
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const filter: LeaderboardFilter = {
    gameId: selectedGame,
    timeRange,
    difficulty: selectedDifficulty,
  };

  const entries = mounted ? getFilteredEntries(filter) : [];

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader tone="yellow" title="리더보드" subtitle="누가 제일 잘할까요?" />

      {/* Filters */}
      <div className="space-y-4 px-5 pt-5">
        <FilterGroup label="게임">
          {/* Scrolls sideways on phones, wraps from 640px up; py keeps the focus ring clear of the clip */}
          <div className="-mx-5 mt-1 flex gap-2 overflow-x-auto px-5 py-1.5 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible">
            <FilterChip
              selected={selectedGame === 'all'}
              onClick={() => setSelectedGame('all')}
              className="shrink-0"
            >
              전체
            </FilterChip>
            {GAMES.map((game) => (
              <FilterChip
                key={game.id}
                selected={selectedGame === game.id}
                onClick={() => setSelectedGame(game.id)}
                className="shrink-0"
              >
                <span
                  aria-hidden="true"
                  className="h-3 w-3 shrink-0 rounded-round"
                  style={{ backgroundColor: `var(--game-${game.id})` }}
                />
                {game.nameKo}
              </FilterChip>
            ))}
          </div>
        </FilterGroup>

        <FilterGroup label="기간">
          <div className="mt-2.5 grid grid-cols-4 gap-2">
            {TIME_RANGES.map((range) => (
              <FilterChip
                key={range.value}
                selected={timeRange === range.value}
                onClick={() => setTimeRange(range.value)}
                compact
              >
                {range.label}
              </FilterChip>
            ))}
          </div>
        </FilterGroup>

        <FilterGroup label="난이도">
          <div className="mt-2.5 grid grid-cols-4 gap-2">
            {DIFFICULTIES.map((diff) => (
              <FilterChip
                key={diff.value}
                selected={selectedDifficulty === diff.value}
                onClick={() => setSelectedDifficulty(diff.value)}
                compact
              >
                {diff.label}
              </FilterChip>
            ))}
          </div>
        </FilterGroup>
      </div>

      {/* Leaderboard */}
      <section aria-label="순위" className="flex-1 px-5 pt-6 pb-8">
        {mounted ? (
          <LeaderboardTable
            entries={entries.slice(0, 50)}
            showGame={selectedGame === 'all'}
            highlightProfileId={activeProfileId}
            gameId={selectedGame === 'all' ? undefined : selectedGame}
          />
        ) : (
          <div aria-busy="true" className="min-h-64" />
        )}
      </section>
    </div>
  );
}
