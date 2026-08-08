'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import Image from 'next/image';
import {
  GameHeader,
  Button,
  ModeSelector,
  ComboBadge,
  PowerUpTray,
} from '@/components/ui';
import { GAME_MODES } from '@/types/game';
import { describeMode } from '@/types/gameMode';
import { PowerUpId } from '@/types/powerup';
import { ColorMode } from '@/types/accessibility';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useGameSession, usePowerUps, useGameEffects, useSound } from '@/hooks';

const GAME_ID = 'sequence';
const GAME_NAME = '순서 맞추기';

interface PadConfig {
  id: number;
  name: string;
  symbol: string;
}

/** Each pad carries a symbol as well as a colour so the pattern is still
 *  readable for a colour-blind child (red/green in particular). */
const PADS: PadConfig[] = [
  { id: 0, name: '빨강', symbol: '▲' },
  { id: 1, name: '파랑', symbol: '●' },
  { id: 2, name: '노랑', symbol: '■' },
  { id: 3, name: '초록', symbol: '★' },
];

const PALETTES: Record<ColorMode, { base: string; active: string }[]> = {
  default: [
    { base: '#EF4444', active: '#FCA5A5' },
    { base: '#3B82F6', active: '#93C5FD' },
    { base: '#EAB308', active: '#FDE047' },
    { base: '#22C55E', active: '#86EFAC' },
  ],
  colorblind: [
    { base: '#CC3311', active: '#F0A090' },
    { base: '#0077BB', active: '#7FC4E8' },
    { base: '#EECC66', active: '#F8E9B8' },
    { base: '#009988', active: '#6FD1C6' },
  ],
  highContrast: [
    { base: '#FF0000', active: '#FFAAAA' },
    { base: '#0000FF', active: '#AAAAFF' },
    { base: '#FFFF00', active: '#FFFFAA' },
    { base: '#00AA00', active: '#88EE88' },
  ],
};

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

  const palette = PALETTES[a11y.colorMode];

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
      <div className="flex-1 flex flex-col items-center justify-center p-6 gap-4 overflow-auto">
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}>
          <Image src="/images/games/sequence.svg" alt={GAME_NAME} width={80} height={80} />
        </motion.div>
        <h1 className="text-2xl text-ink">{GAME_NAME}</h1>
        <p className="text-ink-soft text-center text-sm">불빛이 켜진 순서를 기억하고 따라해요!</p>

        <div className="w-full max-w-xs sticker p-6 space-y-4">
          <div>
            <h3 className="text-sm text-ink-soft mb-2 px-1">게임 모드</h3>
            <ModeSelector
              selected={session.mode}
              onSelect={session.setMode}
              modes={session.supportedModes}
            />
          </div>

          <div className="rounded-[var(--radius-btn)] border-2 border-line p-3 text-sm text-ink-soft space-y-1">
            <p>1. 색깔 버튼이 순서대로 빛나요</p>
            <p>2. 같은 순서로 버튼을 눌러요</p>
            <p>3. 라운드마다 순서가 하나씩 늘어나요</p>
          </div>

          <motion.div
            key={session.mode}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-[var(--radius-btn)] border-2 border-line p-3 text-sm"
            style={{ background: 'color-mix(in srgb, var(--game-sequence) 12%, white)' }}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-lg" aria-hidden="true">{GAME_MODES[session.mode].icon}</span>
              <span className="font-display text-ink">{GAME_MODES[session.mode].label}</span>
            </div>
            <p className="text-ink-soft text-xs">{describeMode(GAME_ID, session.mode)}</p>
            {session.mode === 'endless' && (
              <p className="text-ink-soft text-xs mt-1">한 번만 틀려도 끝! 어디까지 갈 수 있을까요?</p>
            )}
          </motion.div>

          <Button onClick={startGame} fullWidth size="lg">
            게임 시작
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col">
      <GameHeader {...session.headerProps} />

      <div className="bg-paper-raised border-b-2 border-line py-2 px-4 flex items-center justify-center gap-6 text-sm min-h-[40px]">
        <div className="text-ink-soft">
          패턴 길이: <span className="font-display tabular-nums text-ink">{sequence.length}</span>
        </div>
        <ComboBadge combo={session.combo} threshold={2} />
      </div>

      <PowerUpTray held={powerUps.held} active={powerUps.active} onActivate={powerUps.activate} />

      {/* Phase message */}
      <div className="py-3 text-center">
        <motion.p
          key={phase}
          initial={effects.reducedMotion ? false : { opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`text-lg font-display ${
            phase === 'showing' ? 'text-primary'
              : phase === 'input' ? 'text-secondary'
                : phase === 'success' ? 'text-success'
                  : phase === 'fail' ? 'text-error' : 'text-ink'
          }`}
        >
          {phase === 'showing' && '잘 보세요! 👀'}
          {phase === 'input' && '따라 해보세요! 👆'}
          {phase === 'success' && '잘했어요! 🎉'}
          {phase === 'fail' && '다시 도전! 💪'}
        </motion.p>

        {phase === 'input' && (
          <div className="flex justify-center gap-2 mt-2">
            {sequence.map((_, index) => (
              <div
                key={index}
                className={`w-3 h-3 rounded-full transition-all ${
                  index < playerInput.length ? 'bg-success scale-110' : 'bg-line'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Pads */}
      <motion.div
        animate={effects.shakeControls}
        className="flex-1 flex items-center justify-center p-6"
      >
        <div className="grid grid-cols-2 gap-4 max-w-xs w-full">
          {PADS.map((pad) => {
            const colors = palette[pad.id];
            const isActive = activePad === pad.id;

            return (
              <button
                key={pad.id}
                onClick={() => handlePadClick(pad.id)}
                disabled={phase !== 'input'}
                aria-label={pad.name}
                className="aspect-square transition-all duration-150 touch-target flex items-center justify-center text-4xl text-white/80"
                style={{
                  backgroundColor: isActive ? colors.active : colors.base,
                  border: '2px solid var(--ink)',
                  borderRadius: 'var(--radius-card)',
                  boxShadow: isActive
                    ? `0 1px 0 color-mix(in srgb, ${colors.base} 55%, var(--ink))`
                    : `0 4px 0 color-mix(in srgb, ${colors.base} 55%, var(--ink))`,
                  transform: isActive ? 'translateY(3px)' : 'translateY(0)',
                }}
              >
                <span aria-hidden="true">{pad.symbol}</span>
              </button>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
