// Content of 식 만들기, the creative math-pop (docs/planning/creative-mode.html
// §4 "01", §8). The child builds expressions out of number and operator
// balloons; every different expression whose value is the round's target is
// an idea. The expression logic lives in app/create/math-pop/expression.ts.

import type { Difficulty } from '@/types/game';

/** Operators as stored in keys: + − × */
export type MathOp = '+' | '-' | '*';

export interface MathRule {
  /** Target range, inclusive; one target per round */
  targets: [number, number];
  /** Operators on the field */
  ops: MathOp[];
  /** Numbers in one expression: 2 (a + b) or up to 3 (a × b + c) */
  maxNumbers: 2 | 3;
  /** Numbers that can appear on a balloon, inclusive */
  values: [number, number];
  /** Number balloons kept on the field */
  numberBalloons: number;
  /**
   * Operator balloons of each kind kept on the way up (in the lower two
   * thirds); the one before it is usually still near the top, so about two
   * of each are on screen
   */
  opBalloons: number;
}

/**
 * Easy starts at 6, not 5: with two numbers from 1 to 9, 5 has only two
 * additions (1 + 4, 2 + 3), so the field could never show three different
 * ideas (the automated check in the phase 2A report lists every target).
 * Medium numbers go up to 30 so that every target also has subtractions
 * (20 = 30 − 10); hard numbers up to 20 cover products up to 36 (2 × 18).
 */
export const MATH_RULES: Record<Difficulty, MathRule> = {
  easy: { targets: [6, 10], ops: ['+'], maxNumbers: 2, values: [1, 9], numberBalloons: 7, opBalloons: 1 },
  medium: { targets: [10, 20], ops: ['+', '-'], maxNumbers: 2, values: [1, 30], numberBalloons: 7, opBalloons: 1 },
  hard: { targets: [12, 36], ops: ['+', '-', '*'], maxNumbers: 3, values: [1, 20], numberBalloons: 6, opBalloons: 1 },
};

/** Display glyphs: the minus and times signs, not the hyphen and the letter x */
export const MATH_OP_TEXT: Record<MathOp, string> = { '+': '+', '-': '−', '*': '×' };

/** Spoken form for screen readers: "7 더하기 5" */
export const MATH_OP_SPOKEN: Record<MathOp, string> = { '+': '더하기', '-': '빼기', '*': '곱하기' };

/** Method keys counted for flexibility, in result order, with their praise names */
export const MATH_METHODS = { add: '덧셈', sub: '뺄셈', mul: '곱셈', three: '세 수 식' } as const;
export type MathMethod = keyof typeof MATH_METHODS;
