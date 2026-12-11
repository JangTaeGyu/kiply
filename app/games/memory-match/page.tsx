'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import { GameHeader, PowerUpTray, FloatingScores } from '@/components/ui';
import {
  GameReadyScreen,
  GamePlayArea,
  QuestionBlock,
  ReadyOptionGroup,
  type ReadyOption,
} from '@/components/game';
import { PowerUpId } from '@/types/powerup';
import { useGameSession, usePowerUps, useGameEffects, useSound } from '@/hooks';
import { MemoryCard } from './MemoryCard';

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

type Theme = keyof typeof EMOJI_SETS;

const CARD_COUNT_OPTIONS: ReadyOption<GridSize>[] = (Object.keys(GRID_CONFIGS) as GridSize[]).map(
  (size) => ({
    value: size,
    label: size.replace('x', '×'),
    caption: `${GRID_CONFIGS[size].pairs}쌍`,
  })
);

/** Each theme shows its first picture: content, not chrome */
const THEME_OPTIONS: ReadyOption<Theme>[] = [
  { value: 'animals', label: '동물' },
  { value: 'fruits', label: '과일' },
  { value: 'vehicles', label: '탈것' },
].map((theme) => ({
  value: theme.value as Theme,
  label: theme.label,
  icon: <div className="text-[28px] leading-none">{EMOJI_SETS[theme.value as Theme][0]}</div>,
}));

/** Board padding in px: the top clears the combo badge hanging off the question block */
const BOARD_PAD = { top: 28, bottom: 12, x: 12 };
/** Largest card side, so a 4×3 board does not fill a desktop column */
const MAX_CARD = 104;

/** Short screens (320×568): a tighter question block leaves room for 4 rows */
const COMPACT_QUESTION = '[@media(max-height:700px)]:min-h-24 [@media(max-height:700px)]:py-2';

const shuffleArray = <T,>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

const generateCards = (gridSize: GridSize, theme: Theme): Card[] => {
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
  const { playSound } = useSound();
  const effects = useGameEffects();

  const [baseGridSize, setBaseGridSize] = useState<GridSize>('4x3');
  const [gridSize, setGridSize] = useState<GridSize>('4x3');
  const [theme, setTheme] = useState<Theme>('animals');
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
        effects.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, '#3DD47A');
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
      <GameReadyScreen
        gameId={GAME_ID}
        description="같은 그림을 찾아서 짝을 맞춰봐요!"
        modes={session.supportedModes}
        mode={session.mode}
        onModeChange={session.setMode}
        modeDescription={
          session.isStageMode ? '판을 하나 깰 때마다 카드가 늘어나요 · 클리어하면 +20초' : undefined
        }
        onStart={startGame}
      >
        {/* Stage mode picks the board size itself as stages climb */}
        {!session.isStageMode && (
          <ReadyOptionGroup
            title="카드 수"
            options={CARD_COUNT_OPTIONS}
            value={baseGridSize}
            onChange={setBaseGridSize}
          />
        )}
        <ReadyOptionGroup title="테마" options={THEME_OPTIONS} value={theme} onChange={setTheme} />
      </GameReadyScreen>
    );
  }

  const { cols, rows } = GRID_CONFIGS[gridSize];

  // Card side: the largest square that fits the board in both directions.
  // The board is an absolutely placed size container: the play area's own
  // height comes from flexing and is not definite, so units measured against
  // it would read 0. Container units count the content box (padding excluded).
  const gap = 'clamp(6px, 2cqw, 10px)';
  const cardSide =
    `min((100cqw - ${cols - 1} * ${gap}) / ${cols}, ` +
    `(100cqh - ${rows - 1} * ${gap}) / ${rows}, ${MAX_CARD}px)`;

  return (
    <div className="flex flex-1 flex-col">
      <GameHeader {...session.headerProps} />

      <QuestionBlock
        size="md"
        combo={session.combo}
        comboThreshold={2}
        className={COMPACT_QUESTION}
        footer={
          <p className="text-sm font-extrabold tabular-nums">
            찾은 짝 <strong className="font-display text-[1.15em]">{matchedPairs}/{pairs}</strong>
            {' · '}
            시도 <strong className="font-display text-[1.15em]">{moves}</strong>
          </p>
        }
      >
        짝을 찾아요
      </QuestionBlock>

      <GamePlayArea gameId={GAME_ID} flash={feedback?.type ?? null}>
        <motion.div
          animate={effects.shakeControls}
          className="absolute inset-0 flex items-center justify-center [container-type:size]"
          style={{ padding: `${BOARD_PAD.top}px ${BOARD_PAD.x}px ${BOARD_PAD.bottom}px` }}
        >
          <div
            key={boardKeyRef.current}
            className="grid"
            style={{
              gap,
              gridTemplateColumns: `repeat(${cols}, ${cardSide})`,
              gridTemplateRows: `repeat(${rows}, ${cardSide})`,
            }}
          >
            {cards.map((card) => (
              <MemoryCard
                key={card.id}
                emoji={card.emoji}
                faceUp={card.isFlipped || card.isMatched || previewIds.includes(card.id)}
                matched={card.isMatched}
                missed={feedback?.type === 'wrong' && card.isFlipped && !card.isMatched}
                disabled={card.isFlipped || card.isMatched || isChecking}
                reducedMotion={effects.reducedMotion}
                onFlip={(element) => handleCardClick(card.id, element)}
              />
            ))}
          </div>
        </motion.div>

        <div className="sr-only" aria-live="polite">
          {feedback ? (feedback.type === 'correct' ? '짝을 찾았어요!' : '짝이 아니에요') : ''}
        </div>
      </GamePlayArea>

      <PowerUpTray held={powerUps.held} active={powerUps.active} onActivate={powerUps.activate} />

      <FloatingScores scores={effects.floatingScores} />
    </div>
  );
}
