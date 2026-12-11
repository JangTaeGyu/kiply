import type { ReactNode, SVGAttributes } from 'react';

// Flat geometric art per game (spec §2.3). Coordinates are copied verbatim
// from each band's <svg class="art"> in tasks/004-color-block/C-Block.dc.html
// (140×104 box, anchored to the band's right edge).

export const GAME_ART_WIDTH = 140;
export const GAME_ART_HEIGHT = 104;

type Paint = 'ink' | 'cream' | 'yellow' | 'pink' | 'orange';

/** Token paints — follow .high-contrast (ink turns black) */
const CSS_PAINT: Record<Paint, string> = {
  ink: 'var(--ink)',
  cream: 'var(--ground)',
  yellow: 'var(--block-yellow)',
  pink: 'var(--block-pink)',
  orange: 'var(--block-orange)',
};

/** Literal paints for renderers without CSS variables (e.g. OG images) */
const HEX_PAINT: Record<Paint, string> = {
  ink: '#10213A',
  cream: '#FFF4D6',
  yellow: '#FFC83D',
  pink: '#FF8FB8',
  orange: '#FF8A3D',
};

interface Painter {
  fill: (paint: Paint) => SVGAttributes<SVGElement>;
  text: (paint: Paint) => SVGAttributes<SVGTextElement>;
}

const ART: Record<string, (p: Painter) => ReactNode> = {
  'math-pop': (p) => (
    <>
      <circle cx="86" cy="52" r="36" {...p.fill('cream')} />
      <text x="86" y="66" textAnchor="middle" fontSize="40" {...p.text('ink')}>7</text>
      <circle cx="128" cy="26" r="18" {...p.fill('yellow')} />
    </>
  ),
  'memory-match': (p) => (
    <>
      <rect x="58" y="24" width="40" height="56" rx="6" transform="rotate(-10 78 52)" {...p.fill('cream')} />
      <rect x="92" y="20" width="40" height="56" rx="6" transform="rotate(8 112 48)" {...p.fill('ink')} />
    </>
  ),
  'word-hunt': (p) => (
    <>
      <rect x="40" y="30" width="44" height="44" {...p.fill('cream')} />
      <text x="62" y="64" textAnchor="middle" fontSize="30" {...p.text('ink')}>가</text>
      <rect x="90" y="30" width="44" height="44" {...p.fill('ink')} />
      <text x="112" y="64" textAnchor="middle" fontSize="30" {...p.text('cream')}>나</text>
    </>
  ),
  'color-touch': (p) => (
    <>
      <circle cx="70" cy="40" r="22" {...p.fill('yellow')} />
      <circle cx="108" cy="40" r="22" {...p.fill('pink')} />
      <circle cx="89" cy="74" r="22" {...p.fill('cream')} />
    </>
  ),
  'mole-math': (p) => (
    <>
      <path d="M50 104a40 40 0 0 1 80 0z" {...p.fill('ink')} />
      <circle cx="78" cy="80" r="4" {...p.fill('cream')} />
      <circle cx="102" cy="80" r="4" {...p.fill('cream')} />
      <rect x="40" y="96" width="100" height="8" {...p.fill('cream')} />
    </>
  ),
  sequence: (p) => (
    <>
      <rect x="44" y="70" width="30" height="34" {...p.fill('cream')} />
      <rect x="76" y="46" width="30" height="58" {...p.fill('ink')} />
      <rect x="108" y="22" width="32" height="82" {...p.fill('orange')} />
    </>
  ),
  'shape-match': (p) => (
    <>
      <path d="M44 78l26-46 26 46z" {...p.fill('ink')} />
      <circle cx="112" cy="40" r="20" {...p.fill('cream')} />
      <rect x="98" y="64" width="28" height="28" {...p.fill('yellow')} />
    </>
  ),
};

const CSS_PAINTER: Painter = {
  fill: (paint) => ({ style: { fill: CSS_PAINT[paint] } }),
  text: (paint) => ({ className: 'font-display', style: { fill: CSS_PAINT[paint] } }),
};

const HEX_PAINTER: Painter = {
  fill: (paint) => ({ fill: HEX_PAINT[paint] }),
  text: (paint) => ({ fill: HEX_PAINT[paint], fontFamily: 'Black Han Sans, sans-serif' }),
};

export const GAME_ART_IDS = Object.keys(ART);

export interface GameArtProps {
  /** GAMES[].id; an unknown id renders nothing */
  gameId: string;
  /** Width in px. Height follows the 140×104 box. Default 140. */
  size?: number;
  className?: string;
  /** Accessible name. Omit when decorative (the default): aria-hidden. */
  label?: string;
  /**
   * 'css' (default) paints with tokens, so high-contrast applies.
   * 'hex' paints literal colors for renderers without CSS variables.
   */
  palette?: 'css' | 'hex';
}

export function GameArt({ gameId, size = GAME_ART_WIDTH, className, label, palette = 'css' }: GameArtProps) {
  const draw = ART[gameId];
  if (!draw) return null;

  const a11y = label
    ? { role: 'img' as const, 'aria-label': label }
    : { 'aria-hidden': true as const };

  return (
    <svg
      width={size}
      height={(size * GAME_ART_HEIGHT) / GAME_ART_WIDTH}
      viewBox={`0 0 ${GAME_ART_WIDTH} ${GAME_ART_HEIGHT}`}
      className={className}
      {...a11y}
    >
      {draw(palette === 'hex' ? HEX_PAINTER : CSS_PAINTER)}
    </svg>
  );
}
