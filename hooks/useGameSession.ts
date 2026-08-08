'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useGameStore } from '@/stores/gameStore';
import { Difficulty, GameMode, GAME_MODES } from '@/types/game';
import { GameModeRules, getModeRules, getSupportedModes } from '@/types/gameMode';
import { useSound } from './useSound';

/**
 * The scoring/progress engine shared by every game.
 *
 * Each game page used to keep its own copy of score, combo, lives, timer,
 * stage and dynamic-difficulty state — the same twelve `useState` calls with
 * slightly different bugs in each. A game now owns only what is genuinely its
 * own (the board, the problem, the animation) and calls `registerCorrect` /
 * `registerWrong` here.
 */

export type GameSessionState = 'ready' | 'playing' | 'ended';

interface UseGameSessionOptions {
  /** Matches the id in types/game.ts and the mode table in types/gameMode.ts */
  gameId: string;
  /** Korean name; the result screen maps it back to the id */
  gameName: string;
  defaultMode?: GameMode;
  defaultDifficulty?: Difficulty;
  /** Called when a stage is cleared, so the game can rebuild its board */
  onStageClear?: (nextStage: number) => void;
}

export interface RegisterCorrectOptions {
  /** Base points before combo/stage/double bonuses. Defaults to 10. */
  points?: number;
  /** Extra points added before the double-score multiplier. */
  bonus?: number;
}

const COMBO_BONUS_THRESHOLD = 3;
const COMBO_BONUS_POINTS = 5;
const DYNAMIC_STEP_UP = 3;    // consecutive correct answers before ramping up
const DYNAMIC_STEP_DOWN = 2;  // consecutive misses before easing off

export function useGameSession({
  gameId,
  gameName,
  defaultMode,
  defaultDifficulty = 'easy',
  onStageClear,
}: UseGameSessionOptions) {
  const router = useRouter();
  const { setResult } = useGameStore();
  const { playSound } = useSound();

  const supportedModes = useMemo(() => getSupportedModes(gameId), [gameId]);
  const [mode, setMode] = useState<GameMode>(defaultMode ?? supportedModes[0] ?? 'classic');
  const [difficulty, setDifficulty] = useState<Difficulty>(defaultDifficulty);

  const rules: GameModeRules = useMemo(() => getModeRules(gameId, mode), [gameId, mode]);

  const [state, setState] = useState<GameSessionState>('ready');
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [lives, setLives] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [stage, setStage] = useState(1);
  const [stageProgress, setStageProgress] = useState(0);
  const [stageTarget, setStageTarget] = useState(0);

  // Dynamic difficulty: -2 (easier) .. +2 (harder), plus a pace multiplier
  const [dynamicLevel, setDynamicLevel] = useState(0);
  const [speedModifier, setSpeedModifier] = useState(1);
  const streakRef = useRef({ correct: 0, wrong: 0 });

  const [isFrozen, setIsFrozen] = useState(false);
  const [scoreMultiplier, setScoreMultiplier] = useState(1);

  const startTimeRef = useRef(0);
  const endedRef = useRef(false);
  const onStageClearRef = useRef(onStageClear);
  onStageClearRef.current = onStageClear;

  const hasLives = rules.lives !== undefined;
  const isTimed = rules.duration !== undefined;
  const isStageMode = mode === 'stage';

  const start = useCallback(() => {
    playSound('click');
    endedRef.current = false;
    startTimeRef.current = Date.now();
    streakRef.current = { correct: 0, wrong: 0 };

    setState('playing');
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setCorrectCount(0);
    setWrongCount(0);
    setDynamicLevel(0);
    setSpeedModifier(1);
    setIsFrozen(false);
    setScoreMultiplier(1);
    setStage(1);
    setStageProgress(0);
    setStageTarget(rules.questionsPerStage ?? 0);
    setLives(rules.lives ?? 0);
    setTimeLeft(rules.duration ?? 0);
  }, [playSound, rules.lives, rules.duration, rules.questionsPerStage]);

  const finish = useCallback(() => {
    if (endedRef.current) return;
    endedRef.current = true;

    setState('ended');
    playSound('gameOver');

    setResult({
      gameName: `${gameName} (${GAME_MODES[mode].label})`,
      score,
      maxCombo,
      correctCount,
      wrongCount,
      timeSpent: Math.floor((Date.now() - startTimeRef.current) / 1000),
      difficulty,
      gameMode: mode,
    });

    router.push('/result');
  }, [
    gameName, mode, score, maxCombo, correctCount, wrongCount,
    difficulty, setResult, router, playSound,
  ]);

  /** Feed the dynamic difficulty controller. */
  const trackStreak = useCallback((wasCorrect: boolean) => {
    const streak = streakRef.current;

    if (wasCorrect) {
      streak.wrong = 0;
      streak.correct += 1;
      if (streak.correct >= DYNAMIC_STEP_UP) {
        streak.correct = 0;
        setDynamicLevel((level) => Math.min(2, level + 1));
        setSpeedModifier((speed) => Math.min(1.5, speed + 0.1));
      }
    } else {
      streak.correct = 0;
      streak.wrong += 1;
      if (streak.wrong >= DYNAMIC_STEP_DOWN) {
        streak.wrong = 0;
        setDynamicLevel((level) => Math.max(-2, level - 1));
        setSpeedModifier((speed) => Math.max(0.7, speed - 0.1));
      }
    }
  }, []);

  /** Returns the points actually awarded, for floating-score labels. */
  const registerCorrect = useCallback((options: RegisterCorrectOptions = {}): number => {
    const base = options.points ?? 10;
    const comboBonus = combo >= COMBO_BONUS_THRESHOLD ? COMBO_BONUS_POINTS : 0;
    const stageBonus = isStageMode ? stage * 2 : 0;
    const earned = (base + comboBonus + stageBonus + (options.bonus ?? 0)) * scoreMultiplier;

    setScore((prev) => prev + earned);
    setCorrectCount((prev) => prev + 1);
    setCombo((prev) => {
      const next = prev + 1;
      setMaxCombo((max) => Math.max(max, next));
      if (next >= COMBO_BONUS_THRESHOLD) playSound('combo', { comboLevel: next });
      return next;
    });
    playSound('correct');
    trackStreak(true);

    if (isTimed && rules.correctTimeBonus) {
      setTimeLeft((prev) => Math.min(prev + rules.correctTimeBonus!, rules.maxDuration ?? 999));
    }

    if (isStageMode) {
      setStageProgress((prev) => {
        const next = prev + 1;
        const target = stageTarget || rules.questionsPerStage || 0;
        if (target > 0 && next >= target) {
          playSound('levelUp');
          setStage((current) => {
            const nextStage = current + 1;
            setScore((s) => s + current * (rules.stageClearBonus ?? 0));
            onStageClearRef.current?.(nextStage);
            return nextStage;
          });
          return 0;
        }
        return next;
      });
    }

    return earned;
  }, [
    combo, isStageMode, stage, scoreMultiplier, playSound, trackStreak,
    isTimed, rules.correctTimeBonus, rules.maxDuration, rules.questionsPerStage,
    rules.stageClearBonus, stageTarget,
  ]);

  const registerWrong = useCallback(() => {
    setWrongCount((prev) => prev + 1);
    setCombo(0);
    playSound('wrong');
    trackStreak(false);

    if (hasLives) setLives((prev) => Math.max(0, prev - 1));
    if (isTimed && rules.wrongTimePenalty) {
      setTimeLeft((prev) => Math.max(0, prev - rules.wrongTimePenalty!));
    }
    if (rules.wrongScorePenalty) {
      setScore((prev) => Math.max(0, prev - rules.wrongScorePenalty!));
    }
  }, [
    hasLives, isTimed, rules.wrongTimePenalty, rules.wrongScorePenalty,
    playSound, trackStreak,
  ]);

  // Countdown. Deliberately keyed on state/mode only — depending on values that
  // change per answer would restart the interval and stall the clock.
  useEffect(() => {
    if (state !== 'playing' || !isTimed || isFrozen) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [state, isTimed, isFrozen]);

  useEffect(() => {
    if (state !== 'playing') return;
    if (isTimed && timeLeft === 0) finish();
  }, [state, isTimed, timeLeft, finish]);

  useEffect(() => {
    if (state !== 'playing') return;
    if (hasLives && lives <= 0) finish();
  }, [state, hasLives, lives, finish]);

  const grantLife = useCallback(() => {
    if (!hasLives) return;
    setLives((prev) => Math.min(prev + 1, (rules.lives ?? 3) + 2));
  }, [hasLives, rules.lives]);

  /** Props ready to spread onto <GameHeader>. */
  const headerProps = useMemo(() => ({
    title: gameName,
    score,
    ...(hasLives ? { lives, maxLives: (rules.lives ?? 3) + 2 } : {}),
    ...(isTimed ? { timeLeft } : {}),
    ...(isStageMode
      ? {
          stage,
          stageProgress: {
            current: stageProgress,
            total: stageTarget || rules.questionsPerStage || 0,
          },
        }
      : {}),
  }), [
    gameName, score, hasLives, lives, isTimed, timeLeft, isStageMode,
    stage, stageProgress, stageTarget, rules.lives, rules.questionsPerStage,
  ]);

  return {
    // configuration
    mode, setMode, supportedModes,
    difficulty, setDifficulty,
    rules, hasLives, isTimed, isStageMode,

    // progress
    state, score, combo, maxCombo, correctCount, wrongCount,
    lives, timeLeft, stage, stageProgress,
    dynamicLevel, speedModifier,

    // actions
    start, finish, registerCorrect, registerWrong,
    setStageTarget, grantLife,
    addTime: (seconds: number) =>
      setTimeLeft((prev) => Math.min(prev + seconds, rules.maxDuration ?? 999)),
    addScore: (points: number) => setScore((prev) => Math.max(0, prev + points)),

    // power-up effects the session owns
    isFrozen, setIsFrozen,
    scoreMultiplier, setScoreMultiplier,

    headerProps,
  };
}

export type GameSession = ReturnType<typeof useGameSession>;
