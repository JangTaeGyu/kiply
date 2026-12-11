'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/ui';
import {
  CreativeReportSection,
  GameProgressCard,
  InsightCard,
  ParentLock,
  WeeklyChart,
} from '@/components/report';
import { useReportStore } from '@/stores/reportStore';
import { useUserStore } from '@/stores/userStore';
import { useActiveProfileId } from '@/lib/profileScope';

/** Yellow circle, pink triangle, sky square — the home hero's shapes */
function EmptyShapes() {
  return (
    <svg width="140" height="104" viewBox="0 0 140 104" aria-hidden="true">
      <rect x="18" y="40" width="44" height="44" style={{ fill: 'var(--block-sky)' }} />
      <circle cx="98" cy="38" r="26" style={{ fill: 'var(--block-yellow)' }} />
      <path d="M72 96l24-42 24 42z" style={{ fill: 'var(--block-pink)' }} />
    </svg>
  );
}

export default function ReportPage() {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const { getWeeklyActivity, getAllGameProgress, getInsights, getCreativeHistory } = useReportStore();
  // Subscribing here is what re-runs the getters when the profile changes —
  // the report store itself doesn't change on a profile switch.
  const profileId = useActiveProfileId();
  const profiles = useUserStore((state) => state.profiles);
  const currentProfile = profiles.find((p) => p.id === profileId) ?? null;

  const header = (
    <PageHeader
      tone="sky"
      title="학습 리포트"
      subtitle={
        currentProfile ? (
          <>
            <span aria-hidden="true">{currentProfile.avatar}</span> {currentProfile.name}의 학습 현황이에요
          </>
        ) : (
          '우리 아이의 학습 현황을 확인해요'
        )
      }
    />
  );

  if (!isUnlocked) {
    return (
      <div className="flex flex-1 flex-col">
        {header}
        <ParentLock onUnlock={() => setIsUnlocked(true)} />
      </div>
    );
  }

  const weeklyActivity = getWeeklyActivity(profileId);
  const gameProgress = getAllGameProgress(profileId);
  const insights = getInsights(profileId);
  // Creativity mode rounds: their own section, and they make the report
  // non-empty. The release flag inline (lib/creativeFlag.ts) so flag-off
  // bundles fold it away.
  const hasCreative = process.env.NEXT_PUBLIC_CREATIVE_MODE === 'on' && getCreativeHistory(profileId).length > 0;

  return (
    <div className="flex flex-1 flex-col">
      {header}

      <div className="flex-1 space-y-10 px-5 pt-6 pb-8">
        <WeeklyChart data={weeklyActivity} />

        {/* Learning Insights */}
        {insights.length > 0 && (
          <section aria-labelledby="report-insights">
            <h2 id="report-insights" className="text-[22px] leading-[26px] text-ink">
              학습 인사이트
            </h2>
            <ul className="mt-3 flex flex-col gap-1.5">
              {insights.map((insight) => (
                <li key={insight.id}>
                  <InsightCard insight={insight} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {process.env.NEXT_PUBLIC_CREATIVE_MODE === 'on' && hasCreative && <CreativeReportSection profileId={profileId} />}

        {/* Game Progress */}
        {gameProgress.length > 0 && (
          <section aria-labelledby="report-progress">
            <h2 id="report-progress" className="text-[22px] leading-[26px] text-ink">
              게임별 진행 상황
            </h2>
            <div className="mt-3 flex flex-col">
              {gameProgress.map((progress, index) => (
                <GameProgressCard key={progress.gameId} progress={progress} index={index} />
              ))}
            </div>
          </section>
        )}

        {/* Empty State */}
        {gameProgress.length === 0 && !hasCreative && (
          <div className="flex flex-col items-center bg-surface px-6 pt-10 pb-12 text-center">
            <EmptyShapes />
            <div className="mt-6 font-display text-[28px] leading-tight text-ink">
              아직 게임 기록이 없어요
            </div>
            <p className="mt-2 text-base text-ink-soft">게임을 플레이하면 여기에 기록이 나타나요!</p>
          </div>
        )}

        <p className="text-xs text-ink-soft">이 리포트는 자동으로 업데이트됩니다</p>
      </div>
    </div>
  );
}
