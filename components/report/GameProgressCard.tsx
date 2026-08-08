'use client';

import { motion } from 'framer-motion';
import { GameProgress } from '@/types/report';
import { GAMES } from '@/types/game';

interface GameProgressCardProps {
  progress: GameProgress;
  index: number;
}

const TREND_ICONS = {
  up: { icon: '📈', color: 'text-success-deep', label: '상승중' },
  down: { icon: '📉', color: 'text-error-deep', label: '하락중' },
  stable: { icon: '➡️', color: 'text-ink-soft', label: '유지중' },
};

export function GameProgressCard({ progress, index }: GameProgressCardProps) {
  const game = GAMES.find((g) => g.id === progress.gameId);
  if (!game) return null;

  const trend = TREND_ICONS[progress.trend];
  const maxRecentScore = Math.max(...progress.recentScores, 1);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
      className="sticker p-4"
    >
      <div className="flex items-center gap-3 mb-3">
        <div
          className="w-12 h-12 rounded-[var(--radius-chip)] flex items-center justify-center text-2xl"
          style={{ backgroundColor: `color-mix(in srgb, var(--game-${game.id}) 15%, white)` }}
        >
          {game.icon}
        </div>
        <div className="flex-1">
          <h4 className="font-bold text-ink">{game.nameKo}</h4>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-ink-soft">{progress.totalGames}회 플레이</span>
            <span className={`flex items-center gap-0.5 ${trend.color}`}>
              <span>{trend.icon}</span>
              <span className="text-xs">{trend.label}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Score Stats */}
      <div className="flex gap-4 mb-3">
        <div className="flex-1 chip-sticker p-2 text-center">
          <div className="text-lg font-display tabular-nums text-primary-deep">{progress.averageScore}</div>
          <div className="text-xs text-ink-faint">평균 점수</div>
        </div>
        <div className="flex-1 chip-sticker p-2 text-center">
          <div className="text-lg font-display tabular-nums text-accent-deep">{progress.bestScore}</div>
          <div className="text-xs text-ink-faint">최고 점수</div>
        </div>
      </div>

      {/* Recent Scores Mini Chart */}
      {progress.recentScores.length > 1 && (
        <div>
          <p className="text-xs text-ink-faint mb-1">최근 점수</p>
          <div className="flex items-end gap-1 h-8">
            {progress.recentScores.map((score, i) => (
              <motion.div
                key={i}
                initial={{ height: 0 }}
                animate={{ height: `${(score / maxRecentScore) * 100}%` }}
                transition={{ delay: index * 0.1 + i * 0.05 }}
                className="flex-1 rounded-sm"
                style={{ backgroundColor: `var(--game-${game.id})` }}
              />
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}
