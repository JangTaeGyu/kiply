'use client';

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { AnimatePresence, motion, useReducedMotionConfig } from 'framer-motion';
import { Button } from '@/components/ui';
import { useModalFocus } from '@/hooks';
import { useCreativeStore } from '@/stores/creativeStore';
import { useUserStore } from '@/stores/userStore';
import { useActiveProfileId } from '@/lib/profileScope';
import type { Artwork, Rhythm } from '@/types/creative';
import { ArtworkView, describeArtwork } from './ArtworkView';
import { RhythmView, rhythmNames } from './RhythmView';
import { josa } from './korean';

/*
 * 내 작품 on the 나 page (docs/planning/creative-mode.html §6): the active
 * profile's saved pictures as a two-column grid, newest first, and its saved
 * rhythms with play buttons. A picture opens large in a dialog with 지우기
 * (asks first) and 닫기; a rhythm has its own 지우기 that asks first.
 */

/** "12월 9일" */
const dayLabel = (time: number) => {
  const date = new Date(time);
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
};

const kindLabel = (artwork: Artwork) => (artwork.gameId === 'color-touch' ? '색칠 그림' : '도형 그림');

const NO_ARTWORKS: Artwork[] = [];
const NO_RHYTHMS: Rhythm[] = [];

/** The active profile's works; null until mounted and both stores have read localStorage. */
function useProfileWorks(): { artworks: Artwork[]; rhythms: Rhythm[] } | null {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const profileId = useActiveProfileId();
  const usersHydrated = useUserStore((s) => s._hasHydrated);
  const creativeHydrated = useCreativeStore((s) => s._hasHydrated);
  const artworks = useCreativeStore((s) => s.byProfile[profileId]?.artworks ?? NO_ARTWORKS);
  const rhythms = useCreativeStore((s) => s.byProfile[profileId]?.rhythms ?? NO_RHYTHMS);
  if (!mounted || !usersHydrated || !creativeHydrated) return null;
  return { artworks, rhythms };
}

/**
 * The 나 page's flat modal (cream panel on an ink scrim, same as the profile
 * dialogs): Escape or a scrim tap closes it, Tab stays inside, focus returns
 * to the opener or to `fallbackRef` when the opener is gone (after a delete).
 */
function WorksDialog({
  titleId,
  onClose,
  fallbackRef,
  children,
}: {
  titleId: string;
  onClose: () => void;
  fallbackRef: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  useModalFocus(panelRef, onClose, fallbackRef);
  const reduceMotion = useReducedMotionConfig();

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4"
      onClick={onClose}
    >
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        initial={reduceMotion ? false : { y: 16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 16, opacity: 0 }}
        className="max-h-full w-full max-w-sm overflow-y-auto bg-ground p-5 text-ink"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

/** A picture large, with 지우기 → "지울까요?" → 지우기 / 취소, and 닫기 */
function ArtworkDialog({
  artwork,
  onClose,
  onDelete,
  fallbackRef,
}: {
  artwork: Artwork;
  onClose: () => void;
  onDelete: () => void;
  fallbackRef: RefObject<HTMLElement | null>;
}) {
  const titleId = useId();
  const [confirming, setConfirming] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const shownStep = useRef(confirming);

  // The pressed button goes away when the step changes: focus the first of
  // the new pair (취소 when asking, 지우기 when back)
  useEffect(() => {
    if (shownStep.current === confirming) return;
    shownStep.current = confirming;
    actionsRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }, [confirming]);

  const name = describeArtwork(artwork);

  return (
    <WorksDialog titleId={titleId} onClose={onClose} fallbackRef={fallbackRef}>
      <h2 id={titleId} className="text-[28px] leading-tight">
        {confirming ? '이 그림을 지울까요?' : kindLabel(artwork)}
      </h2>
      <p className="mt-1 text-sm font-bold text-ink-soft">
        {confirming ? '지우면 되돌릴 수 없어요' : `${dayLabel(artwork.createdAt)}에 만들었어요`}
      </p>

      <div className="mt-4 bg-surface p-2">
        <ArtworkView artwork={artwork} size={300} label={name} className="aspect-square h-auto w-full" />
      </div>

      <div ref={actionsRef} className="mt-5 grid grid-cols-2 gap-2">
        {confirming ? (
          <>
            <Button variant="surface" onClick={() => setConfirming(false)} fullWidth>
              취소
            </Button>
            <Button variant="danger" onClick={onDelete} fullWidth>
              지우기
            </Button>
          </>
        ) : (
          <>
            <Button variant="surface" onClick={() => setConfirming(true)} fullWidth>
              지우기
            </Button>
            <Button onClick={onClose} fullWidth data-autofocus>
              닫기
            </Button>
          </>
        )}
      </div>
    </WorksDialog>
  );
}

/** "이 리듬을 지울까요?" with the strip, 취소 / 지우기 */
function RhythmDeleteDialog({
  rhythm,
  name,
  onClose,
  onDelete,
  fallbackRef,
}: {
  rhythm: Rhythm;
  name: string;
  onClose: () => void;
  onDelete: () => void;
  fallbackRef: RefObject<HTMLElement | null>;
}) {
  const titleId = useId();
  return (
    <WorksDialog titleId={titleId} onClose={onClose} fallbackRef={fallbackRef}>
      <h2 id={titleId} className="text-[28px] leading-tight">
        이 리듬을 지울까요?
      </h2>
      <p className="mt-1 text-sm font-bold text-ink-soft">지우면 되돌릴 수 없어요</p>
      <div className="mt-4 bg-surface p-3">
        <RhythmView rhythm={rhythm} label={name} size="md" />
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button variant="surface" onClick={onClose} fullWidth data-autofocus>
          취소
        </Button>
        <Button variant="danger" onClick={onDelete} fullWidth>
          지우기
        </Button>
      </div>
    </WorksDialog>
  );
}

/** Square, circle and triangle in three blocks — the empty state's drawing */
function EmptyWorks() {
  return (
    <svg width="120" height="72" viewBox="0 0 120 72" aria-hidden="true">
      <rect x="4" y="20" width="44" height="44" style={{ fill: 'var(--block-pink)' }} />
      <circle cx="70" cy="30" r="24" style={{ fill: 'var(--block-yellow)' }} />
      <path d="M82 68l17-30 17 30z" style={{ fill: 'var(--block-sky)' }} />
    </svg>
  );
}

/**
 * 내 작품: renders an empty skeleton until the stores have hydrated, then the
 * active profile's pictures and rhythms (or the empty state). Follows the
 * active profile. The page shows it only when CREATIVE_MODE_RELEASED.
 */
export function WorksGallery({ className = '' }: { className?: string }) {
  const titleId = useId();
  const works = useProfileWorks();
  const removeArtwork = useCreativeStore((s) => s.removeArtwork);
  const removeRhythm = useCreativeStore((s) => s.removeRhythm);
  const [openArtworkId, setOpenArtworkId] = useState<string | null>(null);
  const [deletingRhythmId, setDeletingRhythmId] = useState<string | null>(null);
  const [announce, setAnnounce] = useState('');
  // Where focus goes when a dialog's opener was deleted
  const sectionRef = useRef<HTMLElement>(null);

  const artworks = works ? [...works.artworks].reverse() : NO_ARTWORKS;
  const rhythms = works?.rhythms ?? NO_RHYTHMS;
  // Named by the day they were made (rhythmNames, as on the ready screen); the list shows the newest first
  const names = rhythmNames(rhythms);
  const rhythmRows = rhythms.map((rhythm) => ({ rhythm, name: names.get(rhythm.id) ?? '리듬' })).reverse();

  const openArtwork = artworks.find((a) => a.id === openArtworkId) ?? null;
  const deletingRhythm = rhythmRows.find((row) => row.rhythm.id === deletingRhythmId) ?? null;
  const total = artworks.length + rhythms.length;

  const deleteArtwork = () => {
    if (!openArtwork) return;
    removeArtwork(openArtwork.id);
    setOpenArtworkId(null);
    setAnnounce(`${josa(kindLabel(openArtwork), '을/를')} 지웠어요`);
  };

  const deleteRhythm = () => {
    if (!deletingRhythm) return;
    removeRhythm(deletingRhythm.rhythm.id);
    setDeletingRhythmId(null);
    setAnnounce(`${josa(deletingRhythm.name, '을/를')} 지웠어요`);
  };

  return (
    <section ref={sectionRef} tabIndex={-1} aria-labelledby={titleId} className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={titleId} className="text-[22px] leading-[26px] text-ink">
          내 작품
        </h2>
        {works && total > 0 && (
          <p className="text-sm font-extrabold text-ink-soft">
            그림 {artworks.length} · 리듬 {rhythms.length}
          </p>
        )}
      </div>

      {!works ? (
        // Same box on the server and before hydration
        <div aria-busy="true" className="mt-3 min-h-40 bg-surface" />
      ) : total === 0 ? (
        <div className="mt-3 flex flex-col items-center bg-surface px-6 pt-8 pb-9 text-center">
          <EmptyWorks />
          <p className="mt-5 font-display text-[24px] leading-tight text-ink">아직 작품이 없어요</p>
          <p className="mt-2 text-sm break-keep text-ink-soft">
            창의력 모드에서 색칠 놀이, 도형 그림, 나만의 리듬을 만들어 보세요
          </p>
        </div>
      ) : (
        <>
          {artworks.length > 0 && (
            <ul aria-label="그림" className="mt-3 grid grid-cols-2 gap-2">
              {artworks.map((artwork) => (
                <li key={artwork.id}>
                  <button
                    type="button"
                    onClick={() => setOpenArtworkId(artwork.id)}
                    aria-label={`${describeArtwork(artwork)}, ${dayLabel(artwork.createdAt)}, 크게 보기`}
                    aria-haspopup="dialog"
                    className="press flex w-full flex-col bg-surface p-2 text-left text-ink"
                  >
                    <ArtworkView artwork={artwork} size={160} className="aspect-square h-auto w-full" />
                    <span className="mt-2 flex items-baseline justify-between gap-2 px-0.5">
                      <span className="truncate text-sm font-extrabold">{kindLabel(artwork)}</span>
                      <span className="shrink-0 text-xs text-ink-soft">{dayLabel(artwork.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {rhythmRows.length > 0 && (
            <ul aria-label="리듬" className="mt-2 flex flex-col gap-2">
              {rhythmRows.map(({ rhythm, name }) => (
                <li key={rhythm.id} className="flex items-center gap-3 bg-surface p-3">
                  <RhythmView
                    rhythm={rhythm}
                    label={name}
                    size="sm"
                    playable
                    className="min-w-0 flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => setDeletingRhythmId(rhythm.id)}
                    aria-label={`${name} 지우기`}
                    aria-haspopup="dialog"
                    className="press touch-target min-h-12 shrink-0 self-end bg-ground px-4 text-sm font-extrabold text-ink"
                  >
                    지우기
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      <AnimatePresence>
        {openArtwork && (
          <ArtworkDialog
            key={openArtwork.id}
            artwork={openArtwork}
            onClose={() => setOpenArtworkId(null)}
            onDelete={deleteArtwork}
            fallbackRef={sectionRef}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {deletingRhythm && (
          <RhythmDeleteDialog
            key={deletingRhythm.rhythm.id}
            rhythm={deletingRhythm.rhythm}
            name={deletingRhythm.name}
            onClose={() => setDeletingRhythmId(null)}
            onDelete={deleteRhythm}
            fallbackRef={sectionRef}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
