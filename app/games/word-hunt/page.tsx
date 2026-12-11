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
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useGameSession, usePowerUps, useGameEffects, useSound } from '@/hooks';

const GAME_ID = 'word-hunt';
const GAME_NAME = '단어 퍼즐';

interface WordData {
  word: string;
  hint: string;
  image: string;
}

const WORDS: Record<Difficulty, WordData[]> = {
  easy: [
    { word: '사과', hint: '빨간 과일', image: '🍎' },
    { word: '바나나', hint: '노란 과일', image: '🍌' },
    { word: '포도', hint: '보라색 과일', image: '🍇' },
    { word: '수박', hint: '여름 과일', image: '🍉' },
    { word: '딸기', hint: '빨간 작은 과일', image: '🍓' },
    { word: '고양이', hint: '야옹 울어요', image: '🐱' },
    { word: '강아지', hint: '멍멍 울어요', image: '🐶' },
    { word: '토끼', hint: '귀가 길어요', image: '🐰' },
    { word: '사자', hint: '동물의 왕', image: '🦁' },
    { word: '코끼리', hint: '코가 길어요', image: '🐘' },
  ],
  medium: [
    { word: '햄버거', hint: '패스트푸드', image: '🍔' },
    { word: '아이스크림', hint: '차가운 간식', image: '🍦' },
    { word: '비행기', hint: '하늘을 날아요', image: '✈️' },
    { word: '자동차', hint: '도로를 달려요', image: '🚗' },
    { word: '해바라기', hint: '해를 따라가요', image: '🌻' },
    { word: '무지개', hint: '비 온 뒤 나타나요', image: '🌈' },
    { word: '컴퓨터', hint: '일할 때 써요', image: '💻' },
    { word: '크리스마스', hint: '12월 25일', image: '🎄' },
  ],
  hard: [
    { word: 'APPLE', hint: '사과', image: '🍎' },
    { word: 'BANANA', hint: '바나나', image: '🍌' },
    { word: 'CAT', hint: '고양이', image: '🐱' },
    { word: 'DOG', hint: '강아지', image: '🐶' },
    { word: 'ELEPHANT', hint: '코끼리', image: '🐘' },
    { word: 'FLOWER', hint: '꽃', image: '🌸' },
    { word: 'RAINBOW', hint: '무지개', image: '🌈' },
    { word: 'STAR', hint: '별', image: '⭐' },
  ],
};

const shuffleArray = <T,>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

// Decoy pools, one per script. Keying the pool off word length instead meant any
// Korean word longer than three characters got A/B/C/X/Y/Z decoys mixed in.
const KOREAN_DECOYS = ['가', '누', '리', '무', '보', '소', '자', '초', '터', '피', '하', '주'];
const ENGLISH_DECOYS = ['B', 'C', 'D', 'F', 'G', 'K', 'M', 'P', 'R', 'T', 'V', 'Z'];

const isKorean = (text: string): boolean => /[가-힣]/.test(text);

/** `extraDecoys` comes from the dynamic difficulty, so a child on a streak gets
 *  a busier tile rack without the words themselves getting harder. */
const generateLetters = (word: string, extraDecoys = 0): { letter: string; id: number }[] => {
  const letters = word.split('').map((letter, index) => ({ letter, id: index }));

  const decoyCount = Math.min(5, Math.max(1, Math.floor(word.length / 2)) + extraDecoys);
  const wordLetters = new Set(word.split(''));
  const pool = shuffleArray(
    (isKorean(word) ? KOREAN_DECOYS : ENGLISH_DECOYS).filter((d) => !wordLetters.has(d))
  );

  pool.slice(0, decoyCount).forEach((letter, i) => {
    letters.push({ letter, id: word.length + i });
  });

  return shuffleArray(letters);
};

export default function WordHuntGame() {
  const { settings: a11y } = useAccessibilityStore();
  const { playSound } = useSound();
  const effects = useGameEffects();

  const [currentWord, setCurrentWord] = useState<WordData | null>(null);
  const [letters, setLetters] = useState<{ letter: string; id: number; used: boolean }[]>([]);
  const [selectedLetters, setSelectedLetters] = useState<{ letter: string; id: number }[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong'; key: number } | null>(null);
  const [freeHintUsed, setFreeHintUsed] = useState(false);

  // Shuffled queue instead of a "used words" Set — the Set was read from a stale
  // closure and never received round one's word, so words repeated in a game.
  const wordQueueRef = useRef<WordData[]>([]);
  const isResolvingRef = useRef(false);
  const advanceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const answerSlotsRef = useRef<HTMLDivElement>(null);

  const session = useGameSession({ gameId: GAME_ID, gameName: GAME_NAME });
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const tileSize = a11y.enlargedTouchArea ? 'w-14 h-14 text-2xl' : 'w-12 h-12 text-xl';

  const takeNextWord = useCallback((difficulty: Difficulty): WordData => {
    if (wordQueueRef.current.length === 0) {
      wordQueueRef.current = shuffleArray(WORDS[difficulty]);
    }
    return wordQueueRef.current.shift() as WordData;
  }, []);

  const nextRound = useCallback(() => {
    const current = sessionRef.current;
    // Stage mode climbs from Korean pictures to English spelling
    const difficulty: Difficulty = current.isStageMode
      ? current.stage <= 2 ? 'easy' : current.stage <= 4 ? 'medium' : 'hard'
      : current.difficulty;

    const word = takeNextWord(difficulty);
    setCurrentWord(word);
    setLetters(
      generateLetters(word.word, Math.max(0, current.dynamicLevel)).map((l) => ({ ...l, used: false }))
    );
    setSelectedLetters([]);
    setFreeHintUsed(false);
    isResolvingRef.current = false;
  }, [takeNextWord]);

  /**
   * Place one letter and judge the answer. Taps and hints both come through
   * here, so a hint that fills the last slot resolves the round like a tap
   * would instead of leaving a full answer row nothing ever checks.
   *
   * A hint-completed word earns the same points as a tapped one: a hint only
   * ever fills one letter, the tap path already paid full points when a hint
   * filled an earlier slot, and hints are scarce (one free per word, the rest
   * earned with a combo), so docking points would just punish asking for help.
   */
  const placeLetter = (letter: { letter: string; id: number }, element?: Element | null) => {
    if (!currentWord) return;

    const newSelected = [...selectedLetters, letter];
    setSelectedLetters(newSelected);
    setLetters((prev) => prev.map((l) => (l.id === letter.id ? { ...l, used: true } : l)));
    playSound('pop');

    const currentInput = newSelected.map((l) => l.letter).join('');

    if (currentInput === currentWord.word) {
      isResolvingRef.current = true;
      const earned = session.registerCorrect({ points: 10 + currentWord.word.length * 2 });
      setFeedback({ type: 'correct', key: Date.now() });

      if (element) {
        const rect = element.getBoundingClientRect();
        effects.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, '#4ADE80');
        effects.addFloatingScore(earned, rect.left + rect.width / 2 - 12, rect.top);
      }

      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = setTimeout(() => {
        setFeedback(null);
        nextRound();
      }, 1000);
      return;
    }

    if (!currentWord.word.startsWith(currentInput)) {
      // Wrong letter — the prefix can never grow into the word, so reset. This is
      // the only failure path (a full-length input that still matches every
      // prefix is by definition the word itself), which is why the wrong-answer
      // counter has to live here. A hint always adds the right letter, so only
      // a tap can land here.
      isResolvingRef.current = true;
      session.registerWrong();
      setFeedback({ type: 'wrong', key: Date.now() });
      effects.shake();

      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = setTimeout(() => {
        setFeedback(null);
        setLetters((prev) => prev.map((l) => ({ ...l, used: false })));
        setSelectedLetters([]);
        isResolvingRef.current = false;
      }, 500);
    }
  };

  /** Fill in the next letter of the word for the child. */
  const solveOneLetter = () => {
    if (session.state !== 'playing' || !currentWord || isResolvingRef.current) return false;

    const nextIndex = selectedLetters.length;
    if (nextIndex >= currentWord.word.length) return false;

    const target = currentWord.word[nextIndex];
    const tile = letters.find((l) => l.letter === target && !l.used);
    if (!tile) return false;

    // No tile was tapped, so a finishing burst comes out of the answer row
    placeLetter({ letter: tile.letter, id: tile.id }, answerSlotsRef.current);
    return true;
  };

  const powerUps = usePowerUps({
    gameId: GAME_ID,
    combo: session.combo,
    onActivate: (id: PowerUpId) => {
      if (id === 'hint') solveOneLetter();
      // A word the child cannot read should not end the run
      if (id === 'skip') {
        // Cancel the pending advance/reset of the round being left, or it
        // fires into the new word (skipping it, or wiping its first letters)
        if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
        setFeedback(null);
        nextRound();
      }
    },
  });

  const startGame = () => {
    powerUps.reset();
    wordQueueRef.current = [];
    session.start();
  };

  useEffect(() => {
    if (session.state === 'playing' && !currentWord) nextRound();
  }, [session.state, currentWord, nextRound]);

  useEffect(() => {
    if (session.state === 'ready') setCurrentWord(null);
  }, [session.state]);

  useEffect(() => () => {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
  }, []);

  const handleLetterClick = (
    letter: { letter: string; id: number },
    element?: Element | null
  ) => {
    if (session.state !== 'playing' || !currentWord || isResolvingRef.current) return;
    placeLetter(letter, element);
  };

  const handleUndo = () => {
    if (selectedLetters.length === 0 || isResolvingRef.current) return;

    const last = selectedLetters[selectedLetters.length - 1];
    setSelectedLetters((prev) => prev.slice(0, -1));
    setLetters((prev) => prev.map((l) => (l.id === last.id ? { ...l, used: false } : l)));
  };

  /** One free hint per word, so a stuck child is never blocked on having a
   *  combo going. Power-up hints stack on top of it. */
  const handleFreeHint = () => {
    if (freeHintUsed) return;
    if (solveOneLetter()) setFreeHintUsed(true);
  };

  if (session.state === 'ready') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 gap-4 overflow-auto">
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}>
          <Image src="/images/games/word-hunt.svg" alt={GAME_NAME} width={80} height={80} />
        </motion.div>
        <h1 className="text-2xl text-ink">{GAME_NAME}</h1>
        <p className="text-ink-soft text-center text-sm">흩어진 글자를 모아 단어를 완성해요!</p>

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
                color="var(--game-word-hunt)"
              />
            </div>
          )}

          <motion.div
            key={session.mode}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-[var(--radius-btn)] border-2 border-line p-3 text-sm"
            style={{ background: 'color-mix(in srgb, var(--game-word-hunt) 12%, white)' }}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-lg" aria-hidden="true">{GAME_MODES[session.mode].icon}</span>
              <span className="font-display text-ink">{GAME_MODES[session.mode].label}</span>
            </div>
            <p className="text-ink-soft text-xs">{describeMode(GAME_ID, session.mode)}</p>
            {session.isStageMode && (
              <p className="text-ink-soft text-xs mt-1">
                스테이지가 오를수록 긴 단어와 영어가 나와요
              </p>
            )}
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
          맞힌 단어: <span className="font-display tabular-nums text-ink">{session.correctCount}</span>
        </div>
        <ComboBadge combo={session.combo} threshold={2} />
      </div>

      <PowerUpTray held={powerUps.held} active={powerUps.active} onActivate={powerUps.activate} />

      <motion.div
        animate={effects.shakeControls}
        className="flex-1 flex flex-col items-center justify-center p-6 gap-5"
      >
        {/* Picture clue */}
        <motion.div
          key={currentWord?.word}
          initial={effects.reducedMotion ? false : { scale: 0 }}
          animate={{ scale: 1 }}
          className="text-7xl"
        >
          {currentWord?.image}
        </motion.div>

        <p className="text-ink-soft text-sm">힌트: {currentWord?.hint}</p>

        {/* Answer slots */}
        <div
          ref={answerSlotsRef}
          className="flex flex-wrap justify-center gap-2 min-h-[56px] items-center"
        >
          {currentWord?.word.split('').map((_, index) => (
            <motion.div
              key={index}
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              className={`${tileSize} rounded-[var(--radius-btn)] flex items-center justify-center font-display
                ${selectedLetters[index] ? 'text-ink' : 'bg-white border-2 border-dashed border-line'}`}
              style={
                selectedLetters[index]
                  ? {
                      background: 'var(--game-word-hunt)',
                      border: '2px solid var(--ink)',
                      boxShadow: '0 3px 0 color-mix(in srgb, var(--game-word-hunt) 55%, var(--ink))',
                    }
                  : undefined
              }
            >
              {selectedLetters[index]?.letter || ''}
            </motion.div>
          ))}
        </div>

        {/* Letter rack */}
        <div className="flex flex-wrap justify-center gap-2 max-w-xs">
          {letters.map((item) => (
            <button
              key={item.id}
              onClick={(event) => !item.used && handleLetterClick(item, event.currentTarget)}
              disabled={item.used}
              className={`${tileSize} rounded-[var(--radius-btn)] flex items-center justify-center font-display
                transition-all touch-target border-2
                ${item.used
                  ? 'bg-paper text-ink-faint border-line translate-y-[3px] shadow-[0_1px_0_var(--line)]'
                  : 'bg-white text-ink border-line shadow-[0_3px_0_var(--line)] active:translate-y-[3px] active:shadow-[0_1px_0_var(--line)]'
                }`}
            >
              {item.letter}
            </button>
          ))}
        </div>

        <div className="flex gap-3">
          <Button variant="ghost" onClick={handleUndo} disabled={selectedLetters.length === 0}>
            ↩️ 되돌리기
          </Button>
          <Button variant="accent" onClick={handleFreeHint} disabled={freeHintUsed}>
            💡 힌트
          </Button>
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
              {feedback.type === 'correct' ? '🎉' : '🤔'}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
