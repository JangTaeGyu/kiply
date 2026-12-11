'use client';

import { useCallback, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { josa } from './korean';
import { ShapeOutline, shapeTransform } from './ArtworkView';
import {
  artColor,
  SHAPE_CANVAS,
  SHAPE_GRID,
  SHAPE_MAX,
  SHAPE_SIZES,
  shapeName,
  type ShapeItem,
  type ShapeKind,
} from '@/types/creative-content/pictures';

/**
 * The shape canvas of 도형 그림 만들기 (docs/planning/creative-mode.html §4
 * "07", §11): place circles, triangles, squares and half circles, then pick
 * one to drag (snapping to a 20-unit grid), turn by 45°, resize in three
 * steps, bring forward, recolor or delete it. Everything dragging does can
 * also be done without it: arrow buttons (the game's tray) and keys move the
 * picked shape one grid step.
 *
 * useShapeCanvas() holds the shapes and the actions; <ShapeCanvas> draws them
 * and takes pointer and keyboard input. The game builds its tool tray on the
 * same actions.
 */

/** A shape on the canvas, with a runtime id for selection and React keys */
export interface CanvasShape extends ShapeItem {
  id: number;
}

export type MoveDirection = 'up' | 'down' | 'left' | 'right';

const STEP: Record<MoveDirection, [number, number, string]> = {
  up: [0, -1, '위로'],
  down: [0, 1, '아래로'],
  left: [-1, 0, '왼쪽으로'],
  right: [1, 0, '오른쪽으로'],
};

const KEY_DIRECTION: Record<string, MoveDirection> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const snap = (value: number) => Math.round(value / SHAPE_GRID) * SHAPE_GRID;

/** Half the side of the box around a shape at its rotation (45° turns stick out by √2). */
const reach = (shape: ShapeItem) => (shape.size / 2) * (shape.rotation % 90 === 0 ? 1 : Math.SQRT2);

const overlaps = (a: ShapeItem, b: ShapeItem) =>
  Math.abs(a.x - b.x) < reach(a) + reach(b) && Math.abs(a.y - b.y) < reach(a) + reach(b);

/** "빨강 원" */
export const describeShape = (shape: ShapeItem) =>
  `${artColor(shape.color)?.name ?? ''} ${shapeName(shape.shape)}`.trim();

/** Where a new shape goes: the center, or the nearest grid point around it that is free. */
const OFFSETS: [number, number][] = [
  [0, 0], [1, 1], [-1, -1], [1, -1], [-1, 1], [2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, -2], [2, -2], [-2, 2],
];

export interface UseShapeCanvasOptions {
  /** Default SHAPE_MAX (40) */
  max?: number;
  /** ART_COLORS index of the first color. Default 0 (빨강). */
  initialColor?: number;
}

export function useShapeCanvas({ max = SHAPE_MAX, initialColor = 0 }: UseShapeCanvasOptions = {}) {
  const [shapes, setShapes] = useState<CanvasShape[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [color, setColorState] = useState(initialColor);
  const [message, setMessage] = useState('');

  // Handlers read the latest board synchronously (fast taps, key repeat)
  const shapesRef = useRef<CanvasShape[]>([]);
  const selectedRef = useRef<number | null>(null);
  const nextId = useRef(1);
  const flip = useRef(false);

  const commit = useCallback((next: CanvasShape[]) => {
    shapesRef.current = next;
    setShapes(next);
  }, []);

  const choose = useCallback((id: number | null) => {
    selectedRef.current = id;
    setSelectedId(id);
  }, []);

  /** Polite announcement; a trailing zero-width space makes a repeat read again. */
  const say = useCallback((text: string) => {
    flip.current = !flip.current;
    setMessage(flip.current ? text : `${text}\u200B`);
  }, []);

  const selected = shapes.find((s) => s.id === selectedId) ?? null;

  const update = useCallback(
    (fn: (shape: CanvasShape) => CanvasShape) => {
      const id = selectedRef.current;
      if (id === null) return null;
      let changed: CanvasShape | null = null;
      commit(
        shapesRef.current.map((shape) => {
          if (shape.id !== id) return shape;
          changed = fn(shape);
          return changed;
        })
      );
      return changed as CanvasShape | null;
    },
    [commit]
  );

  const place = useCallback(
    (kind: ShapeKind) => {
      const board = shapesRef.current;
      if (board.length >= max) {
        say(`도형은 ${max}개까지 놓을 수 있어요`);
        return;
      }
      const cx = SHAPE_CANVAS.width / 2;
      const cy = SHAPE_CANVAS.height / 2;
      const [dx, dy] =
        OFFSETS.find(([ox, oy]) => !board.some((s) => s.x === cx + ox * SHAPE_GRID && s.y === cy + oy * SHAPE_GRID)) ??
        [0, 0];
      const shape: CanvasShape = {
        id: nextId.current++,
        shape: kind,
        x: cx + dx * SHAPE_GRID,
        y: cy + dy * SHAPE_GRID,
        size: SHAPE_SIZES[1],
        rotation: 0,
        color,
      };
      commit([...board, shape]);
      choose(shape.id);
      say(`${josa(describeShape(shape), '을/를')} 놓았어요. 도형 ${board.length + 1}개`);
    },
    [max, color, commit, choose, say]
  );

  const select = useCallback(
    (id: number | null, announce = true) => {
      choose(id);
      if (!announce) return;
      const shape = shapesRef.current.find((s) => s.id === id);
      say(shape ? `${josa(describeShape(shape), '을/를')} 골랐어요` : '고른 도형을 풀었어요');
    },
    [choose, say]
  );

  /** The next shape in drawing order (keyboard: Enter / Space on the canvas). */
  const selectNext = useCallback(() => {
    const board = shapesRef.current;
    if (board.length === 0) {
      say('아직 도형이 없어요');
      return;
    }
    const at = board.findIndex((s) => s.id === selectedRef.current);
    select(board[(at + 1) % board.length].id);
  }, [say, select]);

  const move = useCallback(
    (direction: MoveDirection) => {
      const [dx, dy, word] = STEP[direction];
      let moved = false;
      update((shape) => {
        const x = clamp(shape.x + dx * SHAPE_GRID, 0, SHAPE_CANVAS.width);
        const y = clamp(shape.y + dy * SHAPE_GRID, 0, SHAPE_CANVAS.height);
        moved = x !== shape.x || y !== shape.y;
        return moved ? { ...shape, x, y } : shape;
      });
      if (selectedRef.current === null) say('먼저 도형을 골라요');
      else say(moved ? `${word} 옮겼어요` : '더 갈 수 없어요');
    },
    [update, say]
  );

  /** Drag: put the picked shape's center at a canvas point (snapped, kept on the canvas). */
  const moveTo = useCallback(
    (x: number, y: number) => {
      const nx = clamp(snap(x), 0, SHAPE_CANVAS.width);
      const ny = clamp(snap(y), 0, SHAPE_CANVAS.height);
      const current = shapesRef.current.find((s) => s.id === selectedRef.current);
      if (!current || (current.x === nx && current.y === ny)) return false;
      update((shape) => ({ ...shape, x: nx, y: ny }));
      return true;
    },
    [update]
  );

  const rotate = useCallback(() => {
    const shape = update((s) => ({ ...s, rotation: (s.rotation + 45) % 360 }));
    say(shape ? `돌렸어요. ${shape.rotation}도` : '먼저 도형을 골라요');
  }, [update, say]);

  const resize = useCallback(
    (step: 1 | -1) => {
      const current = shapesRef.current.find((s) => s.id === selectedRef.current);
      if (!current) {
        say('먼저 도형을 골라요');
        return;
      }
      const at = Math.max(0, SHAPE_SIZES.indexOf(current.size as (typeof SHAPE_SIZES)[number]));
      const next = clamp(at + step, 0, SHAPE_SIZES.length - 1);
      if (next === at) {
        say(step > 0 ? '가장 큰 크기예요' : '가장 작은 크기예요');
        return;
      }
      update((s) => ({ ...s, size: SHAPE_SIZES[next] }));
      say(`${step > 0 ? '크게' : '작게'} 했어요. ${SHAPE_SIZES.length}단계 중 ${next + 1}단계`);
    },
    [update, say]
  );

  /** One step forward: above the next shape in front of it that it overlaps. */
  const bringForward = useCallback(() => {
    const board = shapesRef.current;
    const at = board.findIndex((s) => s.id === selectedRef.current);
    if (at < 0) {
      say('먼저 도형을 골라요');
      return;
    }
    const over = board.findIndex((s, i) => i > at && overlaps(board[at], s));
    if (over < 0) {
      say('맨 앞에 있어요');
      return;
    }
    const next = [...board];
    const [shape] = next.splice(at, 1);
    next.splice(over, 0, shape);
    commit(next);
    say('앞으로 옮겼어요');
  }, [commit, say]);

  const remove = useCallback(() => {
    const board = shapesRef.current;
    const shape = board.find((s) => s.id === selectedRef.current);
    if (!shape) {
      say('먼저 도형을 골라요');
      return;
    }
    commit(board.filter((s) => s.id !== shape.id));
    choose(null);
    say(`${josa(describeShape(shape), '을/를')} 지웠어요. 도형 ${board.length - 1}개`);
  }, [commit, choose, say]);

  /** Empty canvas, nothing picked (a new round). */
  const clear = useCallback(() => {
    commit([]);
    choose(null);
    setMessage('');
  }, [commit, choose]);

  /** Color for new shapes, and for the picked shape if there is one. */
  const setColor = useCallback(
    (index: number) => {
      setColorState(index);
      const name = artColor(index)?.name ?? '';
      const shape = update((s) => ({ ...s, color: index }));
      say(shape ? `${josa(name, '으로/로')} 바꿨어요` : `${name} 골랐어요`);
    },
    [update, say]
  );

  /**
   * Keyboard play. Arrows move one grid step, R turns, Delete / Backspace
   * removes, + / − resize, F brings forward; on the canvas itself Enter or
   * Space picks the next shape and Escape lets go. Keys are matched by
   * physical key (code), so they work with a Korean layout too.
   * Returns true when the key was used.
   */
  const handleKey = useCallback(
    (event: ReactKeyboardEvent | KeyboardEvent, onCanvas: boolean): boolean => {
      if (event.altKey || event.ctrlKey || event.metaKey) return false;
      const direction = KEY_DIRECTION[event.key];
      let used = true;
      if (direction) move(direction);
      else if (event.code === 'KeyR') rotate();
      else if (event.key === 'Delete' || event.key === 'Backspace') remove();
      else if (event.code === 'Equal' || event.code === 'NumpadAdd') resize(1);
      else if (event.code === 'Minus' || event.code === 'NumpadSubtract') resize(-1);
      else if (event.code === 'KeyF') bringForward();
      else if (onCanvas && (event.key === 'Enter' || event.key === ' ')) selectNext();
      else if (onCanvas && event.key === 'Escape' && selectedRef.current !== null) select(null);
      else used = false;
      if (used) event.preventDefault();
      return used;
    },
    [move, rotate, remove, resize, bringForward, selectNext, select]
  );

  /** The picture to save: shapes back to front, without runtime ids */
  const items = useMemo<ShapeItem[]>(
    () => shapes.map((s) => ({ shape: s.shape, x: s.x, y: s.y, size: s.size, rotation: s.rotation, color: s.color })),
    [shapes]
  );

  const sizeStep = selected ? SHAPE_SIZES.indexOf(selected.size as (typeof SHAPE_SIZES)[number]) : -1;
  const selectedIndex = selected ? shapes.indexOf(selected) : -1;
  const canForward = selected !== null && shapes.some((s, i) => i > selectedIndex && overlaps(selected, s));

  return {
    shapes,
    items,
    selected,
    selectedId,
    color,
    max,
    isFull: shapes.length >= max,
    canGrow: selected !== null && sizeStep < SHAPE_SIZES.length - 1,
    canShrink: selected !== null && sizeStep > 0,
    canForward,
    /** Latest announcement, for an aria-live region */
    message,
    place,
    select,
    selectNext,
    move,
    moveTo,
    rotate,
    resize,
    bringForward,
    remove,
    clear,
    setColor,
    handleKey,
    say,
  };
}

export type ShapeCanvasState = ReturnType<typeof useShapeCanvas>;

export interface ShapeCanvasProps {
  canvas: ShapeCanvasState;
  /** Accessible name of the canvas. Default '도형 캔버스'. */
  label?: string;
  className?: string;
  style?: CSSProperties;
}

interface Drag {
  pointerId: number;
  /** Pointer and shape center when the drag began, in canvas units */
  start: { x: number; y: number };
  origin: { x: number; y: number };
  moved: boolean;
}

/**
 * The canvas itself: a cream square of SHAPE_CANVAS units scaled to the
 * element's size. Tap a shape to pick it (dashed ring and corner marks),
 * drag to move it, tap the empty canvas to let go. It is one tab stop
 * (role application) that takes the keys of useShapeCanvas().handleKey.
 * Pointer events cover mouse, pen and touch; touch-action none keeps a drag
 * from scrolling the page.
 */
export function ShapeCanvas({ canvas, label = '도형 캔버스', className = '', style }: ShapeCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const helpId = useId();
  const { shapes, selected, select, moveTo, say, handleKey } = canvas;

  const toCanvas = (event: ReactPointerEvent): { x: number; y: number } | null => {
    const svg = svgRef.current;
    const matrix = svg?.getScreenCTM();
    if (!svg || !matrix) return null;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return { x: point.x, y: point.y };
  };

  const onPointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return;
    const target = (event.target as Element).closest('[data-shape-id]');
    if (!target) {
      if (selected) select(null);
      return;
    }
    const id = Number(target.getAttribute('data-shape-id'));
    const shape = shapes.find((s) => s.id === id);
    const point = toCanvas(event);
    if (!shape || !point) return;
    if (shape.id !== selected?.id) select(id);
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { pointerId: event.pointerId, start: point, origin: { x: shape.x, y: shape.y }, moved: false };
  };

  const onPointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const point = toCanvas(event);
    if (!point) return;
    if (moveTo(drag.origin.x + point.x - drag.start.x, drag.origin.y + point.y - drag.start.y)) drag.moved = true;
  };

  const endDrag = (event: ReactPointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (drag.moved) say('옮겼어요');
  };

  const status =
    shapes.length === 0
      ? '아직 도형이 없어요'
      : `도형 ${shapes.length}개${selected ? `, 고른 도형 ${describeShape(selected)}` : ''}`;

  return (
    <>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${SHAPE_CANVAS.width} ${SHAPE_CANVAS.height}`}
        role="application"
        aria-label={`${label}. ${status}`}
        aria-describedby={helpId}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={(event) => handleKey(event, true)}
        className={`block touch-none select-none bg-ground ${className}`}
        style={style}
      >
        {shapes.map((shape) => (
          <g key={shape.id} data-shape-id={shape.id} transform={shapeTransform(shape)} className="cursor-grab">
            {/* The whole square box takes the pointer, so a half circle or a
                triangle is as easy to catch as a square */}
            <rect x={-shape.size / 2} y={-shape.size / 2} width={shape.size} height={shape.size} fill="transparent" />
            <ShapeOutline kind={shape.shape} size={shape.size} fill={artColor(shape.color)?.css ?? 'var(--ink)'} />
          </g>
        ))}

        {/* The picked shape: a dashed ring with two corner marks, turning with
            it — a selection ring like the focus ring (spec §1 exceptions) */}
        {selected && (
          <g transform={shapeTransform(selected)} pointerEvents="none" aria-hidden="true">
            <rect
              x={-selected.size / 2 - 6}
              y={-selected.size / 2 - 6}
              width={selected.size + 12}
              height={selected.size + 12}
              fill="none"
              stroke="var(--ink)"
              strokeWidth={2.5}
              strokeDasharray="7 5"
              vectorEffect="non-scaling-stroke"
            />
            <rect x={selected.size / 2} y={-selected.size / 2 - 12} width={12} height={12} fill="var(--ink)" />
            <rect x={-selected.size / 2 - 12} y={selected.size / 2} width={12} height={12} fill="var(--ink)" />
          </g>
        )}
      </svg>
      <p id={helpId} className="sr-only">
        화살표 키로 옮기고, R 키로 돌리고, Delete 키로 지워요. 더하기와 빼기 키로 크기를 바꾸고, F 키로 앞으로 옮겨요.
        Enter 키로 다음 도형을 골라요.
      </p>
    </>
  );
}
