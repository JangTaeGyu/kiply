import {
  MATH_OP_SPOKEN,
  MATH_OP_TEXT,
  type MathMethod,
  type MathOp,
  type MathRule,
} from '@/types/creative-content/math';

/**
 * The expressions of 식 만들기 (pure functions, shared by the game and the
 * spawn check script).
 *
 * Reading order: an expression is worked out from left to right, and ×
 * may only open a three-number expression (a × b + c, a × b − c, a × b × c).
 * With that rule left to right is also the usual order of operations, so a
 * child never meets a precedence surprise ("2 + 3 × 4") and never learns a
 * wrong one. Subtraction never goes below zero on the way.
 *
 * Same idea: the operands of + and × are sorted, − keeps its order
 * (7 + 5 = 5 + 7, 20 − 8 is not 8 − 20). An expression is written as signed
 * terms, a term being one number or a product, so 9 − 2 + 5 and 5 + 9 − 2
 * are the same idea too.
 */

export interface Expression {
  nums: number[];
  ops: MathOp[];
}

export type Evaluation =
  | { ok: true; value: number }
  /** A subtraction went below zero: `from` − `take` */
  | { ok: false; from: number; take: number };

/** May `next` follow `ops`? × only at the start (or after another ×). */
export function opAllowedAfter(ops: MathOp[], next: MathOp): boolean {
  return next !== '*' || ops.every((op) => op === '*');
}

/** Left to right; stops at the first subtraction that would go below zero. */
export function evaluate({ nums, ops }: Expression): Evaluation {
  let value = nums[0];
  for (let i = 0; i < ops.length; i++) {
    const n = nums[i + 1];
    if (ops[i] === '+') value += n;
    else if (ops[i] === '*') value *= n;
    else if (n > value) return { ok: false, from: value, take: n };
    else value -= n;
  }
  return { ok: true, value };
}

interface Term {
  sign: 1 | -1;
  factors: number[];
}

const termText = (term: Term) => [...term.factors].sort((a, b) => a - b).join('*');
const termValue = (term: Term) => term.factors.reduce((a, b) => a * b, 1);
// Products first, then by value: "3*4+2", "5+7", "5+9-2"
const termOrder = (a: Term, b: Term) =>
  b.factors.length - a.factors.length || termValue(a) - termValue(b) || termText(a).localeCompare(termText(b));

/** Normalized key: "5+7", "20-8", "3*4+2", "5+9-2", "2*3*6" */
export function expressionKey({ nums, ops }: Expression): string {
  const terms: Term[] = [{ sign: 1, factors: [nums[0]] }];
  ops.forEach((op, i) => {
    const n = nums[i + 1];
    if (op === '*') terms[terms.length - 1].factors.push(n);
    else terms.push({ sign: op === '+' ? 1 : -1, factors: [n] });
  });
  const plus = terms.filter((t) => t.sign > 0).sort(termOrder);
  const minus = terms.filter((t) => t.sign < 0).sort(termOrder);
  return plus.map(termText).join('+') + minus.map((t) => `-${termText(t)}`).join('');
}

/** What the child sees, as they built it: "7 + 5", "20 − 8" */
export function expressionLabel({ nums, ops }: Expression): string {
  return nums.map((n, i) => (i === 0 ? `${n}` : `${MATH_OP_TEXT[ops[i - 1]]} ${n}`)).join(' ');
}

/** Spoken form: "7 더하기 5" */
export function expressionSpoken({ nums, ops }: Expression): string {
  return nums.map((n, i) => (i === 0 ? `${n}` : `${MATH_OP_SPOKEN[ops[i - 1]]} ${n}`)).join(' ');
}

/** Read the spoken form back from a label (for the idea tray) */
export function spokenFromLabel(label: string): string {
  return label.replace(/ \+ /g, ' 더하기 ').replace(/ − /g, ' 빼기 ').replace(/ × /g, ' 곱하기 ');
}

/** Method counted for flexibility: the operator of a two-number expression, or 세 수 식 */
export function expressionMethod({ nums, ops }: Expression): MathMethod {
  if (nums.length >= 3) return 'three';
  return ops[0] === '+' ? 'add' : ops[0] === '-' ? 'sub' : 'mul';
}

const OP_SEQUENCES = (rule: MathRule): MathOp[][] => {
  const two = rule.ops.map((op) => [op]);
  if (rule.maxNumbers < 3) return two;
  const three: MathOp[][] = [];
  for (const a of rule.ops) for (const b of rule.ops) if (opAllowedAfter([a], b)) three.push([a, b]);
  return [...two, ...three];
};

/** a op b, left to right; NaN below zero */
const apply = (a: number, op: MathOp, b: number) =>
  op === '+' ? a + b : op === '*' ? a * b : b > a ? NaN : a - b;

/**
 * Every different expression that makes `target` out of `pool` (each entry
 * used at most once), keyed by its normalized key: what the child can build
 * from the numbers on the field. With `mustUse`, only expressions that use
 * that entry (what one new balloon adds).
 */
export function formable(
  pool: number[],
  target: number,
  rule: MathRule,
  mustUse = -1
): Map<string, Expression> {
  const found = new Map<string, Expression>();
  const add = (nums: number[], ops: MathOp[]) => {
    const expression = { nums, ops };
    const key = expressionKey(expression);
    if (!found.has(key)) found.set(key, expression);
  };
  const n = pool.length;
  for (const ops of OP_SEQUENCES(rule)) {
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const ab = apply(pool[i], ops[0], pool[j]);
        if (Number.isNaN(ab)) continue;
        if (ops.length === 1) {
          if (ab === target && (mustUse < 0 || i === mustUse || j === mustUse)) add([pool[i], pool[j]], ops);
          continue;
        }
        for (let m = 0; m < n; m++) {
          if (m === i || m === j) continue;
          if (mustUse >= 0 && i !== mustUse && j !== mustUse && m !== mustUse) continue;
          if (apply(ab, ops[1], pool[m]) === target) add([pool[i], pool[j], pool[m]], ops);
        }
      }
    }
  }
  return found;
}

/** The whole space of a target: any allowed values, repeats included (6 + 6). */
export function allExpressions(target: number, rule: MathRule): Map<string, Expression> {
  const found = new Map<string, Expression>();
  const [lo, hi] = rule.values;
  for (const ops of OP_SEQUENCES(rule)) {
    const size = ops.length + 1;
    const walk = (nums: number[]) => {
      if (nums.length === size) {
        const result = evaluate({ nums, ops });
        if (result.ok && result.value === target) {
          const key = expressionKey({ nums, ops });
          if (!found.has(key)) found.set(key, { nums, ops });
        }
        return;
      }
      for (let v = lo; v <= hi; v++) walk([...nums, v]);
    };
    walk([]);
  }
  return found;
}

/** Numbers of `need` that `have` lacks (multisets) */
function missing(need: number[], have: Map<number, number>): number {
  const left = new Map(have);
  let count = 0;
  for (const n of need) {
    const c = left.get(n) ?? 0;
    if (c > 0) left.set(n, c - 1);
    else count++;
  }
  return count;
}

/**
 * Value for the next number balloon. It favors, in this order: a number that
 * completes an unfound expression with the balloons already up (more for a
 * method the field cannot show yet, so subtraction and multiplication keep
 * turning up), one that completes an expression already found (so a small
 * target still shows several ways), and one that leaves an unfound
 * expression a single number short (so the next balloon can finish it).
 * Once the field can build three unfound expressions, one balloon in five
 * is any value, so the field is not all answers.
 *
 * `space` is allExpressions(target, rule), worked out once per round.
 */
export function pickSpawnValue(
  field: number[],
  target: number,
  rule: MathRule,
  found: Set<string>,
  random: () => number = Math.random,
  space: Map<string, Expression> = allExpressions(target, rule)
): number {
  const [lo, hi] = rule.values;
  const anyValue = () => lo + Math.floor(random() * (hi - lo + 1));

  const now = formable(field, target, rule);
  const nowOpen = [...now.keys()].filter((key) => !found.has(key));
  const nowMethods = new Set(
    nowOpen.map((key) => expressionMethod(now.get(key) as Expression))
  );
  if (nowOpen.length >= 3 && random() < 0.2) return anyValue();

  const counts = new Map<number, number>();
  for (const n of field) counts.set(n, (counts.get(n) ?? 0) + 1);

  // What a new balloon of each value completes (expressions that use it)
  // and, failing that, what it starts (expressions left one number short)
  const complete: { value: number; score: number }[] = [];
  const fallback: { value: number; score: number }[] = [];
  for (let v = lo; v <= hi; v++) {
    let open = 0;
    let again = 0;
    for (const [key, expression] of formable([...field, v], target, rule, field.length)) {
      if (now.has(key)) continue;
      if (found.has(key)) again += 1;
      else open += nowMethods.has(expressionMethod(expression)) ? 2 : 6;
    }
    if (open > 0) {
      // Squared: the best numbers win most of the time, the rest now and then
      complete.push({ value: v, score: open * open });
      continue;
    }
    const withV = new Map(counts);
    withV.set(v, (withV.get(v) ?? 0) + 1);
    let near = 0;
    for (const [key, expression] of space) {
      if (now.has(key) || !expression.nums.includes(v)) continue;
      if (missing(expression.nums, withV) === 1) near += found.has(key) ? 0.25 : 2;
    }
    const score = again + Math.min(near, 8);
    if (score > 0) fallback.push({ value: v, score });
  }

  const pool = complete.length > 0 ? complete : fallback;
  if (pool.length === 0) return anyValue();
  const total = pool.reduce((sum, s) => sum + s.score, 0);
  let roll = random() * total;
  for (const s of pool) {
    roll -= s.score;
    if (roll <= 0) return s.value;
  }
  return pool[pool.length - 1].value;
}
