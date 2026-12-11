'use client';

import { motion } from 'framer-motion';
import { GameArt } from '@/components/art';
import { ArrowRightIcon } from '@/components/icons';
import { GameProgress } from '@/types/report';
import { GAMES } from '@/types/game';

interface GameProgressCardProps {
  progress: GameProgress;
  index: number;
}

// Arrow tilted up / down / level instead of the old chart emoji
const TRENDS = {
  up: { label: '상승중', tilt: '-rotate-45' },
  down: { label: '하락중', tilt: 'rotate-45' },
  stable: { label: '유지중', tilt: '' },
};

/** One band per game in its game color (spec §7.5) — ink text throughout */
export function GameProgressCard({ progress, index }: GameProgressCardProps) {
  const game = GAMES.find((g) => g.id === progress.gameId);
  if (!game) return null;

  const trend = TRENDS[progress.trend];
  const maxRecentScore = Math.max(...progress.recentScores, 1);

  return (
    <article
      className="relative overflow-hidden px-5 pt-4 pb-5 text-ink"
      style={{ backgroundColor: `var(--game-${game.id})` }}
    >
      {/* Anchored to the band's corner so the art's edge crop lines up with the band */}
      <GameArt gameId={game.id} size={96} className="absolute top-0 right-0" />

      <div className="relative pr-24">
        <div className="min-w-0">
          <div className="text-xs font-extrabold">{game.category}</div>
          <h3 className="mt-1 text-[28px] leading-tight">{game.nameKo}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-extrabold">
            <span>{progress.totalGames}회 플레이</span>
            <span className="inline-flex items-center gap-1">
              <ArrowRightIcon size={16} strokeWidth={2.8} className={trend.tilt} />
              {trend.label}
            </span>
          </div>
        </div>
      </div>

      {/* Score stats */}
      <dl className="relative mt-4 grid grid-cols-2 gap-3">
        <div>
          <dt className="text-xs font-extrabold">평균 점수</dt>
          <dd className="mt-1 font-display text-[28px] leading-none tabular-nums">{progress.averageScore}</dd>
        </div>
        <div>
          <dt className="text-xs font-extrabold">최고 점수</dt>
          <dd className="mt-1 font-display text-[28px] leading-none tabular-nums">{progress.bestScore}</dd>
        </div>
      </dl>

      {/* Recent scores mini chart: ink bars on the game color */}
      {progress.recentScores.length > 1 && (
        <div className="mt-4">
          <div className="text-xs font-extrabold">최근 점수</div>
          <div className="mt-1.5 flex h-10 items-end gap-1.5" aria-hidden="true">
            {progress.recentScores.map((score, i) => (
              // A zero is a hairline under a "0", so it never reads as a
              // small score; any other score keeps a visible 6% minimum
              <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-0.5">
                {score === 0 && <div className="font-display text-[11px] leading-none">0</div>}
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: score === 0 ? 1 : `${Math.max((score / maxRecentScore) * 100, 6)}%` }}
                  transition={{ delay: index * 0.1 + i * 0.05 }}
                  className="w-full bg-ink"
                />
              </div>
            ))}
          </div>
          <div className="sr-only">{progress.recentScores.join(', ')}점</div>
        </div>
      )}
    </article>
  );
}
