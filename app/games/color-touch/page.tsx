'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GameHeader, Button, PowerUpTray, FloatingScores } from '@/components/ui';
import { GameReadyScreen, GamePlayArea, QuestionBlock, ReadyOptionGroup } from '@/components/game';
import {
  CheckIcon,
  CloseIcon,
  SnowflakeIcon,
  createIcon,
  type IconComponent,
} from '@/components/icons';
import { PowerUpId, POWER_UPS } from '@/types/powerup';
import { ColorMode } from '@/types/accessibility';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useGameSession, usePowerUps, useGameEffects, useGameFeedback } from '@/hooks';

const GAME_ID = 'color-touch';
const GAME_NAME = '색깔 터치';

/** How the instruction is phrased — orthogonal to the game mode. */
type PlayStyle = 'normal' | 'reverse' | 'english';

type ColorName = 'RED' | 'BLUE' | 'YELLOW' | 'GREEN' | 'PURPLE' | 'ORANGE';

interface ColorData {
  name: ColorName;
  nameKo: string;
  /** CSS color of the circle in the current color mode */
  swatch: string;
}

/** Hue names stay fixed; only the swatch changes with the colour mode, so a
 *  colour-blind child still gets "빨간색" pointing at a distinguishable chip. */
const COLOR_NAMES: { name: ColorName; nameKo: string }[] = [
  { name: 'RED', nameKo: '빨간색' },
  { name: 'BLUE', nameKo: '파란색' },
  { name: 'YELLOW', nameKo: '노란색' },
  { name: 'GREEN', nameKo: '초록색' },
  { name: 'PURPLE', nameKo: '보라색' },
  { name: 'ORANGE', nameKo: '주황색' },
];

/**
 * Circle colors per color mode. In this game the colors ARE the content: a
 * circle has to look like its Korean name, in every mode. That is why this
 * one table may hold values outside the spec §2.2 block palette (the color
 * game's exception); block tokens are used wherever they clearly are the
 * named color, and each hex below is there because its mode needs it to stay
 * both truthful and distinguishable (ΔE76 under the Machado 2009 simulation):
 *
 * - 파랑 is block-cobalt in every mode. block-sky reads as 하늘색, and for a
 *   deuteranope sky and lavender are the same color (ΔE 0.6).
 * - colorblind: a deep red (#B81D24) and a browner orange (#EE7733). With the
 *   block red, red and green are only ΔE 7.9 apart for a deuteranope; this
 *   set's closest pair is ΔE 22.4 (deutan) / 23.5 (protan).
 * - highContrast: the deep red, a lighter yellow (#FFD93D) and a deeper green
 *   (#00A86B) — closest pair ΔE 41.3 for normal vision, 20.8 / 25.4 for
 *   deutan / protan. The deep red and cobalt are only ~2.4:1 against the ink
 *   board, so this mode also rings every circle in cream (`ringed` below).
 */
const SWATCHES: Record<ColorMode, Record<ColorName, string>> = {
  default: {
    RED: 'var(--block-red)',
    BLUE: 'var(--block-cobalt)',
    YELLOW: 'var(--block-yellow)',
    GREEN: 'var(--block-green)',
    PURPLE: 'var(--block-lavender)',
    ORANGE: 'var(--block-orange)',
  },
  colorblind: {
    RED: '#B81D24',
    BLUE: 'var(--block-cobalt)',
    YELLOW: 'var(--block-yellow)',
    GREEN: 'var(--block-green)',
    PURPLE: 'var(--block-lavender)',
    ORANGE: '#EE7733',
  },
  highContrast: {
    RED: '#B81D24',
    BLUE: 'var(--block-cobalt)',
    YELLOW: '#FFD93D',
    GREEN: '#00A86B',
    PURPLE: 'var(--block-lavender)',
    ORANGE: 'var(--block-orange)',
  },
};

/** Confetti for a tapped circle: the block color closest to its name */
const BURST_BLOCK: Record<ColorName, string> = {
  RED: 'red',
  BLUE: 'cobalt',
  YELLOW: 'yellow',
  GREEN: 'green',
  PURPLE: 'lavender',
  ORANGE: 'orange',
};

/** A block color as the hex canvas-confetti needs, read from the stylesheet
 *  so the palette is not repeated here (and high contrast's cobalt applies). */
const blockHex = (block: string): string =>
  getComputedStyle(document.body).getPropertyValue(`--block-${block}`).trim();

const buildPalette = (mode: ColorMode): ColorData[] =>
  COLOR_NAMES.map((color) => ({ ...color, swatch: SWATCHES[mode][color.name] }));

interface ColorCircle {
  id: number;
  color: ColorData;
  x: number;
  y: number;
  size: number;
}

const GRID_COLS = 3;
const GRID_ROWS = 3;
/** How far a circle's centre may wander from its cell's centre, in % of the
 *  board: ±X_JITTER across, ±Y_JITTER down */
const X_JITTER = 3.5;
const Y_JITTER = 3;

/**
 * Largest circle that keeps "circles never cover each other" on a board of
 * any size, in container units of the board. Two neighbouring centres are at
 * least one cell minus both jitters apart, and an edge centre is half that
 * from the board's edge, so a circle up to that size cannot reach a
 * neighbour or leave the board. 4px keeps a visible gap.
 */
const CIRCLE_CAP_W = `calc(${(100 / GRID_COLS - 2 * X_JITTER).toFixed(2)}cqw - 4px)`;
const CIRCLE_CAP_H = `calc(${(100 / GRID_ROWS - 2 * Y_JITTER).toFixed(2)}cqh - 4px)`;
/** Below this a circle is too small a target for a child (CLAUDE.md touch-target) */
const CIRCLE_MIN = 48;

/** Short screens (390×664 with browser bars, 320×568): a tighter question
 *  block and a one-line instruction leave the board room for 3 rows. 8.6em
 *  is the widest instruction ("Touch ORANGE!", 8.26em) plus a margin, and
 *  40px is the block's side padding. */
const COMPACT_QUESTION = '[@media(max-height:700px)]:min-h-24 [@media(max-height:700px)]:py-2';
const COMPACT_INSTRUCTION =
  '[@media(max-height:700px)]:whitespace-nowrap [@media(max-height:700px)]:text-[min(40px,calc((100vw-40px)/8.6))]';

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

// Circles sit on a shuffled 3x3 grid so they never cover each other: x and y
// are a cell's centre (+ jitter) in % of the board, and the board caps the
// drawn size at CIRCLE_CAP_W / CIRCLE_CAP_H whatever its height.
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
      x: ((col + 0.5) / GRID_COLS) * 100 + (Math.random() - 0.5) * 2 * X_JITTER,
      y: ((row + 0.5) / GRID_ROWS) * 100 + (Math.random() - 0.5) * 2 * Y_JITTER,
      // Preferred diameter; the board may draw it smaller (see CIRCLE_CAP_*)
      size: 56 + Math.random() * 12 + sizeBoost,
    };
  });
};

/** "Not this one" — a circle with a slash, for the reverse style */
const NotIcon = createIcon(
  'NotIcon',
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M6 18L18 6" />
  </>
);

/** A capital A, for the english style */
const LetterAIcon = createIcon('LetterAIcon', <path d="M5 20L12 4l7 16M8.2 14h7.6" />);

const PLAY_STYLES: { key: PlayStyle; Icon: IconComponent; label: string; hint: string }[] = [
  { key: 'normal', Icon: CheckIcon, label: '기본', hint: '지시한 색깔을 터치하세요' },
  { key: 'reverse', Icon: NotIcon, label: '반대', hint: '지시한 색깔 외 다른 색을 터치하세요' },
  { key: 'english', Icon: LetterAIcon, label: '영어', hint: '영어로 지시한 색깔을 터치하세요' },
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
        effects.burst(
          rect.left + rect.width / 2,
          rect.top + rect.height / 2,
          blockHex(BURST_BLOCK[circle.color.name])
        );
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
      <GameReadyScreen
        gameId={GAME_ID}
        description="지시하는 색깔을 빠르게 터치해요!"
        modes={session.supportedModes}
        mode={session.mode}
        onModeChange={session.setMode}
        modeNote={session.isStageMode ? '스테이지마다 기본 → 반대 → 영어로 바뀌어요' : undefined}
        onStart={startGame}
      >
        {/* Stage mode rotates the phrasing itself as stages climb */}
        {!session.isStageMode && (
          <ReadyOptionGroup
            title="진행 방식"
            options={PLAY_STYLES.map((item) => ({
              value: item.key,
              label: item.label,
              caption: item.hint,
              icon: <item.Icon size={22} strokeWidth={2.6} />,
            }))}
            value={style}
            onChange={setStyle}
          />
        )}
      </GameReadyScreen>
    );
  }

  // Cream ring around every circle: the high-contrast color mode needs it for
  // its dark swatches, and the app's high contrast mode would otherwise draw
  // its black outline on the ink board, where it cannot be seen.
  const ringed = a11y.colorMode === 'highContrast' || a11y.highContrast;
  // Only the beginner style shows the target color — in english or reverse it
  // would give the answer away without the child reading the word.
  const showSwatch = activeStyle === 'normal' && targetColor !== null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative">
        <GameHeader {...session.headerProps} />
        {/* Endless has nothing on the header's right, so its quit button sits
            there (as in math-pop) instead of taking a row of the board */}
        {session.mode === 'endless' && (
          <div className="on-dark absolute right-4 top-3">
            <Button variant="danger" size="sm" onClick={session.finish}>
              종료
            </Button>
          </div>
        )}
      </div>

      <QuestionBlock
        size="md"
        contentKey={`${targetColor?.name}-${activeStyle}`}
        combo={session.combo}
        className={COMPACT_QUESTION}
        footer={
          showSwatch ? (
            <div aria-hidden="true" className="flex h-10 w-10 items-center justify-center bg-ink">
              <div className="h-7 w-7 rounded-round" style={{ backgroundColor: targetColor.swatch }} />
            </div>
          ) : session.isStageMode ? (
            // Stage mode switches styles; keep the block (and the board) the same height
            <div aria-hidden="true" className="h-10" />
          ) : undefined
        }
      >
        <div className={COMPACT_INSTRUCTION}>{instruction}</div>
      </QuestionBlock>

      <GamePlayArea
        gameId={GAME_ID}
        flash={feedback?.type ?? null}
        role="application"
        aria-label="색깔 터치 게임 영역"
      >
        {/* 20px on top clears the combo badge hanging off the question block */}
        <motion.div animate={effects.shakeControls} className="absolute inset-0 px-2 pt-5 pb-2">
          {/* Ink board: a sky play area would swallow sky/blue targets, and
              every swatch keeps its color distance from ink in every mode.
              A size container, so circles size from the board's own height. */}
          <div className="on-dark relative h-full bg-ink [container-type:size]">
            <AnimatePresence>
              {circles.map((circle, index) => {
                const size = `max(${CIRCLE_MIN}px, min(${Math.max(circle.size, 64)}px, ${CIRCLE_CAP_W}, ${CIRCLE_CAP_H}))`;

                return (
                  <motion.button
                    key={circle.id}
                    id={`circle-${circle.id}`}
                    type="button"
                    initial={effects.reducedMotion ? false : { scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={(event) => handleCircleClick(circle, event.currentTarget)}
                    className="touch-target absolute rounded-round"
                    aria-label={`${circle.color.nameKo} 색깔`}
                    style={{
                      left: `${circle.x}%`,
                      top: `${circle.y}%`,
                      width: size,
                      height: size,
                      x: '-50%',
                      y: '-50%',
                      backgroundColor: circle.color.swatch,
                      // Push high contrast's black outline off the circle so
                      // the cream ring below shows whole
                      outlineOffset: ringed ? 2 : undefined,
                    }}
                  >
                    {ringed && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-round border-[3px] border-ground"
                      />
                    )}
                    {a11y.keyboardEnabled && (
                      <div
                        aria-hidden="true"
                        className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-round bg-ground font-display text-sm leading-none text-ink"
                      >
                        {index + 1}
                      </div>
                    )}
                  </motion.button>
                );
              })}
            </AnimatePresence>

            {/* Frozen clock. A tint (the old cue) would change the target colors. */}
            {session.isFrozen && (
              <div className="pointer-events-none absolute bottom-2 left-2 z-10 flex items-center gap-1.5 bg-block-sky px-3 py-1.5 text-ink">
                <SnowflakeIcon size={18} strokeWidth={2.6} />
                <div className="text-sm font-extrabold">{POWER_UPS.freeze.label}</div>
              </div>
            )}
          </div>
        </motion.div>

        {/* Correct / wrong mark: cream, because it lands on the ink board */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
        >
          <AnimatePresence>
            {feedback && (
              <motion.div
                key={feedback.key}
                initial={effects.reducedMotion ? false : { scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.5, opacity: 0 }}
                className="flex h-16 w-16 items-center justify-center rounded-round bg-ground text-ink"
              >
                {feedback.type === 'correct' ? (
                  <CheckIcon size={36} strokeWidth={3} />
                ) : (
                  <CloseIcon size={36} strokeWidth={3} />
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </GamePlayArea>

      <p role="status" className="sr-only">
        {feedback ? (feedback.type === 'correct' ? '잘했어요!' : '다시 도전!') : ''}
      </p>

      <PowerUpTray held={powerUps.held} active={powerUps.active} onActivate={powerUps.activate} />

      {/* Scores rise from circles on the ink board */}
      <FloatingScores scores={effects.floatingScores} tone="cream" />
    </div>
  );
}
