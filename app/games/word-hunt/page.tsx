'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GameHeader, Button, PowerUpTray, FloatingScores } from '@/components/ui';
import { GameReadyScreen, GamePlayArea, QuestionBlock } from '@/components/game';
import { BulbIcon, CheckIcon, CloseIcon, createIcon } from '@/components/icons';
import { Difficulty } from '@/types/game';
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

/** Undo arrow for the 되돌리기 button. BackIcon would read as "leave the
 *  game", which is what the header's back button does. */
const UndoIcon = createIcon(
  'UndoIcon',
  <>
    <path d="M9 14L4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </>
);

const SLOT_GAP = 4;

/** Short screens (390×664 with browser bars, 320×568): a tighter question
 *  block (as in mole-math and memory-match) with the picture beside the hint,
 *  and closer rows below, so the rack and buttons usually fit without
 *  scrolling the field */
const COMPACT_QUESTION = '[@media(max-height:700px)]:min-h-24 [@media(max-height:700px)]:py-2';

/** Answer-slot size, and the row width that keeps long words on two even
 *  rows (ELEPHANT → 4 + 4) instead of one row and a lonely last letter. */
const slotLayout = (length: number, enlarged: boolean) => {
  const size = enlarged ? 58 : 50;
  // Widest single row that still fits a 390px phone with the play padding
  const maxPerRow = enlarged ? 5 : 6;
  const perRow = Math.max(1, length <= maxPerRow ? length : Math.ceil(length / 2));
  return {
    size,
    text: enlarged ? 'text-[30px]' : 'text-[26px]',
    maxWidth: perRow * size + (perRow - 1) * SLOT_GAP,
  };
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

  const tileSize = a11y.enlargedTouchArea ? 'h-16 w-16 text-[32px]' : 'h-14 w-14 text-[28px]';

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
        effects.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, '#3DD47A');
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
      <GameReadyScreen
        gameId={GAME_ID}
        description="흩어진 글자를 모아 단어를 완성해요!"
        modes={session.supportedModes}
        mode={session.mode}
        onModeChange={session.setMode}
        difficulty={session.isStageMode ? undefined : session.difficulty}
        onDifficultyChange={session.setDifficulty}
        modeNote={session.isStageMode ? '스테이지가 오를수록 긴 단어와 영어가 나와요' : undefined}
        onStart={startGame}
      />
    );
  }

  const solved = feedback?.type === 'correct';
  const slots = slotLayout(currentWord?.word.length ?? 0, a11y.enlargedTouchArea);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <GameHeader {...session.headerProps} />

      <QuestionBlock
        label={`맞힌 단어: ${session.correctCount}`}
        contentKey={currentWord?.word}
        combo={session.combo}
        comboThreshold={2}
        className={COMPACT_QUESTION}
      >
        {/* The picture is the clue (content emoji); the hint reads under it,
            or beside it on a short screen */}
        <div className="flex flex-col items-center [@media(max-height:700px)]:flex-row [@media(max-height:700px)]:gap-3">
          <div className="text-[72px] leading-[1.15] [@media(max-height:700px)]:text-[52px]">
            {currentWord?.image}
          </div>
          <div className="mt-2 text-[22px] leading-tight [@media(max-height:700px)]:mt-0 [@media(max-height:700px)]:min-w-0 [@media(max-height:700px)]:text-left">
            힌트: {currentWord?.hint}
          </div>
        </div>
      </QuestionBlock>

      <GamePlayArea gameId={GAME_ID} flash={feedback?.type ?? null}>
        <motion.div
          animate={effects.shakeControls}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pt-6 pb-6 [@media(max-height:700px)]:pt-1 [@media(max-height:700px)]:pb-3"
        >
          {/* Short screens drop the top inset: the mark row comes first and is
              taller than the 20px the combo badge hangs into the field */}
          {/* my-auto, not justify-center: centered when it fits, and still
              scrollable from the top when a long word + large rack do not
              (the field is one screen's leftover since AppShell's game
              column has a fixed height) */}
          <div className="my-auto flex flex-col items-center gap-5 [@media(max-height:700px)]:gap-3">
            {/* Correct / wrong mark, right above the answer. Its row is always
                reserved so the slots never jump, and it never covers the rack
                or the floating score. */}
            <div
              aria-hidden="true"
              className="flex h-16 items-center justify-center [@media(max-height:700px)]:h-12"
            >
              <AnimatePresence>
                {feedback && (
                  <motion.div
                    key={feedback.key}
                    initial={effects.reducedMotion ? false : { scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.5, opacity: 0 }}
                    className="flex h-16 w-16 items-center justify-center rounded-round bg-ink text-on-dark [@media(max-height:700px)]:h-12 [@media(max-height:700px)]:w-12"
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

            {/* Answer slots: dashed while empty, cream with an ink letter once
                filled, ink with cream letters when the word is solved — the
                play area is already green, so a green flash would not show. */}
            <div
              ref={answerSlotsRef}
              className="flex flex-wrap items-center justify-center gap-1"
              style={{ maxWidth: slots.maxWidth, minHeight: slots.size }}
            >
              {currentWord?.word.split('').map((_, index) => {
                const letter = selectedLetters[index]?.letter;

                return (
                  <motion.div
                    key={index}
                    initial={{ scale: 0.8 }}
                    animate={{ scale: 1 }}
                    className={`flex items-center justify-center font-display leading-none ${slots.text} ${
                      !letter
                        ? 'border-2 border-dashed border-ink bg-ground'
                        : solved
                          ? 'bg-ink text-on-dark'
                          : 'bg-ground text-ink'
                    }`}
                    style={{ width: slots.size, height: slots.size }}
                  >
                    {letter ?? ''}
                  </motion.div>
                );
              })}
            </div>

            {/* Letter rack: cream tiles; a used tile sinks to an ink block with
                a faded letter, so it reads as taken without relying on hue */}
            <div className="flex max-w-[352px] flex-wrap justify-center gap-2">
              {letters.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={(event) => !item.used && handleLetterClick(item, event.currentTarget)}
                  disabled={item.used}
                  className={`touch-target flex items-center justify-center font-display leading-none ${tileSize} ${
                    item.used ? 'cursor-default bg-ink text-on-dark/40' : 'press bg-ground text-ink'
                  }`}
                >
                  {item.letter}
                </button>
              ))}
            </div>

            <div className="flex gap-3">
              <Button
                variant="surface"
                size="sm"
                icon={<UndoIcon size={20} strokeWidth={2.6} />}
                onClick={handleUndo}
                disabled={selectedLetters.length === 0}
              >
                되돌리기
              </Button>
              <Button
                variant="accent"
                size="sm"
                icon={<BulbIcon size={20} strokeWidth={2.6} />}
                onClick={handleFreeHint}
                disabled={freeHintUsed}
              >
                힌트
              </Button>
            </div>
          </div>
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
