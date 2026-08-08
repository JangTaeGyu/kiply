'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { GameHeader, Button } from '@/components/ui';
import { useGameStore } from '@/stores/gameStore';
import { useSound } from '@/hooks';

interface ColorButton {
  id: number;
  color: string;
  activeColor: string;
  name: string;
  symbol: string;
}

// Each pad carries a symbol as well as a colour so the pattern is still
// readable for a colour-blind child (red/green in particular).
const COLORS: ColorButton[] = [
  { id: 0, color: '#EF4444', activeColor: '#FCA5A5', name: '빨강', symbol: '▲' },
  { id: 1, color: '#3B82F6', activeColor: '#93C5FD', name: '파랑', symbol: '●' },
  { id: 2, color: '#EAB308', activeColor: '#FDE047', name: '노랑', symbol: '■' },
  { id: 3, color: '#22C55E', activeColor: '#86EFAC', name: '초록', symbol: '★' },
];

type GamePhase = 'ready' | 'showing' | 'input' | 'success' | 'fail' | 'ended';

export default function SequenceGame() {
  const router = useRouter();
  const { setResult } = useGameStore();
  const { playSound } = useSound();
  const [gameState, setGameState] = useState<'ready' | 'playing' | 'ended'>('ready');
  const [phase, setPhase] = useState<GamePhase>('ready');
  const [sequence, setSequence] = useState<number[]>([]);
  const [playerInput, setPlayerInput] = useState<number[]>([]);
  const [activeButton, setActiveButton] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(0);
  const [highestRound, setHighestRound] = useState(0);
  const [lives, setLives] = useState(3);
  const startTimeRef = useRef<number>(0);
  // Every timer the game schedules, so leaving the page (or the game ending)
  // cannot leave a half-played sequence flashing in the background.
  const timersRef = useRef<Set<NodeJS.Timeout>>(new Set());
  // Bumped whenever playback is cancelled; a running playback loop compares
  // against its own token and bails out instead of fighting the new one.
  const playbackTokenRef = useRef<number>(0);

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

  const addToSequence = useCallback(() => {
    const newColor = Math.floor(Math.random() * 4);
    setSequence((prev) => [...prev, newColor]);
  }, []);

  const showSequence = useCallback(async () => {
    // Cancel anything already playing so two loops can never interleave
    stopPlayback();
    const token = playbackTokenRef.current;
    const wait = (ms: number) => new Promise<void>((resolve) => schedule(resolve, ms));
    const cancelled = () => playbackTokenRef.current !== token;

    setPhase('showing');
    setPlayerInput([]);
    setActiveButton(null);

    for (let i = 0; i < sequence.length; i++) {
      await wait(i === 0 ? 500 : 600);
      if (cancelled()) return;
      setActiveButton(sequence[i]);
      // Each pad has its own pitch, so the pattern can also be memorised by ear
      playSound('note', { noteIndex: sequence[i] });

      await wait(400);
      if (cancelled()) return;
      setActiveButton(null);
    }

    await wait(300);
    if (cancelled()) return;
    setPhase('input');
  }, [sequence, schedule, stopPlayback, playSound]);

  // Leaving the page mid-sequence must not keep timers alive
  useEffect(() => stopPlayback, [stopPlayback]);

  const startGame = () => {
    playSound('click');
    setGameState('playing');
    setPhase('ready');
    setSequence([]);
    setPlayerInput([]);
    setScore(0);
    setRound(0);
    setHighestRound(0);
    setLives(3);
    startTimeRef.current = Date.now();
    stopPlayback();

    schedule(() => {
      const firstColor = Math.floor(Math.random() * 4);
      setSequence([firstColor]);
      setRound(1);
    }, 500);
  };

  const endGame = useCallback(() => {
    setGameState('ended');
    setPhase('ended');
    stopPlayback();
    playSound('gameOver');

    const timeSpent = Math.floor((Date.now() - startTimeRef.current) / 1000);
    setResult({
      gameName: '순서 맞추기',
      score,
      maxCombo: highestRound,
      correctCount: highestRound,
      wrongCount: 3 - lives,
      timeSpent,
    });

    router.push('/result');
  }, [score, highestRound, lives, setResult, router, stopPlayback, playSound]);

  useEffect(() => {
    if (sequence.length > 0 && gameState === 'playing' && phase !== 'showing') {
      showSequence();
    }
    // Deliberately keyed on the sequence length only — re-running on `phase`
    // would restart playback in the middle of the player's turn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sequence.length, gameState]);

  useEffect(() => {
    if (lives <= 0 && gameState === 'playing') {
      setPhase('fail');
      // Stop the pattern first, then hand off to the result screen
      stopPlayback();
      schedule(endGame, 1500);
    }
  }, [lives, gameState, endGame, schedule, stopPlayback]);

  const handleButtonClick = (colorId: number) => {
    if (phase !== 'input') return;

    setActiveButton(colorId);
    playSound('note', { noteIndex: colorId });
    schedule(() => setActiveButton(null), 200);

    const newInput = [...playerInput, colorId];
    setPlayerInput(newInput);

    const currentIndex = newInput.length - 1;

    if (sequence[currentIndex] !== colorId) {
      // Wrong!
      setPhase('fail');
      playSound('wrong');
      setLives((prev) => prev - 1);

      if (lives > 1) {
        schedule(() => {
          setPlayerInput([]);
          showSequence();
        }, 1000);
      }
      return;
    }

    if (newInput.length === sequence.length) {
      // Correct sequence!
      setPhase('success');
      playSound('correct');
      const roundScore = sequence.length * 10;
      setScore((prev) => prev + roundScore);
      setHighestRound((prev) => Math.max(prev, sequence.length));

      schedule(() => {
        setRound((prev) => prev + 1);
        addToSequence();
      }, 1000);
    }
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
              src="/images/games/sequence.svg"
              alt="순서 맞추기"
              width={96}
              height={96}
            />
          </motion.div>
          <h1 className="text-2xl text-ink">순서 맞추기</h1>
          <p className="text-ink-soft text-center">
            불빛이 켜진 순서를 기억하고 따라해요!
          </p>
        </div>

        <div className="w-full max-w-xs space-y-4">
          <div className="sticker p-4 text-sm text-ink-soft space-y-2">
            <p>1. 색깔 버튼이 순서대로 빛나요</p>
            <p>2. 같은 순서로 버튼을 눌러요</p>
            <p>3. 라운드마다 순서가 하나씩 늘어나요</p>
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
      <GameHeader title="순서 맞추기" score={score} lives={lives} />

      {/* Status */}
      <div className="bg-paper-raised border-b-2 border-line py-3 px-4 flex justify-center gap-6 text-sm">
        <div className="text-ink-soft">
          라운드: <span className="font-display tabular-nums text-ink">{round}</span>
        </div>
        <div className="text-ink-soft">
          패턴 길이: <span className="font-display tabular-nums text-ink">{sequence.length}</span>
        </div>
      </div>

      {/* Phase Message */}
      <div className="py-4 text-center">
        <motion.p
          key={phase}
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`text-lg font-display ${
            phase === 'showing'
              ? 'text-primary'
              : phase === 'input'
              ? 'text-secondary'
              : phase === 'success'
              ? 'text-success'
              : phase === 'fail'
              ? 'text-error'
              : 'text-ink'
          }`}
        >
          {phase === 'showing' && '잘 보세요! 👀'}
          {phase === 'input' && '따라 해보세요! 👆'}
          {phase === 'success' && '잘했어요! 🎉'}
          {phase === 'fail' && '다시 도전! 💪'}
        </motion.p>

        {/* Progress dots */}
        {phase === 'input' && (
          <div className="flex justify-center gap-2 mt-2">
            {sequence.map((_, index) => (
              <div
                key={index}
                className={`w-3 h-3 rounded-full transition-all ${
                  index < playerInput.length
                    ? 'bg-success scale-110'
                    : 'bg-line'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Color Buttons */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="grid grid-cols-2 gap-4 max-w-xs w-full">
          {COLORS.map((color) => (
            <button
              key={color.id}
              onClick={() => handleButtonClick(color.id)}
              disabled={phase !== 'input'}
              aria-label={color.name}
              className="aspect-square transition-all duration-150 touch-target flex items-center justify-center text-4xl text-white/80"
              style={{
                backgroundColor:
                  activeButton === color.id ? color.activeColor : color.color,
                border: '2px solid var(--ink)',
                borderRadius: 'var(--radius-card)',
                boxShadow:
                  activeButton === color.id
                    ? `0 1px 0 color-mix(in srgb, ${color.color} 55%, var(--ink))`
                    : `0 4px 0 color-mix(in srgb, ${color.color} 55%, var(--ink))`,
                transform:
                  activeButton === color.id ? 'translateY(3px)' : 'translateY(0)',
              }}
            >
              <span aria-hidden="true">{color.symbol}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
