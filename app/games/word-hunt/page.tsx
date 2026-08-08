'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { GameHeader, Button } from '@/components/ui';
import { Difficulty, DIFFICULTIES } from '@/types/game';
import { useGameStore } from '@/stores/gameStore';
import { useSound } from '@/hooks';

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

// Decoy pools, one per script. The old code keyed the pool off word length, so
// any Korean word longer than three characters got A/B/C/X/Y/Z decoys mixed in —
// obvious to spot and confusing to read.
const KOREAN_DECOYS = ['가', '누', '리', '무', '보', '소', '자', '초', '터', '피', '하', '주'];
const ENGLISH_DECOYS = ['B', 'C', 'D', 'F', 'G', 'K', 'M', 'P', 'R', 'T', 'V', 'Z'];

const isKorean = (text: string): boolean => /[가-힣]/.test(text);

const generateLetters = (word: string): { letter: string; id: number }[] => {
  const letters = word.split('').map((letter, index) => ({
    letter,
    id: index,
  }));

  // Add some decoy letters, never one that already appears in the word
  const decoyCount = Math.min(3, Math.max(1, Math.floor(word.length / 2)));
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
  const router = useRouter();
  const { setResult } = useGameStore();
  const { playSound } = useSound();
  const [gameState, setGameState] = useState<'ready' | 'playing' | 'ended'>('ready');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [currentWord, setCurrentWord] = useState<WordData | null>(null);
  const [letters, setLetters] = useState<{ letter: string; id: number; used: boolean }[]>([]);
  const [selectedLetters, setSelectedLetters] = useState<{ letter: string; id: number }[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong'; key: number } | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const startTimeRef = useRef<number>(0);
  // Shuffled queue instead of a "used words" Set — the Set was read from a stale
  // closure and never received round 1's word, so words repeated within a game.
  const wordQueueRef = useRef<WordData[]>([]);
  const isResolvingRef = useRef<boolean>(false);
  const totalRounds = 5;

  const takeNextWord = useCallback((): WordData => {
    if (wordQueueRef.current.length === 0) {
      wordQueueRef.current = shuffleArray(WORDS[difficulty]);
    }
    return wordQueueRef.current.shift() as WordData;
  }, [difficulty]);

  const startGame = () => {
    playSound('click');
    setGameState('playing');
    setScore(0);
    setRound(1);
    setCombo(0);
    setMaxCombo(0);
    setCorrectCount(0);
    setWrongCount(0);
    setHintsUsed(0);
    startTimeRef.current = Date.now();
    isResolvingRef.current = false;
    wordQueueRef.current = shuffleArray(WORDS[difficulty]);

    const word = takeNextWord();
    setCurrentWord(word);
    setLetters(generateLetters(word.word).map(l => ({ ...l, used: false })));
    setSelectedLetters([]);
  };

  const endGame = useCallback(() => {
    setGameState('ended');
    // Always reached by finishing all five rounds — there is no losing condition
    playSound('complete');
    const timeSpent = Math.floor((Date.now() - startTimeRef.current) / 1000);

    setResult({
      gameName: '단어 퍼즐',
      score,
      maxCombo,
      correctCount,
      wrongCount,
      timeSpent,
    });

    router.push('/result');
  }, [score, maxCombo, correctCount, wrongCount, setResult, router, playSound]);

  const nextRound = useCallback(() => {
    if (round >= totalRounds) {
      endGame();
      return;
    }

    const word = takeNextWord();
    setCurrentWord(word);
    setLetters(generateLetters(word.word).map(l => ({ ...l, used: false })));
    setSelectedLetters([]);
    setRound(prev => prev + 1);
    // Hints refresh each round — two per game left a stuck child with no way out
    setHintsUsed(0);
  }, [round, takeNextWord, endGame]);

  const handleLetterClick = (letter: { letter: string; id: number }) => {
    if (!currentWord || isResolvingRef.current) return;

    const newSelected = [...selectedLetters, letter];
    setSelectedLetters(newSelected);
    setLetters(prev => prev.map(l => l.id === letter.id ? { ...l, used: true } : l));
    playSound('pop');

    const currentInput = newSelected.map(l => l.letter).join('');

    if (currentInput === currentWord.word) {
      // Correct!
      isResolvingRef.current = true;
      const comboBonus = combo >= 3 ? 5 : 0;
      setScore(prev => prev + 10 + comboBonus);
      setCombo(prev => {
        const newCombo = prev + 1;
        setMaxCombo(max => Math.max(max, newCombo));
        if (newCombo >= 3) {
          playSound('combo', { comboLevel: newCombo });
        }
        return newCombo;
      });
      setCorrectCount(prev => prev + 1);
      setFeedback({ type: 'correct', key: Date.now() });
      playSound('correct');

      setTimeout(() => {
        setFeedback(null);
        isResolvingRef.current = false;
        nextRound();
      }, 1000);
    } else if (!currentWord.word.startsWith(currentInput)) {
      // Wrong letter — the prefix can never grow into the word, so reset.
      // This is the only failure path (a full-length input that still matches
      // every prefix is by definition the word itself), which is why the
      // wrong-answer counter has to live here.
      isResolvingRef.current = true;
      setCombo(0);
      setWrongCount(prev => prev + 1);
      setFeedback({ type: 'wrong', key: Date.now() });
      playSound('wrong');

      setTimeout(() => {
        setFeedback(null);
        setLetters(prev => prev.map(l => ({ ...l, used: false })));
        setSelectedLetters([]);
        isResolvingRef.current = false;
      }, 500);
    }
  };

  const handleUndo = () => {
    if (selectedLetters.length === 0) return;

    const lastLetter = selectedLetters[selectedLetters.length - 1];
    setSelectedLetters(prev => prev.slice(0, -1));
    setLetters(prev => prev.map(l => l.id === lastLetter.id ? { ...l, used: false } : l));
  };

  const handleHint = () => {
    if (!currentWord || hintsUsed >= 2) return;

    const nextIndex = selectedLetters.length;
    if (nextIndex >= currentWord.word.length) return;

    const nextLetter = currentWord.word[nextIndex];
    const letterToSelect = letters.find(l => l.letter === nextLetter && !l.used);

    if (letterToSelect) {
      handleLetterClick(letterToSelect);
      setHintsUsed(prev => prev + 1);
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
              src="/images/games/word-hunt.svg"
              alt="단어 퍼즐"
              width={96}
              height={96}
            />
          </motion.div>
          <h1 className="text-2xl text-ink">단어 퍼즐</h1>
          <p className="text-ink-soft text-center">
            흩어진 글자를 모아 단어를 완성해요!
          </p>
        </div>

        <div className="w-full max-w-xs space-y-4">
          <div className="flex gap-2">
            {(Object.keys(DIFFICULTIES) as Difficulty[]).map((diff) => {
              const config = DIFFICULTIES[diff];
              const isSelected = difficulty === diff;
              return (
                <button
                  key={diff}
                  onClick={() => setDifficulty(diff)}
                  style={{ '--g': 'var(--game-word-hunt)' } as React.CSSProperties}
                  className={`press-tile touch-target flex-1 py-2 px-3 text-sm font-medium
                    ${isSelected ? 'press-tile-selected text-ink' : 'text-ink-soft'}`}
                >
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="text-xs">{'⭐'.repeat(config.stars)}</span>
                    <span>{config.label}</span>
                  </div>
                </button>
              );
            })}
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
      <GameHeader title="단어 퍼즐" score={score} />

      {/* Round Info */}
      <div className="bg-paper-raised border-b-2 border-line py-2 px-4 flex justify-center gap-6 text-sm">
        <div className="text-ink-soft">
          라운드: <span className="font-display tabular-nums text-ink">{round}/{totalRounds}</span>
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

      {/* Game Content */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 gap-6">
        {/* Image Hint */}
        <motion.div
          key={currentWord?.word}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="text-8xl"
        >
          {currentWord?.image}
        </motion.div>

        {/* Text Hint */}
        <p className="text-ink-soft text-sm">힌트: {currentWord?.hint}</p>

        {/* Selected Letters */}
        <div className="flex gap-2 min-h-[56px] items-center">
          {currentWord?.word.split('').map((_, index) => (
            <motion.div
              key={index}
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              className={`w-12 h-12 rounded-[var(--radius-btn)] flex items-center justify-center text-xl font-display
                ${selectedLetters[index]
                  ? 'text-ink'
                  : 'bg-white border-2 border-dashed border-line'
                }`}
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

        {/* Available Letters */}
        <div className="flex flex-wrap justify-center gap-2 max-w-xs">
          {letters.map((item) => (
            <button
              key={item.id}
              onClick={() => !item.used && handleLetterClick(item)}
              disabled={item.used}
              className={`w-12 h-12 rounded-[var(--radius-btn)] flex items-center justify-center text-xl font-display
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

        {/* Action Buttons */}
        <div className="flex gap-3 mt-4">
          <Button
            variant="ghost"
            onClick={handleUndo}
            disabled={selectedLetters.length === 0}
          >
            ↩️ 되돌리기
          </Button>
          <Button
            variant="accent"
            onClick={handleHint}
            disabled={hintsUsed >= 2}
          >
            💡 힌트 ({2 - hintsUsed})
          </Button>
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
              {feedback.type === 'correct' ? '🎉' : '🤔'}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
