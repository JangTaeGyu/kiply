'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import { GameHeader, Button, PowerUpTray, FloatingScores } from '@/components/ui';
import { GameReadyScreen, GamePlayArea, QuestionBlock } from '@/components/game';
import { Difficulty } from '@/types/game';
import { PowerUpId } from '@/types/powerup';
import { BalloonSize } from '@/types/accessibility';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useGameSession, usePowerUps, useGameEffects, useSound } from '@/hooks';
import { MoleHole } from './MoleHole';

const GAME_ID = 'mole-math';
const GAME_NAME = '두더지 암산';
const MOLE_COUNT = 9;

/** Mole width per balloon-size setting, in container units of its hole */
const MOLE_WIDTH: Record<BalloonSize, string> = {
  small: 'min(62cqw, 60cqh)',
  medium: 'min(74cqw, 70cqh)',
  large: 'min(84cqw, 80cqh)',
};

/** Short screens (320×568): a tighter question block leaves room for the field */
const COMPACT_QUESTION = '[@media(max-height:700px)]:min-h-24 [@media(max-height:700px)]:py-2';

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
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong'; key: number; moleId: number } | null>(null);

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
      setFeedback({ type: 'correct', key: Date.now(), moleId: mole.id });

      if (element) {
        const rect = element.getBoundingClientRect();
        effects.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, '#FFC83D');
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
      setFeedback({ type: 'wrong', key: Date.now(), moleId: mole.id });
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
      <GameReadyScreen
        gameId={GAME_ID}
        description="정답을 들고 있는 두더지를 잡아요!"
        modes={session.supportedModes}
        mode={session.mode}
        onModeChange={session.setMode}
        difficulty={session.isStageMode ? undefined : session.difficulty}
        onDifficultyChange={session.setDifficulty}
        onStart={startGame}
      />
    );
  }

  // Room above the field: the hanging combo badge, plus the 종료 row in endless
  const gridTop = session.mode === 'endless' ? 72 : 28;

  return (
    <div className="flex flex-1 flex-col">
      <GameHeader {...session.headerProps} />

      <QuestionBlock
        combo={session.combo}
        contentKey={problem?.text}
        size={problem && problem.text.length > 11 ? 'md' : 'lg'}
        className={COMPACT_QUESTION}
      >
        <div className="tabular-nums">{problem?.text ?? ''}</div>
      </QuestionBlock>

      <GamePlayArea gameId={GAME_ID} flash={feedback?.type ?? null}>
        {session.mode === 'endless' && (
          <div className="absolute left-4 top-3 z-10">
            <Button variant="surface" size="sm" onClick={session.finish}>
              종료
            </Button>
          </div>
        )}

        {/* The field is an absolutely placed size container: the play area's
            own height comes from flexing and is not definite, so container
            units measured against it would read 0. They count the content
            box, padding excluded. */}
        <motion.div
          animate={effects.shakeControls}
          className="absolute inset-0 flex items-center justify-center px-4 pb-4 [container-type:size]"
          style={{ paddingTop: gridTop }}
        >
          <div
            className="grid grid-cols-3 grid-rows-3"
            style={{
              width: 'min(100cqw, 480px)',
              height: 'min(100cqh, 520px, min(100cqw, 480px) * 1.2)',
              gap: a11y.enlargedTouchArea ? 4 : 10,
            }}
          >
            {moles.map((mole, index) => (
              <MoleHole
                key={mole.id}
                mole={mole}
                moleWidth={MOLE_WIDTH[a11y.balloonSize]}
                frozen={session.isFrozen}
                mark={feedback && feedback.moleId === mole.id ? feedback : null}
                keyHint={a11y.keyboardEnabled ? index + 1 : undefined}
                reducedMotion={effects.reducedMotion}
                onHit={(element) => handleMoleClick(mole, element)}
              />
            ))}
          </div>
        </motion.div>

        <div className="sr-only" aria-live="polite">
          {feedback ? (feedback.type === 'correct' ? '정답이에요!' : '다시 해봐요') : ''}
        </div>
      </GamePlayArea>

      <PowerUpTray held={powerUps.held} active={powerUps.active} onActivate={powerUps.activate} />

      <FloatingScores scores={effects.floatingScores} />
    </div>
  );
}
