'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { GamePlayArea, QuestionBlock, type PlayFlash } from '@/components/game';
import { CreativeReadyScreen, IdeaHeader, IdeaTray, josa, OpGlyph } from '@/components/creative';
import { useGameEffects, useSound } from '@/hooks';
import { useCreativeSession } from '@/hooks/useCreativeSession';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { BalloonSize } from '@/types/accessibility';
import { Difficulty } from '@/types/game';
import { MoleHole } from '@/app/games/mole-math/MoleHole';

/**
 * 10 만들기 두더지 (docs/planning/creative-mode.html §4 "05", mockup board 07).
 * Moles rise holding numbers; the child picks two or three whose sum is the
 * target. Every different combination is an idea (3 + 7 and 7 + 3 are the
 * same one). Nothing is ever wrong: an over-full pick just clears.
 */

const GAME_ID = 'mole-math';
const HOLES = 9;

interface Rule {
  /** Target range, inclusive; one target per round */
  targets: [number, number];
  /** How many moles make a combination */
  sizes: number[];
  /** Lowest number on a sign (higher targets need bigger numbers) */
  minValue: number;
  /** Moles kept up at once */
  visible: number;
  /** How long an unpicked mole stays up (ms), before up to 1.5s of jitter */
  lifetime: number;
}

const RULES: Record<Difficulty, Rule> = {
  easy: { targets: [10, 10], sizes: [2], minValue: 1, visible: 4, lifetime: 6000 },
  medium: { targets: [10, 15], sizes: [2, 3], minValue: 1, visible: 5, lifetime: 5500 },
  hard: { targets: [15, 20], sizes: [3], minValue: 2, visible: 5, lifetime: 5500 },
};

const DIFFICULTY_NOTE: Record<Difficulty, string> = {
  easy: '목표 10 · 두 마리로 만들어요',
  medium: '목표 10~15 · 두 마리나 세 마리로 만들어요',
  hard: '목표 15~20 · 세 마리로 만들어요',
};

const PICK_LABEL: Record<Difficulty, string> = {
  easy: '두더지 두 마리를 골라요',
  medium: '두더지 두세 마리를 골라요',
  hard: '두더지 세 마리를 골라요',
};

const METHOD_LABELS = { two: '두 마리', three: '세 마리' };

const HOW_TO = [
  '숫자 팻말을 든 두더지가 올라와요',
  '두더지를 골라 더한 값이 목표 숫자가 되면 한 조합!',
  '같은 조합은 한 번만 세요. 처음 찾은 조합엔 "새"가 붙어요',
];

/** Mole width per balloon-size setting, as in the classic game */
const MOLE_WIDTH: Record<BalloonSize, string> = {
  small: 'min(62cqw, 60cqh)',
  medium: 'min(74cqw, 70cqh)',
  large: 'min(84cqw, 80cqh)',
};

/** Short screens (320×568): a tighter question block leaves room for the field */
const COMPACT_QUESTION = '[@media(max-height:700px)]:min-h-24 [@media(max-height:700px)]:py-2';

interface Hole {
  id: number;
  value: number;
  isVisible: boolean;
  /** Part of a combination just found: stays up under its check mark */
  isHit: boolean;
  /** When it went up, plus jitter: it goes down after the rule's lifetime */
  shownAt: number;
}

interface Message {
  text: string;
  tone: 'hint' | 'found';
  key: number;
}

const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const shuffle = <T,>(items: T[]): T[] => [...items].sort(() => Math.random() - 0.5);

/** Normalized key and label of a pick: 7, 3 → "3+7" / "3 + 7" */
const comboKey = (values: number[]) => [...values].sort((a, b) => a - b).join('+');
const comboLabel = (values: number[]) => [...values].sort((a, b) => a - b).join(' + ');

/** Every combination (sorted, repeats allowed) of the allowed sizes that sums to target. */
function allCombos(target: number, sizes: number[], minValue: number): number[][] {
  const combos: number[][] = [];
  const walk = (size: number, from: number, left: number, picked: number[]) => {
    if (picked.length === size) {
      if (left === 0) combos.push(picked);
      return;
    }
    for (let v = from; v <= 9 && v <= left; v++) walk(size, v, left - v, [...picked, v]);
  };
  for (const size of sizes) walk(size, minValue, target, []);
  return combos;
}

/** A hole with its mole up, holding `value` */
const show = (hole: Hole, value: number, now: number): Hole => ({
  ...hole,
  value,
  isVisible: true,
  isHit: false,
  shownAt: now + rand(0, 1500),
});

const emptyHoles = (): Hole[] =>
  Array.from({ length: HOLES }, (_, id) => ({ id, value: 1, isVisible: false, isHit: false, shownAt: 0 }));

export function MoleMathCreate() {
  const { settings: a11y } = useAccessibilityStore();
  const { playSound } = useSound();
  const effects = useGameEffects();

  const session = useCreativeSession({
    gameId: GAME_ID,
    methodLabels: METHOD_LABELS,
    countUnit: '조합',
  });
  const rule = RULES[session.difficulty];

  const [target, setTarget] = useState(10);
  const [holes, setHoles] = useState<Hole[]>(emptyHoles);
  const [picked, setPicked] = useState<number[]>([]);
  const [message, setMessage] = useState<Message | null>(null);
  const [marks, setMarks] = useState<Record<number, number>>({});
  const [flash, setFlash] = useState<PlayFlash>(null);
  const [announce, setAnnounce] = useState('');

  // The pop loop and the pick handler both work on the latest board, so the
  // board lives in refs and is mirrored to state for rendering.
  const holesRef = useRef<Hole[]>(holes);
  const pickedRef = useRef<number[]>([]);
  const targetRef = useRef(10);
  const combosRef = useRef<number[][]>([]);
  const foundRef = useRef<Set<string>>(new Set());
  const lockedRef = useRef(false);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const later = useCallback((fn: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timersRef.current.delete(timer);
      fn();
    }, ms);
    timersRef.current.add(timer);
  }, []);

  const commitHoles = useCallback((next: Hole[]) => {
    holesRef.current = next;
    setHoles(next);
  }, []);
  const commitPicked = useCallback((next: number[]) => {
    pickedRef.current = next;
    setPicked(next);
  }, []);

  const say = useCallback((text: string, tone: Message['tone'] = 'hint') => {
    setMessage({ text, tone, key: Date.now() });
    if (tone === 'hint') setAnnounce(text);
  }, []);

  /** A combination of the moles up now that has not been found this round. */
  const hasOpenCombo = useCallback((board: Hole[]): boolean => {
    const values = board.filter((h) => h.isVisible && !h.isHit).map((h) => h.value);
    const goal = targetRef.current;
    const found = foundRef.current;
    for (let i = 0; i < values.length; i++) {
      for (let j = i + 1; j < values.length; j++) {
        if (rule.sizes.includes(2) && values[i] + values[j] === goal && !found.has(comboKey([values[i], values[j]]))) {
          return true;
        }
        if (!rule.sizes.includes(3)) continue;
        for (let k = j + 1; k < values.length; k++) {
          const trio = [values[i], values[j], values[k]];
          if (trio[0] + trio[1] + trio[2] === goal && !found.has(comboKey(trio))) return true;
        }
      }
    }
    return false;
  }, [rule.sizes]);

  /** Numbers that would complete an unfound combination with the moles already up. */
  const helpfulValues = useCallback((board: Hole[]): number[] => {
    const values = board.filter((h) => h.isVisible && !h.isHit).map((h) => h.value);
    const goal = targetRef.current;
    const found = foundRef.current;
    const ok = (need: number, rest: number[]) =>
      need >= rule.minValue && need <= 9 && !found.has(comboKey([...rest, need]));
    const result: number[] = [];
    for (let i = 0; i < values.length; i++) {
      if (rule.sizes.includes(2) && ok(goal - values[i], [values[i]])) result.push(goal - values[i]);
      if (!rule.sizes.includes(3)) continue;
      for (let j = i + 1; j < values.length; j++) {
        const need = goal - values[i] - values[j];
        if (ok(need, [values[i], values[j]])) result.push(need);
      }
    }
    return result;
  }, [rule.minValue, rule.sizes]);

  /**
   * One beat of the field: tired moles go down, new ones come up (often with
   * a number that completes a combination), and if no unfound combination is
   * left on the field, one is put there.
   */
  const step = useCallback(() => {
    // Every combination found: the field holds still until the round ends
    if (combosRef.current.every((c) => foundRef.current.has(comboKey(c)))) return;
    const now = Date.now();
    const pickedSet = new Set(pickedRef.current);
    let board = holesRef.current.map((h) =>
      h.isVisible && !h.isHit && !pickedSet.has(h.id) && now - h.shownAt > rule.lifetime
        ? { ...h, isVisible: false }
        : h
    );

    const up = board.filter((h) => h.isVisible).length;
    if (up < rule.visible) {
      const hidden = shuffle(board.filter((h) => !h.isVisible));
      if (hidden[0]) {
        const helpful = helpfulValues(board);
        const value =
          helpful.length > 0 && Math.random() < 0.6
            ? helpful[rand(0, helpful.length - 1)]
            : rand(rule.minValue, 9);
        board = board.map((h) => (h.id === hidden[0].id ? show(h, value, now) : h));
      }
    }

    if (!hasOpenCombo(board)) {
      const hidden = shuffle(board.filter((h) => !h.isVisible));
      const helpful = helpfulValues(board);
      const open = shuffle(combosRef.current.filter((c) => !foundRef.current.has(comboKey(c))));
      const whole = open.find((c) => c.length <= hidden.length);

      if (helpful.length > 0 && hidden[0]) {
        // One more mole completes a combination with the ones up
        const value = helpful[rand(0, helpful.length - 1)];
        board = board.map((h) => (h.id === hidden[0].id ? show(h, value, now) : h));
      } else if (whole) {
        // Put a whole unfound combination up
        const ids = hidden.slice(0, whole.length).map((h) => h.id);
        board = board.map((h) => {
          const at = ids.indexOf(h.id);
          return at >= 0 ? show(h, whole[at], now) : h;
        });
      } else if (open.length > 0) {
        // No room: the oldest unpicked mole goes down, the next beat fills it
        const oldest = board
          .filter((h) => h.isVisible && !h.isHit && !pickedSet.has(h.id))
          .sort((a, b) => a.shownAt - b.shownAt)[0];
        if (oldest) board = board.map((h) => (h.id === oldest.id ? { ...h, isVisible: false } : h));
      }
    }

    commitHoles(board);
  }, [rule.lifetime, rule.visible, rule.minValue, helpfulValues, hasOpenCombo, commitHoles]);

  const startRound = () => {
    const goal = rand(rule.targets[0], rule.targets[1]);
    targetRef.current = goal;
    combosRef.current = allCombos(goal, rule.sizes, rule.minValue);
    foundRef.current = new Set();
    lockedRef.current = false;
    setTarget(goal);
    commitHoles(emptyHoles());
    commitPicked([]);
    setMarks({});
    setMessage(null);
    setFlash(null);
    setAnnounce('');
    session.start();
  };

  // The field's beat while the round runs
  useEffect(() => {
    if (session.state !== 'playing') return;
    const first = setTimeout(step, 300);
    const beat = setInterval(step, 1100);
    return () => {
      clearTimeout(first);
      clearInterval(beat);
    };
  }, [session.state, step]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach(clearTimeout);
      timers.clear();
    };
  }, []);

  /** Show the pick for a moment, then let it go — never a penalty. */
  const releasePick = useCallback((text: string) => {
    lockedRef.current = true;
    say(text);
    later(() => {
      commitPicked([]);
      lockedRef.current = false;
    }, 450);
  }, [later, say, commitPicked]);

  const handleMole = useCallback((id: number, element?: Element | null) => {
    if (session.state !== 'playing' || lockedRef.current) return;
    const hole = holesRef.current[id];
    if (!hole || !hole.isVisible || hole.isHit) return;

    const current = pickedRef.current;
    if (current.includes(id)) {
      commitPicked(current.filter((p) => p !== id));
      playSound('click');
      return;
    }

    playSound('pop');
    const next = [...current, id];
    commitPicked(next);

    const values = next.map((p) => holesRef.current[p].value);
    const sum = values.reduce((a, b) => a + b, 0);
    const goal = targetRef.current;
    const maxSize = Math.max(...rule.sizes);

    if (sum === goal && rule.sizes.includes(next.length)) {
      const key = comboKey(values);
      const label = comboLabel(values);
      const result = session.submitIdea(key, label, next.length === 2 ? 'two' : 'three');

      if (result.duplicate) {
        releasePick(`${josa(label, '은/는')} 이미 찾았어요. 다른 조합도 찾아볼까?`);
        return;
      }

      // Accepted: check marks over the moles, a green beat, then they go down
      foundRef.current.add(key);
      lockedRef.current = true;
      commitHoles(holesRef.current.map((h) => (next.includes(h.id) ? { ...h, isHit: true } : h)));
      const markKey = Date.now();
      setMarks(Object.fromEntries(next.map((p) => [p, markKey])));
      setFlash('correct');
      say(result.isNew ? `새 조합! ${label} = ${goal}` : `찾았다! ${label} = ${goal}`, 'found');

      if (element) {
        const rect = element.getBoundingClientRect();
        effects.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, '#FFC83D');
      }

      const allFound = combosRef.current.every((c) => foundRef.current.has(comboKey(c)));
      later(() => {
        setFlash(null);
        setMarks({});
        commitPicked([]);
        commitHoles(
          holesRef.current.map((h) => (next.includes(h.id) ? { ...h, isHit: false, isVisible: false } : h))
        );
        if (allFound) {
          say(`${josa(goal, '을/를')} 만드는 조합을 모두 찾았어요!`, 'hint');
          later(() => session.finish(), 1600);
        } else {
          lockedRef.current = false;
        }
      }, 700);
      return;
    }

    if (sum === goal) {
      // Hard mode: two moles that already make the target
      releasePick('세 마리로 만들어 볼까?');
    } else if (sum > goal) {
      releasePick(`${sum}! ${goal}보다 커요. 다른 조합도 찾아볼까?`);
    } else if (next.length >= maxSize) {
      releasePick(`${sum}! ${goal}보다 작아요. 다시 골라 볼까?`);
    }
  }, [session, rule.sizes, playSound, effects, later, releasePick, say, commitHoles, commitPicked]);

  // Keyboard play: 1-9 pick the holes left-to-right, top-to-bottom; Backspace
  // or Escape lets the pick go.
  useEffect(() => {
    if (!a11y.keyboardEnabled || session.state !== 'playing') return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Backspace' || event.key === 'Escape') {
        if (!lockedRef.current) commitPicked([]);
        return;
      }
      const index = parseInt(event.key, 10) - 1;
      if (Number.isNaN(index) || index < 0 || index >= HOLES) return;
      handleMole(index, document.getElementById(`mole-${index}`));
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [a11y.keyboardEnabled, session.state, handleMole, commitPicked]);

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

  const maxSize = Math.max(...rule.sizes);
  const pickedValues = picked.map((id) => holes[id]?.value ?? 0);
  const found = flash === 'correct';

  return (
    <div className="flex flex-1 flex-col">
      <IdeaHeader
        {...session.headerProps}
        action={session.timed ? undefined : { label: '끝내기', onClick: () => session.finish() }}
      />

      <QuestionBlock
        label={PICK_LABEL[session.difficulty]}
        size="md"
        className={COMPACT_QUESTION}
        footer={
          <div className="flex flex-col items-center gap-1.5">
            {/* The pick as an equation: ink tiles, dashed empty slots, the target */}
            <div className="flex items-center gap-1" aria-hidden="true">
              {Array.from({ length: maxSize }).map((_, i) => (
                <div key={i} className="flex items-center gap-1">
                  {i > 0 && (
                    <div className="flex w-4 justify-center">
                      <OpGlyph op="+" size={14} />
                    </div>
                  )}
                  {pickedValues[i] !== undefined ? (
                    <div className="flex h-11 w-11 items-center justify-center bg-ink font-display text-2xl leading-none text-on-dark tabular-nums">
                      {pickedValues[i]}
                    </div>
                  ) : (
                    <div className="h-11 w-11 outline-2 -outline-offset-2 outline-ink outline-dashed" />
                  )}
                </div>
              ))}
              <div className="w-4 text-center font-display text-xl leading-none">=</div>
              <div
                className={`flex h-11 min-w-11 items-center justify-center px-1 font-display text-2xl leading-none tabular-nums ${
                  found ? 'bg-block-green' : 'bg-surface'
                }`}
              >
                {target}
              </div>
            </div>
            <p key={message?.key} className="min-h-4 text-xs font-extrabold leading-4 break-keep">
              {message?.text ?? '두더지를 눌러 골라요 · 다시 누르면 취소'}
            </p>
          </div>
        }
      >
        <div className="text-[clamp(30px,9vw,38px)] leading-[1.1]">
          더해서 {josa(target, '을/를')} 만들어요
        </div>
      </QuestionBlock>

      <GamePlayArea gameId={GAME_ID} flash={flash}>
        {/* Absolutely placed size container, as in the classic game: the
            area's own height comes from flexing and is not definite. */}
        <div className="absolute inset-0 flex items-center justify-center px-4 pt-4 pb-4 [container-type:size]">
          <div
            className="grid grid-cols-3 grid-rows-3"
            style={{
              width: 'min(100cqw, 480px)',
              height: 'min(100cqh, 520px, min(100cqw, 480px) * 1.2)',
              gap: a11y.enlargedTouchArea ? 4 : 10,
            }}
          >
            {holes.map((hole, index) => (
              <MoleHole
                key={hole.id}
                mole={hole}
                moleWidth={MOLE_WIDTH[a11y.balloonSize]}
                frozen={false}
                selected={picked.includes(hole.id)}
                mark={marks[hole.id] ? { type: 'correct', key: marks[hole.id] } : null}
                keyHint={a11y.keyboardEnabled ? index + 1 : undefined}
                reducedMotion={effects.reducedMotion}
                onHit={(element) => handleMole(hole.id, element)}
              />
            ))}
          </div>
        </div>

        {/* Gentle hints for screen readers; accepted ideas are announced by the tray */}
        <div className="sr-only" aria-live="polite">
          {announce}
        </div>
      </GamePlayArea>

      <IdeaTray
        ideas={session.ideas}
        title="찾은 조합"
        noun="조합"
        emptyHint="찾은 조합이 여기에 모여요"
        describe={(idea) => idea.label.replace(/ \+ /g, ' 더하기 ')}
      />
    </div>
  );
}
