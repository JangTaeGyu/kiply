'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useGameStore } from '@/stores/gameStore';
import { useCreativeStore } from '@/stores/creativeStore';
import { Difficulty } from '@/types/game';
import {
  CREATIVE_GAMES,
  CREATIVE_ROUND_SECONDS,
  CreativeGameId,
  CreativeResultDetail,
} from '@/types/creative';
import { useSound } from './useSound';

/**
 * The round engine of the creativity-mode games (docs/planning/creative-mode.html
 * §4–§7) — the creative counterpart of useGameSession. There is no score,
 * combo or life: a game hands each idea it recognizes to `submitIdea`, and
 * the session counts it once per round, tells whether this profile has made
 * it before ("새"), and passes the round to the result screen on `finish`.
 *
 * Judged games (식 만들기, 나만의 짝꿍, 단어 만들기, 10 만들기 두더지) run a
 * 90-second round or, if the child picks "시간 없이", until they press 끝내기
 * (끝내기 before the first idea goes back to the ready screen, unsaved).
 * Making games (색칠 놀이, 나만의 리듬, 도형 그림 만들기) are untimed and call
 * `finish({ savedId, detail })` when the work is saved.
 */

export type CreativeSessionState = 'ready' | 'playing' | 'ended';

/** One idea accepted this round, in the order it was made. */
export interface CreativeIdea {
  /** Normalized key: the same idea always gives the same key ("3+7" for 7 + 3) */
  key: string;
  /** What the child sees ("3 + 7") */
  label: string;
  /** This profile had never made it before this round */
  isNew: boolean;
  /** Method key the game counts for flexibility ("two", "add"…) */
  method?: string;
}

export interface SubmitIdeaResult {
  /** Counted as a new idea of this round */
  accepted: boolean;
  /** Already made this round (not counted again) */
  duplicate: boolean;
  /** Accepted and never made before by this profile */
  isNew: boolean;
}

export interface CreativeFinishOptions {
  /** Saved artwork or rhythm id (making games) */
  savedId?: string;
  /** Counts for the result's record blocks, keyed as in CREATIVE_RECORD_BLOCKS (colorsUsed, shapes…) */
  detail?: Record<string, number>;
}

interface UseCreativeSessionOptions {
  gameId: CreativeGameId;
  defaultDifficulty?: Difficulty;
  /** Display label per method key, for the result's praise line ({ two: '두 마리' }). Default: the key. */
  methodLabels?: Record<string, string>;
  /** Word after the count in the header. Default '아이디어'. */
  countUnit?: string;
  /** Round length when timed. Default CREATIVE_ROUND_SECONDS (90). */
  roundSeconds?: number;
}

const NOT_PLAYING: SubmitIdeaResult = { accepted: false, duplicate: false, isNew: false };

export function useCreativeSession({
  gameId,
  defaultDifficulty = 'easy',
  methodLabels,
  countUnit = '아이디어',
  roundSeconds = CREATIVE_ROUND_SECONDS,
}: UseCreativeSessionOptions) {
  const router = useRouter();
  const setResult = useGameStore((s) => s.setResult);
  const { playSound } = useSound();

  const game = CREATIVE_GAMES[gameId];
  const isJudged = game.kind === 'judged';

  const [difficulty, setDifficulty] = useState<Difficulty>(defaultDifficulty);
  // Judged games default to the 90-second round; making games never time out
  const [timed, setTimedState] = useState(isJudged);
  const setTimed = useCallback((value: boolean) => setTimedState(isJudged && value), [isJudged]);

  const [state, setState] = useState<CreativeSessionState>('ready');
  const [ideas, setIdeas] = useState<CreativeIdea[]>([]);
  const [timeLeft, setTimeLeft] = useState(roundSeconds);
  const [elapsed, setElapsed] = useState(0);

  // Refs mirror what submitIdea must see synchronously: two quick taps in
  // one frame must not both count the same idea.
  const stateRef = useRef<CreativeSessionState>('ready');
  const ideasRef = useRef<CreativeIdea[]>([]);
  const knownRef = useRef<Set<string>>(new Set());
  const startTimeRef = useRef(0);
  const methodLabelsRef = useRef(methodLabels);
  methodLabelsRef.current = methodLabels;

  const setPhase = (next: CreativeSessionState) => {
    stateRef.current = next;
    setState(next);
  };

  const start = useCallback(() => {
    playSound('click');
    // "새" is judged against what this profile had before the round began
    knownRef.current = new Set(useCreativeStore.getState().knownIdeas(gameId));
    ideasRef.current = [];
    startTimeRef.current = Date.now();
    setIdeas([]);
    setTimeLeft(roundSeconds);
    setElapsed(0);
    setPhase('playing');
  }, [gameId, playSound, roundSeconds]);

  /** Back to the ready screen without saving anything. */
  const reset = useCallback(() => {
    ideasRef.current = [];
    setIdeas([]);
    setPhase('ready');
  }, []);

  const submitIdea = useCallback(
    (key: string, label: string, method?: string): SubmitIdeaResult => {
      if (stateRef.current !== 'playing') return NOT_PLAYING;
      if (ideasRef.current.some((idea) => idea.key === key)) {
        return { accepted: false, duplicate: true, isNew: false };
      }

      const isNew = !knownRef.current.has(key);
      const idea: CreativeIdea = { key, label, isNew, method };
      ideasRef.current = [...ideasRef.current, idea];
      setIdeas(ideasRef.current);
      playSound(isNew ? 'levelUp' : 'correct');
      return { accepted: true, duplicate: false, isNew };
    },
    [playSound]
  );

  const finish = useCallback(
    (options: CreativeFinishOptions = {}) => {
      if (stateRef.current !== 'playing') return;
      // An untimed judged round ended (끝내기) with nothing found is not a
      // play: no result, so no play count, play day or report entry — back to
      // the ready screen. A timed round that runs out empty still counts: the
      // child played the whole round.
      if (isJudged && !timed && ideasRef.current.length === 0) {
        playSound('click');
        reset();
        return;
      }
      setPhase('ended');
      playSound('complete');

      const round = ideasRef.current;
      // The store answers which keys were new; the live flags came from the
      // same snapshot, so the two agree unless another tab wrote meanwhile.
      const fresh = new Set(
        useCreativeStore.getState().recordIdeas(gameId, round.map((idea) => idea.key))
      );

      const labels = methodLabelsRef.current;
      // In the game's own order (methodLabels), not the order first used
      const order = Object.keys(labels ?? {});
      const rank = (key: string) => (order.includes(key) ? order.indexOf(key) : order.length);
      const methodKeys = Array.from(
        new Set(round.map((idea) => idea.method).filter((m): m is string => !!m))
      ).sort((a, b) => rank(a) - rank(b));

      const creative: CreativeResultDetail = {
        ideas: round.map((idea) => idea.label),
        newIdeas: fresh.size,
        newFlags: round.map((idea) => fresh.has(idea.key)),
        methods: methodKeys.length,
        methodLabels: methodKeys.map((key) => labels?.[key] ?? key),
        ...(options.detail ? { detail: options.detail } : {}),
        ...(options.savedId ? { savedId: options.savedId } : {}),
      };

      setResult({
        kind: 'creative',
        gameId,
        gameName: game.nameKo,
        score: round.length,
        maxCombo: 0,
        correctCount: 0,
        wrongCount: 0,
        timeSpent: Math.floor((Date.now() - startTimeRef.current) / 1000),
        ...(isJudged ? { difficulty } : {}),
        creative,
      });

      router.push('/result');
    },
    [gameId, game.nameKo, isJudged, timed, difficulty, playSound, reset, setResult, router]
  );

  // One clock for both counters; it only restarts when the round does.
  useEffect(() => {
    if (state !== 'playing') return;
    const clock = setInterval(() => {
      setElapsed((prev) => prev + 1);
      if (timed) setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(clock);
  }, [state, timed]);

  useEffect(() => {
    if (state === 'playing' && timed && timeLeft === 0) finish();
  }, [state, timed, timeLeft, finish]);

  const newCount = useMemo(() => ideas.filter((idea) => idea.isNew).length, [ideas]);
  const methods = useMemo(
    () => Array.from(new Set(ideas.map((idea) => idea.method).filter((m): m is string => !!m))),
    [ideas]
  );

  /** Props ready to spread onto <IdeaHeader>. */
  const headerProps = useMemo(
    () => ({
      title: game.nameKo,
      count: ideas.length,
      unit: countUnit,
      ...(timed ? { timeLeft } : {}),
    }),
    [game.nameKo, ideas.length, countUnit, timed, timeLeft]
  );

  return {
    // configuration
    game, gameId, isJudged,
    difficulty, setDifficulty,
    timed, setTimed, roundSeconds,

    // progress
    state, ideas, newCount, methods, timeLeft, elapsed,

    // actions
    start, reset, submitIdea, finish,

    headerProps,
  };
}

export type CreativeSession = ReturnType<typeof useCreativeSession>;
