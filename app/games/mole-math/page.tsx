'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';
import {
  GameHeader,
  Button,
  DifficultySelector,
  ModeSelector,
  ComboBadge,
  PowerUpTray,
  FloatingScores,
} from '@/components/ui';
import { Difficulty, GAME_MODES } from '@/types/game';
import { describeMode } from '@/types/gameMode';
import { PowerUpId } from '@/types/powerup';
import { BALLOON_SIZE_CONFIG } from '@/types/accessibility';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useGameSession, usePowerUps, useGameEffects, useSound } from '@/hooks';

const GAME_ID = 'mole-math';
const GAME_NAME = '두더지 암산';
const MOLE_COUNT = 9;

interface Mole {
  id: number;
  value: number;
  isVisible: boolean;
  isHit: boolean;
  isAnswer: boolean;
}

interface Problem {
  text: string;
  answer: number;
}

type Operation = 'add' | 'subtract' | 'multiply' | 'divide' | 'chain';

/**
 * `dynamicLevel` (-2..2) comes from the session and widens the operation pool
 * as the child gets a run going, so a strong player is not stuck on 3 + 4.
 */
const generateProblem = (difficulty: Difficulty, dynamicLevel = 0): Problem => {
  const level = Math.max(0, Math.min(2, dynamicLevel));
  const pick = <T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)];
  const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

  let operations: Operation[];
  if (difficulty === 'easy') {
    operations = level >= 1 ? ['add', 'subtract'] : ['add'];
    if (level >= 2) operations.push('chain');
  } else if (difficulty === 'medium') {
    operations = ['add', 'subtract'];
    if (level >= 1) operations.push('multiply');
    if (level >= 2) operations.push('chain');
  } else {
    operations = ['multiply', 'divide'];
    if (level >= 1) operations.push('chain');
  }

  switch (pick(operations)) {
    case 'subtract': {
      const a = rand(difficulty === 'easy' ? 5 : 8, difficulty === 'easy' ? 12 : 20);
      const b = rand(1, a - 1);
      return { text: `${a} - ${b} = ?`, answer: a - b };
    }
    case 'multiply': {
      const a = rand(2, difficulty === 'hard' ? 9 : 6);
      const b = rand(2, difficulty === 'hard' ? 9 : 6);
      return { text: `${a} × ${b} = ?`, answer: a * b };
    }
    case 'divide': {
      const b = rand(2, 9);
      const quotient = rand(2, 9);
      return { text: `${b * quotient} ÷ ${b} = ?`, answer: quotient };
    }
    case 'chain': {
      if (difficulty === 'hard') {
        const a = rand(2, 6);
        const b = rand(2, 6);
        const c = rand(1, 9);
        return { text: `${a} × ${b} + ${c} = ?`, answer: a * b + c };
      }
      const a = rand(1, 9);
      const b = rand(1, 9);
      const c = rand(1, 5);
      return { text: `${a} + ${b} + ${c} = ?`, answer: a + b + c };
    }
    default: {
      const span = difficulty === 'easy' ? 9 : 15;
      const a = rand(1, span);
      const b = rand(1, span);
      return { text: `${a} + ${b} = ?`, answer: a + b };
    }
  }
};

// Nine distinct choices around the answer. A naive ±5 window cannot produce nine
// values for small answers (answer 2 only ever yields 1..6), so the window
// widens and a deterministic fill guarantees termination.
const generateMoleValues = (answer: number): number[] => {
  const values = new Set<number>([answer]);
  let spread = 5;

  for (let attempt = 0; values.size < MOLE_COUNT && attempt < 200; attempt++) {
    const offset = Math.floor(Math.random() * (spread * 2 + 1)) - spread;
    const candidate = answer + offset;
    if (candidate >= 1 && candidate !== answer) values.add(candidate);
    if (attempt > 0 && attempt % 40 === 0) spread += 3;
  }

  let filler = answer + 1;
  while (values.size < MOLE_COUNT) {
    values.add(filler);
    filler += 1;
  }

  return Array.from(values).sort(() => Math.random() - 0.5);
};

export default function MoleMathGame() {
  const { settings: a11y } = useAccessibilityStore();
  const { playSound } = useSound();
  const effects = useGameEffects();

  const [problem, setProblem] = useState<Problem | null>(null);
  const [moles, setMoles] = useState<Mole[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong'; key: number } | null>(null);

  const moleTimerRef = useRef<NodeJS.Timeout | null>(null);
  const nextProblemTimerRef = useRef<NodeJS.Timeout | null>(null);
  const resolvingRef = useRef(false);

  const session = useGameSession({
    gameId: GAME_ID,
    gameName: GAME_NAME,
    onStageClear: () => playSound('levelUp'),
  });

  // Stage mode ramps the maths itself; the other modes use the picked level.
  const activeDifficulty: Difficulty = session.isStageMode
    ? session.stage <= 2 ? 'easy' : session.stage <= 5 ? 'medium' : 'hard'
    : session.difficulty;

  const moleSize = BALLOON_SIZE_CONFIG[a11y.balloonSize];
  const touchPadding = a11y.enlargedTouchArea ? 10 : 0;

  const buildMoles = useCallback((answer: number): Mole[] =>
    generateMoleValues(answer).map((value, index) => ({
      id: index,
      value,
      isVisible: false,
      isHit: false,
      isAnswer: value === answer,
    })), []);

  // The mole holding the answer always surfaces first — otherwise a round can
  // sit unanswerable while random moles pop in and out.
  const showRandomMoles = useCallback(() => {
    setMoles((prev) => {
      const hidden = prev.filter((m) => !m.isVisible && !m.isHit);
      if (hidden.length === 0) return prev;

      const count = Math.min(3 + Math.floor(Math.random() * 2), hidden.length);
      const answerMole = hidden.find((m) => m.isAnswer);
      const decoys = hidden.filter((m) => !m.isAnswer).sort(() => Math.random() - 0.5);
      const toShow = new Set(
        (answerMole ? [answerMole, ...decoys] : decoys).slice(0, count).map((m) => m.id)
      );

      return prev.map((mole) =>
        toShow.has(mole.id) ? { ...mole, isVisible: true } : mole
      );
    });
  }, []);

  const hideSomeMoles = useCallback(() => {
    setMoles((prev) => {
      const visible = prev.filter((m) => m.isVisible && !m.isHit);
      if (visible.length <= 2) return prev;

      // Never hide the answer — the round has to stay solvable
      const hideable = visible.filter((m) => !m.isAnswer);
      if (hideable.length === 0) return prev;

      const target = hideable[Math.floor(Math.random() * hideable.length)];
      return prev.map((mole) =>
        mole.id === target.id ? { ...mole, isVisible: false } : mole
      );
    });
  }, []);

  const nextProblem = useCallback(() => {
    const next = generateProblem(activeDifficulty, session.dynamicLevel);
    resolvingRef.current = false;
    setProblem(next);
    setMoles(buildMoles(next.answer));

    if (nextProblemTimerRef.current) clearTimeout(nextProblemTimerRef.current);
    nextProblemTimerRef.current = setTimeout(showRandomMoles, 300);
  }, [activeDifficulty, session.dynamicLevel, buildMoles, showRandomMoles]);

  const powerUps = usePowerUps({
    gameId: GAME_ID,
    combo: session.combo,
    onActivate: (id: PowerUpId) => {
      switch (id) {
        case 'freeze':
          // Holds the clock and keeps every mole above ground
          session.setIsFrozen(true);
          setMoles((prev) => prev.map((m) => (m.isHit ? m : { ...m, isVisible: true })));
          break;
        case 'bomb':
          setMoles((prev) =>
            prev.map((m) => (m.isAnswer ? { ...m, isVisible: true } : { ...m, isVisible: false }))
          );
          break;
        case 'heart':
          session.grantLife();
          break;
      }
    },
    onExpire: (id) => {
      if (id === 'freeze') session.setIsFrozen(false);
    },
  });

  const startGame = () => {
    powerUps.reset();
    session.start();
  };

  // Mole pop loop. Speeds up as the dynamic difficulty rises, and holds still
  // while the freeze power-up is running.
  useEffect(() => {
    if (session.state !== 'playing' || session.isFrozen) return;

    const interval = Math.round(1200 / session.speedModifier);
    moleTimerRef.current = setInterval(() => {
      if (Math.random() > 0.5) showRandomMoles();
      else hideSomeMoles();
    }, interval);

    return () => {
      if (moleTimerRef.current) clearInterval(moleTimerRef.current);
    };
  }, [session.state, session.isFrozen, session.speedModifier, showRandomMoles, hideSomeMoles]);

  // First problem once the session flips to playing
  useEffect(() => {
    if (session.state === 'playing' && !problem) nextProblem();
  }, [session.state, problem, nextProblem]);

  useEffect(() => {
    if (session.state === 'ready') setProblem(null);
  }, [session.state]);

  useEffect(() => () => {
    if (moleTimerRef.current) clearInterval(moleTimerRef.current);
    if (nextProblemTimerRef.current) clearTimeout(nextProblemTimerRef.current);
  }, []);

  const handleMoleClick = useCallback((mole: Mole, element?: Element | null) => {
    if (session.state !== 'playing' || !problem) return;
    if (!mole.isVisible || mole.isHit || resolvingRef.current) return;

    playSound('pop');

    if (mole.value === problem.answer) {
      resolvingRef.current = true;
      const earned = session.registerCorrect();

      setMoles((prev) => prev.map((m) => (m.id === mole.id ? { ...m, isHit: true } : m)));
      setFeedback({ type: 'correct', key: Date.now() });

      if (element) {
        const rect = element.getBoundingClientRect();
        effects.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, '#F59E0B');
        effects.addFloatingScore(earned, rect.left + rect.width / 2 - 12, rect.top);
      }

      if (nextProblemTimerRef.current) clearTimeout(nextProblemTimerRef.current);
      nextProblemTimerRef.current = setTimeout(() => {
        setFeedback(null);
        nextProblem();
      }, 800);
    } else {
      session.registerWrong();
      setMoles((prev) => prev.map((m) => (m.id === mole.id ? { ...m, isVisible: false } : m)));
      setFeedback({ type: 'wrong', key: Date.now() });
      effects.shake();
      setTimeout(() => setFeedback(null), 500);
    }
  }, [session, problem, playSound, effects, nextProblem]);

  // Keyboard play: 1-9 map to the grid, reading left-to-right, top-to-bottom.
  useEffect(() => {
    if (!a11y.keyboardEnabled || session.state !== 'playing') return;

    const onKeyDown = (event: KeyboardEvent) => {
      const index = parseInt(event.key, 10) - 1;
      if (Number.isNaN(index) || index < 0 || index >= MOLE_COUNT) return;

      const mole = moles[index];
      if (!mole) return;
      handleMoleClick(mole, document.getElementById(`mole-${mole.id}`));
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [a11y.keyboardEnabled, session.state, moles, handleMoleClick]);

  if (session.state === 'ready') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 gap-4 overflow-auto">
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}>
          <Image src="/images/games/mole-math.svg" alt={GAME_NAME} width={80} height={80} />
        </motion.div>
        <h1 className="text-2xl text-ink">{GAME_NAME}</h1>
        <p className="text-ink-soft text-center text-sm">정답을 들고 있는 두더지를 잡아요!</p>

        <div className="w-full max-w-xs sticker p-6 space-y-4">
          <div>
            <h3 className="text-sm text-ink-soft mb-2 px-1">게임 모드</h3>
            <ModeSelector
              selected={session.mode}
              onSelect={session.setMode}
              modes={session.supportedModes}
            />
          </div>

          {!session.isStageMode && (
            <div>
              <h3 className="text-sm text-ink-soft mb-2 px-1">난이도</h3>
              <DifficultySelector
                selected={session.difficulty}
                onSelect={session.setDifficulty}
                color="var(--game-mole-math)"
              />
            </div>
          )}

          <motion.div
            key={session.mode}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-[var(--radius-btn)] border-2 border-line p-3 text-sm"
            style={{ background: 'color-mix(in srgb, var(--game-mole-math) 12%, white)' }}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-lg" aria-hidden="true">{GAME_MODES[session.mode].icon}</span>
              <span className="font-display text-ink">{GAME_MODES[session.mode].label}</span>
            </div>
            <p className="text-ink-soft text-xs">{describeMode(GAME_ID, session.mode)}</p>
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

      {/* Problem */}
      <div className="bg-paper-raised border-b-2 border-line py-4 px-6 text-center relative">
        <AnimatePresence mode="wait">
          <motion.div
            key={problem?.text}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            className="text-3xl font-display tabular-nums text-ink"
          >
            {problem?.text}
          </motion.div>
        </AnimatePresence>
        <div className="mt-1.5 h-8">
          <ComboBadge combo={session.combo} />
        </div>

        {session.mode === 'endless' && (
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={session.finish}
            className="absolute right-4 top-1/2 -translate-y-1/2 chip-sticker px-3 py-1 text-sm text-error"
          >
            종료
          </motion.button>
        )}
      </div>

      <PowerUpTray held={powerUps.held} active={powerUps.active} onActivate={powerUps.activate} />

      {/* Mole grid */}
      <motion.div
        animate={effects.shakeControls}
        className="flex-1 flex items-center justify-center p-4 relative"
        style={{ background: 'color-mix(in srgb, var(--game-mole-math) 12%, white)' }}
      >
        {session.isFrozen && (
          <div className="absolute inset-0 z-30 pointer-events-none bg-cyan-200/30" />
        )}

        <div className="grid grid-cols-3 gap-3 max-w-xs w-full">
          {moles.map((mole, index) => (
            <button
              key={mole.id}
              id={`mole-${mole.id}`}
              onClick={(event) => handleMoleClick(mole, event.currentTarget)}
              className="aspect-square relative touch-target"
              style={{ padding: touchPadding }}
              aria-label={mole.isVisible ? `두더지 ${mole.value}` : '빈 구멍'}
            >
              {/* Hole */}
              <div className="absolute inset-x-2 bottom-0 h-4 bg-amber-800 rounded-full" />
              <div className="absolute inset-x-4 bottom-1 h-3 bg-amber-900/50 rounded-full" />

              <AnimatePresence>
                {mole.isVisible && !mole.isHit && (
                  <motion.div
                    initial={effects.reducedMotion ? false : { y: 40, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={effects.reducedMotion ? { opacity: 0 } : { y: 40, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                    className="absolute inset-0 flex flex-col items-center justify-center"
                  >
                    <div
                      className="rounded-full flex items-center justify-center bg-amber-600"
                      style={{
                        width: moleSize.width,
                        height: moleSize.width,
                        border: '2px solid var(--ink)',
                        boxShadow: '0 3px 0 color-mix(in srgb, #D97706 55%, var(--ink))',
                      }}
                    >
                      <span className={`text-white font-display tabular-nums ${moleSize.fontSize}`}>
                        {mole.value}
                      </span>
                    </div>
                    <div className="text-2xl -mt-1" aria-hidden="true">🐹</div>
                  </motion.div>
                )}
              </AnimatePresence>

              {mole.isHit && !effects.reducedMotion && (
                <motion.div
                  initial={{ scale: 1.5, opacity: 1 }}
                  animate={{ scale: 2, opacity: 0 }}
                  className="absolute inset-0 flex items-center justify-center text-4xl"
                >
                  ⭐
                </motion.div>
              )}

              {a11y.keyboardEnabled && (
                <span className="absolute top-0 left-0 w-5 h-5 bg-black/60 text-white text-xs font-bold rounded-full flex items-center justify-center">
                  {index + 1}
                </span>
              )}
            </button>
          ))}
        </div>
      </motion.div>

      <FloatingScores scores={effects.floatingScores} />

      <AnimatePresence>
        {feedback && (
          <motion.div
            key={feedback.key}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            className="fixed inset-0 flex items-center justify-center pointer-events-none z-50"
          >
            <div className={`text-6xl ${feedback.type === 'correct' ? 'text-success' : 'text-error'}`}>
              {feedback.type === 'correct' ? '🎯' : '❌'}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
