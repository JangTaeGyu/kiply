'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';
import {
  GameHeader,
  Button,
  ModeSelector,
  ComboBadge,
  PowerUpTray,
  FloatingScores,
} from '@/components/ui';
import { GAME_MODES } from '@/types/game';
import { describeMode } from '@/types/gameMode';
import { PowerUpId } from '@/types/powerup';
import { ColorMode } from '@/types/accessibility';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useGameSession, usePowerUps, useGameEffects, useGameFeedback } from '@/hooks';

const GAME_ID = 'color-touch';
const GAME_NAME = '색깔 터치';

/** How the instruction is phrased — orthogonal to the game mode. */
type PlayStyle = 'normal' | 'reverse' | 'english';

interface ColorData {
  name: string;
  nameKo: string;
  hex: string;
}

/** Hue names stay fixed; only the swatch changes with the colour mode, so a
 *  colour-blind child still gets "빨간색" pointing at a distinguishable chip. */
const COLOR_NAMES: { name: string; nameKo: string }[] = [
  { name: 'RED', nameKo: '빨간색' },
  { name: 'BLUE', nameKo: '파란색' },
  { name: 'YELLOW', nameKo: '노란색' },
  { name: 'GREEN', nameKo: '초록색' },
  { name: 'PURPLE', nameKo: '보라색' },
  { name: 'ORANGE', nameKo: '주황색' },
];

const PALETTES: Record<ColorMode, string[]> = {
  default: ['#FF6B6B', '#4ECDC4', '#FFE66D', '#95E1A3', '#A29BFE', '#FFA502'],
  // Blue/orange-led ramp that stays separable for deuteranopia and protanopia
  colorblind: ['#CC3311', '#0077BB', '#EECC66', '#009988', '#AA4499', '#EE7733'],
  highContrast: ['#FF0000', '#0000FF', '#FFFF00', '#00AA00', '#FF00FF', '#FF8800'],
};

const buildPalette = (mode: ColorMode): ColorData[] =>
  COLOR_NAMES.map((color, index) => ({ ...color, hex: PALETTES[mode][index] }));

interface ColorCircle {
  id: number;
  color: ColorData;
  x: number;
  y: number;
  size: number;
}

const GRID_COLS = 3;
const GRID_ROWS = 3;

const shuffle = <T,>(array: T[]): T[] => {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

const randomItem = <T,>(array: T[]): T => array[Math.floor(Math.random() * array.length)];

// Every round must be solvable: normal/english need at least one circle in the
// target colour, reverse needs at least one that is NOT the target colour.
const pickRoundColors = (
  target: ColorData,
  style: PlayStyle,
  count: number,
  palette: ColorData[]
): ColorData[] => {
  const others = palette.filter((c) => c.name !== target.name);
  const colors: ColorData[] = [];

  if (style === 'reverse') {
    colors.push(randomItem(others));
    // Keep target-coloured decoys so the instruction still matters
    colors.push(target, target);
  } else {
    colors.push(target);
  }

  while (colors.length < count) colors.push(randomItem(palette));
  return shuffle(colors).slice(0, count);
};

// Circles sit on a shuffled 3x3 grid so they never cover each other.
const generateCircles = (
  target: ColorData,
  style: PlayStyle,
  idBase: number,
  count: number,
  palette: ColorData[],
  sizeBoost: number
): ColorCircle[] => {
  const cells = shuffle(Array.from({ length: GRID_COLS * GRID_ROWS }, (_, i) => i)).slice(0, count);
  const colors = pickRoundColors(target, style, count, palette);

  return cells.map((cell, index) => {
    const col = cell % GRID_COLS;
    const row = Math.floor(cell / GRID_COLS);

    return {
      id: idBase + index,
      color: colors[index],
      x: ((col + 0.5) / GRID_COLS) * 100 + (Math.random() - 0.5) * 7,
      y: 10 + ((row + 0.5) / GRID_ROWS) * 80 + (Math.random() - 0.5) * 6,
      size: 56 + Math.random() * 12 + sizeBoost,
    };
  });
};

const PLAY_STYLES: { key: PlayStyle; icon: string; label: string; hint: string }[] = [
  { key: 'normal', icon: '🎯', label: '기본', hint: '지시한 색깔을 터치하세요' },
  { key: 'reverse', icon: '🔄', label: '반대', hint: '지시한 색깔 외 다른 색을 터치하세요' },
  { key: 'english', icon: '🔤', label: '영어', hint: '영어로 지시한 색깔을 터치하세요' },
];

export default function ColorTouchGame() {
  const { settings: a11y } = useAccessibilityStore();
  const { feedbackCorrect, feedbackWrong, feedbackGameStart, feedbackInstruction } = useGameFeedback();
  const effects = useGameEffects();

  const [style, setStyle] = useState<PlayStyle>('normal');
  const [targetColor, setTargetColor] = useState<ColorData | null>(null);
  const [circles, setCircles] = useState<ColorCircle[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong'; key: number } | null>(null);

  const circleIdRef = useRef(0);

  const session = useGameSession({ gameId: GAME_ID, gameName: GAME_NAME });
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const palette = buildPalette(a11y.colorMode);
  const sizeBoost = a11y.enlargedTouchArea ? 14 : 0;

  /** Stage mode rotates the phrasing every other stage; more circles appear as
   *  the dynamic difficulty climbs. */
  const activeStyle: PlayStyle = session.isStageMode
    ? PLAY_STYLES[(session.stage - 1) % PLAY_STYLES.length].key
    : style;

  const nextRound = useCallback(() => {
    const current = sessionRef.current;
    const currentPalette = buildPalette(a11y.colorMode);
    const roundStyle: PlayStyle = current.isStageMode
      ? PLAY_STYLES[(current.stage - 1) % PLAY_STYLES.length].key
      : style;
    const count = Math.min(9, 6 + Math.max(0, current.dynamicLevel));

    const newTarget = randomItem(currentPalette);
    setTargetColor(newTarget);
    // Fresh ids every round so circles animate in instead of teleporting
    circleIdRef.current += 100;
    setCircles(
      generateCircles(newTarget, roundStyle, circleIdRef.current, count, currentPalette, sizeBoost)
    );
  }, [a11y.colorMode, style, sizeBoost]);

  const powerUps = usePowerUps({
    gameId: GAME_ID,
    combo: session.combo,
    onActivate: (id: PowerUpId) => {
      if (id === 'freeze') session.setIsFrozen(true);
      if (id === 'double') session.setScoreMultiplier(2);
    },
    onExpire: (id) => {
      if (id === 'freeze') session.setIsFrozen(false);
      if (id === 'double') session.setScoreMultiplier(1);
    },
  });

  const startGame = () => {
    powerUps.reset();
    session.start();
    feedbackGameStart();
  };

  // First round once the session flips to playing
  useEffect(() => {
    if (session.state === 'playing' && circles.length === 0) nextRound();
  }, [session.state, circles.length, nextRound]);

  useEffect(() => {
    if (session.state === 'ready') {
      setCircles([]);
      setTargetColor(null);
    }
  }, [session.state]);

  const instruction = targetColor
    ? activeStyle === 'normal'
      ? `${targetColor.nameKo}을 터치하세요!`
      : activeStyle === 'reverse'
        ? `${targetColor.nameKo} 말고 다른 색!`
        : `Touch ${targetColor.name}!`
    : '';

  // Speak the instruction when the target changes
  useEffect(() => {
    if (session.state !== 'playing' || !targetColor) return;
    feedbackInstruction(instruction.replace('!', ''));
  }, [targetColor, session.state, instruction, feedbackInstruction]);

  const handleCircleClick = (circle: ColorCircle, element?: Element | null) => {
    if (session.state !== 'playing' || !targetColor) return;
    // A circle from the previous round is still on screen while it animates out,
    // and it keeps its click handler. Ignore anything no longer in play.
    if (!circles.some((c) => c.id === circle.id)) return;

    const isCorrect = activeStyle === 'reverse'
      ? circle.color.name !== targetColor.name
      : circle.color.name === targetColor.name;

    if (isCorrect) {
      const earned = session.registerCorrect();
      setFeedback({ type: 'correct', key: Date.now() });
      feedbackCorrect();

      if (element) {
        const rect = element.getBoundingClientRect();
        effects.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, circle.color.hex);
        effects.addFloatingScore(earned, rect.left + rect.width / 2 - 12, rect.top);
      }

      nextRound();
    } else {
      session.registerWrong();
      setFeedback({ type: 'wrong', key: Date.now() });
      feedbackWrong();
      effects.shake();
      setCircles((prev) => prev.filter((c) => c.id !== circle.id));
    }

    setTimeout(() => setFeedback(null), 300);
  };

  // Keyboard play: 1-9 select circles left-to-right, top-to-bottom
  useEffect(() => {
    if (!a11y.keyboardEnabled || session.state !== 'playing') return;

    const onKeyDown = (event: KeyboardEvent) => {
      const index = parseInt(event.key, 10) - 1;
      if (Number.isNaN(index) || index < 0) return;

      const ordered = [...circles].sort((a, b) => (a.y - b.y) || (a.x - b.x));
      const circle = ordered[index];
      if (circle) handleCircleClick(circle, document.getElementById(`circle-${circle.id}`));
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // No dependency list on purpose: the handler reads `circles` and the click
    // handler, both of which change every round, and re-binding is cheap.
  });

  if (session.state === 'ready') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 gap-4 overflow-auto">
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}>
          <Image src="/images/games/color-touch.svg" alt={GAME_NAME} width={80} height={80} />
        </motion.div>
        <h1 className="text-2xl text-ink">{GAME_NAME}</h1>
        <p className="text-ink-soft text-center text-sm">지시하는 색깔을 빠르게 터치해요!</p>

        <div className="w-full max-w-xs sticker p-6 space-y-4">
          <div>
            <h3 className="text-sm text-ink-soft mb-2 px-1">게임 모드</h3>
            <ModeSelector
              selected={session.mode}
              onSelect={session.setMode}
              modes={session.supportedModes}
            />
          </div>

          {/* Stage mode rotates the phrasing itself as stages climb */}
          {!session.isStageMode && (
            <div className="space-y-2">
              <h3 className="text-sm text-ink-soft px-1">진행 방식</h3>
              <div className="flex gap-2">
                {PLAY_STYLES.map((item) => (
                  <button
                    key={item.key}
                    onClick={() => setStyle(item.key)}
                    style={{ '--g': 'var(--game-color-touch)' } as React.CSSProperties}
                    className={`press-tile touch-target flex-1 py-2 px-3 text-sm font-medium flex flex-col items-center gap-1
                      ${style === item.key ? 'press-tile-selected text-ink' : 'text-ink-soft'}`}
                  >
                    <span aria-hidden="true">{item.icon}</span>
                    <span className="text-xs">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <motion.div
            key={`${session.mode}-${style}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-[var(--radius-btn)] border-2 border-line p-3 text-sm"
            style={{ background: 'color-mix(in srgb, var(--game-color-touch) 12%, white)' }}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-lg" aria-hidden="true">{GAME_MODES[session.mode].icon}</span>
              <span className="font-display text-ink">{GAME_MODES[session.mode].label}</span>
            </div>
            <p className="text-ink-soft text-xs">{describeMode(GAME_ID, session.mode)}</p>
            <p className="text-ink-soft text-xs mt-1">
              {session.isStageMode
                ? '스테이지마다 기본 → 반대 → 영어로 바뀌어요'
                : PLAY_STYLES.find((s) => s.key === style)?.hint}
            </p>
          </motion.div>

          <Button onClick={startGame} fullWidth size="lg">
            게임 시작
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col">
      <GameHeader {...session.headerProps} />

      {/* Instruction */}
      <motion.div
        key={`${targetColor?.name}-${activeStyle}`}
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-paper-raised border-b-2 border-line py-4 px-6 text-center relative"
      >
        {/* Only the beginner style tints the prompt — in english the tint would
            give the answer away without the child reading the word. */}
        <div
          className="text-2xl font-display"
          style={{ color: activeStyle === 'normal' ? targetColor?.hex : 'var(--ink)' }}
        >
          {instruction}
        </div>
        <div className="mt-1 h-7">
          <ComboBadge combo={session.combo} />
        </div>

        {session.mode === 'endless' && (
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={session.finish}
            className="absolute right-4 top-1/2 -translate-y-1/2 chip-sticker px-3 py-1 text-sm text-error"
          >
            종료
          </motion.button>
        )}
      </motion.div>

      <PowerUpTray held={powerUps.held} active={powerUps.active} onActivate={powerUps.activate} />

      {/* Play area */}
      <motion.div
        animate={effects.shakeControls}
        className="flex-1 relative overflow-hidden"
        style={{ background: 'color-mix(in srgb, var(--game-color-touch) 12%, white)' }}
        role="application"
        aria-label="색깔 터치 게임 영역"
      >
        {session.isFrozen && (
          <div className="absolute inset-0 z-30 pointer-events-none bg-cyan-200/30" />
        )}

        <AnimatePresence>
          {circles.map((circle, index) => (
            <motion.button
              key={circle.id}
              id={`circle-${circle.id}`}
              initial={effects.reducedMotion ? false : { scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              whileTap={{ scale: 0.9 }}
              onClick={(event) => handleCircleClick(circle, event.currentTarget)}
              className="absolute rounded-full touch-target-lg"
              aria-label={`${circle.color.nameKo} 색깔`}
              style={{
                left: `${circle.x}%`,
                top: `${circle.y}%`,
                width: Math.max(circle.size, 64),
                height: Math.max(circle.size, 64),
                backgroundColor: circle.color.hex,
                border: '2px solid var(--ink)',
                boxShadow: `0 3px 0 color-mix(in srgb, ${circle.color.hex} 55%, var(--ink))`,
                transform: 'translate(-50%, -50%)',
              }}
            >
              {a11y.keyboardEnabled && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-black/60 text-white text-xs font-bold rounded-full flex items-center justify-center">
                  {index + 1}
                </span>
              )}
            </motion.button>
          ))}
        </AnimatePresence>

        <AnimatePresence>
          {feedback && (
            <motion.div
              key={feedback.key}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center pointer-events-none z-40"
            >
              <div className={`text-6xl ${feedback.type === 'correct' ? 'text-success' : 'text-error'}`}>
                {feedback.type === 'correct' ? '⭕' : '❌'}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <FloatingScores scores={effects.floatingScores} />
    </div>
  );
}
