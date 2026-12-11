// Content of the two picture-making creative games (docs/planning/creative-mode.html
// §4 "04 색칠 놀이", "07 도형 그림 만들기", §6 artworks, §8 content):
// the art palette, the data saved in Artwork.data, the six coloring pictures
// and the shape-picture prompts.
//
// Saved artworks refer to palette and picture entries by index and id, so
// both tables are append-only: never reorder or remove an entry.

/* ===== Palette ===== */

export interface ArtColor {
  key: string;
  /** Spoken and shown name ("노랑 골랐어요") */
  name: string;
  /** CSS color: a spec §2.2 block token, so high contrast applies */
  css: string;
}

/** Colors of saved artworks, by index. Append-only (saved fills are indices). */
export const ART_COLORS: readonly ArtColor[] = [
  { key: 'red', name: '빨강', css: 'var(--block-red)' },
  { key: 'orange', name: '주황', css: 'var(--block-orange)' },
  { key: 'yellow', name: '노랑', css: 'var(--block-yellow)' },
  { key: 'green', name: '초록', css: 'var(--block-green)' },
  { key: 'sky', name: '하늘', css: 'var(--block-sky)' },
  { key: 'cobalt', name: '파랑', css: 'var(--block-cobalt)' },
  { key: 'lavender', name: '보라', css: 'var(--block-lavender)' },
  { key: 'pink', name: '분홍', css: 'var(--block-pink)' },
  { key: 'ink', name: '검정', css: 'var(--ink)' },
];

/** The coloring game's eight block colors (plus its eraser) */
export const COLORING_COLORS = [0, 1, 2, 3, 4, 5, 6, 7] as const;
/** The shape game's colors: the eight blocks and ink, for eyes and outlines */
export const SHAPE_COLORS = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;

/** Fill index of an uncolored coloring region */
export const UNCOLORED = -1;

export const artColor = (index: number): ArtColor | undefined => ART_COLORS[index];

/* ===== Saved artwork data (Artwork.data) ===== */

/** 색칠 놀이: a palette index per picture region (UNCOLORED = -1). */
export interface ColoringArtworkData {
  kind: 'coloring';
  pictureId: string;
  fills: number[];
}

export type ShapeKind = 'circle' | 'triangle' | 'square' | 'half';

/** One shape on the shape canvas, in canvas units (SHAPE_CANVAS). */
export interface ShapeItem {
  shape: ShapeKind;
  /** Center, on the GRID */
  x: number;
  y: number;
  /** Side of the shape's square box: one of SHAPE_SIZES */
  size: number;
  /** Degrees, a multiple of 45 */
  rotation: number;
  /** ART_COLORS index */
  color: number;
}

/** 도형 그림 만들기: the shapes back to front, and the prompt it was made for (none for 자유). */
export interface ShapesArtworkData {
  kind: 'shapes';
  items: ShapeItem[];
  prompt?: string;
}

export type ArtworkData = ColoringArtworkData | ShapesArtworkData;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export function isColoringData(data: unknown): data is ColoringArtworkData {
  return (
    isRecord(data) &&
    data.kind === 'coloring' &&
    typeof data.pictureId === 'string' &&
    Array.isArray(data.fills) &&
    data.fills.every((f) => typeof f === 'number')
  );
}

export function isShapesData(data: unknown): data is ShapesArtworkData {
  return (
    isRecord(data) &&
    data.kind === 'shapes' &&
    Array.isArray(data.items) &&
    data.items.every(
      (item) =>
        isRecord(item) &&
        typeof item.shape === 'string' &&
        ['x', 'y', 'size', 'rotation', 'color'].every((key) => typeof item[key] === 'number')
    )
  );
}

/* ===== Shape canvas ===== */

/**
 * Logical size of the shape canvas. Square, so that on a 320×568 phone it
 * still gets about 290px, and the smallest shape stays over 48px (plan §11).
 * The center (160, 160) lies on the grid.
 */
export const SHAPE_CANVAS = { width: 320, height: 320 } as const;
/** Drag and arrow steps snap to this grid (canvas units) */
export const SHAPE_GRID = 20;
/** The three size steps (canvas units). 60 units is ≥ 48px from 256px of canvas up. */
export const SHAPE_SIZES = [60, 100, 140] as const;
export const SHAPE_MAX = 40;

export const SHAPE_KINDS: readonly { kind: ShapeKind; name: string }[] = [
  { kind: 'circle', name: '원' },
  { kind: 'triangle', name: '삼각형' },
  { kind: 'square', name: '사각형' },
  { kind: 'half', name: '반원' },
];

export const shapeName = (kind: string): string =>
  SHAPE_KINDS.find((s) => s.kind === kind)?.name ?? '도형';

export interface ShapePrompt {
  id: string;
  /** Chip label */
  label: string;
  /** The question line */
  title: string;
  /** One idea under it — never judged */
  hint: string;
}

/** Topics offered above the canvas (plan §8: ten). Only a suggestion; nothing is judged. */
export const SHAPE_PROMPTS: readonly ShapePrompt[] = [
  { id: 'robot', label: '로봇', title: '로봇을 만들어요', hint: '네모 몸통에 동그란 눈을 달아 볼까?' },
  { id: 'house', label: '집', title: '집을 만들어요', hint: '세모 지붕 아래 네모 벽을 놓아 봐요' },
  { id: 'flower', label: '꽃', title: '꽃을 만들어요', hint: '동그라미 꽃잎을 빙 둘러 놓아 봐요' },
  { id: 'free', label: '자유', title: '무엇을 만들까요?', hint: '마음대로 도형을 놓아 봐요' },
  { id: 'face', label: '얼굴', title: '얼굴을 만들어요', hint: '눈, 코, 입을 어떤 도형으로 할까?' },
  { id: 'animal', label: '동물', title: '동물을 만들어요', hint: '세모 귀를 달면 고양이가 될까?' },
  { id: 'car', label: '자동차', title: '자동차를 만들어요', hint: '동그란 바퀴 두 개부터 놓아 봐요' },
  { id: 'rocket', label: '로켓', title: '로켓을 만들어요', hint: '세모 머리를 위로 향하게 해 봐요' },
  { id: 'tree', label: '나무', title: '나무를 만들어요', hint: '반원을 겹치면 풍성한 잎이 돼요' },
  { id: 'fish', label: '물고기', title: '물고기를 만들어요', hint: '세모 꼬리를 돌려서 붙여 봐요' },
];

/* ===== Coloring pictures ===== */

/** Logical size of every coloring picture (square). */
export const PICTURE_SIZE = 300;

type RegionGeometry =
  | { shape: 'rect'; x: number; y: number; w: number; h: number }
  | { shape: 'circle'; cx: number; cy: number; r: number }
  | { shape: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
  | { shape: 'poly'; points: number[] };

/** A tappable region; drawn in list order (later on top). */
export type PictureRegion = RegionGeometry & {
  /** Spoken name ("지붕", "문") */
  name: string;
};

export interface ColoringPicture {
  id: string;
  name: string;
  regions: PictureRegion[];
  /** Example fills for the chooser thumbnail (palette indices, -1 white) */
  preview: number[];
}

const rect = (name: string, x: number, y: number, w: number, h: number): PictureRegion => ({
  name, shape: 'rect', x, y, w, h,
});
const circle = (name: string, cx: number, cy: number, r: number): PictureRegion => ({
  name, shape: 'circle', cx, cy, r,
});
const ellipse = (name: string, cx: number, cy: number, rx: number, ry: number): PictureRegion => ({
  name, shape: 'ellipse', cx, cy, rx, ry,
});
const poly = (name: string, ...points: number[]): PictureRegion => ({ name, shape: 'poly', points });

/** A plump five-point star (inner radius half the outer), point up */
const star = (name: string, cx: number, cy: number, r: number): PictureRegion => {
  const points: number[] = [];
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : r * 0.5;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    points.push(Math.round((cx + radius * Math.cos(angle)) * 10) / 10);
    points.push(Math.round((cy + radius * Math.sin(angle)) * 10) / 10);
  }
  return { name, shape: 'poly', points };
};

/** Four petals around a center, for 꽃밭 */
const flower = (side: string, cx: number, cy: number): PictureRegion[] => [
  circle(`${side} 꽃 위 꽃잎`, cx, cy - 34, 26),
  circle(`${side} 꽃 오른쪽 꽃잎`, cx + 34, cy, 26),
  circle(`${side} 꽃 아래 꽃잎`, cx, cy + 34, 26),
  circle(`${side} 꽃 왼쪽 꽃잎`, cx - 34, cy, 26),
  circle(`${side} 꽃 가운데`, cx, cy, 25),
];

// Colors for the previews, by name
const R = 0, O = 1, Y = 2, G = 3, S = 4, B = 5, L = 6, P = 7, W = -1;

/**
 * Six pictures of flat shapes, 8–20 regions each. Every region is at least
 * 48 units on its short side and the pictures show at 290px or more on a
 * 320px-wide phone, so each region is a finger-sized target (plan §8).
 * Append-only: saved artworks refer to them by id and region index.
 */
export const COLORING_PICTURES: readonly ColoringPicture[] = [
  {
    id: 'house',
    name: '집과 나무',
    regions: [
      rect('하늘', 0, 0, 300, 232),
      rect('땅', 0, 230, 300, 70),
      circle('해', 255, 40, 30),
      ellipse('구름', 56, 32, 40, 26),
      poly('지붕', 4, 130, 110, 44, 216, 130),
      rect('벽', 16, 128, 188, 116),
      rect('창문', 30, 150, 56, 54),
      rect('문', 134, 166, 52, 78),
      rect('나무 줄기', 232, 160, 50, 90),
      circle('나뭇잎', 257, 126, 42),
      poly('길', 134, 244, 186, 244, 206, 300, 114, 300),
      circle('덤불', 40, 264, 28),
    ],
    preview: [S, G, Y, W, P, Y, S, B, O, G, O, G],
  },
  {
    id: 'robot',
    name: '로봇',
    regions: [
      rect('배경', 0, 0, 300, 300),
      rect('머리', 60, 44, 180, 140),
      circle('안테나', 150, 26, 25),
      circle('왼쪽 눈', 115, 90, 26),
      circle('오른쪽 눈', 185, 90, 26),
      rect('입', 115, 128, 70, 50),
      rect('몸통', 66, 190, 168, 110),
      circle('가슴 단추', 150, 246, 28),
      rect('왼팔', 8, 196, 52, 90),
      rect('오른팔', 240, 196, 52, 90),
    ],
    preview: [W, S, R, Y, Y, P, B, Y, O, O],
  },
  {
    id: 'flowers',
    name: '꽃밭',
    regions: [
      rect('하늘', 0, 0, 300, 202),
      rect('풀밭', 0, 200, 300, 100),
      circle('해', 255, 42, 30),
      ellipse('구름', 150, 40, 40, 26),
      rect('왼쪽 꽃 줄기', 50, 160, 50, 105),
      ellipse('왼쪽 꽃 잎', 127, 222, 28, 26),
      rect('오른쪽 꽃 줄기', 187, 195, 50, 80),
      ellipse('오른쪽 꽃 잎', 263, 240, 28, 26),
      ...flower('왼쪽', 75, 108),
      ...flower('오른쪽', 212, 140),
    ],
    preview: [S, G, Y, W, G, G, G, G, P, P, P, P, Y, L, L, L, L, Y],
  },
  {
    id: 'fish',
    name: '물고기',
    regions: [
      rect('바다', 0, 0, 300, 242),
      rect('모래', 0, 240, 300, 60),
      poly('해초', 12, 300, 40, 188, 68, 300),
      circle('조개', 242, 268, 26),
      poly('꼬리', 216, 130, 290, 72, 290, 188),
      poly('위 지느러미', 105, 82, 158, 28, 192, 84),
      poly('아래 지느러미', 112, 178, 170, 178, 142, 232),
      ellipse('몸통', 140, 130, 90, 60),
      circle('무늬', 168, 140, 27),
      circle('눈', 95, 118, 25),
      circle('거품 1', 50, 44, 25),
      circle('거품 2', 245, 34, 26),
    ],
    preview: [S, Y, G, P, R, R, R, O, Y, W, W, W],
  },
  {
    id: 'car',
    name: '자동차',
    regions: [
      rect('하늘', 0, 0, 300, 202),
      rect('길', 0, 200, 300, 100),
      circle('해', 45, 45, 30),
      ellipse('구름', 245, 48, 40, 26),
      poly('차 지붕', 62, 132, 96, 52, 204, 52, 238, 132),
      poly('뒤 창문', 92, 124, 114, 62, 146, 62, 146, 124),
      poly('앞 창문', 154, 62, 186, 62, 208, 124, 154, 124),
      rect('차 몸통', 18, 128, 264, 82),
      rect('문', 122, 138, 56, 62),
      circle('전조등', 254, 158, 25),
      circle('뒷바퀴', 82, 212, 33),
      circle('앞바퀴', 218, 212, 33),
    ],
    preview: [S, L, Y, W, R, S, S, R, O, Y, B, B],
  },
  {
    id: 'space',
    name: '우주',
    regions: [
      rect('우주', 0, 0, 300, 300),
      circle('달', 58, 58, 32),
      circle('행성', 228, 78, 48),
      star('별 1', 40, 168, 28),
      star('별 2', 262, 178, 28),
      star('별 3', 36, 268, 28),
      star('별 4', 266, 268, 28),
      poly('불꽃', 124, 236, 176, 236, 150, 296),
      poly('왼쪽 날개', 116, 178, 62, 252, 116, 252),
      poly('오른쪽 날개', 184, 178, 238, 252, 184, 252),
      rect('로켓 몸통', 114, 118, 72, 124),
      poly('로켓 머리', 114, 120, 150, 56, 186, 120),
      circle('창문', 150, 168, 26),
    ],
    preview: [B, Y, L, Y, Y, Y, Y, O, R, R, W, R, S],
  },
];

export const findPicture = (id: string): ColoringPicture | undefined =>
  COLORING_PICTURES.find((picture) => picture.id === id);

/** A region's bounding box in picture units (content checks: each side ≥ 48). */
export function regionBox(region: PictureRegion): { x: number; y: number; w: number; h: number } {
  switch (region.shape) {
    case 'rect':
      return { x: region.x, y: region.y, w: region.w, h: region.h };
    case 'circle':
      return { x: region.cx - region.r, y: region.cy - region.r, w: region.r * 2, h: region.r * 2 };
    case 'ellipse':
      return { x: region.cx - region.rx, y: region.cy - region.ry, w: region.rx * 2, h: region.ry * 2 };
    case 'poly': {
      const xs = region.points.filter((_, i) => i % 2 === 0);
      const ys = region.points.filter((_, i) => i % 2 === 1);
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
    }
  }
}
