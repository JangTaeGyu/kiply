'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence, useAnimation, useReducedMotionConfig } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { GameHeader, Button } from '@/components/ui';
import { GameReadyScreen, GamePlayArea, QuestionBlock } from '@/components/game';
import { CheckIcon, CloseIcon } from '@/components/icons';
import { Difficulty, DIFFICULTIES, GameMode, GAME_MODES } from '@/types/game';
import { getSupportedModes } from '@/types/gameMode';
import { useGameStore } from '@/stores/gameStore';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useGameEffects, useSound } from '@/hooks';
import {
  getBalloonColors,
  BALLOON_COLORS_DEFAULT,
  BALLOON_SIZE_CONFIG,
  BALLOON_SPEED_CONFIG,
} from '@/types/accessibility';
import { BalloonButton } from './Balloon';
import { PowerUpBar, type MathPopPowerUp, type RunningPowerUp } from './PowerUpBar';

const GAME_ID = 'math-pop';

// Power-up types
type PowerUpType = MathPopPowerUp | null;

interface PowerUpConfig {
  /** Spec §2.2 block color, as in PowerUpTray (balloon fill + confetti) */
  color: string;
  label: string;
  /** Item bar time bar only. Mirrors the timeouts in activatePowerUp, which
   *  stay the source of truth; instant ones show in the bar this long. */
  seconds: number;
}

const POWER_UPS: Record<MathPopPowerUp, PowerUpConfig> = {
  freeze: {
    color: '#4CC3FF', // block-sky
    label: '시간 정지',
    seconds: 3,
  },
  bomb: {
    color: '#FF8A3D', // block-orange
    label: '폭탄',
    seconds: 1,
  },
  heart: {
    color: '#FF8FB8', // block-pink
    label: '라이프',
    seconds: 1,
  },
  double: {
    color: '#FFC83D', // block-yellow
    label: '2배 점수',
    seconds: 5,
  },
};

// Ready-screen line for each mode: the sentence the old mode box showed,
// split into the description and the note under it.
const MODE_TEXT: Record<GameMode, { description: string; note: string }> = {
  classic: { description: '라이프 3개로 시작해요', note: '라이프가 모두 없어지면 게임 종료!' },
  timeAttack: { description: '60초 동안 최대 점수를 노려요!', note: '정답 +2초, 오답 -3초' },
  endless: { description: '라이프 없이 계속 플레이!', note: '오답 시 점수가 깎여요' },
  stage: {
    description: '10문제씩 스테이지를 클리어해요',
    note: '스테이지가 올라갈수록 어려워져요!',
  },
};

interface Balloon {
  id: number;
  value: number;
  x: number;
  y: number;
  color: string;
  speed: number;
  powerUp?: PowerUpType;
}

interface Problem {
  text: string;
  answer: number;
}

interface FloatingScore {
  id: number;
  value: number;
  x: number;
  y: number;
}

// Problem generation with expanded types
type OperationType = 'add' | 'subtract' | 'multiply' | 'divide' | 'consecutive';

const generateProblem = (difficulty: Difficulty, dynamicLevel: number = 0): Problem => {
  let answer: number, text: string;

  // Adjust effective difficulty based on dynamic level
  const effectiveLevel = Math.min(2, Math.max(0, dynamicLevel));

  if (difficulty === 'easy') {
    // Easy: Addition only, small numbers
    const a = Math.floor(Math.random() * 9) + 1;
    const b = Math.floor(Math.random() * 9) + 1;

    // At higher dynamic levels, occasionally add consecutive calculation
    if (effectiveLevel >= 1 && Math.random() < 0.3) {
      const c = Math.floor(Math.random() * 5) + 1;
      answer = a + b + c;
      text = `${a} + ${b} + ${c} = ?`;
    } else {
      answer = a + b;
      text = `${a} + ${b} = ?`;
    }
  } else if (difficulty === 'medium') {
    // Medium: Addition, subtraction, and at higher levels multiplication
    const operations: OperationType[] = ['add', 'subtract'];
    if (effectiveLevel >= 1) operations.push('multiply');
    if (effectiveLevel >= 2) operations.push('consecutive');

    const operation = operations[Math.floor(Math.random() * operations.length)];

    switch (operation) {
      case 'add': {
        const a = Math.floor(Math.random() * 15) + 1;
        const b = Math.floor(Math.random() * 15) + 1;
        answer = a + b;
        text = `${a} + ${b} = ?`;
        break;
      }
      case 'subtract': {
        const a = Math.floor(Math.random() * 15) + 5;
        const b = Math.floor(Math.random() * Math.min(a, 15)) + 1;
        answer = a - b;
        text = `${a} - ${b} = ?`;
        break;
      }
      case 'multiply': {
        const a = Math.floor(Math.random() * 6) + 2;
        const b = Math.floor(Math.random() * 6) + 2;
        answer = a * b;
        text = `${a} × ${b} = ?`;
        break;
      }
      case 'consecutive': {
        const a = Math.floor(Math.random() * 10) + 1;
        const b = Math.floor(Math.random() * 10) + 1;
        const c = Math.floor(Math.random() * 10) + 1;
        const isAdd = Math.random() > 0.5;
        if (isAdd) {
          answer = a + b + c;
          text = `${a} + ${b} + ${c} = ?`;
        } else {
          const sorted = [a, b, c].sort((x, y) => y - x);
          answer = sorted[0] - sorted[1] - sorted[2];
          if (answer < 0) {
            answer = sorted[0] + sorted[1] - sorted[2];
            text = `${sorted[0]} + ${sorted[1]} - ${sorted[2]} = ?`;
          } else {
            text = `${sorted[0]} - ${sorted[1]} - ${sorted[2]} = ?`;
          }
        }
        break;
      }
      default: {
        const a = Math.floor(Math.random() * 15) + 1;
        const b = Math.floor(Math.random() * 15) + 1;
        answer = a + b;
        text = `${a} + ${b} = ?`;
      }
    }
  } else {
    // Hard: All operations including division and mixed operations
    const operations: OperationType[] = ['multiply', 'divide'];
    if (effectiveLevel >= 1) operations.push('consecutive');

    const operation = operations[Math.floor(Math.random() * operations.length)];

    switch (operation) {
      case 'multiply': {
        const a = Math.floor(Math.random() * 9) + 2;
        const b = Math.floor(Math.random() * 9) + 2;
        answer = a * b;
        text = `${a} × ${b} = ?`;
        break;
      }
      case 'divide': {
        // Generate division with clean answers (no remainders)
        const b = Math.floor(Math.random() * 9) + 2; // divisor: 2-10
        const answer_val = Math.floor(Math.random() * 9) + 1; // quotient: 1-9
        const a = b * answer_val; // dividend
        answer = answer_val;
        text = `${a} ÷ ${b} = ?`;
        break;
      }
      case 'consecutive': {
        // Mixed operation: a × b + c or a × b - c
        const a = Math.floor(Math.random() * 5) + 2;
        const b = Math.floor(Math.random() * 5) + 2;
        const c = Math.floor(Math.random() * 10) + 1;
        const isAdd = Math.random() > 0.5;
        if (isAdd) {
          answer = a * b + c;
          text = `${a} × ${b} + ${c} = ?`;
        } else {
          const product = a * b;
          if (product > c) {
            answer = product - c;
            text = `${a} × ${b} - ${c} = ?`;
          } else {
            answer = product + c;
            text = `${a} × ${b} + ${c} = ?`;
          }
        }
        break;
      }
      default: {
        const a = Math.floor(Math.random() * 9) + 2;
        const b = Math.floor(Math.random() * 9) + 2;
        answer = a * b;
        text = `${a} × ${b} = ?`;
      }
    }
  }

  return { text, answer };
};

// Get a random power-up type (15% chance for any power-up)
const getRandomPowerUp = (gameMode: GameMode, hasLives: boolean): PowerUpType => {
  const rand = Math.random();
  if (rand > 0.15) return null; // 85% no power-up

  // Distribute among power-up types
  const powerUpRand = Math.random();

  // Heart only available in modes with lives
  if (powerUpRand < 0.25 && hasLives) {
    return 'heart';
  } else if (powerUpRand < 0.5) {
    return 'freeze';
  } else if (powerUpRand < 0.75) {
    return 'bomb';
  } else {
    return 'double';
  }
};

// Build `count` distinct answer choices around the correct answer.
// The naive offset loop could never terminate for small answers (e.g. answer 0
// only ever yields 0..4), so the range widens and a deterministic fill closes
// out any remaining slots.
const buildAnswerValues = (answer: number, count: number): number[] => {
  const values = new Set<number>([answer]);
  let spread = 5;

  for (let attempt = 0; values.size < count && attempt < 200; attempt++) {
    const offset = Math.floor(Math.random() * (spread * 2 + 1)) - spread;
    const candidate = answer + offset;
    if (candidate >= 0 && candidate !== answer) {
      values.add(candidate);
    }
    if (attempt > 0 && attempt % 40 === 0) spread += 3;
  }

  // Guaranteed termination: fill upward from the answer
  let filler = answer + 1;
  while (values.size < count) {
    values.add(filler);
    filler += 1;
  }

  return Array.from(values).sort(() => Math.random() - 0.5);
};

interface BalloonLayout {
  areaWidth: number;
  balloonWidth: number;
  balloonHeight: number;
}

const generateBalloons = (
  answer: number,
  count: number = 6,
  gameMode: GameMode = 'classic',
  hasLives: boolean = true,
  speedMod: number = 1,
  colors: string[] = BALLOON_COLORS_DEFAULT,
  layout: BalloonLayout = { areaWidth: 320, balloonWidth: 64, balloonHeight: 80 }
): Balloon[] => {
  const balloons: Balloon[] = [];
  const valuesArray = buildAnswerValues(answer, count);

  // Decide if we should add a power-up balloon (separate from answer balloons)
  const powerUp = getRandomPowerUp(gameMode, hasLives);

  // Base speed with modifier applied (clamped between 0.3 and 1.5)
  const baseSpeed = Math.max(0.3, Math.min(1.5, 0.5 * speedMod));
  const speedVariation = 0.5 * speedMod;

  // Lane layout: every balloon owns a horizontal lane so two balloons can never
  // cover each other. When there are more balloons than lanes they wrap onto an
  // extra row and share the lane's speed, which keeps the vertical gap constant.
  const slotWidth = layout.balloonWidth + 8;
  const laneCount = Math.max(1, Math.min(valuesArray.length + 1, Math.floor(layout.areaWidth / slotWidth)));
  const laneWidth = layout.areaWidth / laneCount;
  const laneJitter = Math.max(0, laneWidth - layout.balloonWidth);
  const laneSpeeds = Array.from(
    { length: laneCount },
    () => baseSpeed + Math.random() * speedVariation
  );
  const laneOrder = Array.from({ length: laneCount }, (_, i) => i).sort(() => Math.random() - 0.5);
  const rowGap = layout.balloonHeight + 40;

  const idBase = Date.now();
  const items: { value: number; color: string; powerUp?: PowerUpType }[] = valuesArray.map(
    (value) => ({ value, color: colors[Math.floor(Math.random() * colors.length)] })
  );

  if (powerUp) {
    // Put the power-up first so it lands on the front row where it is visible
    items.unshift({ value: -1, color: POWER_UPS[powerUp].color, powerUp });
  }

  items.forEach((item, index) => {
    const lane = laneOrder[index % laneCount];
    const row = Math.floor(index / laneCount);

    balloons.push({
      id: idBase + index,
      value: item.value,
      x: lane * laneWidth + Math.random() * laneJitter,
      y: -layout.balloonHeight - row * rowGap - Math.random() * 16,
      color: item.color,
      speed: laneSpeeds[lane],
      ...(item.powerUp ? { powerUp: item.powerUp } : {}),
    });
  });

  return balloons;
};

// Floating score, in the play area's own coordinates (FloatingScores is
// viewport-fixed). Same look: display font 34, ink.
const FloatingScoreDisplay = ({ score, x, y }: { score: number; x: number; y: number }) => (
  <motion.div
    aria-hidden="true"
    initial={{ opacity: 1, y: 0, scale: 0.6 }}
    animate={{ opacity: 0, y: -60, scale: 1.15 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.8, ease: 'easeOut' }}
    className="pointer-events-none absolute z-20 font-display text-[34px] leading-none text-ink tabular-nums"
    style={{ left: x, top: y }}
  >
    +{score}
  </motion.div>
);

export default function MathPopGame() {
  const router = useRouter();
  const { setResult } = useGameStore();
  const { settings: accessibilitySettings } = useAccessibilityStore();
  const { playSound } = useSound();
  const { burst, starBurst } = useGameEffects();
  // App "모션 줄이기" (MotionConfig) or the OS setting
  const reduceMotion = useReducedMotionConfig() ?? false;

  // Accessibility settings
  const balloonColors = getBalloonColors(accessibilitySettings.colorMode);
  const balloonSizeConfig = BALLOON_SIZE_CONFIG[accessibilitySettings.balloonSize];
  const accessibilitySpeedMultiplier = BALLOON_SPEED_CONFIG[accessibilitySettings.balloonSpeed];
  const [gameState, setGameState] = useState<'ready' | 'playing' | 'ended'>('ready');
  const [gameMode, setGameMode] = useState<GameMode>('classic');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [balloons, setBalloons] = useState<Balloon[]>([]);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong'; key: number } | null>(null);
  const [floatingScores, setFloatingScores] = useState<FloatingScore[]>([]);
  const [, setIsShaking] = useState(false);

  // Time Attack Mode states
  const [timeLeft, setTimeLeft] = useState(60);

  // Stage Mode states
  const [currentStage, setCurrentStage] = useState(1);
  const [stageQuestionCount, setStageQuestionCount] = useState(0);
  const QUESTIONS_PER_STAGE = 10;

  // Power-up states
  const [isFrozen, setIsFrozen] = useState(false);
  const [isDoubleScore, setIsDoubleScore] = useState(false);
  const [activePowerUp, setActivePowerUp] = useState<{ type: PowerUpType; key: number } | null>(null);

  // Item bar only: when the running freeze / double last started, so its time
  // bar restarts on a re-pop. Read off activePowerUp (re-keyed on every pop)
  // because activePowerUp is replaced or cleared before those effects end.
  const [timedStarts, setTimedStarts] = useState<Partial<Record<MathPopPowerUp, number>>>({});
  const poppedTimed =
    activePowerUp?.type === 'freeze' || activePowerUp?.type === 'double' ? activePowerUp : null;
  if (poppedTimed?.type && timedStarts[poppedTimed.type] !== poppedTimed.key) {
    const { type, key } = poppedTimed;
    setTimedStarts((prev) => ({ ...prev, [type]: key }));
  }

  // Dynamic difficulty states
  const [dynamicLevel, setDynamicLevel] = useState(0); // -2 to +2
  const [, setConsecutiveCorrect] = useState(0);
  const [, setConsecutiveWrong] = useState(0);
  const [speedModifier, setSpeedModifier] = useState(1); // Base speed multiplier

  const animationRef = useRef<number | null>(null);
  const freezeTimerRef = useRef<NodeJS.Timeout | null>(null);
  const doubleScoreTimerRef = useRef<NodeJS.Timeout | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(0);
  const containerRef = useRef<HTMLDivElement>(null);
  // Problem that has already been answered or missed — stops the miss handler
  // from firing for a problem the player already cleared.
  const resolvedProblemRef = useRef<Problem | null>(null);
  const gameAreaControls = useAnimation();

  // Keyboard controls support
  useEffect(() => {
    if (!accessibilitySettings.keyboardEnabled || gameState !== 'playing') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Number keys 1-6 to select balloons
      const key = e.key;
      const keyNum = parseInt(key, 10);

      // 1-9: a power-up balloon can push the count past 6, so cover every slot
      if (keyNum >= 1 && keyNum <= 9) {
        // Sort balloons by x position (left to right) and select by index
        const sortedBalloons = [...balloons].sort((a, b) => a.x - b.x);
        const targetBalloon = sortedBalloons[keyNum - 1];

        if (targetBalloon) {
          handleBalloonTap(targetBalloon);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [accessibilitySettings.keyboardEnabled, gameState, balloons]);

  // Particles from the balloon's circle center, in viewport pixels.
  // useGameEffects snaps colors to the §2.2 palette and skips under reduced motion.
  const balloonCenter = useCallback((x: number, y: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const pad = accessibilitySettings.enlargedTouchArea ? 16 : 0;
    const radius = balloonSizeConfig.width / 2;
    return { x: rect.left + x + pad + radius, y: rect.top + y + pad + radius };
  }, [accessibilitySettings.enlargedTouchArea, balloonSizeConfig.width]);

  const triggerConfetti = useCallback((x: number, y: number, color: string) => {
    const point = balloonCenter(x, y);
    if (point) burst(point.x, point.y, color);
  }, [balloonCenter, burst]);

  const triggerStarBurst = useCallback((x: number, y: number) => {
    const point = balloonCenter(x, y);
    if (point) starBurst(point.x, point.y);
  }, [balloonCenter, starBurst]);

  // Screen shake effect
  const triggerShake = useCallback(async () => {
    setIsShaking(true);
    await gameAreaControls.start({
      x: [0, -10, 10, -10, 10, 0],
      transition: { duration: 0.4 },
    });
    setIsShaking(false);
  }, [gameAreaControls]);

  // Add floating score
  const addFloatingScore = useCallback((value: number, x: number, y: number) => {
    const id = Date.now();
    setFloatingScores((prev) => [...prev, { id, value, x, y }]);
    setTimeout(() => {
      setFloatingScores((prev) => prev.filter((s) => s.id !== id));
    }, 800);
  }, []);

  // Get difficulty for stage mode (increases with stages)
  const getStageDifficulty = useCallback((): Difficulty => {
    if (gameMode !== 'stage') return difficulty;
    if (currentStage <= 2) return 'easy';
    if (currentStage <= 5) return 'medium';
    return 'hard';
  }, [gameMode, currentStage, difficulty]);

  // Check if current mode has lives
  const hasLivesMode = gameMode === 'classic' || gameMode === 'stage';

  // Measured play area. The container is not mounted yet on the very first
  // call (we are still on the ready screen), so fall back to the viewport.
  const getBalloonLayout = useCallback((): BalloonLayout => {
    const touchPadding = accessibilitySettings.enlargedTouchArea ? 16 : 0;
    const measured = containerRef.current?.clientWidth;
    const areaWidth =
      measured && measured > 0
        ? measured
        : typeof window !== 'undefined'
          ? window.innerWidth
          : 320;

    return {
      areaWidth,
      balloonWidth: balloonSizeConfig.width + touchPadding * 2,
      balloonHeight: balloonSizeConfig.height + touchPadding * 2,
    };
  }, [accessibilitySettings.enlargedTouchArea, balloonSizeConfig.width, balloonSizeConfig.height]);

  const nextProblem = useCallback(() => {
    const actualDifficulty = gameMode === 'stage' ? getStageDifficulty() : difficulty;
    const newProblem = generateProblem(actualDifficulty, dynamicLevel);
    setProblem(newProblem);
    // Apply both dynamic speed modifier and accessibility speed setting
    const combinedSpeedModifier = speedModifier * accessibilitySpeedMultiplier;
    setBalloons(
      generateBalloons(
        newProblem.answer,
        6,
        gameMode,
        hasLivesMode,
        combinedSpeedModifier,
        balloonColors,
        getBalloonLayout()
      )
    );
  }, [difficulty, gameMode, getStageDifficulty, hasLivesMode, dynamicLevel, speedModifier, accessibilitySpeedMultiplier, balloonColors, getBalloonLayout]);

  const startGame = () => {
    playSound('click');
    setGameState('playing');
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setCorrectCount(0);
    setWrongCount(0);
    setFloatingScores([]);
    startTimeRef.current = Date.now();

    // Reset power-up states
    setIsFrozen(false);
    setIsDoubleScore(false);
    setActivePowerUp(null);
    if (freezeTimerRef.current) clearTimeout(freezeTimerRef.current);
    if (doubleScoreTimerRef.current) clearTimeout(doubleScoreTimerRef.current);

    // Reset dynamic difficulty states
    setDynamicLevel(0);
    setConsecutiveCorrect(0);
    setConsecutiveWrong(0);
    setSpeedModifier(1);

    // Mode-specific initialization
    switch (gameMode) {
      case 'classic':
        setLives(3);
        break;
      case 'timeAttack':
        setTimeLeft(60);
        setLives(0); // No lives in time attack
        break;
      case 'endless':
        setLives(0); // No lives in endless
        break;
      case 'stage':
        setLives(3);
        setCurrentStage(1);
        setStageQuestionCount(0);
        break;
    }

    nextProblem();
  };

  // Time Attack timer
  useEffect(() => {
    if (gameState !== 'playing' || gameMode !== 'timeAttack') return;

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [gameState, gameMode]);

  // Time Attack game end
  useEffect(() => {
    if (gameMode === 'timeAttack' && timeLeft === 0 && gameState === 'playing') {
      endGame();
    }
  }, [timeLeft, gameMode, gameState]);

  const endGame = useCallback(() => {
    setGameState('ended');
    playSound('gameOver');
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    // Clear power-up timers
    if (freezeTimerRef.current) {
      clearTimeout(freezeTimerRef.current);
    }
    if (doubleScoreTimerRef.current) {
      clearTimeout(doubleScoreTimerRef.current);
    }

    const timeSpent = Math.floor((Date.now() - startTimeRef.current) / 1000);
    setResult({
      gameName: `숫자 팡팡 (${GAME_MODES[gameMode].label})`,
      score,
      maxCombo,
      correctCount,
      wrongCount,
      timeSpent,
      difficulty,
      gameMode,
    });

    router.push('/result');
  }, [score, maxCombo, correctCount, wrongCount, setResult, router, playSound, gameMode, difficulty]);

  // Activate power-up effect
  const activatePowerUp = useCallback((type: PowerUpType, x: number, y: number) => {
    if (!type) return;

    setActivePowerUp({ type, key: Date.now() });
    playSound('levelUp'); // Use levelUp sound for power-up

    // Trigger special confetti for power-up
    triggerConfetti(x, y, POWER_UPS[type].color);

    switch (type) {
      case 'freeze':
        // Freeze balloons for 3 seconds
        setIsFrozen(true);
        if (freezeTimerRef.current) clearTimeout(freezeTimerRef.current);
        freezeTimerRef.current = setTimeout(() => {
          setIsFrozen(false);
          setActivePowerUp(null);
        }, 3000);
        break;

      case 'bomb':
        // Remove all wrong answer balloons
        setBalloons((prev) => prev.filter((b) => b.value === problem?.answer || b.powerUp));
        setTimeout(() => setActivePowerUp(null), 1000);
        break;

      case 'heart':
        // Add 1 life (only in modes with lives)
        if (hasLivesMode) {
          setLives((prev) => Math.min(prev + 1, 5)); // Max 5 lives
        }
        setTimeout(() => setActivePowerUp(null), 1000);
        break;

      case 'double':
        // Double score for next 5 seconds
        setIsDoubleScore(true);
        if (doubleScoreTimerRef.current) clearTimeout(doubleScoreTimerRef.current);
        doubleScoreTimerRef.current = setTimeout(() => {
          setIsDoubleScore(false);
          setActivePowerUp(null);
        }, 5000);
        break;
    }
  }, [problem, hasLivesMode, playSound, triggerConfetti]);

  const handleBalloonTap = (balloon: Balloon) => {
    if (gameState !== 'playing' || !problem) return;

    // Pop sound for any balloon tap
    playSound('pop');

    // Handle power-up balloon
    if (balloon.powerUp) {
      setBalloons((prev) => prev.filter((b) => b.id !== balloon.id));
      activatePowerUp(balloon.powerUp, balloon.x, balloon.y);
      return;
    }

    if (balloon.value === problem.answer) {
      // Mark solved before removing the balloon so the miss handler stays quiet
      resolvedProblemRef.current = problem;
      setBalloons((prev) => prev.filter((b) => b.id !== balloon.id));

      const comboBonus = combo >= 3 ? 5 : 0;
      let earnedScore = 10 + comboBonus;

      // Stage mode bonus
      if (gameMode === 'stage') {
        earnedScore += currentStage * 2; // Bonus points per stage
      }

      // Double score power-up
      if (isDoubleScore) {
        earnedScore *= 2;
      }

      setScore((prev) => prev + earnedScore);
      setCombo((prev) => {
        const newCombo = prev + 1;
        setMaxCombo((max) => Math.max(max, newCombo));
        // Play combo sound for 3+ combos
        if (newCombo >= 3) {
          playSound('combo', { comboLevel: newCombo });
        }
        return newCombo;
      });
      setCorrectCount((prev) => prev + 1);
      setFeedback({ type: 'correct', key: Date.now() });

      // Dynamic difficulty: track consecutive correct
      setConsecutiveWrong(0);
      setConsecutiveCorrect((prev) => {
        const newCount = prev + 1;
        // Increase difficulty after 3 consecutive correct answers
        if (newCount >= 3) {
          setDynamicLevel((level) => Math.min(2, level + 1));
          setSpeedModifier((speed) => Math.min(1.5, speed + 0.1));
          return 0; // Reset counter
        }
        return newCount;
      });

      // Correct sound
      playSound('correct');

      // Visual effects
      triggerConfetti(balloon.x, balloon.y, balloon.color);
      triggerStarBurst(balloon.x, balloon.y);
      addFloatingScore(earnedScore, balloon.x, balloon.y);

      // Time Attack: Add bonus time
      if (gameMode === 'timeAttack') {
        setTimeLeft((prev) => Math.min(prev + 2, 99)); // +2 seconds, max 99
      }

      // Stage mode: Track progress
      if (gameMode === 'stage') {
        const newQuestionCount = stageQuestionCount + 1;
        if (newQuestionCount >= QUESTIONS_PER_STAGE) {
          // Stage cleared!
          playSound('levelUp');
          setCurrentStage((prev) => prev + 1);
          setStageQuestionCount(0);
          // Bonus points for clearing stage
          const stageBonus = currentStage * 50;
          setScore((prev) => prev + stageBonus);
        } else {
          setStageQuestionCount(newQuestionCount);
        }
      }

      setTimeout(() => nextProblem(), 500);
    } else {
      // Dynamic difficulty: track consecutive wrong
      setConsecutiveCorrect(0);
      setConsecutiveWrong((prev) => {
        const newCount = prev + 1;
        // Decrease difficulty after 2 consecutive wrong answers
        if (newCount >= 2) {
          setDynamicLevel((level) => Math.max(-2, level - 1));
          setSpeedModifier((speed) => Math.max(0.7, speed - 0.1));
          return 0; // Reset counter
        }
        return newCount;
      });

      // Wrong answer handling based on game mode
      switch (gameMode) {
        case 'classic':
        case 'stage':
          setLives((prev) => prev - 1);
          break;
        case 'timeAttack':
          // Time penalty: lose 3 seconds
          setTimeLeft((prev) => Math.max(prev - 3, 0));
          break;
        case 'endless':
          // Score penalty
          setScore((prev) => Math.max(prev - 5, 0));
          break;
      }

      setCombo(0);
      setWrongCount((prev) => prev + 1);
      setFeedback({ type: 'wrong', key: Date.now() });
      setBalloons((prev) => prev.filter((b) => b.id !== balloon.id));

      // Wrong sound
      playSound('wrong');

      // Shake effect
      triggerShake();
    }

    setTimeout(() => setFeedback(null), 500);
  };

  // Game over condition based on mode
  useEffect(() => {
    // Only classic and stage modes use lives
    if ((gameMode === 'classic' || gameMode === 'stage') && lives <= 0 && gameState === 'playing') {
      endGame();
    }
  }, [lives, gameState, endGame, gameMode]);

  useEffect(() => {
    if (gameState !== 'playing') return;

    const containerHeight = containerRef.current?.clientHeight || 500;

    const animate = () => {
      // Keep this updater pure — the escape penalty is handled by the effect
      // below, which reacts to the answer balloon leaving the play area.
      setBalloons((prev) => {
        // If frozen, don't move balloons (but still run animation frame)
        if (isFrozen) {
          return prev;
        }

        return prev
          .map((balloon) => ({ ...balloon, y: balloon.y + balloon.speed }))
          .filter((b) => b.y <= containerHeight);
      });

      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [gameState, isFrozen]);

  // Missed-answer penalty: fires once per problem, when the balloon carrying the
  // correct answer has floated off the bottom of the play area.
  useEffect(() => {
    if (gameState !== 'playing' || !problem) return;
    if (resolvedProblemRef.current === problem) return;
    if (balloons.some((b) => !b.powerUp && b.value === problem.answer)) return;

    resolvedProblemRef.current = problem;

    switch (gameMode) {
      case 'classic':
      case 'stage':
        setLives((l) => Math.max(0, l - 1));
        break;
      case 'timeAttack':
        setTimeLeft((prev) => Math.max(prev - 5, 0)); // Lose 5 seconds
        break;
      case 'endless':
        setScore((prev) => Math.max(prev - 10, 0)); // Lose 10 points
        break;
    }

    setCombo(0);
    triggerShake();
    nextProblem();
  }, [balloons, problem, gameState, gameMode, triggerShake, nextProblem]);

  if (gameState === 'ready') {
    return (
      <GameReadyScreen
        gameId={GAME_ID}
        description="문제의 정답이 적힌 풍선을 터뜨려요!"
        modes={getSupportedModes(GAME_ID)}
        mode={gameMode}
        onModeChange={setGameMode}
        // Stage mode raises the difficulty by itself, as before
        difficulty={gameMode === 'stage' ? undefined : difficulty}
        onDifficultyChange={setDifficulty}
        modeDescription={MODE_TEXT[gameMode].description}
        modeNote={MODE_TEXT[gameMode].note}
        onStart={startGame}
      />
    );
  }

  // Determine which props to pass to GameHeader based on game mode
  const getHeaderProps = () => {
    const baseProps = {
      title: '숫자 팡팡',
      score,
    };

    switch (gameMode) {
      case 'classic':
        return { ...baseProps, lives };
      case 'timeAttack':
        return { ...baseProps, timeLeft };
      case 'endless':
        return baseProps; // No lives or time
      case 'stage':
        return {
          ...baseProps,
          lives,
          stage: currentStage,
          stageProgress: { current: stageQuestionCount, total: QUESTIONS_PER_STAGE },
        };
      default:
        return baseProps;
    }
  };

  const questionLabel =
    gameMode === 'stage'
      ? `스테이지 ${currentStage} · ${DIFFICULTIES[getStageDifficulty()].label}`
      : `${GAME_MODES[gameMode].label} · ${DIFFICULTIES[difficulty].label}`;
  // Three-number problems ("12 + 15 + 9 = ?") drop to the smaller size
  const isLongProblem = (problem?.text.length ?? 0) > 11;

  const balloonEdged = accessibilitySettings.highContrast || accessibilitySettings.colorMode === 'highContrast';
  const touchPadding = accessibilitySettings.enlargedTouchArea ? 16 : 0;
  // Keyboard numbers run left to right
  const keyOrder = [...balloons].sort((a, b) => a.x - b.x).map((b) => b.id);

  const running: RunningPowerUp[] = [];
  if (isFrozen) {
    running.push({ id: 'freeze', label: POWER_UPS.freeze.label, startKey: timedStarts.freeze ?? 0, seconds: POWER_UPS.freeze.seconds });
  }
  if (isDoubleScore) {
    running.push({ id: 'double', label: POWER_UPS.double.label, startKey: timedStarts.double ?? 0, seconds: POWER_UPS.double.seconds });
  }
  if (activePowerUp?.type === 'bomb' || activePowerUp?.type === 'heart') {
    const { type, key } = activePowerUp;
    running.push({ id: type, label: POWER_UPS[type].label, startKey: key, seconds: POWER_UPS[type].seconds });
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="relative">
        <GameHeader {...getHeaderProps()} />
        {/* Endless has nothing on the header's right, so its quit button sits there */}
        {gameMode === 'endless' && (
          <div className="on-dark absolute right-4 top-3">
            <Button variant="danger" size="sm" onClick={() => endGame()}>
              종료
            </Button>
          </div>
        )}
      </div>

      {/* 108px tall — the height of the problem row it replaces — so in
          classic, time attack and endless the field below keeps the height it
          always had (2px less). Stage mode does not: its header is now a
          72px bar plus a 40px stage strip, where the old stage header wrapped
          to about 142px, so the stage field is 30px taller than before and a
          balloon takes roughly 5–9% longer to fall out. A deliberate choice:
          the old height came from the broken header, not from tuning. */}
      <QuestionBlock
        label={questionLabel}
        combo={combo}
        contentKey={problem?.text}
        size={isLongProblem ? 'md' : 'lg'}
        className="h-[108px] min-h-0!"
      >
        <div className="whitespace-nowrap tabular-nums">{problem?.text}</div>
      </QuestionBlock>

      {/* The field runs to the bottom of the screen as before: a balloon that
          falls past containerRef's height escapes, so the field's height is
          part of the game's timing. The item bar is laid over its bottom,
          under the balloons, which stay visible and tappable to the end. */}
      <GamePlayArea gameId={GAME_ID} flash={feedback?.type ?? null}>
        {/* Static flat shapes (mockup C-Play) and the freeze tint; still while the field shakes */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute bottom-[calc(84px+env(safe-area-inset-bottom))] left-0 h-[90px] w-[70px] bg-ink/15" />
          <div className="absolute -right-1 top-[86px] h-[68px] w-[68px] rounded-round bg-ink/15" />
          <AnimatePresence>
            {isFrozen && (
              <motion.div
                initial={reduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-block-sky/40"
              />
            )}
          </AnimatePresence>
        </div>

        <PowerUpBar running={running} className="absolute inset-x-0 bottom-0" />

        {/* isolate: balloons stay under the combo badge hanging from the question block */}
        <motion.div ref={containerRef} animate={gameAreaControls} className="relative isolate flex-1 overflow-hidden">
          <AnimatePresence>
            {balloons.map((balloon) => {
              const keyNumber = keyOrder.indexOf(balloon.id) + 1;
              return (
                <BalloonButton
                  key={balloon.id}
                  value={balloon.value}
                  x={balloon.x}
                  y={balloon.y}
                  color={balloon.color}
                  powerUp={balloon.powerUp}
                  label={balloon.powerUp ? `파워업: ${POWER_UPS[balloon.powerUp].label}` : `답: ${balloon.value}`}
                  diameter={balloonSizeConfig.width}
                  height={balloonSizeConfig.height}
                  touchPadding={touchPadding}
                  keyNumber={accessibilitySettings.keyboardEnabled && keyNumber <= 9 ? keyNumber : undefined}
                  edged={balloonEdged}
                  pulse={!reduceMotion}
                  onTap={() => handleBalloonTap(balloon)}
                />
              );
            })}
          </AnimatePresence>

          <AnimatePresence>
            {floatingScores.map((fs) => (
              <FloatingScoreDisplay key={fs.id} score={fs.value} x={fs.x} y={fs.y} />
            ))}
          </AnimatePresence>

          {/* Answer mark on top of the green / red flash, so it never rests on color alone */}
          <AnimatePresence>
            {feedback && (
              <motion.div
                key={feedback.key}
                aria-hidden="true"
                initial={reduceMotion ? false : { scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.6, opacity: 0 }}
                className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
              >
                <div className="flex h-20 w-20 items-center justify-center rounded-round bg-ink text-on-dark">
                  {feedback.type === 'correct' ? (
                    <CheckIcon size={44} strokeWidth={3} />
                  ) : (
                    <CloseIcon size={44} strokeWidth={3} />
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </GamePlayArea>
    </div>
  );
}
