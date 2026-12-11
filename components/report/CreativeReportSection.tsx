'use client';

import { useId } from 'react';
import { GameArt } from '@/components/art';
import { BulbIcon } from '@/components/icons';
import { ArtworkView, describeArtwork, josa } from '@/components/creative';
import { useCreativeStore } from '@/stores/creativeStore';
import { useReportStore } from '@/stores/reportStore';
import { CREATIVE_GAMES, type Artwork, type Rhythm } from '@/types/creative';
import { parentLine, summarizeMethods, summarizeWeek, type CreativeMethodSummary } from './creativeSummary';

interface CreativeReportSectionProps {
  /** Active profile id (the page subscribes to it, so a profile switch re-renders this) */
  profileId: string;
}

const PREVIEW_COUNT = 4;
const NO_ARTWORKS: Artwork[] = [];
const NO_RHYTHMS: Rhythm[] = [];

/** "두 마리를 가장 많이 썼어요" / "2글자, 3글자를 골고루 썼어요" */
function methodLine({ top }: CreativeMethodSummary): string {
  if (top.length === 1) return `${josa(top[0], '을/를')} 가장 많이 썼어요`;
  return `${top.slice(0, -1).join(', ')}, ${josa(top[top.length - 1], '을/를')} 골고루 썼어요`;
}

/**
 * The report's 창의력 section (docs/planning/creative-mode.html §6): this
 * week's ideas and new ideas, the method each creative game was played with
 * most, the saved works with a few previews, and one plain line for parents.
 * Renders nothing when the profile has no creative rounds. The page shows it
 * only when CREATIVE_MODE_RELEASED.
 */
export function CreativeReportSection({ profileId }: CreativeReportSectionProps) {
  const titleId = useId();
  // No selector: re-renders whenever the history changes, like the page's own getters
  const { getCreativeHistory, getWeeklyCreativeHistory } = useReportStore();
  const creativeHydrated = useCreativeStore((s) => s._hasHydrated);
  const artworks = useCreativeStore((s) => s.byProfile[profileId]?.artworks ?? NO_ARTWORKS);
  const rhythms = useCreativeStore((s) => s.byProfile[profileId]?.rhythms ?? NO_RHYTHMS);

  const all = getCreativeHistory(profileId);
  if (all.length === 0) return null;

  const week = getWeeklyCreativeHistory(profileId);
  const data = { week: summarizeWeek(week), methods: summarizeMethods(all), line: parentLine(week) };

  // Works are read from the creative store; until it has read localStorage, show none
  const shownArtworks = creativeHydrated ? artworks : NO_ARTWORKS;
  const shownRhythms = creativeHydrated ? rhythms : NO_RHYTHMS;
  const works = shownArtworks.length + shownRhythms.length;
  const previews = shownArtworks.slice(-PREVIEW_COUNT).reverse();

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className="text-[22px] leading-[26px] text-ink">
        창의력
      </h2>

      {/* This week, in the weekly chart's flat block style */}
      <p className="mt-3 text-xs font-extrabold text-ink-soft">이번 주 · 최근 7일</p>
      <dl className="mt-1.5 grid grid-cols-3 text-ink">
        <div className="bg-block-yellow px-3 py-3">
          <dt className="text-xs font-extrabold">아이디어</dt>
          <dd className="mt-1 font-display text-[28px] leading-none tabular-nums">{data.week.ideas}</dd>
        </div>
        <div className="bg-block-pink px-3 py-3">
          <dt className="text-xs font-extrabold">새 아이디어</dt>
          <dd className="mt-1 font-display text-[28px] leading-none tabular-nums">{data.week.newIdeas}</dd>
        </div>
        <div className="bg-block-lavender px-3 py-3">
          <dt className="text-xs font-extrabold">만들기 놀이</dt>
          <dd className="mt-1 font-display text-[28px] leading-none tabular-nums">{data.week.rounds}번</dd>
        </div>
      </dl>

      {/* One line for parents — the insight card's shape */}
      <div className="mt-1.5 flex items-center gap-3 bg-surface p-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center bg-block-sky text-ink">
          <BulbIcon size={26} strokeWidth={2.6} />
        </div>
        <p className="min-w-0 flex-1 text-base font-bold break-keep text-ink">{data.line}</p>
      </div>

      {/* Most-used method per creative game: one band per game in its color */}
      {data.methods.length > 0 && (
        <>
          <h3 className="mt-6 text-lg leading-tight text-ink">게임별로 많이 쓴 방법</h3>
          <ul className="mt-2 flex flex-col">
            {data.methods.map((summary) => (
              <li
                key={summary.gameId}
                className="relative overflow-hidden px-4 pt-3 pb-3.5 text-ink"
                style={{ backgroundColor: `var(--game-${summary.gameId})` }}
              >
                <GameArt gameId={summary.gameId} variant="create" size={72} className="absolute top-0 right-0" />
                <div className="relative pr-20">
                  <div className="font-display text-xl leading-tight">{CREATIVE_GAMES[summary.gameId].nameKo}</div>
                  <p className="mt-1 text-sm font-extrabold break-keep">{methodLine(summary)}</p>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Saved works: totals and the newest pictures */}
      <div className="mt-6 bg-surface p-4 text-ink">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-lg leading-tight">작품 {works}개</h3>
          <p className="text-sm font-extrabold text-ink-soft">
            그림 {shownArtworks.length} · 리듬 {shownRhythms.length}
          </p>
        </div>
        {previews.length > 0 ? (
          <ul aria-label="최근 그림" className="mt-3 grid grid-cols-4 gap-2">
            {previews.map((artwork) => (
              <li key={artwork.id}>
                <ArtworkView
                  artwork={artwork}
                  size={72}
                  label={describeArtwork(artwork)}
                  className="aspect-square h-auto w-full"
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-ink-soft">
            {works > 0 ? '아직 저장한 그림은 없어요' : '아직 저장한 작품이 없어요'}
          </p>
        )}
      </div>
    </section>
  );
}
