'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { GameHeader, Button } from '@/components/ui';
import { useGameStore } from '@/stores/gameStore';
import { useGameFeedback, useSound } from '@/hooks';

type GameMode = 'normal' | 'reverse' | 'english';

interface ColorData {
  name: string;
  nameKo: string;
  hex: string;
}

const COLORS: ColorData[] = [
  { name: 'RED', nameKo: '빨간색', hex: '#FF6B6B' },
  { name: 'BLUE', nameKo: '파란색', hex: '#4ECDC4' },
  { name: 'YELLOW', nameKo: '노란색', hex: '#FFE66D' },
  { name: 'GREEN', nameKo: '초록색', hex: '#95E1A3' },
  { name: 'PURPLE', nameKo: '보라색', hex: '#A29BFE' },
  { name: 'ORANGE', nameKo: '주황색', hex: '#FFA502' },
];

interface ColorCircle {
  id: number;
  color: ColorData;
  x: number;
  y: number;
  size: number;
}

const GRID_COLS = 3;
const GRID_ROWS = 3;

const shuffle = <T,>(array: T[]): T[] => {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

const randomItem = <T,>(array: T[]): T => array[Math.floor(Math.random() * array.length)];

// Pick the colors for a round. Every round must be solvable: normal/english
// need at least one circle in the target color, reverse needs at least one that
// is NOT the target color.
const pickRoundColors = (target: ColorData, mode: GameMode, count: number): ColorData[] => {
  const others = COLORS.filter((c) => c.name !== target.name);
  const colors: ColorData[] = [];

  if (mode === 'reverse') {
    colors.push(randomItem(others));
    // Keep a couple of target-colored decoys so the instruction still matters
    colors.push(target, target);
  } else {
    colors.push(target);
  }

  while (colors.length < count) {
    colors.push(randomItem(COLORS));
  }

  return shuffle(colors).slice(0, count);
};

// Lay circles out on a shuffled 3x3 grid so they never cover each other.
const generateCircles = (
  target: ColorData,
  mode: GameMode,
  idBase: number,
  count: number = 6
): ColorCircle[] => {
  const cells = shuffle(Array.from({ length: GRID_COLS * GRID_ROWS }, (_, i) => i)).slice(0, count);
  const colors = pickRoundColors(target, mode, count);

  return cells.map((cell, index) => {
    const col = cell % GRID_COLS;
    const row = Math.floor(cell / GRID_COLS);

    return {
      id: idBase + index,
      color: colors[index],
      // Cell centre plus a small jitter that stays inside the cell
      x: ((col + 0.5) / GRID_COLS) * 100 + (Math.random() - 0.5) * 7,
      y: 10 + ((row + 0.5) / GRID_ROWS) * 80 + (Math.random() - 0.5) * 6,
      size: 56 + Math.random() * 12,
    };
  });
};

export default function ColorTouchGame() {
  const router = useRouter();
  const { setResult } = useGameStore();
  const { feedbackCorrect, feedbackWrong, feedbackGameStart, feedbackInstruction } = useGameFeedback();
  const { playSound } = useSound();
  const [gameState, setGameState] = useState<'ready' | 'playing' | 'ended'>('ready');
  const [mode, setMode] = useState<GameMode>('normal');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [targetColor, setTargetColor] = useState<ColorData | null>(null);
  const [circles, setCircles] = useState<ColorCircle[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong'; key: number } | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(0);
  const circleIdRef = useRef<number>(0);

  const getInstruction = useCallback(() => {
    if (!targetColor) return '';

    switch (mode) {
      case 'normal':
        return `${targetColor.nameKo}을 터치하세요!`;
      case 'reverse':
        return `${targetColor.nameKo} 말고 다른 색!`;
      case 'english':
        return `Touch ${targetColor.name}!`;
      default:
        return '';
    }
  }, [targetColor, mode]);

  const nextRound = useCallback(() => {
    const newTarget = COLORS[Math.floor(Math.random() * COLORS.length)];
    setTargetColor(newTarget);
    // Fresh ids every round so circles animate in instead of teleporting
    circleIdRef.current += 100;
    setCircles(generateCircles(newTarget, mode, circleIdRef.current));
  }, [mode]);

  const startGame = () => {
    setGameState('playing');
    setScore(0);
    setTimeLeft(30);
    setCombo(0);
    setMaxCombo(0);
    setCorrectCount(0);
    setWrongCount(0);
    startTimeRef.current = Date.now();
    playSound('click');
    feedbackGameStart();
    nextRound();
  };

  const endGame = useCallback(() => {
    setGameState('ended');
    playSound('gameOver');
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    const timeSpent = Math.floor((Date.now() - startTimeRef.current) / 1000);

    setResult({
      gameName: '색깔 터치',
      score,
      maxCombo,
      correctCount,
      wrongCount,
      timeSpent,
    });

    router.push('/result');
  }, [score, maxCombo, correctCount, wrongCount, setResult, router, playSound]);

  // Speak instruction when target color changes
  useEffect(() => {
    if (gameState === 'playing' && targetColor) {
      const instruction = mode === 'normal'
        ? `${targetColor.nameKo}을 터치하세요`
        : mode === 'reverse'
          ? `${targetColor.nameKo} 말고 다른 색`
          : `Touch ${targetColor.name}`;
      feedbackInstruction(instruction);
    }
  }, [targetColor, gameState, mode, feedbackInstruction]);

  // The countdown only depends on gameState. Depending on `endGame` here used to
  // tear down and restart the interval on every score change, so a fast player
  // could keep the clock from ever ticking down.
  useEffect(() => {
    if (gameState !== 'playing') return;

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [gameState]);

  useEffect(() => {
    if (gameState === 'playing' && timeLeft === 0) {
      endGame();
    }
  }, [timeLeft, gameState, endGame]);

  const handleCircleClick = (circle: ColorCircle) => {
    if (gameState !== 'playing' || !targetColor) return;

    let isCorrect: boolean;

    if (mode === 'reverse') {
      isCorrect = circle.color.name !== targetColor.name;
    } else {
      isCorrect = circle.color.name === targetColor.name;
    }

    if (isCorrect) {
      const comboBonus = combo >= 3 ? 5 : 0;
      setScore((prev) => prev + 10 + comboBonus);
      setCombo((prev) => {
        const newCombo = prev + 1;
        setMaxCombo((max) => Math.max(max, newCombo));
        if (newCombo >= 3) {
          playSound('combo', { comboLevel: newCombo });
        }
        return newCombo;
      });
      setCorrectCount((prev) => prev + 1);
      setFeedback({ type: 'correct', key: Date.now() });
      playSound('correct');
      feedbackCorrect();
      nextRound();
    } else {
      setCombo(0);
      setWrongCount((prev) => prev + 1);
      setFeedback({ type: 'wrong', key: Date.now() });
      playSound('wrong');
      feedbackWrong();
      setCircles((prev) => prev.filter((c) => c.id !== circle.id));
    }

    setTimeout(() => setFeedback(null), 300);
  };

  if (gameState === 'ready') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 gap-6">
        <div className="sticker p-6 w-full max-w-xs flex flex-col items-center gap-3">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
          >
            <Image
              src="/images/games/color-touch.svg"
              alt="색깔 터치"
              width={96}
              height={96}
            />
          </motion.div>
          <h1 className="text-2xl text-ink">색깔 터치</h1>
          <p className="text-ink-soft text-center">
            지시하는 색깔을 빠르게 터치해요!
          </p>
        </div>

        <div className="w-full max-w-xs space-y-4">
          {/* Mode Selection */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-ink-soft">게임 모드</label>
            <div className="flex gap-2">
              {[
                { key: 'normal' as const, icon: '🎯', label: '기본' },
                { key: 'reverse' as const, icon: '🔄', label: '반대' },
                { key: 'english' as const, icon: '🔤', label: '영어' },
              ].map((m) => (
                <button
                  key={m.key}
                  onClick={() => setMode(m.key)}
                  style={{ '--g': 'var(--game-color-touch)' } as React.CSSProperties}
                  className={`press-tile touch-target flex-1 py-2 px-3 text-sm font-medium flex flex-col items-center gap-1
                    ${mode === m.key ? 'press-tile-selected text-ink' : 'text-ink-soft'}`}
                >
                  <span>{m.icon}</span>
                  <span className="text-xs">{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Mode Description */}
          <div className="sticker p-3 text-sm text-center text-ink-soft">
            {mode === 'normal' && '지시한 색깔을 터치하세요'}
            {mode === 'reverse' && '지시한 색깔 외 다른 색을 터치하세요'}
            {mode === 'english' && '영어로 지시한 색깔을 터치하세요'}
          </div>

          <Button onClick={startGame} fullWidth size="lg">
            게임 시작
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col">
      <GameHeader title="색깔 터치" score={score} timeLeft={timeLeft} />

      {/* Instruction */}
      <motion.div
        key={targetColor?.name}
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-paper-raised border-b-2 border-line py-4 px-6 text-center"
      >
        {/* Only the beginner mode tints the prompt — in english mode the tint
            would give the answer away without the child reading the word. */}
        <div
          className="text-2xl font-display"
          style={{ color: mode === 'normal' ? targetColor?.hex : 'var(--ink)' }}
        >
          {getInstruction()}
        </div>
        {combo >= 3 && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="text-accent text-sm font-display mt-1"
          >
            🔥 {combo} 콤보!
          </motion.div>
        )}
      </motion.div>

      {/* Game Area */}
      <div
        className="flex-1 relative overflow-hidden"
        style={{ background: 'color-mix(in srgb, var(--game-color-touch) 12%, white)' }}
        role="application"
        aria-label="색깔 터치 게임 영역"
      >
        <AnimatePresence>
          {circles.map((circle) => (
            <motion.button
              key={circle.id}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => handleCircleClick(circle)}
              className="absolute rounded-full touch-target-lg"
              aria-label={`${circle.color.nameKo} 색깔`}
              style={{
                left: `${circle.x}%`,
                top: `${circle.y}%`,
                width: Math.max(circle.size, 64),
                height: Math.max(circle.size, 64),
                backgroundColor: circle.color.hex,
                border: '2px solid var(--ink)',
                boxShadow: `0 3px 0 color-mix(in srgb, ${circle.color.hex} 55%, var(--ink))`,
                transform: 'translate(-50%, -50%)',
              }}
            />
          ))}
        </AnimatePresence>

        {/* Feedback */}
        <AnimatePresence>
          {feedback && (
            <motion.div
              key={feedback.key}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
            >
              <div className={`text-6xl ${feedback.type === 'correct' ? 'text-success' : 'text-error'}`}>
                {feedback.type === 'correct' ? '⭕' : '❌'}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
