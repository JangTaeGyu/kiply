'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { GamePlayArea, QuestionBlock, type PlayFlash } from '@/components/game';
import { CreativeReadyScreen, IdeaHeader, IdeaTray, OpGlyph, josa } from '@/components/creative';
import { CloseIcon } from '@/components/icons';
import { useGameEffects, useSound } from '@/hooks';
import { useCreativeSession } from '@/hooks/useCreativeSession';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { BALLOON_SIZE_CONFIG, BALLOON_SPEED_CONFIG, getBalloonColors } from '@/types/accessibility';
import { Difficulty } from '@/types/game';
import {
  MATH_METHODS,
  MATH_OP_SPOKEN,
  MATH_OP_TEXT,
  MATH_RULES,
  type MathOp,
} from '@/types/creative-content/math';
import { BalloonButton } from '@/app/games/math-pop/Balloon';
import {
  allExpressions,
  evaluate,
  expressionKey,
  expressionLabel,
  expressionMethod,
  opAllowedAfter,
  pickSpawnValue,
  spokenFromLabel,
  type Expression,
} from './expression';

/**
 * 식 만들기 (docs/planning/creative-mode.html §4 "01", mockup board 03).
 * Number and operator balloons float up the teal field; the child taps them
 * in turn to build an expression, and every different expression whose value
 * is the target is an idea (7 + 5 and 5 + 7 are one). Nothing is ever wrong:
 * an expression that misses just clears, and balloons that float away come
 * back as new ones.
 */

const GAME_ID = 'math-pop';

/** Operator balloons are yellow; numbers take the other balloon colors (spec §2.2 hex) */
const OP_COLOR = '#FFC83D';

/** Rise speed in px/s before the balloon-speed setting and each lane's ±15% */
const RISE_SPEED = 22;

const DIFFICULTY_NOTE: Record<Difficulty, string> = {
  easy: '목표 6~10 · 더하기(+)로 두 수를 더해요',
  medium: '목표 10~20 · 더하기(+)와 빼기(−)로 만들어요',
  hard: '목표 12~36 · + − × · 숫자 세 개까지, 앞에서부터 차례로 계산해요',
};

const HOW_TO: Record<Difficulty, string[]> = {
  easy: [
    '목표 숫자가 나오면 숫자 풍선과 기호 풍선을 차례로 눌러 식을 만들어요',
    '식의 값이 목표와 같으면 아이디어 하나! 7 + 5와 5 + 7은 같은 식이에요',
    '기호 풍선은 여러 번 쓸 수 있고, 놓친 풍선은 다시 떠올라요',
  ],
  medium: [
    '목표 숫자가 나오면 숫자 풍선과 기호 풍선을 차례로 눌러 식을 만들어요',
    '식의 값이 목표와 같으면 아이디어 하나! 7 + 5와 5 + 7은 같은 식이에요',
    '빼기는 큰 수에서 작은 수를 빼요. 덧셈과 뺄셈, 여러 방법으로 만들어 봐요',
  ],
  hard: [
    '목표 숫자가 나오면 숫자 풍선과 기호 풍선을 차례로 눌러 식을 만들어요',
    '식의 값이 목표와 같으면 아이디어 하나! 7 + 5와 5 + 7은 같은 식이에요',
    '세 수 식은 앞에서부터 차례로 계산해요. 곱하기(×)는 3 × 4 + 2처럼 맨 앞에만 써요',
  ],
};

/** Short screens (320×568): a tighter question block leaves room for the field */
const COMPACT_QUESTION = '[@media(max-height:700px)]:min-h-24 [@media(max-height:700px)]:py-2';

type Token = { kind: 'num'; value: number } | { kind: 'op'; op: MathOp };

interface FieldBalloon {
  id: number;
  token: Token;
  lane: number;
  /** Top-left of the hit box in the field, px */
  x: number;
  y: number;
  color: string;
  /** Keyboard number (1–9) while a number balloon is on screen; it keeps it until it leaves */
  keySlot?: number;
}

interface Message {
  text: string;
  tone: 'hint' | 'found';
  key: number;
}

interface FieldSize {
  width: number;
  height: number;
}

const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const shuffle = <T,>(items: T[]): T[] => [...items].sort(() => Math.random() - 0.5);

/**
 * Keyboard numbers that stay put: a number balloon gets the lowest free
 * number (1–9) when it comes on screen, newcomers left to right, and keeps
 * it until it pops or leaves — so the badge a child reads is still the key
 * when they press it.
 */
function assignKeySlots(field: FieldBalloon[], height: number, diameter: number): FieldBalloon[] {
  const onScreen = (b: FieldBalloon) =>
    b.token.kind === 'num' && b.y < height - diameter * 0.5 && b.y > -diameter * 0.5;
  const used = new Set(field.filter((b) => b.keySlot && onScreen(b)).map((b) => b.keySlot));
  const newcomers = field.filter((b) => onScreen(b) && !b.keySlot).sort((a, b) => a.x - b.x);
  if (newcomers.length === 0 && field.every((b) => !b.keySlot || onScreen(b))) return field;

  const given = new Map<number, number>();
  let slot = 1;
  for (const balloon of newcomers) {
    while (used.has(slot)) slot++;
    if (slot > 9) break;
    given.set(balloon.id, slot);
    used.add(slot);
  }
  return field.map((b) => {
    if (given.has(b.id)) return { ...b, keySlot: given.get(b.id) };
    if (b.keySlot && !onScreen(b)) return { ...b, keySlot: undefined };
    return b;
  });
}

const toExpression = (tokens: Token[]): Expression => ({
  nums: tokens.flatMap((t) => (t.kind === 'num' ? [t.value] : [])),
  ops: tokens.flatMap((t) => (t.kind === 'op' ? [t.op] : [])),
});

const tokenSpoken = (token: Token) =>
  token.kind === 'num' ? `숫자 ${token.value}` : `기호 ${MATH_OP_SPOKEN[token.op]}`;

export function MathPopCreate() {
  const { settings: a11y } = useAccessibilityStore();
  const { playSound } = useSound();
  const effects = useGameEffects();

  const session = useCreativeSession({
    gameId: GAME_ID,
    methodLabels: MATH_METHODS,
  });
  const rule = MATH_RULES[session.difficulty];

  // Balloon geometry follows the accessibility settings, as in the classic game
  const sizeConfig = BALLOON_SIZE_CONFIG[a11y.balloonSize];
  const touchPadding = a11y.enlargedTouchArea ? 16 : 0;
  const hitWidth = sizeConfig.width + touchPadding * 2;
  // The string hangs past the hit box (0.45 × diameter below the circle)
  const spacing = touchPadding + sizeConfig.width * 1.45 + touchPadding + 28;
  const numberColors = useMemo(
    () => getBalloonColors(a11y.colorMode).filter((c) => c !== OP_COLOR),
    [a11y.colorMode]
  );
  const edged = a11y.highContrast || a11y.colorMode === 'highContrast';
  const speed = RISE_SPEED * BALLOON_SPEED_CONFIG[a11y.balloonSpeed];

  const [target, setTarget] = useState(10);
  const [balloons, setBalloons] = useState<FieldBalloon[]>([]);
  const [tokens, setTokens] = useState<Token[]>([]);
  const [locked, setLocked] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [flash, setFlash] = useState<PlayFlash>(null);
  const [announce, setAnnounce] = useState('');

  // The rise loop and the tap handler both work on the latest field, so it
  // lives in refs and is mirrored to state for rendering.
  const fieldRef = useRef<HTMLDivElement>(null);
  const sizeRef = useRef<FieldSize>({ width: 0, height: 0 });
  const balloonsRef = useRef<FieldBalloon[]>([]);
  const lanesRef = useRef<number[]>([]);
  const tokensRef = useRef<Token[]>([]);
  const targetRef = useRef(10);
  const spaceRef = useRef<Map<string, Expression>>(new Map());
  const foundRef = useRef<Set<string>>(new Set());
  const lockedRef = useRef(false);
  const seededRef = useRef(false);
  const nextIdRef = useRef(1);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const later = useCallback((fn: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timersRef.current.delete(timer);
      fn();
    }, ms);
    timersRef.current.add(timer);
  }, []);

  const commitBalloons = useCallback((next: FieldBalloon[]) => {
    balloonsRef.current = next;
    setBalloons(next);
  }, []);
  const commitTokens = useCallback((next: Token[]) => {
    tokensRef.current = next;
    setTokens(next);
  }, []);
  const lock = useCallback((value: boolean) => {
    lockedRef.current = value;
    setLocked(value);
  }, []);

  const say = useCallback((text: string, tone: Message['tone'] = 'hint') => {
    setMessage({ text, tone, key: Date.now() });
    if (tone === 'hint') setAnnounce(text);
  }, []);

  // --- the field -----------------------------------------------------------

  /** Lanes across the field: a balloon never shares its lane's x with another one's */
  const laneLayout = useCallback(() => {
    const { width } = sizeRef.current;
    const count = Math.max(3, Math.min(6, Math.floor((width - 8) / (hitWidth + 6))));
    const laneWidth = (width - 8) / count;
    while (lanesRef.current.length < count) lanesRef.current.push(0.85 + Math.random() * 0.3);
    return { count, laneWidth };
  }, [hitWidth]);

  const makeBalloon = useCallback(
    (token: Token, lane: number, y: number, laneWidth: number): FieldBalloon => ({
      id: nextIdRef.current++,
      token,
      lane,
      x: 4 + lane * laneWidth + Math.random() * Math.max(0, laneWidth - hitWidth),
      y,
      color: token.kind === 'op' ? OP_COLOR : numberColors[rand(0, numberColors.length - 1)],
    }),
    [hitWidth, numberColors]
  );

  const numberValues = (field: FieldBalloon[]) =>
    field.flatMap((b) => (b.token.kind === 'num' ? [b.token.value] : []));

  /** Fill the field at the start of a round: spread over its height, some still below. */
  const seedField = useCallback(() => {
    const { height } = sizeRef.current;
    const { count, laneWidth } = laneLayout();
    const items: Token[] = [];
    rule.ops.forEach((op) => {
      for (let i = 0; i < rule.opBalloons; i++) items.push({ kind: 'op', op });
    });
    const values: number[] = [];
    while (values.length < rule.numberBalloons) {
      values.push(pickSpawnValue(values, targetRef.current, rule, foundRef.current, Math.random, spaceRef.current));
    }
    values.forEach((value) => items.push({ kind: 'num', value }));

    // Rows spread over the whole height (never closer than a balloon and its
    // string), each lane starting at its own height
    const lanes = shuffle(Array.from({ length: count }, (_, i) => i));
    const rows = Math.ceil(items.length / count);
    const rowGap = Math.max(spacing, (height * 0.92) / rows);
    const offsets = lanes.map(() => height * 0.04 + Math.random() * rowGap * 0.9);
    const placed: FieldBalloon[] = [];
    shuffle(items).forEach((token, i) => {
      const lane = lanes[i % count];
      const row = Math.floor(i / count);
      placed.push(makeBalloon(token, lane, offsets[i % count] + row * rowGap, laneWidth));
    });
    commitBalloons(placed);
  }, [laneLayout, rule, spacing, makeBalloon, commitBalloons]);

  /**
   * Keep the field full: an operator of each kind always on its way up, and
   * the number balloons topped up with values that make new expressions.
   * New balloons start just under the field, in a lane with room.
   */
  const topUp = useCallback(
    (field: FieldBalloon[]): FieldBalloon[] => {
      const { height } = sizeRef.current;
      const { count, laneWidth } = laneLayout();
      const lowest = Array.from({ length: count }, () => -Infinity);
      field.forEach((b) => {
        if (b.lane < count) lowest[b.lane] = Math.max(lowest[b.lane], b.y);
      });
      const freeLane = () => {
        const open = lowest
          .map((y, lane) => ({ lane, room: height - y }))
          .filter(({ room }) => room >= spacing);
        if (open.length === 0) return -1;
        return open[rand(0, open.length - 1)].lane;
      };

      const next = [...field];
      const spawn = (token: Token) => {
        const lane = freeLane();
        if (lane < 0) return false;
        const balloon = makeBalloon(token, lane, height + 4, laneWidth);
        lowest[lane] = balloon.y;
        next.push(balloon);
        return true;
      };

      for (const op of rule.ops) {
        // An operator near the top is about to leave: send the next one up now
        const fresh = next.filter(
          (b) => b.token.kind === 'op' && b.token.op === op && b.y > height * 0.35
        ).length;
        for (let i = fresh; i < rule.opBalloons; i++) spawn({ kind: 'op', op });
      }
      while (next.filter((b) => b.token.kind === 'num').length < rule.numberBalloons) {
        const value = pickSpawnValue(
          numberValues(next),
          targetRef.current,
          rule,
          foundRef.current,
          Math.random,
          spaceRef.current
        );
        if (!spawn({ kind: 'num', value })) break;
      }
      return next;
    },
    [laneLayout, rule, spacing, makeBalloon]
  );

  // Field size, for lanes and for where balloons enter and leave
  useEffect(() => {
    const element = fieldRef.current;
    if (!element) return;
    const measure = () => {
      sizeRef.current = { width: element.clientWidth, height: element.clientHeight };
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [session.state]);

  // The loop reads the latest settings and helpers through a ref, so a
  // re-render (every frame) never restarts it
  const loopRef = useRef({ speed, spacing, seedField, topUp, diameter: sizeConfig.width });
  loopRef.current = { speed, spacing, seedField, topUp, diameter: sizeConfig.width };

  // The rise loop: balloons float up, the ones that leave the top are simply
  // gone (no penalty), and every 300ms the field is topped up.
  useEffect(() => {
    if (session.state !== 'playing') return;
    let frame = 0;
    let last = performance.now();
    let sinceTopUp = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { height } = sizeRef.current;
      const loop = loopRef.current;

      if (height > 0) {
        if (!seededRef.current) {
          seededRef.current = true;
          loop.seedField();
        } else {
          let field = balloonsRef.current
            .map((b) => ({ ...b, y: b.y - loop.speed * (lanesRef.current[b.lane] ?? 1) * dt }))
            .filter((b) => b.y > -loop.spacing);
          sinceTopUp += dt;
          if (sinceTopUp > 0.3) {
            sinceTopUp = 0;
            field = loop.topUp(field);
          }
          commitBalloons(assignKeySlots(field, height, loop.diameter));
        }
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [session.state, commitBalloons]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach(clearTimeout);
      timers.clear();
    };
  }, []);

  // --- the round -----------------------------------------------------------

  const startRound = () => {
    const goal = rand(rule.targets[0], rule.targets[1]);
    targetRef.current = goal;
    spaceRef.current = allExpressions(goal, rule);
    foundRef.current = new Set();
    seededRef.current = false;
    lanesRef.current = [];
    setTarget(goal);
    commitBalloons([]);
    commitTokens([]);
    lock(false);
    setMessage(null);
    setFlash(null);
    setAnnounce('');
    session.start();
  };

  /** Show the expression for a moment, then clear it — never a penalty. */
  const release = useCallback(
    (text: string) => {
      lock(true);
      say(text);
      later(() => {
        commitTokens([]);
        lock(false);
      }, 900);
    },
    [lock, say, later, commitTokens]
  );

  const clearExpression = useCallback(() => {
    if (lockedRef.current || tokensRef.current.length === 0) return;
    playSound('click');
    commitTokens([]);
    setMessage(null);
    setAnnounce('식을 지웠어요');
  }, [playSound, commitTokens]);

  /** A complete expression: an idea if it makes the target, otherwise a gentle line. */
  const check = useCallback(
    (next: Token[], from: FieldBalloon) => {
      const expression = toExpression(next);
      if (expression.nums.length < 2) return;
      const goal = targetRef.current;
      const label = expressionLabel(expression);
      const result = evaluate(expression);

      if (!result.ok) {
        release(`${result.from}에서 ${josa(result.take, '을/를')} 뺄 수 없어요. 큰 수에서 빼 볼까?`);
        return;
      }

      if (result.value !== goal) {
        if (expression.nums.length < rule.maxNumbers) {
          say(`지금까지 ${result.value} · 기호와 숫자를 더 골라도 돼요`);
          return;
        }
        release(`${label} = ${result.value}. ${josa(goal, '이/가')} 되는 식을 찾아볼까?`);
        return;
      }

      const key = expressionKey(expression);
      const submitted = session.submitIdea(key, label, expressionMethod(expression));
      if (submitted.duplicate) {
        const earlier = session.ideas.find((idea) => idea.key === key)?.label;
        release(
          earlier && earlier !== label
            ? `${josa(label, '은/는')} ${josa(earlier, '과/와')} 같은 식이에요. 다른 식도 찾아볼까?`
            : `${josa(label, '은/는')} 이미 만들었어요. 다른 식도 찾아볼까?`
        );
        return;
      }
      if (!submitted.accepted) return;

      // Accepted: a green beat over the field, then the expression clears
      foundRef.current.add(key);
      lock(true);
      setFlash('correct');
      say(submitted.isNew ? `새 식! ${label} = ${goal}` : `찾았다! ${label} = ${goal}`, 'found');

      const rect = fieldRef.current?.getBoundingClientRect();
      if (rect) {
        const radius = sizeConfig.width / 2;
        effects.burst(rect.left + from.x + touchPadding + radius, rect.top + from.y + touchPadding + radius, from.color);
      }

      const allFound = [...spaceRef.current.keys()].every((k) => foundRef.current.has(k));
      later(() => {
        setFlash(null);
        commitTokens([]);
        if (allFound) {
          say(`${josa(goal, '을/를')} 만드는 식을 모두 찾았어요!`);
          later(() => session.finish(), 1600);
        } else {
          lock(false);
        }
      }, 800);
    },
    [rule.maxNumbers, session, release, say, lock, later, commitTokens, effects, sizeConfig.width, touchPadding]
  );

  /** A tap on a balloon (or its key): numbers pop into the expression, operators stay up. */
  const handleToken = useCallback(
    (token: Token, balloon?: FieldBalloon) => {
      if (session.state !== 'playing' || lockedRef.current) return;
      const current = tokensRef.current;
      const wantsNumber = current.length % 2 === 0;

      if (token.kind === 'op') {
        if (wantsNumber) {
          say(current.length === 0 ? '숫자 풍선부터 골라요' : '이번엔 숫자 풍선을 골라요');
          return;
        }
        const ops = toExpression(current).ops;
        if (!opAllowedAfter(ops, token.op)) {
          say('곱하기(×)는 식의 맨 앞에만 써요. 3 × 4 + 2처럼요');
          return;
        }
        playSound('click');
        commitTokens([...current, token]);
        setAnnounce(`${tokenSpoken(token)}`);
        return;
      }

      if (!wantsNumber) {
        say(`이번엔 기호 풍선(${rule.ops.map((op) => MATH_OP_TEXT[op]).join(' ')})을 골라요`);
        return;
      }

      playSound('pop');
      if (balloon) commitBalloons(balloonsRef.current.filter((b) => b.id !== balloon.id));
      const next = [...current, token];
      commitTokens(next);
      if (next.length === 1) setAnnounce(tokenSpoken(token));
      check(next, balloon ?? { id: 0, token, lane: 0, x: sizeRef.current.width / 2, y: 0, color: OP_COLOR });
    },
    [session.state, rule.ops, say, playSound, commitTokens, commitBalloons, check]
  );

  // Keyboard play: 1–9 pick the number balloon wearing that number, + − ×
  // (or * x) add an operator, Backspace / Escape clear the expression.
  useEffect(() => {
    if (!a11y.keyboardEnabled || session.state !== 'playing') return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Backspace' || event.key === 'Escape' || event.key === 'Delete') {
        clearExpression();
        return;
      }
      const op: MathOp | null =
        event.key === '+' ? '+' : event.key === '-' ? '-' : ['*', 'x', 'X'].includes(event.key) ? '*' : null;
      if (op) {
        if (rule.ops.includes(op)) handleToken({ kind: 'op', op });
        return;
      }
      const slot = parseInt(event.key, 10);
      if (Number.isNaN(slot) || slot < 1 || slot > 9) return;
      const balloon = balloonsRef.current.find((b) => b.keySlot === slot);
      if (balloon) handleToken(balloon.token, balloon);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [a11y.keyboardEnabled, session.state, rule.ops, handleToken, clearExpression]);

  if (session.state === 'ready') {
    return (
      <CreativeReadyScreen
        gameId={GAME_ID}
        difficulty={session.difficulty}
        onDifficultyChange={session.setDifficulty}
        difficultyNote={DIFFICULTY_NOTE[session.difficulty]}
        timed={session.timed}
        onTimedChange={session.setTimed}
        howTo={HOW_TO[session.difficulty]}
        onStart={startRound}
      />
    );
  }

  const maxTokens = rule.maxNumbers * 2 - 1;
  const showSlot = !locked && tokens.length < maxTokens;
  const slotIsNumber = tokens.length % 2 === 0;
  const found = flash === 'correct';

  return (
    <div className="flex flex-1 flex-col">
      <IdeaHeader
        {...session.headerProps}
        action={session.timed ? undefined : { label: '끝내기', onClick: () => session.finish() }}
      />

      <QuestionBlock
        label="목표 숫자"
        size="md"
        className={`px-4 ${COMPACT_QUESTION}`}
        footer={
          <div className="flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-1">
              {/* The expression so far: ink tiles, a dashed next slot, the target */}
              <div className="flex items-center gap-1" aria-hidden="true">
                {tokens.map((token, i) =>
                  token.kind === 'num' ? (
                    <div
                      key={i}
                      className="flex h-11 min-w-10 items-center justify-center bg-ink px-1 font-display text-2xl leading-none text-on-dark tabular-nums"
                    >
                      {token.value}
                    </div>
                  ) : (
                    <div key={i} className="flex h-11 w-7 items-center justify-center bg-ink text-on-dark">
                      <OpGlyph op={token.op} size={16} />
                    </div>
                  )
                )}
                {showSlot && (
                  <div
                    className={`h-11 outline-2 -outline-offset-2 outline-ink outline-dashed ${
                      slotIsNumber ? 'w-10' : 'w-7'
                    }`}
                  />
                )}
                <svg viewBox="0 0 16 24" width={14} height={20} aria-hidden="true" className="mx-0.5 block">
                  <path d="M2 9h12M2 15h12" stroke="currentColor" strokeWidth={3.2} />
                </svg>
                <div
                  className={`flex h-11 min-w-10 items-center justify-center px-1 font-display text-2xl leading-none tabular-nums ${
                    found ? 'bg-block-green' : 'bg-surface'
                  }`}
                >
                  {target}
                </div>
              </div>
              <p className="sr-only">
                {tokens.length > 0
                  ? `지금 식: ${tokens.map((t) => (t.kind === 'num' ? t.value : MATH_OP_SPOKEN[t.op])).join(' ')}`
                  : '아직 고른 풍선이 없어요'}
              </p>
              <button
                type="button"
                onClick={clearExpression}
                disabled={tokens.length === 0 || locked}
                aria-label="식 지우기"
                className="press touch-target ml-1 flex h-12 flex-col items-center justify-center bg-surface px-1.5 text-ink"
              >
                <CloseIcon size={18} strokeWidth={3} />
                <span className="text-2xs font-extrabold leading-tight">지우기</span>
              </button>
            </div>
            <p key={message?.key} className="min-h-4 text-xs font-extrabold leading-4 break-keep">
              {message?.text ?? '풍선을 차례로 눌러 식을 만들어요'}
            </p>
          </div>
        }
      >
        <div className="text-[clamp(30px,9vw,38px)] leading-[1.1]">{josa(target, '을/를')} 만들어요</div>
      </QuestionBlock>

      <GamePlayArea gameId={GAME_ID} flash={flash}>
        {/* isolate: balloons stay under the question block's layer */}
        <div ref={fieldRef} className="relative isolate flex-1 overflow-hidden">
          <AnimatePresence>
            {balloons.map((balloon) => {
              const { token } = balloon;
              return (
                <BalloonButton
                  key={balloon.id}
                  value={token.kind === 'num' ? token.value : 0}
                  content={token.kind === 'op' ? <OpGlyph op={token.op} size="1.15em" /> : undefined}
                  x={balloon.x}
                  y={balloon.y}
                  color={balloon.color}
                  label={token.kind === 'num' ? `숫자 ${token.value}` : `기호 ${MATH_OP_SPOKEN[token.op]}`}
                  diameter={sizeConfig.width}
                  height={sizeConfig.height}
                  touchPadding={touchPadding}
                  keyNumber={a11y.keyboardEnabled ? balloon.keySlot : undefined}
                  edged={edged}
                  pulse={false}
                  onTap={() => handleToken(token, balloon)}
                />
              );
            })}
          </AnimatePresence>
        </div>

        {/* Gentle hints for screen readers; accepted ideas are announced by the tray */}
        <div className="sr-only" aria-live="polite">
          {announce}
        </div>
      </GamePlayArea>

      <IdeaTray
        ideas={session.ideas}
        noun="식"
        emptyHint="만든 식이 여기에 모여요"
        describe={(idea) => spokenFromLabel(idea.label)}
      />
    </div>
  );
}
