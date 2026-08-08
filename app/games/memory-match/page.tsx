'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { GameHeader, Button } from '@/components/ui';
import { useGameStore } from '@/stores/gameStore';
import { useSound } from '@/hooks';

interface Card {
  id: number;
  emoji: string;
  isFlipped: boolean;
  isMatched: boolean;
}

type GridSize = '4x3' | '4x4' | '5x4';

const EMOJI_SETS = {
  animals: ['🐶', '🐱', '🐰', '🦊', '🐻', '🐼', '🐨', '🦁', '🐯', '🐸'],
  fruits: ['🍎', '🍊', '🍋', '🍇', '🍓', '🍑', '🍒', '🥝', '🍌', '🍉'],
  vehicles: ['🚗', '🚕', '🚙', '🚌', '🚎', '🏎️', '🚓', '🚑', '🚒', '✈️'],
};

const GRID_CONFIGS: Record<GridSize, { cols: number; rows: number; pairs: number }> = {
  '4x3': { cols: 4, rows: 3, pairs: 6 },
  '4x4': { cols: 4, rows: 4, pairs: 8 },
  '5x4': { cols: 5, rows: 4, pairs: 10 },
};

const shuffleArray = <T,>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

const generateCards = (gridSize: GridSize, theme: keyof typeof EMOJI_SETS): Card[] => {
  const { pairs } = GRID_CONFIGS[gridSize];
  const emojis = shuffleArray(EMOJI_SETS[theme]).slice(0, pairs);
  const cards: Card[] = [];

  emojis.forEach((emoji, index) => {
    cards.push(
      { id: index * 2, emoji, isFlipped: false, isMatched: false },
      { id: index * 2 + 1, emoji, isFlipped: false, isMatched: false }
    );
  });

  return shuffleArray(cards);
};

export default function MemoryMatchGame() {
  const router = useRouter();
  const { setResult } = useGameStore();
  const { playSound } = useSound();
  const [gameState, setGameState] = useState<'ready' | 'playing' | 'ended'>('ready');
  const [gridSize, setGridSize] = useState<GridSize>('4x3');
  const [theme, setTheme] = useState<keyof typeof EMOJI_SETS>('animals');
  const [cards, setCards] = useState<Card[]>([]);
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [matchedPairs, setMatchedPairs] = useState(0);
  const [isChecking, setIsChecking] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong'; key: number } | null>(null);
  const startTimeRef = useRef<number>(0);
  // Ids of the cards turned face up right now. A ref rather than state so a
  // click handler always sees the live value; rendering is driven by `cards`.
  const flippedCardsRef = useRef<number[]>([]);

  const { pairs } = GRID_CONFIGS[gridSize];

  const resetFlipped = useCallback(() => {
    flippedCardsRef.current = [];
  }, []);

  const startGame = () => {
    playSound('click');
    setGameState('playing');
    setCards(generateCards(gridSize, theme));
    resetFlipped();
    setScore(0);
    setMoves(0);
    setCombo(0);
    setMaxCombo(0);
    setMatchedPairs(0);
    startTimeRef.current = Date.now();
  };

  const endGame = useCallback(() => {
    setGameState('ended');
    const timeSpent = Math.floor((Date.now() - startTimeRef.current) / 1000);

    setResult({
      gameName: '짝꿍 찾기',
      score,
      maxCombo,
      correctCount: matchedPairs,
      wrongCount: moves - matchedPairs,
      timeSpent,
    });

    router.push('/result');
  }, [score, maxCombo, matchedPairs, moves, setResult, router]);

  useEffect(() => {
    if (gameState === 'playing' && matchedPairs === pairs) {
      // Every pair found — this game is always a clear, never a game over
      playSound('complete');
      setTimeout(endGame, 1000);
    }
  }, [matchedPairs, pairs, gameState, endGame, playSound]);

  const handleCardClick = (cardId: number) => {
    if (isChecking) return;

    const card = cards.find((c) => c.id === cardId);
    if (!card || card.isFlipped || card.isMatched) return;

    // `cards` comes from the last render, so two taps inside one batch both saw
    // an unflipped card: the same card could be paired with itself for a free
    // match, or a third card could be turned over. The ref is always live.
    if (flippedCardsRef.current.includes(cardId)) return;
    if (flippedCardsRef.current.length >= 2) return;

    setCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, isFlipped: true } : c))
    );

    const newFlipped = [...flippedCardsRef.current, cardId];
    flippedCardsRef.current = newFlipped;
    playSound('pop');

    if (newFlipped.length === 2) {
      setIsChecking(true);
      setMoves((prev) => prev + 1);

      const [firstId, secondId] = newFlipped;
      const firstCard = cards.find((c) => c.id === firstId);
      const secondCard = cards.find((c) => c.id === secondId);

      if (firstCard && secondCard && firstCard.emoji === secondCard.emoji) {
        const newCombo = combo + 1;
        setCombo(newCombo);
        setMaxCombo((max) => Math.max(max, newCombo));

        const comboBonus = newCombo >= 3 ? 5 : 0;
        setScore((prev) => prev + 10 + comboBonus);
        setMatchedPairs((prev) => prev + 1);
        setFeedback({ type: 'correct', key: Date.now() });
        playSound('correct');
        if (newCombo >= 3) {
          playSound('combo', { comboLevel: newCombo });
        }

        setCards((prev) =>
          prev.map((c) =>
            c.id === firstId || c.id === secondId ? { ...c, isMatched: true } : c
          )
        );

        setTimeout(() => {
          resetFlipped();
          setIsChecking(false);
          setFeedback(null);
        }, 500);
      } else {
        setCombo(0);
        setFeedback({ type: 'wrong', key: Date.now() });
        playSound('wrong');

        setTimeout(() => {
          setCards((prev) =>
            prev.map((c) =>
              c.id === firstId || c.id === secondId ? { ...c, isFlipped: false } : c
            )
          );
          resetFlipped();
          setIsChecking(false);
          setFeedback(null);
        }, 1000);
      }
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
              src="/images/games/memory-match.svg"
              alt="짝꿍 찾기"
              width={96}
              height={96}
            />
          </motion.div>
          <h1 className="text-2xl text-ink">짝꿍 찾기</h1>
          <p className="text-ink-soft text-center">
            같은 그림을 찾아서 짝을 맞춰봐요!
          </p>
        </div>

        <div className="w-full max-w-xs space-y-4">
          {/* Grid Size */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-ink-soft">카드 수</label>
            <div className="flex gap-2">
              {(Object.keys(GRID_CONFIGS) as GridSize[]).map((size) => (
                <button
                  key={size}
                  onClick={() => setGridSize(size)}
                  style={{ '--g': 'var(--game-memory-match)' } as React.CSSProperties}
                  className={`press-tile touch-target flex-1 py-2 px-3 text-sm font-medium
                    ${gridSize === size ? 'press-tile-selected text-ink' : 'text-ink-soft'}`}
                >
                  {size.replace('x', '×')}
                </button>
              ))}
            </div>
          </div>

          {/* Theme */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-ink-soft">테마</label>
            <div className="flex gap-2">
              {[
                { key: 'animals' as const, icon: '🐾', label: '동물' },
                { key: 'fruits' as const, icon: '🍎', label: '과일' },
                { key: 'vehicles' as const, icon: '🚗', label: '탈것' },
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => setTheme(t.key)}
                  style={{ '--g': 'var(--game-memory-match)' } as React.CSSProperties}
                  className={`press-tile touch-target flex-1 py-2 px-3 text-sm font-medium flex flex-col items-center gap-1
                    ${theme === t.key ? 'press-tile-selected text-ink' : 'text-ink-soft'}`}
                >
                  <span>{t.icon}</span>
                  <span className="text-xs">{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          <Button onClick={startGame} fullWidth size="lg">
            게임 시작
          </Button>
        </div>
      </div>
    );
  }

  const { cols, rows } = GRID_CONFIGS[gridSize];

  return (
    <div className="flex-1 flex flex-col">
      <GameHeader title="짝꿍 찾기" score={score} />

      {/* Stats */}
      <div className="bg-paper-raised border-b-2 border-line py-2 px-4 flex justify-center gap-6 text-sm">
        <div className="text-ink-soft">
          시도: <span className="font-display tabular-nums text-ink">{moves}</span>
        </div>
        <div className="text-ink-soft">
          찾은 짝: <span className="font-display tabular-nums text-success">{matchedPairs}/{pairs}</span>
        </div>
        {combo >= 2 && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="text-accent font-display"
          >
            🔥 {combo} 콤보!
          </motion.div>
        )}
      </div>

      {/* Game Grid */}
      <div className="flex-1 flex items-center justify-center p-4">
        <div
          className="grid gap-2"
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
            maxWidth: cols <= 4 ? '320px' : '380px',
            width: '100%',
            aspectRatio: `${cols}/${rows}`,
          }}
        >
          {cards.map((card) => (
            <motion.button
              key={card.id}
              whileTap={{ scale: card.isFlipped || card.isMatched ? 1 : 0.95 }}
              onClick={() => handleCardClick(card.id)}
              disabled={card.isFlipped || card.isMatched || isChecking}
              className="relative aspect-square touch-target"
            >
              <AnimatePresence mode="wait">
                {card.isFlipped || card.isMatched ? (
                  <motion.div
                    key="front"
                    initial={{ rotateY: 180 }}
                    animate={{ rotateY: 0 }}
                    exit={{ rotateY: 180 }}
                    transition={{ duration: 0.3 }}
                    className={`absolute inset-0 rounded-[var(--radius-btn)] flex items-center justify-center text-2xl sm:text-3xl
                      ${card.isMatched
                        ? 'bg-success/20 border-2 border-success shadow-[0_3px_0_var(--line)]'
                        : 'bg-white border-2 border-line shadow-[0_3px_0_var(--line)]'
                      }`}
                  >
                    {card.emoji}
                  </motion.div>
                ) : (
                  <motion.div
                    key="back"
                    initial={{ rotateY: -180 }}
                    animate={{ rotateY: 0 }}
                    exit={{ rotateY: -180 }}
                    transition={{ duration: 0.3 }}
                    className="absolute inset-0 rounded-[var(--radius-btn)] flex items-center justify-center text-white text-2xl font-display"
                    style={{
                      background: 'var(--game-memory-match)',
                      border: '2px solid var(--ink)',
                      boxShadow: '0 3px 0 color-mix(in srgb, var(--game-memory-match) 55%, var(--ink))',
                    }}
                  >
                    ?
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.button>
          ))}
        </div>
      </div>

      {/* Feedback */}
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
              {feedback.type === 'correct' ? '👍' : '🤔'}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
