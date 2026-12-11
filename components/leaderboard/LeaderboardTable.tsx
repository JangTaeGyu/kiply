'use client';

import { GameArt } from '@/components/art';
import { LeaderboardEntry } from '@/types/leaderboard';
import { GAMES } from '@/types/game';
import { RankBadge } from './RankBadge';

interface LeaderboardTableProps {
  entries: LeaderboardEntry[];
  showGame?: boolean;
  /** Rows set by this profile are painted yellow (spec §7.5) */
  highlightProfileId?: string;
  /** The game filter, so the empty state can draw that game's art */
  gameId?: string;
}

const getGameInfo = (gameId: string) => {
  return GAMES.find((g) => g.id === gameId);
};

const formatDate = (timestamp: number) => {
  const date = new Date(timestamp);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return '오늘';
  if (diffDays === 1) return '어제';
  if (diffDays < 7) return `${diffDays}일 전`;
  return date.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' });
};

/** Yellow circle, pink triangle, sky square — the home hero's shapes */
function EmptyShapes() {
  return (
    <svg width="140" height="104" viewBox="0 0 140 104" aria-hidden="true">
      <circle cx="40" cy="58" r="30" style={{ fill: 'var(--block-yellow)' }} />
      <path d="M70 92l28-50 28 50z" style={{ fill: 'var(--block-pink)' }} />
      <rect x="86" y="8" width="34" height="34" style={{ fill: 'var(--block-sky)' }} />
    </svg>
  );
}

function EmptyState({ gameId }: { gameId?: string }) {
  const game = gameId ? getGameInfo(gameId) : undefined;

  return (
    <div className="flex flex-col items-center bg-surface px-6 pt-10 pb-12 text-center">
      {game ? (
        <div className="px-4 py-3" style={{ backgroundColor: `var(--game-${game.id})` }}>
          <GameArt gameId={game.id} size={120} />
        </div>
      ) : (
        <EmptyShapes />
      )}
      <div className="mt-6 font-display text-[28px] leading-tight text-ink">아직 기록이 없어요</div>
      <p className="mt-2 text-[15px] text-ink-soft">게임을 플레이해서 첫 기록을 세워보세요!</p>
    </div>
  );
}

export function LeaderboardTable({
  entries,
  showGame = true,
  highlightProfileId,
  gameId,
}: LeaderboardTableProps) {
  if (entries.length === 0) {
    return <EmptyState gameId={gameId} />;
  }

  return (
    <ol className="flex flex-col gap-1.5">
      {entries.map((entry, index) => {
        const game = getGameInfo(entry.gameId);
        const isTopThree = index < 3;
        const isMine = highlightProfileId !== undefined && entry.profileId === highlightProfileId;

        return (
          <li
            key={entry.id}
            className={`flex items-center gap-3 px-3 ${isTopThree ? 'min-h-[76px]' : 'min-h-16'} ${
              isMine ? 'bg-block-yellow' : 'bg-surface'
            }`}
          >
            <RankBadge rank={index + 1} size={isTopThree ? 'lg' : 'md'} onYellow={isMine} />

            <div className="min-w-0 flex-1 py-2">
              <div className="flex items-center gap-1.5">
                <div
                  className={`truncate font-display leading-tight ${isTopThree ? 'text-[22px]' : 'text-lg'}`}
                >
                  {entry.playerName}
                </div>
                {isMine && (
                  <div className="shrink-0 bg-ink px-1.5 py-1 text-[11px] leading-none font-extrabold text-on-dark">
                    나
                  </div>
                )}
                {entry.maxCombo >= 5 && (
                  <div className="shrink-0 bg-block-pink px-1.5 py-1 text-[11px] leading-none font-extrabold text-ink">
                    {entry.maxCombo}콤보
                  </div>
                )}
              </div>
              <div
                className={`mt-1 flex items-center gap-1.5 text-xs font-bold ${
                  isMine ? 'text-ink' : 'text-ink-soft'
                }`}
              >
                {showGame && game && (
                  <>
                    {/* White backing: the sequence game is yellow, like "my" rows */}
                    <span aria-hidden="true" className="flex h-3.5 w-3.5 shrink-0 items-center justify-center bg-surface">
                      <span className="h-2.5 w-2.5" style={{ backgroundColor: `var(--game-${game.id})` }} />
                    </span>
                    <span className="truncate">{game.nameKo}</span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span className="shrink-0">{formatDate(entry.date)}</span>
              </div>
            </div>

            {/* divs, not spans: .large-text pins every span to 1.1rem */}
            <div className="flex shrink-0 items-baseline font-display leading-none text-ink tabular-nums">
              <div className={isTopThree ? 'text-[30px]' : 'text-[22px]'}>{entry.score}</div>
              <div className="ml-0.5 text-sm">점</div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
