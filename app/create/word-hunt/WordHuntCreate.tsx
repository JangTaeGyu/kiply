'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { QuestionBlock, GamePlayArea } from '@/components/game';
import { CreativeReadyScreen, IdeaHeader, IdeaTray, josa } from '@/components/creative';
import { CheckIcon, SkipIcon, createIcon } from '@/components/icons';
import { useGameEffects, useSound } from '@/hooks';
import { useCreativeSession } from '@/hooks/useCreativeSession';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { Difficulty } from '@/types/game';
import {
  SYLLABLE_SETS,
  WORD_CATEGORY_LABELS,
  wordCategory,
  type SyllableSet,
} from '@/types/creative-content/words';

/**
 * 단어 만들기 (docs/planning/creative-mode.html §4 "03", mockup board 05).
 * Eight syllable tiles; the child taps them into a word of two to four
 * syllables and presses 확인. Any dictionary word built from the tiles is an
 * idea (a tile can be used again, also twice in one word). Words not in the
 * dictionary and repeats get a gentle line, never a penalty.
 */

const GAME_ID = 'word-hunt';
const MAX_SYLLABLES = 4;
const MIN_SYLLABLES = 2;

/** The method of a word is its length */
const METHOD_LABELS = { two: '2글자', three: '3글자', four: '4글자' };
const METHOD_BY_LENGTH: Record<number, keyof typeof METHOD_LABELS> = { 2: 'two', 3: 'three', 4: 'four' };

const DIFFICULTY_NOTE: Record<Difficulty, string> = {
  easy: '두 글자 단어가 많은 글자 묶음이에요',
  medium: '두 글자 · 세 글자 단어가 섞여 있어요',
  hard: '세 글자 · 네 글자 단어가 많아요',
};

const HOW_TO = [
  '글자 타일을 눌러 단어를 만들고 "확인"을 눌러요',
  '한 글자를 여러 단어에 다시 써도 돼요',
  '두 글자, 세 글자, 네 글자 단어를 모두 찾아봐요',
];

const NOT_A_WORD = '사전에 없는 말이에요. 다른 단어도 만들어 볼까?';

/** Undo arrow for 지우기, as in the classic word puzzle */
const UndoIcon = createIcon(
  'UndoIcon',
  <>
    <path d="M9 14L4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </>
);

/** Short screens (320×568): tighter question block and rows. Class names are
 *  written out in full (here and below) so Tailwind can find them. */
const COMPACT_QUESTION = '[@media(max-height:700px)]:min-h-24 [@media(max-height:700px)]:py-2';

interface Message {
  text: string;
  tone: 'hint' | 'found';
  key: number;
}

/** How the answer slots look after 확인: accepted green, otherwise plain white */
type Verdict = 'found' | 'other' | null;

const shuffle = <T,>(items: readonly T[]): T[] => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

const setsOf = (difficulty: Difficulty) => SYLLABLE_SETS.filter((set) => set.level === difficulty);

export function WordHuntCreate() {
  const { settings: a11y } = useAccessibilityStore();
  const { playSound } = useSound();
  const effects = useGameEffects();

  const session = useCreativeSession({
    gameId: GAME_ID,
    methodLabels: METHOD_LABELS,
    countUnit: '단어',
  });

  const [set, setSet] = useState<SyllableSet | null>(null);
  /** The set's syllables in the dealt (shuffled) order */
  const [tiles, setTiles] = useState<string[]>([]);
  /** Tile indexes of the word being built, in order (a tile may repeat) */
  const [built, setBuilt] = useState<number[]>([]);
  const [verdict, setVerdict] = useState<Verdict>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [announce, setAnnounce] = useState('');

  // The deal queue, the words found this round and the lock live in refs:
  // the keyboard handler and the timers read them after the render they
  // were set in.
  const deckRef = useRef<SyllableSet[]>([]);
  const setRef = useRef<SyllableSet | null>(null);
  const builtRef = useRef<number[]>([]);
  const foundRef = useRef<Set<string>>(new Set());
  const lockedRef = useRef(false);
  const slotsRef = useRef<HTMLDivElement>(null);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const later = useCallback((fn: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timersRef.current.delete(timer);
      fn();
    }, ms);
    timersRef.current.add(timer);
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach(clearTimeout);
      timers.clear();
    };
  }, []);

  const commitBuilt = useCallback((next: number[]) => {
    builtRef.current = next;
    setBuilt(next);
  }, []);

  const say = useCallback((text: string, tone: Message['tone'] = 'hint') => {
    setMessage({ text, tone, key: Date.now() });
    // Accepted words are announced by the tray
    if (tone === 'hint') setAnnounce(text);
  }, []);

  /** Next set of the level: a shuffled deck, refilled without repeating the last set. */
  const deal = useCallback(
    (difficulty: Difficulty, announceTiles: boolean) => {
      if (deckRef.current.length === 0) {
        let deck = shuffle(setsOf(difficulty));
        if (deck.length > 1 && deck[0] === setRef.current) deck = [...deck.slice(1), deck[0]];
        deckRef.current = deck;
      }
      const next = deckRef.current.shift() as SyllableSet;
      const order = shuffle(next.syllables);
      setRef.current = next;
      lockedRef.current = false;
      setSet(next);
      setTiles(order);
      commitBuilt([]);
      setVerdict(null);
      if (announceTiles) {
        setMessage({ text: '새 글자가 나왔어요', tone: 'hint', key: Date.now() });
        setAnnounce(`새 글자: ${order.join(', ')}`);
      }
    },
    [commitBuilt]
  );

  const startRound = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current.clear();
    deckRef.current = [];
    setRef.current = null;
    foundRef.current = new Set();
    setMessage(null);
    deal(session.difficulty, false);
    setAnnounce('');
    session.start();
  };

  const wordOf = useCallback((indexes: number[]) => indexes.map((i) => tiles[i]).join(''), [tiles]);

  const handleTile = useCallback(
    (index: number) => {
      if (session.state !== 'playing' || lockedRef.current) return;
      const current = builtRef.current;
      if (current.length >= MAX_SYLLABLES) {
        say('네 글자까지 만들 수 있어요. "확인"을 눌러 볼까?');
        return;
      }
      playSound('pop');
      const next = [...current, index];
      commitBuilt(next);
      setVerdict(null);
      // A new word starts: the last word's line gives way to the default hint
      if (current.length === 0) setMessage(null);
      // Syllable by syllable for screen readers: "나, 비"
      setAnnounce(next.map((i) => tiles[i]).join(', '));
    },
    [session.state, tiles, playSound, commitBuilt, say]
  );

  const handleUndo = useCallback(() => {
    if (session.state !== 'playing' || lockedRef.current) return;
    const current = builtRef.current;
    if (current.length === 0) return;
    playSound('click');
    const next = current.slice(0, -1);
    commitBuilt(next);
    setAnnounce(next.length > 0 ? `지웠어요. ${next.map((i) => tiles[i]).join(', ')}` : '지웠어요. 빈 칸');
  }, [session.state, tiles, playSound, commitBuilt]);

  /** Show the word for a moment, then clear the slots — never a penalty. */
  const release = useCallback(
    (text: string) => {
      lockedRef.current = true;
      setVerdict('other');
      say(text);
      later(() => {
        commitBuilt([]);
        setVerdict(null);
        lockedRef.current = false;
      }, 900);
    },
    [later, say, commitBuilt]
  );

  const handleConfirm = useCallback(() => {
    if (session.state !== 'playing' || lockedRef.current) return;
    const current = builtRef.current;
    if (current.length < MIN_SYLLABLES) {
      if (current.length === 1) say('두 글자 이상 만들어 볼까?');
      return;
    }

    const word = wordOf(current);
    const category = wordCategory(word);
    if (!category) {
      playSound('click');
      release(NOT_A_WORD);
      return;
    }

    const result = session.submitIdea(word, word, METHOD_BY_LENGTH[current.length]);
    if (result.duplicate) {
      playSound('click');
      release(`${josa(word, '은/는')} 이미 찾았어요. 다른 단어도 만들어 볼까?`);
      return;
    }
    if (!result.accepted) return;

    // Accepted: green slots, a burst out of the answer row, a chip in the tray
    foundRef.current.add(word);
    lockedRef.current = true;
    setVerdict('found');
    const label = WORD_CATEGORY_LABELS[category];
    say(result.isNew ? `새 단어! ${word} (${label})` : `찾았다! ${word} (${label})`, 'found');
    const row = slotsRef.current;
    if (row) {
      const rect = row.getBoundingClientRect();
      effects.burst(rect.left + rect.width / 2, rect.top + rect.height / 2);
    }

    const dealt = setRef.current;
    const allFound = !!dealt && dealt.words.every((w) => foundRef.current.has(w));
    later(() => {
      commitBuilt([]);
      setVerdict(null);
      if (allFound) {
        say('이 글자로 만들 수 있는 단어를 모두 찾았어요! 새 글자를 줄게요');
        later(() => deal(session.difficulty, true), 1600);
      } else {
        lockedRef.current = false;
      }
    }, 700);
  }, [session, wordOf, playSound, release, say, effects, later, commitBuilt, deal]);

  const handleNewSet = useCallback(() => {
    if (session.state !== 'playing' || lockedRef.current) return;
    playSound('click');
    deal(session.difficulty, true);
  }, [session.state, session.difficulty, playSound, deal]);

  // Keyboard play: 1–8 pick the tiles left-to-right, top-to-bottom; Enter is
  // 확인 and Backspace 지우기 (unless a button has focus, which Enter presses).
  useEffect(() => {
    if (!a11y.keyboardEnabled || session.state !== 'playing') return;

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const onControl = !!target?.closest('button, a, input, textarea, select');
      if (event.key === 'Backspace') {
        event.preventDefault();
        handleUndo();
        return;
      }
      if (event.key === 'Enter') {
        if (onControl) return;
        event.preventDefault();
        handleConfirm();
        return;
      }
      const index = parseInt(event.key, 10) - 1;
      if (Number.isNaN(index) || index < 0 || index >= tiles.length) return;
      handleTile(index);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [a11y.keyboardEnabled, session.state, tiles.length, handleTile, handleUndo, handleConfirm]);

  if (session.state === 'ready') {
    return (
      <CreativeReadyScreen
        gameId={GAME_ID}
        difficulty={session.difficulty}
        onDifficultyChange={session.setDifficulty}
        difficultyNote={DIFFICULTY_NOTE[session.difficulty]}
        timed={session.timed}
        onTimedChange={session.setTimed}
        howTo={HOW_TO}
        onStart={startRound}
      />
    );
  }

  const inWord = new Set(built);
  const slotCount = Math.min(MAX_SYLLABLES, Math.max(MIN_SYLLABLES, built.length + 1));
  const canConfirm = built.length >= MIN_SYLLABLES;
  // Short screens: 56px tiles so the field fits without scrolling (still above 48)
  const tileGrid = a11y.enlargedTouchArea
    ? 'max-w-[352px] gap-1.5'
    : `max-w-[318px] gap-2.5 [@media(max-height:700px)]:max-w-[248px] [@media(max-height:700px)]:gap-2`;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <IdeaHeader
        {...session.headerProps}
        action={session.timed ? undefined : { label: '끝내기', onClick: () => session.finish() }}
      />

      <QuestionBlock
        size="md"
        className={COMPACT_QUESTION}
        footer={
          <div className="flex flex-col items-center gap-1.5">
            {/* The word so far: ink tiles, then the next empty slot dashed */}
            <div ref={slotsRef} className="flex items-center gap-1.5" aria-hidden="true">
              {Array.from({ length: slotCount }).map((_, i) => {
                const index = built[i];
                if (index === undefined) {
                  return (
                    <div
                      key={i}
                      className="h-13 w-13 outline-2 -outline-offset-2 outline-ink outline-dashed [@media(max-height:700px)]:h-10 [@media(max-height:700px)]:w-10"
                    />
                  );
                }
                return (
                  <motion.div
                    key={i}
                    initial={effects.reducedMotion ? false : { scale: 0.8 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 26 }}
                    className={`flex h-13 w-13 items-center justify-center font-display text-[28px] leading-none [@media(max-height:700px)]:h-10 [@media(max-height:700px)]:w-10 [@media(max-height:700px)]:text-2xl ${
                      verdict === 'found'
                        ? 'bg-block-green text-ink'
                        : verdict === 'other'
                          ? 'bg-surface text-ink'
                          : 'bg-ink text-on-dark'
                    }`}
                  >
                    {tiles[index]}
                  </motion.div>
                );
              })}
            </div>
            <p key={message?.key} className="min-h-4 text-xs font-extrabold leading-4 break-keep">
              {message?.text ?? '글자를 눌러 단어를 만들어요'}
            </p>
          </div>
        }
      >
        <div className="text-[clamp(24px,7.6vw,30px)] leading-[1.1] [@media(max-height:700px)]:text-[22px]">
          이 글자로 단어를 만들어요
        </div>
      </QuestionBlock>

      <GamePlayArea gameId={GAME_ID}>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-5 [@media(max-height:700px)]:py-2">
          <div className="my-auto flex w-full flex-col items-center gap-4 [@media(max-height:700px)]:gap-2">
            {/* Eight cream tiles; the ones in the word so far turn ink and can
                be pressed again (같은 글자 여러 번) */}
            <div role="group" aria-label="글자 타일" className={`grid w-full grid-cols-4 ${tileGrid}`}>
              {tiles.map((syllable, index) => {
                const used = inWord.has(index);
                return (
                  <button
                    key={`${set?.id}-${index}`}
                    id={`word-tile-${index}`}
                    type="button"
                    onClick={() => handleTile(index)}
                    aria-label={used ? `${syllable}, 단어에 쓰는 중` : syllable}
                    className={`press touch-target relative flex aspect-square items-center justify-center font-display text-[34px] leading-none [@media(max-height:700px)]:text-[30px] ${
                      used ? 'bg-ink text-on-dark' : 'bg-ground text-ink'
                    }`}
                  >
                    {syllable}
                    {a11y.keyboardEnabled && (
                      <div
                        aria-hidden="true"
                        className={`absolute left-0 top-0 flex h-5 w-5 items-center justify-center text-2xs font-extrabold ${
                          used ? 'bg-ground text-ink' : 'bg-ink text-on-dark'
                        }`}
                      >
                        {index + 1}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className={`flex w-full gap-2.5 ${tileGrid}`}>
              <button
                type="button"
                onClick={handleUndo}
                aria-disabled={built.length === 0}
                className="press touch-target flex h-16 flex-1 items-center justify-center gap-2 bg-surface font-display text-xl leading-none text-ink [@media(max-height:700px)]:h-12"
              >
                <UndoIcon size={22} strokeWidth={2.6} />
                지우기
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                aria-disabled={!canConfirm}
                className="press touch-target flex h-16 flex-[1.5] items-center justify-center gap-2 bg-ink font-display text-2xl leading-none text-on-dark [@media(max-height:700px)]:h-12"
              >
                <CheckIcon size={24} strokeWidth={3} />
                확인
              </button>
            </div>

            <div className={`flex w-full items-center justify-between gap-3 ${tileGrid}`}>
              <p className="min-w-0 text-xs font-extrabold leading-snug break-keep">
                한 글자를 여러 단어에 다시 써도 돼요
              </p>
              <button
                type="button"
                onClick={handleNewSet}
                className="press touch-target flex h-12 shrink-0 items-center gap-1.5 bg-block-yellow px-4 font-display text-lg leading-none text-ink"
              >
                <SkipIcon size={18} strokeWidth={2.6} />
                다른 글자
              </button>
            </div>
          </div>
        </div>

        {/* The word as it is built, and the gentle lines; accepted words are announced by the tray */}
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {announce}
        </div>
      </GamePlayArea>

      <IdeaTray ideas={session.ideas} title="찾은 단어" noun="단어" emptyHint="찾은 단어가 여기에 모여요" />
    </div>
  );
}
