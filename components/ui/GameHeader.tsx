'use client';

import { useState, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { BackIcon, ClockIcon, HeartIcon } from '@/components/icons';

interface GameHeaderProps {
  /** Game name. Rendered as the page's (visually hidden) h1. */
  title: string;
  score: number;
  lives?: number;
  /** Heart slots drawn; lives above it still show. Default 3. */
  maxLives?: number;
  /** Seconds left. Shows the timer chip instead of nothing. */
  timeLeft?: number;
  /** Round exit button on the left (links home). Default true. */
  showBack?: boolean;
  stage?: number;
  stageProgress?: { current: number; total: number };
  /** Word after the score. Default '점'; creative games show '아이디어', '조합'… */
  scoreUnit?: string;
  /** Extra block at the right end of the bar, after the timer (e.g. a "끝내기" button) */
  trailing?: ReactNode;
  /** Exit button target. Default '/'. */
  backHref?: string;
}

/** Score change shown above the number; id restarts the animation. */
interface ScorePop {
  id: number;
  delta: number;
}

/**
 * Play-screen header (spec §7.3): a 72px ink bar with the exit button on the
 * left, the score in the middle and lives or the timer on the right. Stage
 * mode adds a yellow strip under the bar — five hearts plus a stage chip do
 * not fit beside a centered score on a 390px phone.
 */
export function GameHeader({
  title,
  score,
  lives,
  maxLives = 3,
  timeLeft,
  showBack = true,
  stage,
  stageProgress,
  scoreUnit = '점',
  trailing,
  backHref = '/',
}: GameHeaderProps) {
  // Previous-value-in-state pattern: the pop shows the real change (+15,
  // +60 on a stage clear, -5 on an endless-mode miss), not a fixed "+10".
  const [prevScore, setPrevScore] = useState(score);
  const [pop, setPop] = useState<ScorePop | null>(null);
  if (score !== prevScore) {
    setPrevScore(score);
    setPop({ id: (pop?.id ?? 0) + 1, delta: score - prevScore });
  }

  const isTimeWarning = timeLeft !== undefined && timeLeft <= 10;
  const isTimeCritical = timeLeft !== undefined && timeLeft <= 5;

  const heartCount = lives !== undefined ? Math.max(maxLives, lives) : 0;
  const heartSize = heartCount > 3 ? 18 : 22;

  const hasStage = stage !== undefined || stageProgress !== undefined;

  return (
    <header className="on-dark bg-ink text-on-dark">
      <h1 className="sr-only">{title}</h1>

      <div className="grid h-[72px] grid-cols-[1fr_auto_1fr] items-center gap-2 px-4">
        {/* Exit — same behavior as before: back to the game list */}
        <div className="flex justify-start">
          {showBack && (
            <Link
              href={backHref}
              aria-label="홈으로 돌아가기"
              className="press touch-target flex h-12 w-12 items-center justify-center rounded-round bg-ground text-ink"
            >
              <BackIcon size={22} strokeWidth={2.8} />
            </Link>
          )}
        </div>

        {/* Score */}
        <div className="relative flex items-baseline gap-1">
          <motion.div
            key={score}
            initial={{ scale: 1.15 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 18 }}
            className="font-display text-[32px] leading-9 text-block-yellow tabular-nums"
          >
            {score}
          </motion.div>
          <div className="text-sm font-extrabold">{scoreUnit}</div>

          <AnimatePresence>
            {pop && pop.delta !== 0 && (
              <motion.div
                key={pop.id}
                aria-hidden="true"
                initial={{ opacity: 1, y: 6 }}
                animate={{ opacity: [1, 1, 0], y: -6 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.9, ease: 'easeOut', times: [0, 0.6, 1] }}
                className={`pointer-events-none absolute left-full top-0 ml-1.5 whitespace-nowrap font-display text-lg leading-none tabular-nums ${
                  pop.delta > 0 ? 'text-block-yellow' : 'text-on-dark'
                }`}
              >
                {pop.delta > 0 ? `+${pop.delta}` : `−${Math.abs(pop.delta)}`}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="flex items-center justify-end gap-2">
          {/* Timer chip: cream, then yellow at 10s, red at 5s */}
          {timeLeft !== undefined && (
            <motion.div
              key={isTimeCritical ? timeLeft : 'timer'}
              role="timer"
              aria-label={`남은 시간 ${timeLeft}초`}
              initial={isTimeCritical ? { scale: 1.12 } : false}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 500, damping: 18 }}
              className={`flex h-10 items-center gap-1 px-2.5 text-ink ${
                isTimeCritical
                  ? 'bg-block-red'
                  : isTimeWarning
                    ? 'bg-block-yellow'
                    : 'bg-ground'
              }`}
            >
              <ClockIcon size={20} strokeWidth={2.6} />
              <div className="min-w-[2ch] text-center font-display text-[22px] leading-none tabular-nums">
                {timeLeft}
              </div>
            </motion.div>
          )}

          {/* Lives: pink filled hearts, cream outline for the empty slots */}
          {lives !== undefined && (
            <div
              role="img"
              aria-label={`라이프 ${heartCount}개 중 ${lives}개`}
              className="flex items-center gap-0.5"
            >
              {Array.from({ length: heartCount }).map((_, i) => {
                const full = i < lives;
                return (
                  <motion.div
                    key={i}
                    initial={false}
                    animate={{ scale: full ? 1 : 0.85 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 15 }}
                    className={full ? 'text-block-pink' : 'text-on-dark'}
                  >
                    <HeartIcon
                      size={heartSize}
                      strokeWidth={full ? 1.5 : 2}
                      fill={full ? 'currentColor' : 'none'}
                    />
                  </motion.div>
                );
              })}
            </div>
          )}

          {trailing}
        </div>
      </div>

      {/* Stage strip, fixed at 40px (math-pop's field top depends on it). On a
          narrow phone the label stays on one line and the progress squares
          shrink, staying square, rather than the label wrapping. */}
      {hasStage && (
        <div className="flex h-10 items-center justify-between gap-3 bg-block-yellow px-4 text-ink">
          {stage !== undefined ? (
            <motion.div
              key={stage}
              initial={{ scale: 1.15 }}
              animate={{ scale: 1 }}
              className="shrink-0 whitespace-nowrap font-display text-lg leading-none"
            >
              스테이지 {stage}
            </motion.div>
          ) : (
            <div />
          )}

          {stageProgress && (
            <div
              role="img"
              aria-label={`이번 스테이지 ${stageProgress.total}문제 중 ${stageProgress.current}문제`}
              className="flex min-w-0 items-center gap-2"
            >
              <div className="flex min-w-0 items-center gap-1">
                {Array.from({ length: stageProgress.total }).map((_, i) => (
                  <div
                    key={i}
                    className={`aspect-square w-2.5 min-w-0 ${i < stageProgress.current ? 'bg-ink' : 'bg-ground'}`}
                  />
                ))}
              </div>
              <div className="shrink-0 font-display text-base leading-none tabular-nums">
                {stageProgress.current}/{stageProgress.total}
              </div>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
