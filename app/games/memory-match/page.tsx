'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';
import {
  GameHeader,
  Button,
  ModeSelector,
  ComboBadge,
  PowerUpTray,
  FloatingScores,
} from '@/components/ui';
import { GAME_MODES } from '@/types/game';
import { describeMode } from '@/types/gameMode';
import { PowerUpId } from '@/types/powerup';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useGameSession, usePowerUps, useGameEffects, useSound } from '@/hooks';

const GAME_ID = 'memory-match';
const GAME_NAME = '짝꿍 찾기';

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

/** Boards grow as the child clears stages or builds a streak. */
const GRID_LADDER: GridSize[] = ['4x3', '4x4', '5x4'];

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
  const { settings: a11y } = useAccessibilityStore();
  const { playSound } = useSound();
  const effects = useGameEffects();

  const [baseGridSize, setBaseGridSize] = useState<GridSize>('4x3');
  const [gridSize, setGridSize] = useState<GridSize>('4x3');
  const [theme, setTheme] = useState<keyof typeof EMOJI_SETS>('animals');
  const [cards, setCards] = useState<Card[]>([]);
  const [moves, setMoves] = useState(0);
  const [matchedPairs, setMatchedPairs] = useState(0);
  const [isChecking, setIsChecking] = useState(false);
  const [previewIds, setPreviewIds] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong'; key: number } | null>(null);

  // Ids of the cards face up right now. A ref rather than state so a click
  // handler always sees the live value; rendering is driven by `cards`.
  const flippedCardsRef = useRef<number[]>([]);
  const previewTimerRef = useRef<NodeJS.Timeout | null>(null);
  const boardKeyRef = useRef(0);

  const session = useGameSession({ gameId: GAME_ID, gameName: GAME_NAME });
  const { pairs } = GRID_CONFIGS[gridSize];

  // `session` is a fresh object every render, so effects must depend on its
  // primitive fields and reach the actions through this ref. Depending on the
  // object itself made the board-cleared timeout restart on every clock tick,
  // and it never fired.
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const resetFlipped = useCallback(() => {
    flippedCardsRef.current = [];
  }, []);

  /** Build a fresh board and tell the session how long this stage is. */
  const dealBoard = useCallback((size: GridSize) => {
    boardKeyRef.current += 1;
    setGridSize(size);
    setCards(generateCards(size, theme));
    setMatchedPairs(0);
    setPreviewIds([]);
    resetFlipped();
    setIsChecking(false);
    sessionRef.current.setStageTarget(GRID_CONFIGS[size].pairs);
  }, [theme, resetFlipped]);

  /** Board size for the next deal: stage mode climbs the ladder, time attack
   *  grows with the dynamic difficulty, classic stays where the child set it. */
  const nextGridSize = useCallback((): GridSize => {
    if (session.isStageMode) {
      return GRID_LADDER[Math.min(session.stage - 1, GRID_LADDER.length - 1)];
    }
    if (session.mode === 'timeAttack') {
      const base = GRID_LADDER.indexOf(baseGridSize);
      const step = Math.max(0, session.dynamicLevel);
      return GRID_LADDER[Math.min(base + step, GRID_LADDER.length - 1)];
    }
    return baseGridSize;
  }, [session.isStageMode, session.stage, session.mode, session.dynamicLevel, baseGridSize]);

  // Deal the opening board once the session flips to playing
  useEffect(() => {
    if (session.state !== 'playing' || cards.length > 0) return;
    dealBoard(session.isStageMode ? GRID_LADDER[0] : baseGridSize);
  }, [session.state, session.isStageMode, cards.length, baseGridSize, dealBoard]);

  useEffect(() => {
    if (session.state === 'ready') setCards([]);
  }, [session.state]);

  const revealFor = useCallback((ids: number[], ms: number) => {
    setPreviewIds(ids);
    if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
    previewTimerRef.current = setTimeout(() => setPreviewIds([]), ms);
  }, []);

  const powerUps = usePowerUps({
    gameId: GAME_ID,
    combo: session.combo,
    onActivate: (id: PowerUpId) => {
      const hidden = cards.filter((c) => !c.isMatched && !c.isFlipped);

      if (id === 'peek') {
        revealFor(hidden.map((c) => c.id), 2000);
        return;
      }

      if (id === 'hint') {
        // Show one genuine pair instead of the whole board
        const partner = hidden.find(
          (card, index) => hidden.findIndex((c) => c.emoji === card.emoji) !== index
        );
        if (!partner) return;
        revealFor(hidden.filter((c) => c.emoji === partner.emoji).map((c) => c.id), 2500);
      }
    },
  });

  useEffect(() => () => {
    if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
  }, []);

  const startGame = () => {
    powerUps.reset();
    setMoves(0);
    session.start();
  };

  // Board cleared: classic ends the run, the timed modes deal a new one.
  const nextGridSizeRef = useRef(nextGridSize);
  nextGridSizeRef.current = nextGridSize;

  useEffect(() => {
    if (session.state !== 'playing' || cards.length === 0) return;
    if (matchedPairs < pairs) return;

    effects.celebrate();
    playSound('complete');

    const timer = setTimeout(() => {
      const current = sessionRef.current;
      if (current.mode === 'classic') {
        current.finish();
      } else {
        if (current.isStageMode) current.addTime(20);
        dealBoard(nextGridSizeRef.current());
      }
    }, 1100);

    return () => clearTimeout(timer);
  }, [matchedPairs, pairs, session.state, cards.length, effects.celebrate, playSound, dealBoard]);

  const handleCardClick = (cardId: number, element?: Element | null) => {
    if (session.state !== 'playing' || isChecking) return;

    const card = cards.find((c) => c.id === cardId);
    if (!card || card.isFlipped || card.isMatched) return;

    // `cards` comes from the last render, so two taps inside one batch both saw
    // an unflipped card: the same card could be paired with itself for a free
    // match, or a third card could be turned over. The ref is always live.
    if (flippedCardsRef.current.includes(cardId)) return;
    if (flippedCardsRef.current.length >= 2) return;

    setCards((prev) => prev.map((c) => (c.id === cardId ? { ...c, isFlipped: true } : c)));
    playSound('pop');

    const newFlipped = [...flippedCardsRef.current, cardId];
    flippedCardsRef.current = newFlipped;
    if (newFlipped.length < 2) return;

    setIsChecking(true);
    setMoves((prev) => prev + 1);

    const [firstId, secondId] = newFlipped;
    const firstCard = cards.find((c) => c.id === firstId);
    const secondCard = cards.find((c) => c.id === secondId);

    if (firstCard && secondCard && firstCard.emoji === secondCard.emoji) {
      const earned = session.registerCorrect();
      setMatchedPairs((prev) => prev + 1);
      setFeedback({ type: 'correct', key: Date.now() });
      setCards((prev) =>
        prev.map((c) =>
          c.id === firstId || c.id === secondId ? { ...c, isMatched: true } : c
        )
      );

      if (element) {
        const rect = element.getBoundingClientRect();
        effects.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, '#A78BFA');
        effects.addFloatingScore(earned, rect.left + rect.width / 2 - 12, rect.top);
      }

      setTimeout(() => {
        resetFlipped();
        setIsChecking(false);
        setFeedback(null);
      }, 500);
    } else {
      session.registerWrong();
      setFeedback({ type: 'wrong', key: Date.now() });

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
  };

  if (session.state === 'ready') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 gap-4 overflow-auto">
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}>
          <Image src="/images/games/memory-match.svg" alt={GAME_NAME} width={80} height={80} />
        </motion.div>
        <h1 className="text-2xl text-ink">{GAME_NAME}</h1>
        <p className="text-ink-soft text-center text-sm">같은 그림을 찾아서 짝을 맞춰봐요!</p>

        <div className="w-full max-w-xs sticker p-6 space-y-4">
          <div>
            <h3 className="text-sm text-ink-soft mb-2 px-1">게임 모드</h3>
            <ModeSelector
              selected={session.mode}
              onSelect={session.setMode}
              modes={session.supportedModes}
            />
          </div>

          {/* Stage mode picks the board size itself as stages climb */}
          {!session.isStageMode && (
            <div className="space-y-2">
              <h3 className="text-sm text-ink-soft px-1">카드 수</h3>
              <div className="flex gap-2">
                {(Object.keys(GRID_CONFIGS) as GridSize[]).map((size) => (
                  <button
                    key={size}
                    onClick={() => setBaseGridSize(size)}
                    style={{ '--g': 'var(--game-memory-match)' } as React.CSSProperties}
                    className={`press-tile touch-target flex-1 py-2 px-3 text-sm font-medium
                      ${baseGridSize === size ? 'press-tile-selected text-ink' : 'text-ink-soft'}`}
                  >
                    {size.replace('x', '×')}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <h3 className="text-sm text-ink-soft px-1">테마</h3>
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
                  <span aria-hidden="true">{t.icon}</span>
                  <span className="text-xs">{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          <motion.div
            key={session.mode}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-[var(--radius-btn)] border-2 border-line p-3 text-sm"
            style={{ background: 'color-mix(in srgb, var(--game-memory-match) 12%, white)' }}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-lg" aria-hidden="true">{GAME_MODES[session.mode].icon}</span>
              <span className="font-display text-ink">{GAME_MODES[session.mode].label}</span>
            </div>
            <p className="text-ink-soft text-xs">
              {session.isStageMode
                ? '판을 하나 깰 때마다 카드가 늘어나요 · 클리어하면 +20초'
                : describeMode(GAME_ID, session.mode)}
            </p>
          </motion.div>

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
      <GameHeader {...session.headerProps} />

      {/* Stats */}
      <div className="bg-paper-raised border-b-2 border-line py-2 px-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-sm">
        <div className="text-ink-soft">
          시도: <span className="font-display tabular-nums text-ink">{moves}</span>
        </div>
        <div className="text-ink-soft">
          찾은 짝: <span className="font-display tabular-nums text-success">{matchedPairs}/{pairs}</span>
        </div>
        <ComboBadge combo={session.combo} threshold={2} />
      </div>

      <PowerUpTray held={powerUps.held} active={powerUps.active} onActivate={powerUps.activate} />

      {/* Board */}
      <motion.div animate={effects.shakeControls} className="flex-1 flex items-center justify-center p-4">
        <div
          key={boardKeyRef.current}
          className="grid gap-2"
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
            maxWidth: cols <= 4 ? '320px' : '380px',
            width: '100%',
            aspectRatio: `${cols}/${rows}`,
          }}
        >
          {cards.map((card) => {
            const faceUp = card.isFlipped || card.isMatched || previewIds.includes(card.id);

            return (
              <motion.button
                key={card.id}
                whileTap={{ scale: faceUp ? 1 : 0.95 }}
                onClick={(event) => handleCardClick(card.id, event.currentTarget)}
                disabled={card.isFlipped || card.isMatched || isChecking}
                className="relative aspect-square touch-target"
                aria-label={faceUp ? `${card.emoji} 카드` : '뒤집힌 카드'}
              >
                <AnimatePresence mode="wait">
                  {faceUp ? (
                    <motion.div
                      key="front"
                      initial={effects.reducedMotion ? false : { rotateY: 180 }}
                      animate={{ rotateY: 0 }}
                      exit={effects.reducedMotion ? { opacity: 0 } : { rotateY: 180 }}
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
                      initial={effects.reducedMotion ? false : { rotateY: -180 }}
                      animate={{ rotateY: 0 }}
                      exit={effects.reducedMotion ? { opacity: 0 } : { rotateY: -180 }}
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
            );
          })}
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
              {feedback.type === 'correct' ? '👍' : '🤔'}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
