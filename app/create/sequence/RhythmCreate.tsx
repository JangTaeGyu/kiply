'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { GamePlayArea, QuestionBlock, ReadySection, type PlayFlash } from '@/components/game';
import {
  CreativeReadyScreen,
  IdeaHeader,
  RhythmView,
  RHYTHM_MAX_STEPS,
  RHYTHM_PAD_BLOCKS,
  RHYTHM_PAD_NAMES,
  RHYTHM_PAD_PATHS,
  rhythmNames,
  useRhythmPlayer,
  type CreativeRecord,
} from '@/components/creative';
import { CloseIcon, PauseIcon, PlayIcon } from '@/components/icons';
import { useGameEffects, useSound } from '@/hooks';
import { useCreativeSession } from '@/hooks/useCreativeSession';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useCreativeStore } from '@/stores/creativeStore';
import { useUserStore } from '@/stores/userStore';
import { useActiveProfileId } from '@/lib/profileScope';
import { CREATIVE_LIMITS, type Rhythm } from '@/types/creative';

/**
 * 나만의 리듬 (docs/planning/creative-mode.html §4 "06", mockup board 08).
 * The child taps the four sound pads of 순서 맞추기 to make a rhythm of up to
 * eight steps, listens to it, saves it as a work, or plays it once to a
 * friend who then repeats it on the pads (not recorded, no penalty).
 */

const GAME_ID = 'sequence';
const PAD_IDS = [0, 1, 2, 3];

const HOW_TO = [
  '소리 버튼을 눌러 리듬을 만들어요(최대 8칸)',
  '들어보기로 내 리듬을 들어 봐요',
  '저장하거나 친구에게 내 보세요',
];

/** Saved rhythms shown before "모두 보기" */
const LIST_PREVIEW = 3;

/** Short screens (320×568): a tighter question block leaves room for the pads */
const COMPACT_QUESTION = '[@media(max-height:700px)]:min-h-24 [@media(max-height:700px)]:py-2';

/**
 * edit: making the rhythm (a playback of it may be running).
 * listen → input → success | miss: the friend challenge.
 */
type Phase = 'edit' | 'listen' | 'input' | 'success' | 'miss';

const QUESTION: Record<Exclude<Phase, 'edit'>, string> = {
  listen: '잘 들어 보세요!',
  input: '똑같이 따라 해 보세요!',
  success: '성공! 똑같이 따라 했어요',
  miss: '아쉬워요, 한 번 더?',
};

/**
 * This profile's saved rhythms, newest first. Null until mounted and the
 * stores have read localStorage, so the first render matches the server.
 */
function useSavedRhythms(): Rhythm[] | null {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const profileId = useActiveProfileId();
  const usersHydrated = useUserStore((s) => s._hasHydrated);
  const creativeHydrated = useCreativeStore((s) => s._hasHydrated);
  const rhythms = useCreativeStore((s) => s.byProfile[profileId]?.rhythms);

  return useMemo(() => {
    if (!mounted || !usersHydrated || !creativeHydrated) return null;
    return [...(rhythms ?? [])].reverse();
  }, [mounted, usersHydrated, creativeHydrated, rhythms]);
}

/** The ready screen's list of saved rhythms, each with a play button. */
function SavedRhythms({ rhythms }: { rhythms: Rhythm[] | null }) {
  const [showAll, setShowAll] = useState(false);
  const list = rhythms ?? [];
  const shown = showAll ? list : list.slice(0, LIST_PREVIEW);
  // The same names as in 내 작품
  const names = useMemo(() => rhythmNames(rhythms ?? []), [rhythms]);

  return (
    <ReadySection title="저장한 리듬">
      {list.length === 0 ? (
        <p className="bg-surface px-4 py-3 text-sm font-extrabold text-ink-soft">
          아직 저장한 리듬이 없어요. 만들어서 저장해 보세요
        </p>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {shown.map((rhythm) => (
              <li key={rhythm.id} className="flex items-center gap-3 bg-surface py-2 pr-4 pl-2">
                <RhythmView
                  rhythm={rhythm}
                  size="sm"
                  label={names.get(rhythm.id) ?? '리듬'}
                  hideLabel
                  playable
                  className="flex-1"
                />
                <div className="shrink-0 font-display text-lg leading-none tabular-nums">
                  {rhythm.steps.length}
                  <span className="ml-0.5 font-sans text-xs font-extrabold">칸</span>
                </div>
              </li>
            ))}
          </ul>
          {list.length > LIST_PREVIEW && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              aria-expanded={showAll}
              className="press touch-target flex h-12 items-center justify-center bg-surface font-display text-lg"
            >
              {showAll ? '접기' : `모두 보기 · ${list.length}개`}
            </button>
          )}
        </>
      )}
      <p className="text-xs font-extrabold leading-snug text-ink-soft break-keep">
        최대 {CREATIVE_LIMITS.rhythms}개까지 모아요 · 더 저장하면 가장 오래된 리듬부터 지워져요
      </p>
    </ReadySection>
  );
}

interface TrayButtonProps {
  onClick: () => void;
  disabled?: boolean;
  tone: 'ink' | 'surface' | 'pink';
  icon?: ReactNode;
  ariaLabel?: string;
  children: ReactNode;
}

const TRAY_TONE: Record<TrayButtonProps['tone'], string> = {
  ink: 'bg-ink text-on-dark',
  surface: 'bg-surface text-ink',
  pink: 'bg-block-pink text-ink',
};

/** A 48px block of the tray, display type (mockup board 08's buttons) */
function TrayButton({ onClick, disabled, tone, icon, ariaLabel, children }: TrayButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className={`press touch-target flex h-12 min-w-0 items-center justify-center gap-1.5 px-2 text-center font-display text-lg leading-[1.05] break-keep ${TRAY_TONE[tone]}`}
    >
      {icon}
      <div className="min-w-0">{children}</div>
    </button>
  );
}

export function RhythmCreate() {
  const { settings: a11y } = useAccessibilityStore();
  const { playSound } = useSound();
  const effects = useGameEffects();
  const session = useCreativeSession({ gameId: GAME_ID, countUnit: `/ ${RHYTHM_MAX_STEPS} 칸` });
  const player = useRhythmPlayer();
  const saved = useSavedRhythms();

  const [steps, setSteps] = useState<number[]>([]);
  const [phase, setPhase] = useState<Phase>('edit');
  const [friendInput, setFriendInput] = useState<number[]>([]);
  const [tapPad, setTapPad] = useState<number | null>(null);
  const [flash, setFlash] = useState<PlayFlash>(null);
  const [announce, setAnnounce] = useState('');

  // Taps and keys can come faster than a render: they work on refs, mirrored to state
  const stepsRef = useRef<number[]>([]);
  const phaseRef = useRef<Phase>('edit');
  const savingRef = useRef(false);
  const inputRef = useRef<number[]>([]);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);

  const padBlocks = RHYTHM_PAD_BLOCKS[a11y.colorMode];
  const padNames = RHYTHM_PAD_NAMES[a11y.colorMode];

  const commitSteps = (next: number[]) => {
    stepsRef.current = next;
    setSteps(next);
  };
  const commitPhase = (next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  };
  const commitInput = (next: number[]) => {
    inputRef.current = next;
    setFriendInput(next);
  };

  const later = useCallback((fn: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timersRef.current.delete(timer);
      fn();
    }, ms);
    timersRef.current.add(timer);
  }, []);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current.clear();
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach(clearTimeout);
      timers.clear();
      if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    };
  }, []);

  /** Light a pad for a moment and sound its note */
  const sound = (pad: number) => {
    playSound('note', { noteIndex: pad });
    setTapPad(pad);
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    tapTimerRef.current = setTimeout(() => setTapPad(null), 200);
  };

  const startMaking = () => {
    savingRef.current = false;
    clearTimers();
    player.stop();
    commitSteps([]);
    commitPhase('edit');
    commitInput([]);
    setFlash(null);
    setAnnounce('');
    session.start();
  };

  const backToEdit = () => {
    clearTimers();
    player.stop();
    commitInput([]);
    commitPhase('edit');
    setFlash(null);
  };

  const togglePreview = () => {
    if (phaseRef.current !== 'edit') return;
    if (player.playing) {
      player.stop();
      setAnnounce('멈췄어요');
      return;
    }
    const rhythm = stepsRef.current;
    if (rhythm.length === 0) return;
    setAnnounce(`리듬을 들려줘요, ${rhythm.length}칸`);
    player.play(rhythm);
  };

  /** 친구에게 내기 (and 다시 듣기): play the rhythm once, then the friend repeats it */
  const startChallenge = () => {
    const rhythm = stepsRef.current;
    if (rhythm.length === 0) return;
    clearTimers();
    commitInput([]);
    commitPhase('listen');
    setFlash(null);
    setAnnounce(`리듬을 들려줘요, ${rhythm.length}칸. 잘 듣고 따라 해요`);
    player.play(rhythm, {
      lead: 600,
      onDone: () => {
        commitPhase('input');
        setAnnounce(`이제 따라 해요. ${rhythm.length}칸`);
      },
    });
  };

  const undo = () => {
    if (phaseRef.current !== 'edit' || stepsRef.current.length === 0) return;
    player.stop();
    const next = stepsRef.current.slice(0, -1);
    commitSteps(next);
    playSound('click');
    setAnnounce(next.length ? `한 칸 지웠어요. ${next.length}칸` : '한 칸 지웠어요. 리듬이 비었어요');
  };

  const save = () => {
    const rhythm = stepsRef.current;
    // A double tap must not save the rhythm twice (the page stays up until /result)
    if (savingRef.current || phaseRef.current !== 'edit' || rhythm.length === 0) return;
    savingRef.current = true;
    clearTimers();
    player.stop();
    const work = useCreativeStore.getState().addRhythm(rhythm);
    session.finish({
      savedId: work.id,
      detail: { steps: rhythm.length, pads: new Set(rhythm).size },
    });
  };

  const pressPad = (pad: number) => {
    const current = phaseRef.current;

    if (current === 'edit') {
      // A tap while the rhythm plays stops it and keeps making
      if (player.playing) player.stop();
      sound(pad);
      const rhythm = stepsRef.current;
      if (rhythm.length >= RHYTHM_MAX_STEPS) {
        setAnnounce(`${RHYTHM_MAX_STEPS}칸이 다 찼어요. 지우기로 한 칸씩 지울 수 있어요`);
        return;
      }
      const next = [...rhythm, pad];
      commitSteps(next);
      setAnnounce(`${padNames[pad]}, ${next.length}칸`);
      return;
    }

    if (current !== 'input') return;
    sound(pad);
    const rhythm = stepsRef.current;
    const next = [...inputRef.current, pad];
    commitInput(next);

    if (rhythm[next.length - 1] !== pad) {
      // No penalty, no red: just the offer to listen again
      commitPhase('miss');
      return;
    }

    if (next.length === rhythm.length) {
      commitPhase('success');
      setFlash('correct');
      later(() => playSound('correct'), 220);
      effects.burstFromElement(boardRef.current);
      later(() => setFlash(null), 700);
      // Back to making after the friend's turn
      later(backToEdit, 2800);
    }
  };

  // Keyboard: 1–4 press the pads, Space plays the rhythm (or listens again
  // after a miss). Space on a focused button keeps its own meaning.
  const pressPadRef = useRef(pressPad);
  pressPadRef.current = pressPad;
  const spaceRef = useRef<() => void>(() => {});
  spaceRef.current = () => {
    if (phaseRef.current === 'edit') togglePreview();
    else if (phaseRef.current === 'miss') startChallenge();
  };

  useEffect(() => {
    if (session.state !== 'playing') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;

      if (event.key >= '1' && event.key <= String(PAD_IDS.length) && event.key.length === 1) {
        event.preventDefault();
        pressPadRef.current(Number(event.key) - 1);
        return;
      }
      if (event.key === ' ') {
        if (target?.closest('button, a, [role="button"], [role="switch"]')) return;
        event.preventDefault();
        spaceRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [session.state]);

  if (session.state === 'ready') {
    const longest = saved && saved.length ? Math.max(...saved.map((r) => r.steps.length)) : undefined;
    const records: [CreativeRecord, CreativeRecord] = [
      { label: '저장한 리듬', value: saved?.length, unit: '개' },
      { label: '가장 긴 리듬', value: longest, unit: '칸' },
    ];
    return (
      <CreativeReadyScreen gameId={GAME_ID} howTo={HOW_TO} records={records} onStart={startMaking}>
        <SavedRhythms rhythms={saved} />
      </CreativeReadyScreen>
    );
  }

  const previewing = phase === 'edit' && player.playing;
  const challenge = phase !== 'edit';
  const padsLive = phase === 'edit' || phase === 'input';
  const litPad = player.playing && player.activeStep !== null ? steps[player.activeStep] : tapPad;
  const full = steps.length >= RHYTHM_MAX_STEPS;

  const question =
    phase === 'edit'
      ? previewing
        ? '내 리듬을 들어 봐요'
        : full
          ? `${RHYTHM_MAX_STEPS}칸을 다 채웠어요`
          : '버튼을 눌러 리듬을 만들어요'
      : QUESTION[phase];

  // The strip in the question block: the rhythm while making; hidden while the
  // friend listens; what the friend has played while they repeat it.
  const strip =
    phase === 'edit' ? (
      <RhythmView steps={steps} slots={RHYTHM_MAX_STEPS} activeStep={player.activeStep} size="lg" align="center" label="내 리듬" hideLabel />
    ) : phase === 'listen' ? (
      <RhythmView steps={steps} masked activeStep={player.activeStep} size="lg" align="center" label="들려줄 리듬" hideLabel />
    ) : phase === 'success' ? (
      <RhythmView steps={steps} size="lg" align="center" label="따라 한 리듬" hideLabel />
    ) : (
      <RhythmView steps={friendInput} slots={steps.length} size="lg" align="center" label="따라 한 리듬" hideLabel />
    );

  const trayNote =
    phase === 'edit'
      ? saved
        ? `저장한 리듬 ${saved.length}개`
        : ''
      : phase === 'listen'
        ? '잘 듣고 따라 해요'
        : phase === 'input'
          ? `${friendInput.length} / ${steps.length}칸`
          : phase === 'success'
            ? '곧 만들기로 돌아가요'
            : '처음부터 다시 들어요';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <IdeaHeader
        {...session.headerProps}
        count={steps.length}
        action={{ label: '저장', onClick: save, disabled: steps.length === 0 || challenge }}
      />

      <QuestionBlock
        label={a11y.keyboardEnabled ? '키보드 1~4 패드 · 스페이스 들어보기' : undefined}
        size="md"
        contentKey={question}
        className={COMPACT_QUESTION}
        footer={<div className="mt-1.5 flex w-full max-w-[320px] justify-center">{strip}</div>}
      >
        <div className="text-[clamp(24px,7.4vw,30px)] leading-[1.15]">{question}</div>
      </QuestionBlock>

      <GamePlayArea gameId={GAME_ID} flash={flash}>
        {/* Absolutely placed size container, as in the classic game: the
            square board takes the field's width or height, whichever is less */}
        <div className="absolute inset-0 flex items-center justify-center p-6 [container-type:size]">
          {/* Ink board: keeps the yellow pad visible on the yellow play area */}
          <div ref={boardRef} className="grid w-[min(100cqw,100cqh,320px)] grid-cols-2 gap-3 bg-ink p-3">
            {PAD_IDS.map((pad) => {
              const isLit = litPad === pad;
              return (
                <button
                  key={pad}
                  type="button"
                  onClick={() => pressPad(pad)}
                  aria-disabled={!padsLive || undefined}
                  aria-label={`${padNames[pad]} 패드`}
                  data-lit={isLit || undefined}
                  className={`relative flex aspect-square touch-target items-center justify-center text-ink transition-transform duration-75 active:translate-y-[2px] aria-disabled:cursor-default aria-disabled:active:translate-y-0 ${padBlocks[pad]}`}
                >
                  {/* Lit: the pad's center turns cream, its color stays as a frame */}
                  <div
                    aria-hidden="true"
                    className={`absolute inset-[14%] bg-ground transition-opacity duration-100 ${
                      isLit ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className={`relative h-[46%] w-[46%] fill-current transition-transform duration-100 ${
                      isLit && !effects.reducedMotion ? 'scale-110' : 'scale-100'
                    }`}
                  >
                    <path d={RHYTHM_PAD_PATHS[pad]} />
                  </svg>
                  {a11y.keyboardEnabled && (
                    <div
                      aria-hidden="true"
                      className="absolute left-0 top-0 flex h-6 w-6 items-center justify-center bg-ink text-xs font-extrabold text-on-dark"
                    >
                      {pad + 1}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="sr-only" aria-live="polite">
          {announce}
        </div>
      </GamePlayArea>

      <section
        aria-label={challenge ? '친구에게 내기' : '들어 보고 나누기'}
        className="flex shrink-0 flex-col gap-2 bg-ground px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] text-ink"
      >
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="shrink-0 text-xl leading-6">{challenge ? '친구에게 내기' : '들어 보고 나누기'}</h2>
          <p className="min-w-0 truncate text-xs font-extrabold">{trayNote}</p>
        </div>

        {challenge ? (
          <div className="grid grid-cols-2 gap-2">
            <TrayButton
              tone="ink"
              onClick={startChallenge}
              disabled={phase === 'listen' && player.playing}
              icon={<PlayIcon size={20} strokeWidth={2.6} />}
            >
              {phase === 'success' ? '한 번 더' : '다시 듣기'}
            </TrayButton>
            <TrayButton tone="surface" onClick={backToEdit} icon={<CloseIcon size={20} strokeWidth={2.6} />}>
              그만하기
            </TrayButton>
          </div>
        ) : (
          <div className="grid grid-cols-[1.15fr_0.85fr_1.3fr] gap-2">
            <TrayButton
              tone="ink"
              onClick={togglePreview}
              disabled={steps.length === 0}
              icon={
                // Under 360px the label alone fills the block
                <div className="shrink-0 max-[359px]:hidden">
                  {previewing ? (
                    <PauseIcon size={20} strokeWidth={2.6} />
                  ) : (
                    <PlayIcon size={20} strokeWidth={2.6} />
                  )}
                </div>
              }
            >
              {previewing ? '멈추기' : '들어보기'}
            </TrayButton>
            <TrayButton tone="surface" onClick={undo} disabled={steps.length === 0} ariaLabel="마지막 칸 지우기">
              지우기
            </TrayButton>
            <TrayButton tone="pink" onClick={startChallenge} disabled={steps.length === 0}>
              친구에게 내기
            </TrayButton>
          </div>
        )}
      </section>
    </div>
  );
}
