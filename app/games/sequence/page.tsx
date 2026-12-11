'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import { GameHeader, PowerUpTray } from '@/components/ui';
import { GameReadyScreen, GamePlayArea, QuestionBlock, ReadySection } from '@/components/game';
import { PowerUpId } from '@/types/powerup';
import { ColorMode } from '@/types/accessibility';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useGameSession, usePowerUps, useGameEffects, useSound } from '@/hooks';

const GAME_ID = 'sequence';
const GAME_NAME = '순서 맞추기';

type PadShape = 'triangle' | 'circle' | 'square' | 'star';

interface PadConfig {
  id: number;
  shape: PadShape;
}

/** Each pad carries a shape as well as a colour so the pattern is still
 *  readable for a colour-blind child (red/green in particular). */
const PADS: PadConfig[] = [
  { id: 0, shape: 'triangle' },
  { id: 1, shape: 'circle' },
  { id: 2, shape: 'square' },
  { id: 3, shape: 'star' },
];

/** Flat ink shapes on a 24 grid — crisper than the ▲●■★ glyphs they replace,
 *  which every system font draws at a different size. */
const PAD_SHAPE_PATHS: Record<PadShape, string> = {
  triangle: 'M12 3.5l9.5 16.5h-19z',
  circle: 'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18z',
  square: 'M4 4h16v16H4z',
  star: 'M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5-4.9-4.5 6.6-.8z',
};

/** Pad colors as block-palette utilities (spec §2.2), ink symbols on all.
 *  The color-blind set swaps red/green for orange/teal, which stay apart for
 *  red-green color blindness; the symbols carry the pattern either way. */
const PAD_BLOCKS: Record<ColorMode, string[]> = {
  default: ['bg-block-red', 'bg-block-sky', 'bg-block-yellow', 'bg-block-green'],
  colorblind: ['bg-block-orange', 'bg-block-sky', 'bg-block-yellow', 'bg-block-teal'],
  highContrast: ['bg-block-red', 'bg-block-sky', 'bg-block-yellow', 'bg-block-green'],
};

/** Each pad's accessible name: the color it is painted in PAD_BLOCKS */
const PAD_NAMES: Record<ColorMode, string[]> = {
  default: ['빨강', '파랑', '노랑', '초록'],
  colorblind: ['주황', '파랑', '노랑', '청록'],
  highContrast: ['빨강', '파랑', '노랑', '초록'],
};

/** Short screens (390×664 with browser bars, 320×568): a tighter question
 *  block, as in mole-math and memory-match */
const COMPACT_QUESTION = '[@media(max-height:700px)]:min-h-24 [@media(max-height:700px)]:py-2';

const HOW_TO_PLAY = [
  '색깔 버튼이 순서대로 빛나요',
  '같은 순서로 버튼을 눌러요',
  '라운드마다 순서가 하나씩 늘어나요',
];

type GamePhase = 'ready' | 'showing' | 'input' | 'success' | 'fail';

export default function SequenceGame() {
  const { settings: a11y } = useAccessibilityStore();
  const { playSound } = useSound();
  const effects = useGameEffects();

  const [phase, setPhase] = useState<GamePhase>('ready');
  const [sequence, setSequence] = useState<number[]>([]);
  const [playerInput, setPlayerInput] = useState<number[]>([]);
  const [activePad, setActivePad] = useState<number | null>(null);

  // Every timer the game schedules, so leaving the page (or the game ending)
  // cannot leave a half-played sequence flashing in the background.
  const timersRef = useRef<Set<NodeJS.Timeout>>(new Set());
  // Bumped whenever playback is cancelled; a running playback loop compares
  // against its own token and bails out instead of fighting the new one.
  const playbackTokenRef = useRef(0);

  const session = useGameSession({ gameId: GAME_ID, gameName: GAME_NAME });
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const padBlocks = PAD_BLOCKS[a11y.colorMode];
  const padNames = PAD_NAMES[a11y.colorMode];

  const schedule = useCallback((fn: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timersRef.current.delete(timer);
      fn();
    }, ms);
    timersRef.current.add(timer);
    return timer;
  }, []);

  const stopPlayback = useCallback(() => {
    playbackTokenRef.current += 1;
    timersRef.current.forEach((timer) => clearTimeout(timer));
    timersRef.current.clear();
  }, []);

  const showSequence = useCallback(async (pattern: number[]) => {
    // Cancel anything already playing so two loops can never interleave
    stopPlayback();
    const token = playbackTokenRef.current;
    const wait = (ms: number) => new Promise<void>((resolve) => schedule(resolve, ms));
    const cancelled = () => playbackTokenRef.current !== token;

    // Playback tightens as the child builds a streak
    const pace = 1 / Math.max(0.7, sessionRef.current.speedModifier);
    const lit = Math.round(400 * pace);
    const gap = Math.round(220 * pace);

    setPhase('showing');
    setPlayerInput([]);
    setActivePad(null);

    for (let i = 0; i < pattern.length; i++) {
      await wait(i === 0 ? 500 : gap);
      if (cancelled()) return;
      setActivePad(pattern[i]);
      // Each pad has its own pitch, so the pattern can be memorised by ear too
      playSound('note', { noteIndex: pattern[i] });

      await wait(lit);
      if (cancelled()) return;
      setActivePad(null);
    }

    await wait(300);
    if (cancelled()) return;
    setPhase('input');
  }, [schedule, stopPlayback, playSound]);

  // Leaving the page mid-sequence must not keep timers alive
  useEffect(() => stopPlayback, [stopPlayback]);

  const powerUps = usePowerUps({
    gameId: GAME_ID,
    combo: session.combo,
    onActivate: (id: PowerUpId) => {
      // Replaying costs the child nothing but their time
      if (id === 'peek') showSequence(sequence);
      if (id === 'heart') session.grantLife();
    },
  });

  const startGame = () => {
    powerUps.reset();
    stopPlayback();
    setPhase('ready');
    setSequence([]);
    setPlayerInput([]);
    session.start();

    schedule(() => {
      const first = [Math.floor(Math.random() * PADS.length)];
      setSequence(first);
      showSequence(first);
    }, 500);
  };

  useEffect(() => {
    if (session.state === 'ready') {
      setSequence([]);
      setPhase('ready');
    }
  }, [session.state]);

  const handlePadClick = (padId: number) => {
    if (phase !== 'input' || session.state !== 'playing') return;

    setActivePad(padId);
    playSound('note', { noteIndex: padId });
    schedule(() => setActivePad(null), 200);

    const newInput = [...playerInput, padId];
    setPlayerInput(newInput);

    if (sequence[newInput.length - 1] !== padId) {
      setPhase('fail');
      effects.shake();
      session.registerWrong();

      // registerWrong may have taken the last life; the session ends the run
      if (session.lives > 1 || !session.hasLives) {
        schedule(() => {
          setPlayerInput([]);
          showSequence(sequence);
        }, 1000);
      }
      return;
    }

    if (newInput.length === sequence.length) {
      setPhase('success');
      // Longer patterns are worth more
      session.registerCorrect({ points: sequence.length * 10 });

      schedule(() => {
        const grown = [...sequence, Math.floor(Math.random() * PADS.length)];
        setSequence(grown);
        showSequence(grown);
      }, 1000);
    }
  };

  if (session.state === 'ready') {
    return (
      <GameReadyScreen
        gameId={GAME_ID}
        description="불빛이 켜진 순서를 기억하고 따라해요!"
        modes={session.supportedModes}
        mode={session.mode}
        onModeChange={session.setMode}
        modeNote={
          session.mode === 'endless' ? '한 번만 틀려도 끝! 어디까지 갈 수 있을까요?' : undefined
        }
        onStart={startGame}
      >
        <ReadySection title="놀이 방법">
          <ol className="flex flex-col gap-2 bg-surface p-4">
            {HOW_TO_PLAY.map((step, index) => (
              <li key={step} className="flex items-center gap-3">
                <div
                  aria-hidden="true"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-round bg-ink font-display text-sm text-on-dark"
                >
                  {index + 1}
                </div>
                <span className="text-sm font-extrabold">{step}</span>
              </li>
            ))}
          </ol>
        </ReadySection>
      </GameReadyScreen>
    );
  }

  const message =
    phase === 'input'
      ? '따라 해보세요!'
      : phase === 'success'
        ? '잘했어요!'
        : phase === 'fail'
          ? '다시 도전!'
          : '잘 보세요!';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <GameHeader {...session.headerProps} />

      <QuestionBlock
        label={`패턴 길이: ${sequence.length}`}
        size="md"
        contentKey={phase}
        combo={session.combo}
        comboThreshold={2}
        comboTone="ink"
        className={COMPACT_QUESTION}
        footer={
          // Input progress; the row keeps its height so the block never jumps
          <div className="flex h-3 items-center justify-center gap-2" aria-hidden="true">
            {phase === 'input' &&
              sequence.map((_, index) => (
                <div
                  key={index}
                  className={`h-3 w-3 rounded-round ${
                    index < playerInput.length ? 'bg-ink' : 'bg-ink/20'
                  }`}
                />
              ))}
          </div>
        }
      >
        {message}
      </QuestionBlock>

      <GamePlayArea
        gameId={GAME_ID}
        flash={phase === 'success' ? 'correct' : phase === 'fail' ? 'wrong' : null}
      >
        {/* An absolutely placed size container (see GamePlayArea), so the
            square board takes the field's width or height, whichever is less */}
        <motion.div
          animate={effects.shakeControls}
          className="absolute inset-0 flex items-center justify-center p-6 [container-type:size]"
        >
          {/* Ink board: keeps the yellow pad visible on the yellow play area */}
          <div className="grid w-[min(100cqw,100cqh,320px)] grid-cols-2 gap-3 bg-ink p-3">
            {PADS.map((pad) => {
              const isActive = activePad === pad.id;

              return (
                <button
                  key={pad.id}
                  type="button"
                  onClick={() => handlePadClick(pad.id)}
                  disabled={phase !== 'input'}
                  aria-label={padNames[pad.id]}
                  data-lit={isActive || undefined}
                  className={`relative flex aspect-square touch-target items-center justify-center text-ink transition-transform duration-75 active:translate-y-[2px] disabled:cursor-default ${padBlocks[pad.id]}`}
                >
                  {/* Lit: the pad's center turns cream, its color stays as a frame */}
                  <div
                    aria-hidden="true"
                    className={`absolute inset-[14%] bg-ground transition-opacity duration-100 ${
                      isActive ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className={`relative h-[46%] w-[46%] fill-current transition-transform duration-100 ${
                      isActive ? 'scale-110' : 'scale-100'
                    }`}
                  >
                    <path d={PAD_SHAPE_PATHS[pad.shape]} />
                  </svg>
                </button>
              );
            })}
          </div>
        </motion.div>
      </GamePlayArea>

      <PowerUpTray held={powerUps.held} active={powerUps.active} onActivate={powerUps.activate} />
    </div>
  );
}
