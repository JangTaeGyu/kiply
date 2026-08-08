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
import { ColorMode } from '@/types/accessibility';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useGameSession, usePowerUps, useGameEffects } from '@/hooks';

const GAME_ID = 'shape-match';
const GAME_NAME = '도형 맞추기';

interface Shape {
  type: 'circle' | 'square' | 'triangle' | 'star' | 'hexagon';
  color: string;
  rotation: number;
}

interface Option {
  shape: Shape;
  isCorrect: boolean;
}

const SHAPES: Shape['type'][] = ['circle', 'square', 'triangle', 'star', 'hexagon'];

const PALETTES: Record<ColorMode, string[]> = {
  default: ['#FF6B6B', '#4ECDC4', '#FFE66D', '#95E1D3', '#F38181'],
  colorblind: ['#CC3311', '#0077BB', '#EECC66', '#009988', '#EE7733'],
  highContrast: ['#FF0000', '#0000FF', '#FFFF00', '#00AA00', '#FF00FF'],
};

const ROTATIONS = {
  easy: [0],
  medium: [0],
  hard: [0, 45, 90, 135, 180, 225, 270, 315],
};

// Smallest rotation (in degrees) that maps a shape back onto itself. 0 means the
// shape looks identical at every angle. Without this, hard mode happily served a
// "wrong" answer that was pixel-identical to the target — a rotated circle, a
// hexagon turned 180°, a square turned 90°.
const ROTATION_SYMMETRY: Record<Shape['type'], number> = {
  circle: 0,
  square: 90,
  triangle: 360,
  star: 72,
  hexagon: 60,
};

const looksIdentical = (type: Shape['type'], a: number, b: number): boolean => {
  const symmetry = ROTATION_SYMMETRY[type];
  if (symmetry === 0) return true;
  return (((a - b) % symmetry) + symmetry) % symmetry === 0;
};

const isSameShape = (a: Shape, b: Shape): boolean =>
  a.type === b.type && a.color === b.color && looksIdentical(a.type, a.rotation, b.rotation);

const getRandomItem = <T,>(array: T[]): T => array[Math.floor(Math.random() * array.length)];

const generateQuestion = (
  difficulty: Difficulty,
  optionCount: number,
  palette: string[]
): { target: Shape; options: Option[] } => {
  // Easy keeps a single colour so only the silhouette matters
  const colors = difficulty === 'easy' ? [palette[0]] : palette;
  const rotations = ROTATIONS[difficulty];

  const target: Shape = {
    type: getRandomItem(SHAPES),
    color: getRandomItem(colors),
    rotation: getRandomItem(rotations),
  };

  const options: Option[] = [{ shape: { ...target }, isCorrect: true }];

  // Rotations that are actually distinguishable from the target's rotation
  const distinctRotations = rotations.filter(
    (r) => !looksIdentical(target.type, r, target.rotation)
  );

  // The guard keeps a shape with few variants (a circle in hard mode has no
  // usable rotation) from spinning forever.
  let guard = 0;
  while (options.length < optionCount && guard < 400) {
    guard++;
    let newShape: Shape;

    if (difficulty === 'easy') {
      newShape = {
        type: getRandomItem(SHAPES.filter((s) => s !== target.type)),
        color: target.color,
        rotation: 0,
      };
    } else if (difficulty === 'medium') {
      newShape = Math.random() > 0.5
        ? { type: getRandomItem(SHAPES.filter((s) => s !== target.type)), color: target.color, rotation: 0 }
        : { type: target.type, color: getRandomItem(colors.filter((c) => c !== target.color)), rotation: 0 };
    } else {
      // Rotation is only usable when the target shape looks different when turned
      const changeType = distinctRotations.length > 0
        ? Math.floor(Math.random() * 3)
        : Math.floor(Math.random() * 2);

      if (changeType === 0) {
        newShape = {
          type: getRandomItem(SHAPES.filter((s) => s !== target.type)),
          color: target.color,
          rotation: target.rotation,
        };
      } else if (changeType === 1) {
        newShape = {
          type: target.type,
          color: getRandomItem(colors.filter((c) => c !== target.color)),
          rotation: target.rotation,
        };
      } else {
        newShape = { type: target.type, color: target.color, rotation: getRandomItem(distinctRotations) };
      }
    }

    // Reject anything that renders the same as an option we already have
    if (!options.some((o) => isSameShape(o.shape, newShape))) {
      options.push({ shape: newShape, isCorrect: false });
    }
  }

  // Deterministic fallback in case the random pass ran out of distinct variants
  for (const type of SHAPES) {
    for (const color of colors) {
      if (options.length >= optionCount) break;
      const candidate: Shape = { type, color, rotation: target.rotation };
      if (!options.some((o) => isSameShape(o.shape, candidate))) {
        options.push({ shape: candidate, isCorrect: false });
      }
    }
  }

  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }

  return { target, options };
};

const ShapeSVG = ({ shape, size = 80 }: { shape: Shape; size?: number }) => {
  const { type, color, rotation } = shape;

  const renderShape = () => {
    switch (type) {
      case 'circle':
        return <circle cx="50" cy="50" r="40" fill={color} />;
      case 'square':
        return <rect x="15" y="15" width="70" height="70" fill={color} />;
      case 'triangle':
        return <polygon points="50,10 90,90 10,90" fill={color} />;
      case 'star':
        return <polygon points="50,5 61,40 98,40 68,62 79,97 50,75 21,97 32,62 2,40 39,40" fill={color} />;
      case 'hexagon':
        return <polygon points="50,5 90,27 90,73 50,95 10,73 10,27" fill={color} />;
    }
  };

  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ transform: `rotate(${rotation}deg)` }}>
      {renderShape()}
    </svg>
  );
};

export default function ShapeMatchGame() {
  const { settings: a11y } = useAccessibilityStore();
  const effects = useGameEffects();

  const [question, setQuestion] = useState<{ target: Shape; options: Option[] } | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong'; key: number } | null>(null);
  const answeringRef = useRef(false);
  const advanceTimerRef = useRef<NodeJS.Timeout | null>(null);

  const session = useGameSession({ gameId: GAME_ID, gameName: GAME_NAME });
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const palette = PALETTES[a11y.colorMode];
  const shapeSize = a11y.enlargedTouchArea ? 96 : 80;

  const nextQuestion = useCallback(() => {
    const current = sessionRef.current;
    // Stage mode ramps the difficulty itself
    const difficulty: Difficulty = current.isStageMode
      ? current.stage <= 2 ? 'easy' : current.stage <= 5 ? 'medium' : 'hard'
      : current.difficulty;
    // More choices appear once the child is on a run. Easy uses one colour, so
    // it only has five visually distinct shapes to draw from.
    const ceiling = difficulty === 'easy' ? 5 : 6;
    const optionCount = Math.min(ceiling, 4 + Math.max(0, current.dynamicLevel));

    answeringRef.current = false;
    setQuestion(generateQuestion(difficulty, optionCount, PALETTES[a11y.colorMode]));
  }, [a11y.colorMode]);

  const powerUps = usePowerUps({
    gameId: GAME_ID,
    combo: session.combo,
    onActivate: (id: PowerUpId) => {
      if (id === 'double') session.setScoreMultiplier(2);
      // A free pass on a question the child cannot read — no penalty either way
      if (id === 'skip') nextQuestion();
    },
    onExpire: (id) => {
      if (id === 'double') session.setScoreMultiplier(1);
    },
  });

  const startGame = () => {
    powerUps.reset();
    session.start();
  };

  useEffect(() => {
    if (session.state === 'playing' && !question) nextQuestion();
  }, [session.state, question, nextQuestion]);

  useEffect(() => {
    if (session.state === 'ready') setQuestion(null);
  }, [session.state]);

  useEffect(() => () => {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
  }, []);

  const handleAnswer = (option: Option, element?: Element | null) => {
    // One answer per question — rapid double taps used to score twice
    if (session.state !== 'playing' || answeringRef.current) return;
    answeringRef.current = true;

    if (option.isCorrect) {
      const earned = session.registerCorrect();
      setFeedback({ type: 'correct', key: Date.now() });

      if (element) {
        const rect = element.getBoundingClientRect();
        effects.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, option.shape.color);
        effects.addFloatingScore(earned, rect.left + rect.width / 2 - 12, rect.top);
      }
    } else {
      session.registerWrong();
      setFeedback({ type: 'wrong', key: Date.now() });
      effects.shake();
    }

    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    advanceTimerRef.current = setTimeout(() => {
      setFeedback(null);
      nextQuestion();
    }, 500);
  };

  // Keyboard play: 1-6 pick an option
  useEffect(() => {
    if (!a11y.keyboardEnabled || session.state !== 'playing' || !question) return;

    const onKeyDown = (event: KeyboardEvent) => {
      const index = parseInt(event.key, 10) - 1;
      const option = question.options[index];
      if (option) handleAnswer(option, document.getElementById(`option-${index}`));
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (session.state === 'ready') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 gap-4 overflow-auto">
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}>
          <Image src="/images/games/shape-match.svg" alt={GAME_NAME} width={80} height={80} />
        </motion.div>
        <h1 className="text-2xl text-ink">{GAME_NAME}</h1>
        <p className="text-ink-soft text-center text-sm">위에 있는 도형과 똑같은 도형을 찾아요!</p>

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
                color="var(--game-shape-match)"
              />
            </div>
          )}

          <motion.div
            key={`${session.mode}-${session.difficulty}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-[var(--radius-btn)] border-2 border-line p-3 text-sm"
            style={{ background: 'color-mix(in srgb, var(--game-shape-match) 12%, white)' }}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-lg" aria-hidden="true">{GAME_MODES[session.mode].icon}</span>
              <span className="font-display text-ink">{GAME_MODES[session.mode].label}</span>
            </div>
            <p className="text-ink-soft text-xs">{describeMode(GAME_ID, session.mode)}</p>
            <p className="text-ink-soft text-xs mt-1">
              {session.isStageMode
                ? '스테이지가 오를수록 색깔과 회전이 더해져요'
                : session.difficulty === 'easy'
                  ? '기본 도형만 나와요'
                  : session.difficulty === 'medium'
                    ? '색깔이 추가돼요'
                    : '회전까지 구분해야 해요'}
            </p>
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
          맞힌 개수: <span className="font-display tabular-nums text-success">{session.correctCount}</span>
        </div>
        <ComboBadge combo={session.combo} threshold={2} />
      </div>

      <PowerUpTray held={powerUps.held} active={powerUps.active} onActivate={powerUps.activate} />

      {question && (
        <motion.div
          animate={effects.shakeControls}
          className="flex-1 flex flex-col items-center justify-center p-4 gap-6"
        >
          {/* Target */}
          <motion.div
            key={session.correctCount + session.wrongCount}
            initial={effects.reducedMotion ? false : { scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', bounce: 0.4 }}
            className="sticker p-6"
          >
            <p className="text-center text-ink-soft text-sm mb-3">이 도형을 찾아요!</p>
            <div className="flex justify-center">
              <ShapeSVG shape={question.target} size={100} />
            </div>
          </motion.div>

          {/* Options */}
          <div
            className={`grid gap-3 w-full max-w-xs ${
              question.options.length > 4 ? 'grid-cols-3' : 'grid-cols-2'
            }`}
          >
            {question.options.map((option, index) => (
              <motion.button
                key={index}
                id={`option-${index}`}
                initial={effects.reducedMotion ? false : { opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.08 }}
                onClick={(event) => handleAnswer(option, event.currentTarget)}
                className="chip-sticker p-3 flex items-center justify-center aspect-square touch-target transition-[transform,box-shadow] duration-75 active:translate-y-[3px] active:shadow-[0_1px_0_var(--line)] relative"
                aria-label={`보기 ${index + 1}`}
              >
                <ShapeSVG
                  shape={option.shape}
                  size={question.options.length > 4 ? shapeSize * 0.75 : shapeSize}
                />
                {a11y.keyboardEnabled && (
                  <span className="absolute top-1 left-1 w-5 h-5 bg-black/60 text-white text-xs font-bold rounded-full flex items-center justify-center">
                    {index + 1}
                  </span>
                )}
              </motion.button>
            ))}
          </div>
        </motion.div>
      )}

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
              {feedback.type === 'correct' ? '👍' : '😢'}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
