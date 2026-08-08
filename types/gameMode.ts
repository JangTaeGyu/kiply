// Per-game mode rules.
//
// `GAME_MODES` in types/game.ts describes what each mode *means*; this table
// declares which modes a given game actually offers and the numbers that drive
// them. Games read it through `useGameSession` rather than holding their own
// copies of "3 lives, 60 seconds, 10 per stage".

import { GameMode } from './game';

export interface GameModeRules {
  /** Starting lives. Omit for modes that cannot be lost by mistakes. */
  lives?: number;
  /** Countdown length in seconds. Omit for untimed modes. */
  duration?: number;
  /** Upper bound the clock can be extended to by bonuses. */
  maxDuration?: number;
  /** Correct answers needed to clear one stage. Games with a variable board
   *  size (memory-match) override this at runtime via `setStageTarget`. */
  questionsPerStage?: number;
  /** Seconds granted on a correct answer (timed modes). */
  correctTimeBonus?: number;
  /** Seconds lost on a wrong answer (timed modes). */
  wrongTimePenalty?: number;
  /** Points lost on a wrong answer (modes without lives). */
  wrongScorePenalty?: number;
  /** Points awarded per cleared stage, multiplied by the stage number. */
  stageClearBonus?: number;
}

export type GameModeRuleSet = Partial<Record<GameMode, GameModeRules>>;

const NO_RULES: GameModeRules = {};

export const GAME_MODE_RULES: Record<string, GameModeRuleSet> = {
  'math-pop': {
    classic: { lives: 3 },
    timeAttack: { duration: 60, maxDuration: 99, correctTimeBonus: 2, wrongTimePenalty: 3 },
    endless: { wrongScorePenalty: 5 },
    stage: { lives: 3, questionsPerStage: 10, stageClearBonus: 50 },
  },

  'mole-math': {
    classic: { lives: 3 },
    timeAttack: { duration: 60, maxDuration: 99, correctTimeBonus: 3, wrongTimePenalty: 4 },
    endless: { wrongScorePenalty: 5 },
    stage: { lives: 3, questionsPerStage: 8, stageClearBonus: 40 },
  },

  // Misses are part of learning a memory game, so no mode spends lives on them.
  // Classic ends when the board is clear; the other two are raced against a clock.
  'memory-match': {
    classic: {},
    timeAttack: { duration: 90, maxDuration: 120, correctTimeBonus: 4, wrongTimePenalty: 2 },
    // One stage is one full board; the target is set from the grid size.
    stage: { duration: 120, maxDuration: 180, correctTimeBonus: 6, stageClearBonus: 30 },
  },

  'color-touch': {
    timeAttack: { duration: 30, maxDuration: 60, correctTimeBonus: 1, wrongTimePenalty: 2 },
    endless: { wrongScorePenalty: 5 },
    stage: { lives: 3, questionsPerStage: 12, stageClearBonus: 30 },
  },

  'shape-match': {
    classic: { lives: 3 },
    timeAttack: { duration: 60, maxDuration: 90, correctTimeBonus: 2, wrongTimePenalty: 3 },
    stage: { lives: 3, questionsPerStage: 10, stageClearBonus: 40 },
  },

  'word-hunt': {
    classic: { lives: 3 },
    timeAttack: { duration: 90, maxDuration: 120, correctTimeBonus: 8, wrongTimePenalty: 4 },
    stage: { lives: 3, questionsPerStage: 5, stageClearBonus: 50 },
  },

  // Patterns get long fast, so there is no clock to race.
  sequence: {
    classic: { lives: 3 },
    stage: { lives: 3, questionsPerStage: 5, stageClearBonus: 50 },
    endless: { lives: 1 },
  },
};

export const getSupportedModes = (gameId: string): GameMode[] =>
  Object.keys(GAME_MODE_RULES[gameId] ?? {}) as GameMode[];

export const getModeRules = (gameId: string, mode: GameMode): GameModeRules =>
  GAME_MODE_RULES[gameId]?.[mode] ?? NO_RULES;

/** Short Korean blurb shown on the ready screen for the picked mode. */
export const describeMode = (gameId: string, mode: GameMode): string => {
  const rules = getModeRules(gameId, mode);
  const parts: string[] = [];

  if (rules.lives) parts.push(`라이프 ${rules.lives}개`);
  if (rules.duration) parts.push(`${rules.duration}초`);
  if (rules.correctTimeBonus) parts.push(`정답 +${rules.correctTimeBonus}초`);
  if (rules.wrongTimePenalty) parts.push(`오답 -${rules.wrongTimePenalty}초`);
  if (rules.wrongScorePenalty) parts.push(`오답 -${rules.wrongScorePenalty}점`);
  if (rules.questionsPerStage) parts.push(`${rules.questionsPerStage}문제마다 스테이지 클리어`);

  return parts.length > 0 ? parts.join(' · ') : '끝까지 도전해요';
};
