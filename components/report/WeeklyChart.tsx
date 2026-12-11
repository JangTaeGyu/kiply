'use client';

import { useId } from 'react';
import { motion } from 'framer-motion';
import { DailyActivity } from '@/types/report';

interface WeeklyChartProps {
  data: DailyActivity[];
}

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

export function WeeklyChart({ data }: WeeklyChartProps) {
  const titleId = useId();
  const maxGames = Math.max(...data.map((d) => d.gamesPlayed), 1);

  const totalGames = data.reduce((sum, d) => sum + d.gamesPlayed, 0);
  const totalScore = data.reduce((sum, d) => sum + d.totalScore, 0);
  const totalTime = data.reduce((sum, d) => sum + d.totalTime, 0);

  const today = new Date().toISOString().split('T')[0];
  const days = data.map((day) => ({
    ...day,
    dayName: DAY_NAMES[new Date(day.date).getDay()],
    isToday: day.date === today,
  }));

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className="text-[22px] leading-[26px] text-ink">
        이번 주 활동
      </h2>

      {/* Summary: three flat blocks split by color only */}
      <dl className="mt-3 grid grid-cols-3 text-ink">
        <div className="bg-block-yellow px-3 py-3">
          <dt className="text-xs font-extrabold">게임 횟수</dt>
          <dd className="mt-1 font-display text-[28px] leading-none tabular-nums">{totalGames}</dd>
        </div>
        <div className="bg-block-pink px-3 py-3">
          <dt className="text-xs font-extrabold">총 점수</dt>
          <dd className="mt-1 font-display text-[28px] leading-none tabular-nums">{totalScore}</dd>
        </div>
        <div className="bg-block-lavender px-3 py-3">
          <dt className="text-xs font-extrabold">플레이 시간</dt>
          <dd className="mt-1 font-display text-[28px] leading-none tabular-nums">
            {Math.floor(totalTime / 60)}분
          </dd>
        </div>
      </dl>

      {/* Bar chart: games per day. Sky bars, today in yellow with an ink day chip. */}
      <div className="bg-surface px-4 pt-8 pb-4">
        <div aria-hidden="true">
          <div className="grid h-32 grid-cols-7 items-end gap-2">
            {days.map((day, index) => {
              const barHeight = (day.gamesPlayed / maxGames) * 100;
              return (
                <div key={day.date} className="relative flex h-full items-end">
                  {day.gamesPlayed > 0 && (
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${barHeight}%` }}
                      transition={{ delay: index * 0.05, duration: 0.4 }}
                      className={`relative w-full ${day.isToday ? 'bg-block-yellow' : 'bg-block-sky'}`}
                    >
                      <div className="absolute inset-x-0 -top-6 text-center font-display text-base leading-none text-ink tabular-nums">
                        {day.gamesPlayed}
                      </div>
                    </motion.div>
                  )}
                </div>
              );
            })}
          </div>
          {/* Baseline — the only axis */}
          <div className="h-0.5 bg-ink" />
          <div className="mt-2 grid grid-cols-7 gap-2">
            {days.map((day) => (
              <div
                key={day.date}
                className={`mx-auto flex h-7 w-7 items-center justify-center text-xs font-extrabold ${
                  day.isToday ? 'bg-ink text-on-dark' : 'text-ink'
                }`}
              >
                {day.dayName}
              </div>
            ))}
          </div>
        </div>

        {/* The same numbers for screen readers */}
        <ul className="sr-only">
          {days.map((day) => (
            <li key={day.date}>
              {day.dayName}요일{day.isToday ? '(오늘)' : ''} {day.gamesPlayed}게임
            </li>
          ))}
        </ul>

        {totalGames === 0 && (
          <p className="mt-4 text-center text-sm text-ink-soft">이번 주에 아직 게임 기록이 없어요</p>
        )}
      </div>
    </section>
  );
}
