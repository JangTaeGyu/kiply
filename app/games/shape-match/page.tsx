'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GameHeader, PowerUpTray, FloatingScores } from '@/components/ui';
import { GameReadyScreen, GamePlayArea, QuestionBlock } from '@/components/game';
import { CheckIcon, CloseIcon } from '@/components/icons';
import { Difficulty } from '@/types/game';
import { PowerUpId } from '@/types/powerup';
import { ColorMode } from '@/types/accessibility';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useGameSession, usePowerUps, useGameEffects } from '@/hooks';

const GAME_ID = 'shape-match';
const GAME_NAME = '도형 맞추기';

/** Block colors (spec §2.2) a shape can be painted in, as var(--block-*) */
type ShapeColor = 'red' | 'cobalt' | 'yellow' | 'green' | 'sky' | 'lavender' | 'teal' | 'pink';

interface Shape {
  type: 'circle' | 'square' | 'triangle' | 'star' | 'hexagon';
  color: ShapeColor;
  rotation: number;
}

interface Option {
  shape: Shape;
  isCorrect: boolean;
}

const SHAPES: Shape['type'][] = ['circle', 'square', 'triangle', 'star', 'hexagon'];

/**
 * Shape colors per color mode, as block tokens so the app's high contrast
 * mode reaches them too. Easy mode only uses the first one. Closest pair
 * (ΔE76, Machado 2009 simulation):
 * - default: 68.6 for normal vision.
 * - colorblind: red/sky give way to lavender/teal — 36.6 deutan, 34.1 protan
 *   (the default set is 7.9 red/green for a deuteranope).
 * - highContrast: 71.5 normal, 26.9 deutan, 24.7 protan; every shape also
 *   gets an ink outline, since the light fills are ~2:1 on the white tile.
 */
const PALETTES: Record<ColorMode, ShapeColor[]> = {
  default: ['red', 'cobalt', 'yellow', 'green', 'sky'],
  colorblind: ['cobalt', 'yellow', 'lavender', 'green', 'teal'],
  highContrast: ['cobalt', 'yellow', 'pink', 'sky', 'green'],
};

/** A block color as the hex canvas-confetti needs, read from the stylesheet
 *  so the palette is not repeated here (and high contrast's cobalt applies). */
const blockHex = (block: ShapeColor): string =>
  getComputedStyle(document.body).getPropertyValue(`--block-${block}`).trim();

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

/** Short screens (390×664 with browser bars, 320×568): a tighter question
 *  block, as in mole-math and memory-match, and a smaller target shape */
const COMPACT_QUESTION = '[@media(max-height:700px)]:min-h-24 [@media(max-height:700px)]:py-2';
const TARGET_BOX = 'h-[124px] w-[124px] [@media(max-height:700px)]:h-[88px] [@media(max-height:700px)]:w-[88px]';
/** The option field, a size container. --mark is the reserved row for the
 *  correct / wrong mark and --mark-gap the space under it; both shrink on
 *  short screens. */
const OPTION_FIELD =
  'absolute inset-0 flex flex-col items-center justify-center gap-[var(--mark-gap)] px-5 pt-3 pb-4 ' +
  '[container-type:size] [--mark-gap:16px] [--mark:64px] ' +
  '[@media(max-height:700px)]:[--mark-gap:8px] [@media(max-height:700px)]:[--mark:48px]';
/** Gap between option tiles, and the widest the option grid gets, in px */
const OPTION_GAP = 12;
const OPTION_GRID_MAX = 320;

const generateQuestion = (
  difficulty: Difficulty,
  optionCount: number,
  palette: ShapeColor[]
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

/** Flat shape in a block color; `outlined` adds an ink edge (high contrast).
 *  `size` is px, or any CSS length (the options size from the field). */
const ShapeSVG = ({
  shape,
  size = 80,
  outlined = false,
}: {
  shape: Shape;
  size?: number | string;
  outlined?: boolean;
}) => {
  const { type, color, rotation } = shape;
  // style, not the fill attribute: var() is only reliable in CSS
  const paint = {
    style: {
      fill: `var(--block-${color})`,
      ...(outlined ? { stroke: 'var(--ink)', strokeWidth: 4, strokeLinejoin: 'round' as const } : {}),
    },
  };

  const renderShape = () => {
    switch (type) {
      case 'circle':
        return <circle cx="50" cy="50" r="40" {...paint} />;
      case 'square':
        return <rect x="15" y="15" width="70" height="70" {...paint} />;
      case 'triangle':
        return <polygon points="50,10 90,90 10,90" {...paint} />;
      case 'star':
        return <polygon points="50,5 61,40 98,40 68,62 79,97 50,75 21,97 32,62 2,40 39,40" {...paint} />;
      case 'hexagon':
        return <polygon points="50,5 90,27 90,73 50,95 10,73 10,27" {...paint} />;
    }
  };

  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      style={{ width: size, height: size, transform: `rotate(${rotation}deg)` }}
    >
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
        effects.burst(
          rect.left + rect.width / 2,
          rect.top + rect.height / 2,
          blockHex(option.shape.color)
        );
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
      <GameReadyScreen
        gameId={GAME_ID}
        description="위에 있는 도형과 똑같은 도형을 찾아요!"
        modes={session.supportedModes}
        mode={session.mode}
        onModeChange={session.setMode}
        difficulty={session.isStageMode ? undefined : session.difficulty}
        onDifficultyChange={session.setDifficulty}
        modeNote={
          session.isStageMode
            ? '스테이지가 오를수록 색깔과 회전이 더해져요'
            : session.difficulty === 'easy'
              ? '기본 도형만 나와요'
              : session.difficulty === 'medium'
                ? '색깔이 추가돼요'
                : '회전까지 구분해야 해요'
        }
        onStart={startGame}
      />
    );
  }

  // Ink edge on every shape: the high-contrast color mode's light fills, and
  // the app's high contrast mode, are both about telling shapes apart at a glance
  const outlined = a11y.colorMode === 'highContrast' || a11y.highContrast;
  const optionCount = question?.options.length ?? 4;
  const optionShapeSize = optionCount > 4 ? shapeSize * 0.75 : shapeSize;

  // Option tile side: the largest square that fits the field in both
  // directions, under the reserved mark row, and never wider than the old
  // 320px grid. The field is an absolutely placed size container (see
  // GamePlayArea): container units count its content box, padding excluded.
  const cols = optionCount > 4 ? 3 : 2;
  const rows = Math.ceil(optionCount / cols);
  const tile =
    `min((min(100cqw, ${OPTION_GRID_MAX}px) - ${(cols - 1) * OPTION_GAP}px) / ${cols}, ` +
    `(100cqh - var(--mark) - var(--mark-gap) - ${(rows - 1) * OPTION_GAP}px) / ${rows})`;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <GameHeader {...session.headerProps} />

      <QuestionBlock
        label={`이 도형을 찾아요! · 맞힌 개수: ${session.correctCount}`}
        contentKey={session.correctCount + session.wrongCount}
        combo={session.combo}
        comboThreshold={2}
        className={COMPACT_QUESTION}
      >
        {question && (
          <div className="flex justify-center">
            <div className={`bg-surface p-3 ${TARGET_BOX}`}>
              <ShapeSVG shape={question.target} size="100%" outlined={outlined} />
            </div>
          </div>
        )}
      </QuestionBlock>

      <GamePlayArea gameId={GAME_ID} flash={feedback?.type ?? null}>
        <motion.div
          animate={effects.shakeControls}
          className={OPTION_FIELD}
        >
          {/* Correct / wrong mark above the options. The row is always
              reserved, so the grid never jumps and the mark never covers a
              tile or the floating score. */}
          <div aria-hidden="true" className="flex h-[var(--mark)] shrink-0 items-center justify-center">
            <AnimatePresence>
              {feedback && (
                <motion.div
                  key={feedback.key}
                  initial={effects.reducedMotion ? false : { scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.5, opacity: 0 }}
                  className="flex h-[var(--mark)] w-[var(--mark)] items-center justify-center rounded-round bg-ink text-on-dark"
                >
                  {feedback.type === 'correct' ? (
                    <CheckIcon size={36} strokeWidth={3} />
                  ) : (
                    <CloseIcon size={36} strokeWidth={3} />
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {question && (
            <div
              className="grid shrink-0"
              style={{
                gap: OPTION_GAP,
                gridTemplateColumns: `repeat(${cols}, ${tile})`,
                gridTemplateRows: `repeat(${rows}, ${tile})`,
              }}
            >
              {question.options.map((option, index) => (
                <motion.div
                  key={index}
                  initial={effects.reducedMotion ? false : { opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: index * 0.08 }}
                >
                  <button
                    type="button"
                    id={`option-${index}`}
                    onClick={(event) => handleAnswer(option, event.currentTarget)}
                    className="press touch-target-lg relative flex aspect-square w-full items-center justify-center bg-surface p-3"
                    aria-label={`보기 ${index + 1}`}
                  >
                    <ShapeSVG
                      shape={option.shape}
                      size={`min(${optionShapeSize}px, ${tile} - 24px)`}
                      outlined={outlined}
                    />
                    {a11y.keyboardEnabled && (
                      <div
                        aria-hidden="true"
                        className="absolute top-1 left-1 flex h-6 w-6 items-center justify-center rounded-round bg-ink font-display text-sm leading-none text-on-dark"
                      >
                        {index + 1}
                      </div>
                    )}
                  </button>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </GamePlayArea>

      <p role="status" className="sr-only">
        {feedback ? (feedback.type === 'correct' ? '잘했어요!' : '다시 도전!') : ''}
      </p>

      <PowerUpTray held={powerUps.held} active={powerUps.active} onActivate={powerUps.activate} />

      <FloatingScores scores={effects.floatingScores} />
    </div>
  );
}
