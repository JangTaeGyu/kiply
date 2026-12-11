'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotionConfig } from 'framer-motion';
import { PauseIcon, PlayIcon } from '@/components/icons';
import { useSound } from '@/hooks';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useCreativeStore } from '@/stores/creativeStore';
import { useUserStore } from '@/stores/userStore';
import { useActiveProfileId } from '@/lib/profileScope';
import type { ColorMode } from '@/types/accessibility';
import type { Rhythm } from '@/types/creative';
import { josa } from './korean';

/*
 * 나만의 리듬 (docs/planning/creative-mode.html §4 "06"): the four sound pads
 * and a rhythm's strip of colored squares, shared by the game, the result
 * screen and the "나" page.
 *
 * The pads look and sound like the classic 순서 맞추기 pads (same colors per
 * color mode, same ink shapes, same `note` pitches from useSound), so a
 * rhythm made here reads the same everywhere it is shown.
 */

/** Longest rhythm (plan §4: up to 8 steps) */
export const RHYTHM_MAX_STEPS = 8;

/** Playback pace: one step every 300 ms, lit for most of it */
export const RHYTHM_STEP_MS = 300;
const LIT_MS = 210;

/** Ink shapes on a 24 grid, in pad order (triangle, circle, square, star) — as in the classic game */
export const RHYTHM_PAD_PATHS = [
  'M12 3.5l9.5 16.5h-19z',
  'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18z',
  'M4 4h16v16H4z',
  'M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5-4.9-4.5 6.6-.8z',
];

/** Pad colors per color mode (spec §2.2 blocks), ink shapes on all. Same table as the classic game. */
export const RHYTHM_PAD_BLOCKS: Record<ColorMode, string[]> = {
  default: ['bg-block-red', 'bg-block-sky', 'bg-block-yellow', 'bg-block-green'],
  colorblind: ['bg-block-orange', 'bg-block-sky', 'bg-block-yellow', 'bg-block-teal'],
  highContrast: ['bg-block-red', 'bg-block-sky', 'bg-block-yellow', 'bg-block-green'],
};

/** Each pad's spoken name: the color it is painted in RHYTHM_PAD_BLOCKS */
export const RHYTHM_PAD_NAMES: Record<ColorMode, string[]> = {
  default: ['빨강', '파랑', '노랑', '초록'],
  colorblind: ['주황', '파랑', '노랑', '청록'],
  highContrast: ['빨강', '파랑', '노랑', '초록'],
};

// Only one rhythm sounds at a time on a page: starting one stops the other.
let stopPlaying: (() => void) | null = null;

export interface RhythmPlayer {
  /** A rhythm is sounding */
  playing: boolean;
  /** Index of the step lit right now, null between steps and when stopped */
  activeStep: number | null;
  /** Play `steps` (pad indices) with light and tone. `onDone` runs when it ends, not when stopped. */
  play: (steps: number[], options?: { lead?: number; onDone?: () => void }) => void;
  stop: () => void;
}

/**
 * Plays a rhythm: each step lights (activeStep) and sounds its pad's note,
 * one every RHYTHM_STEP_MS. Respects the sound setting through useSound.
 */
export function useRhythmPlayer(stepMs: number = RHYTHM_STEP_MS): RhythmPlayer {
  const { playSound } = useSound();
  const [playing, setPlaying] = useState(false);
  const [activeStep, setActiveStep] = useState<number | null>(null);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  };

  const stop = useCallback(() => {
    clearTimers();
    setActiveStep(null);
    setPlaying(false);
    if (stopPlaying === stop) stopPlaying = null;
  }, []);

  const play = useCallback<RhythmPlayer['play']>(
    (steps, { lead = 0, onDone } = {}) => {
      if (stopPlaying && stopPlaying !== stop) stopPlaying();
      clearTimers();
      setActiveStep(null);
      if (steps.length === 0) {
        setPlaying(false);
        return;
      }
      stopPlaying = stop;
      setPlaying(true);
      const later = (fn: () => void, ms: number) => timersRef.current.push(setTimeout(fn, ms));
      const lit = Math.min(LIT_MS, stepMs - 60);

      steps.forEach((pad, i) => {
        const at = lead + i * stepMs;
        later(() => {
          setActiveStep(i);
          playSound('note', { noteIndex: pad });
        }, at);
        later(() => setActiveStep(null), at + lit);
      });
      later(() => {
        timersRef.current = [];
        setPlaying(false);
        if (stopPlaying === stop) stopPlaying = null;
        onDone?.();
      }, lead + steps.length * stepMs + 120);
    },
    [playSound, stepMs, stop]
  );

  // Leaving the page mid-rhythm must not keep it sounding
  useEffect(() => stop, [stop]);

  return { playing, activeStep, play, stop };
}

/**
 * The name of each saved rhythm, the same on the ready screen and in 내 작품:
 * the day it was made, "12월 11일 리듬", and "12월 11일 리듬 · 2", "· 3" for
 * later ones of the same day (in the order they were made). A rhythm keeps its
 * name when others are made or a rhythm of another day is deleted.
 */
export function rhythmNames(rhythms: Pick<Rhythm, 'id' | 'createdAt'>[]): Map<string, string> {
  const names = new Map<string, string>();
  const perDay = new Map<string, number>();
  for (const rhythm of [...rhythms].sort((a, b) => a.createdAt - b.createdAt)) {
    const date = new Date(rhythm.createdAt);
    const day = `${date.getMonth() + 1}월 ${date.getDate()}일`;
    const nth = (perDay.get(day) ?? 0) + 1;
    perDay.set(day, nth);
    names.set(rhythm.id, nth === 1 ? `${day} 리듬` : `${day} 리듬 · ${nth}`);
  }
  return names;
}

/** Spoken form of a rhythm: "빨강, 파랑, 파랑" */
export function describeRhythm(steps: number[], colorMode: ColorMode = 'default'): string {
  const names = RHYTHM_PAD_NAMES[colorMode];
  return steps.map((pad) => names[pad] ?? '').join(', ');
}

const SIZES = {
  // square cap, gap, play button
  sm: { square: 'max-w-5', gap: 'gap-1' },
  md: { square: 'max-w-7', gap: 'gap-1.5' },
  lg: { square: 'max-w-[34px]', gap: 'gap-1.5' },
} as const;

export interface RhythmViewProps {
  /** A saved rhythm (creativeStore) … */
  rhythm?: Pick<Rhythm, 'steps'>;
  /** … or its pad indices (0-3) in play order … */
  steps?: number[];
  /**
   * … or a saved rhythm's id, looked up in the active profile's rhythms
   * (e.g. GameResult.creative.savedId). Renders nothing until the stores
   * have hydrated, or when no rhythm has that id (an artwork's id, a
   * rhythm dropped by the cap).
   */
  rhythmId?: string;
  /** Square size: sm 20px (lists), md 28px, lg 34px (game strip, result). Squares shrink to fit narrow rows. */
  size?: 'sm' | 'md' | 'lg';
  /** Caption above the strip and the strip's accessible name ("오늘 만든 리듬"). Default name '리듬'. */
  label?: string;
  /** Keep the label for screen readers only */
  hideLabel?: boolean;
  /** Element of the visible label. Default 'p'; use 'h2' where it heads a section (result screen). */
  labelAs?: 'p' | 'h2' | 'h3';
  /** Round play/stop button before the strip; plays with the pad tones and lights each square */
  playable?: boolean;
  /** Total squares: slots past the rhythm are drawn as dashed empty slots (the game's 8-step strip) */
  slots?: number;
  /** Step lit by someone else's playback (the game's own); ignored while this view plays */
  activeStep?: number | null;
  /** Hide the pads: every step is a plain white square (a challenge being listened to) */
  masked?: boolean;
  /** Where the squares sit when they do not fill the row. Default 'start'. */
  align?: 'start' | 'center';
  className?: string;
}

/**
 * A rhythm as a strip of colored squares (the pad colors of the current color
 * mode, each with its pad's ink shape), with an optional play button that
 * plays it with the pad tones and lights each square in turn.
 *
 * Result screen, in one line:
 *   <RhythmView rhythmId={result.creative?.savedId} label="오늘 만든 리듬" labelAs="h2" size="lg" playable />
 */
export function RhythmView({
  rhythm,
  steps: stepsProp,
  rhythmId,
  size = 'md',
  label,
  hideLabel = false,
  labelAs: LabelTag = 'p',
  playable = false,
  slots,
  activeStep: activeStepProp = null,
  masked = false,
  align = 'start',
  className = '',
}: RhythmViewProps) {
  const reduceMotion = useReducedMotionConfig();
  const colorMode = useAccessibilityStore((s) => s.settings.colorMode);
  const saved = useSavedRhythm(rhythmId);
  const player = useRhythmPlayer();
  const [announce, setAnnounce] = useState('');

  const steps = stepsProp ?? rhythm?.steps ?? saved?.steps ?? [];
  const blocks = RHYTHM_PAD_BLOCKS[colorMode];
  const name = label ?? '리듬';
  const lit = player.playing ? player.activeStep : activeStepProp;
  const total = Math.max(slots ?? 0, steps.length);
  const { square, gap } = SIZES[size];

  if (rhythmId !== undefined && stepsProp === undefined && !rhythm && !saved) return null;

  const toggle = () => {
    if (player.playing) {
      player.stop();
      setAnnounce('멈췄어요');
      return;
    }
    setAnnounce(`${josa(name, '을/를')} 들려줘요, ${steps.length}칸`);
    player.play(steps);
  };

  const stripName = masked
    ? `${name}, 숨은 ${steps.length}칸`
    : steps.length === 0
      ? `${name}, 아직 비었어요`
      : `${name} ${steps.length}칸: ${describeRhythm(steps, colorMode)}`;

  return (
    <div className={`flex w-full min-w-0 flex-col gap-2 ${className}`}>
      {label && (
        <LabelTag className={`font-sans text-xs font-extrabold text-ink ${hideLabel ? 'sr-only' : ''}`}>
          {label}
        </LabelTag>
      )}

      <div className="flex w-full min-w-0 items-center gap-3">
        {playable && (
          <button
            type="button"
            onClick={toggle}
            disabled={steps.length === 0}
            aria-label={player.playing ? `${name} 멈추기` : `${name} 들어보기`}
            className="press touch-target flex h-12 w-12 shrink-0 items-center justify-center rounded-round bg-ink text-on-dark"
          >
            {player.playing ? (
              <PauseIcon size={22} strokeWidth={2.8} />
            ) : (
              <PlayIcon size={22} strokeWidth={2.6} />
            )}
          </button>
        )}

        <div role="img" aria-label={stripName} className={`flex min-w-0 flex-1 items-center ${gap} ${align === 'center' ? 'justify-center' : ''}`}>
          {Array.from({ length: total }).map((_, i) => {
            const pad = steps[i];
            const isLit = lit === i;

            if (pad === undefined) {
              return (
                <div
                  key={i}
                  className={`aspect-square min-w-0 flex-1 outline-2 -outline-offset-2 outline-ink outline-dashed ${square}`}
                />
              );
            }

            if (masked) {
              // A step that is there but not shown; lit = ink
              return (
                <div
                  key={i}
                  className={`aspect-square min-w-0 flex-1 ${square} ${isLit ? 'bg-ink' : 'bg-surface'}`}
                />
              );
            }

            return (
              <div
                key={i}
                className={`relative flex aspect-square min-w-0 flex-1 items-center justify-center text-ink ${square} ${blocks[pad]}`}
              >
                {/* Lit: the center turns cream, the pad color stays as a frame (as on the pads) */}
                {isLit && <div className="absolute inset-[18%] bg-ground" />}
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className={`relative h-1/2 w-1/2 fill-current ${isLit && !reduceMotion ? 'scale-125' : ''}`}
                >
                  <path d={RHYTHM_PAD_PATHS[pad]} />
                </svg>
              </div>
            );
          })}
        </div>
      </div>

      {playable && (
        <p className="sr-only" aria-live="polite">
          {announce}
        </p>
      )}
    </div>
  );
}

/**
 * The active profile's saved rhythm with this id. Undefined until mounted and
 * the stores have read localStorage, so the first render matches the server.
 */
function useSavedRhythm(rhythmId: string | undefined): Rhythm | undefined {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const profileId = useActiveProfileId();
  const usersHydrated = useUserStore((s) => s._hasHydrated);
  const creativeHydrated = useCreativeStore((s) => s._hasHydrated);
  const rhythms = useCreativeStore((s) => s.byProfile[profileId]?.rhythms);

  if (rhythmId === undefined || !mounted || !usersHydrated || !creativeHydrated) return undefined;
  return rhythms?.find((r) => r.id === rhythmId);
}
