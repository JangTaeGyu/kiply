'use client';

import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';

interface GameHeaderProps {
  title: string;
  score: number;
  lives?: number;
  maxLives?: number;
  timeLeft?: number;
  showBack?: boolean;
  stage?: number;
  stageProgress?: { current: number; total: number };
}

export function GameHeader({
  title,
  score,
  lives,
  maxLives = 3,
  timeLeft,
  showBack = true,
  stage,
  stageProgress,
}: GameHeaderProps) {
  const isTimeWarning = timeLeft !== undefined && timeLeft <= 10;
  const isTimeCritical = timeLeft !== undefined && timeLeft <= 5;

  return (
    <div className="bg-paper px-4 py-3 flex items-center justify-between gap-3 border-b-2 border-line">
      <div className="flex items-center gap-3 min-w-0">
        {/* Back button */}
        {showBack && (
          <Link href="/" aria-label="홈으로 돌아가기">
            <div className="chip-sticker w-11 h-11 flex items-center justify-center text-xl text-ink active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow] duration-75">
              ←
            </div>
          </Link>
        )}

        <h1 className="text-lg text-ink truncate">{title}</h1>
      </div>

      <div className="flex items-center gap-2">
        {/* Stage */}
        {stage !== undefined && (
          <motion.div
            key={stage}
            initial={{ scale: 1.15 }}
            animate={{ scale: 1 }}
            className="chip-sticker flex items-center gap-1.5 px-3 py-1.5 text-sm"
          >
            <span aria-hidden="true">🏆</span>
            <span className="font-display">스테이지 {stage}</span>
          </motion.div>
        )}

        {/* Stage progress */}
        {stageProgress && (
          <div className="chip-sticker flex items-center gap-1.5 px-3 py-1.5 text-sm text-ink-soft">
            <span aria-hidden="true">📝</span>
            <span className="font-display text-ink tabular-nums">
              {stageProgress.current}/{stageProgress.total}
            </span>
          </div>
        )}

        {/* Timer — surface warns as time runs out */}
        {timeLeft !== undefined && (
          <motion.div
            className={`chip-sticker flex items-center gap-1 px-3 py-1.5 ${
              isTimeCritical
                ? 'bg-error-light text-error-deep'
                : isTimeWarning
                  ? 'bg-accent-light text-accent-deep'
                  : 'text-ink'
            }`}
            animate={isTimeCritical ? { scale: [1, 1.05, 1] } : {}}
            transition={{ duration: 0.5, repeat: Infinity }}
          >
            <span aria-hidden="true">⏱️</span>
            <span className="font-display tabular-nums min-w-[32px] text-center">
              {timeLeft}s
            </span>
          </motion.div>
        )}

        {/* Lives */}
        {lives !== undefined && (
          <div className="chip-sticker flex gap-1 px-2.5 py-1.5">
            {Array.from({ length: maxLives }).map((_, i) => (
              <AnimatePresence key={i} mode="wait">
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{
                    scale: i < lives ? 1 : 0.7,
                    opacity: i < lives ? 1 : 0.35,
                  }}
                  exit={{ scale: 0, rotate: -30 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 15 }}
                  className="text-base"
                >
                  {i < lives ? '❤️' : '🤍'}
                </motion.span>
              </AnimatePresence>
            ))}
          </div>
        )}

        {/* Score */}
        <motion.div
          className="relative"
          key={score}
          initial={{ scale: 1.2 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 500, damping: 15 }}
        >
          <AnimatePresence>
            {score > 0 && (
              <motion.div
                key={`pop-${score}`}
                initial={{ scale: 0.8, opacity: 1, y: 0 }}
                animate={{ scale: 1.5, opacity: 0, y: -20 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5 }}
                className="absolute inset-0 flex items-center justify-center pointer-events-none"
              >
                <span className="text-accent-deep font-display text-sm">+10</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="chip-sticker flex items-center justify-center gap-1 px-4 py-1.5 min-w-[72px]">
            <span className="text-sm" aria-hidden="true">⭐</span>
            <span className="font-display text-lg text-accent-deep tabular-nums">{score}</span>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
