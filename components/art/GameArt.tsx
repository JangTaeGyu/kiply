import type { ReactNode, SVGAttributes } from 'react';

// Flat geometric art per game (spec §2.3). Coordinates are copied verbatim
// from each band's <svg class="art"> in docs/design/mockups/c-home.html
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
}

/** A letter in the art: centered on x, baseline at y (box units) */
interface Glyph {
  char: string;
  x: number;
  y: number;
  size: number;
  paint: Paint;
}

// Shapes only. Each drawing is a <g>, not a fragment: next/og (OG images)
// accepts only intrinsic SVG elements inside <svg>, and no <text> at all,
// which is why the letters live in GLYPHS below.
const ART: Record<string, (p: Painter) => ReactNode> = {
  'math-pop': (p) => (
    <g>
      <circle cx="86" cy="52" r="36" {...p.fill('cream')} />
      <circle cx="128" cy="26" r="18" {...p.fill('yellow')} />
    </g>
  ),
  'memory-match': (p) => (
    <g>
      <rect x="58" y="24" width="40" height="56" rx="6" transform="rotate(-10 78 52)" {...p.fill('cream')} />
      <rect x="92" y="20" width="40" height="56" rx="6" transform="rotate(8 112 48)" {...p.fill('ink')} />
    </g>
  ),
  'word-hunt': (p) => (
    <g>
      <rect x="40" y="30" width="44" height="44" {...p.fill('cream')} />
      <rect x="90" y="30" width="44" height="44" {...p.fill('ink')} />
    </g>
  ),
  'color-touch': (p) => (
    <g>
      <circle cx="70" cy="40" r="22" {...p.fill('yellow')} />
      <circle cx="108" cy="40" r="22" {...p.fill('pink')} />
      <circle cx="89" cy="74" r="22" {...p.fill('cream')} />
    </g>
  ),
  'mole-math': (p) => (
    <g>
      <path d="M50 104a40 40 0 0 1 80 0z" {...p.fill('ink')} />
      <circle cx="78" cy="80" r="4" {...p.fill('cream')} />
      <circle cx="102" cy="80" r="4" {...p.fill('cream')} />
      <rect x="40" y="96" width="100" height="8" {...p.fill('cream')} />
    </g>
  ),
  sequence: (p) => (
    <g>
      <rect x="44" y="70" width="30" height="34" {...p.fill('cream')} />
      <rect x="76" y="46" width="30" height="58" {...p.fill('ink')} />
      <rect x="108" y="22" width="32" height="82" {...p.fill('orange')} />
    </g>
  ),
  'shape-match': (p) => (
    <g>
      <path d="M44 78l26-46 26 46z" {...p.fill('ink')} />
      <circle cx="112" cy="40" r="20" {...p.fill('cream')} />
      <rect x="98" y="64" width="28" height="28" {...p.fill('yellow')} />
    </g>
  ),
};

// Creativity-mode art (docs/planning/creative-mode.html §3), drawn on the same
// 140×104 box. Copied from the home-on board in
// docs/planning/creative-mode-mockups.html.
const CREATIVE_ART: Record<string, (p: Painter) => ReactNode> = {
  'math-pop': (p) => (
    <g>
      <circle cx="92" cy="52" r="34" {...p.fill('cream')} />
      <rect x="22" y="18" width="28" height="28" {...p.fill('ink')} />
      <rect x="22" y="58" width="28" height="28" {...p.fill('yellow')} />
    </g>
  ),
  'memory-match': (p) => (
    <g>
      <rect x="22" y="24" width="40" height="56" transform="rotate(-8 42 52)" {...p.fill('cream')} />
      <rect x="92" y="24" width="40" height="56" transform="rotate(8 112 52)" {...p.fill('cream')} />
      <rect x="58" y="48" width="38" height="8" {...p.fill('ink')} />
      <circle cx="77" cy="52" r="12" {...p.fill('yellow')} />
    </g>
  ),
  'word-hunt': (p) => (
    <g>
      <rect x="16" y="40" width="38" height="38" {...p.fill('cream')} />
      <rect x="58" y="20" width="38" height="38" {...p.fill('ink')} />
      <rect x="100" y="46" width="38" height="38" {...p.fill('cream')} />
    </g>
  ),
  'color-touch': (p) => (
    <g>
      <path d="M40 50l34-34 34 34z" {...p.fill('pink')} />
      <rect x="46" y="50" width="56" height="44" {...p.fill('yellow')} />
      <rect x="66" y="66" width="16" height="28" {...p.fill('ink')} />
      <circle cx="122" cy="22" r="12" {...p.fill('cream')} />
    </g>
  ),
  'mole-math': (p) => (
    <g>
      <path d="M60 104a40 40 0 0 1 80 0z" {...p.fill('ink')} />
      <circle cx="86" cy="70" r="4" {...p.fill('cream')} />
      <circle cx="114" cy="70" r="4" {...p.fill('cream')} />
      <rect x="74" y="76" width="52" height="24" {...p.fill('cream')} />
    </g>
  ),
  sequence: (p) => (
    <g>
      <rect x="30" y="58" width="16" height="46" {...p.fill('ink')} />
      <rect x="50" y="34" width="16" height="70" {...p.fill('orange')} />
      <rect x="70" y="70" width="16" height="34" {...p.fill('cream')} />
      <rect x="90" y="22" width="16" height="82" {...p.fill('ink')} />
      <rect x="110" y="48" width="16" height="56" {...p.fill('pink')} />
    </g>
  ),
  'shape-match': (p) => (
    <g>
      <path d="M66 30l20-24 20 24z" {...p.fill('yellow')} />
      <rect x="64" y="30" width="44" height="34" {...p.fill('cream')} />
      <circle cx="78" cy="46" r="5" {...p.fill('ink')} />
      <circle cx="94" cy="46" r="5" {...p.fill('ink')} />
      <rect x="58" y="66" width="56" height="38" {...p.fill('ink')} />
      <circle cx="128" cy="84" r="9" {...p.fill('pink')} />
    </g>
  ),
};

const CREATIVE_GLYPHS: Partial<Record<string, Glyph[]>> = {
  'math-pop': [
    { char: '12', x: 92, y: 64, size: 32, paint: 'ink' },
    { char: '+', x: 36, y: 41, size: 24, paint: 'cream' },
    { char: '×', x: 36, y: 81, size: 24, paint: 'ink' },
  ],
  'word-hunt': [
    { char: '나', x: 35, y: 68, size: 26, paint: 'ink' },
    { char: '무', x: 77, y: 48, size: 26, paint: 'cream' },
    { char: '가', x: 119, y: 74, size: 26, paint: 'ink' },
  ],
  'mole-math': [{ char: '10', x: 100, y: 96, size: 22, paint: 'ink' }],
};

/** Letters drawn over the shapes, in the display face */
const GLYPHS: Partial<Record<string, Glyph[]>> = {
  'math-pop': [{ char: '7', x: 86, y: 66, size: 40, paint: 'ink' }],
  'word-hunt': [
    { char: '가', x: 62, y: 64, size: 30, paint: 'ink' },
    { char: '나', x: 112, y: 64, size: 30, paint: 'cream' },
  ],
};

const CSS_PAINTER: Painter = {
  fill: (paint) => ({ style: { fill: CSS_PAINT[paint] } }),
};

const HEX_PAINTER: Painter = {
  fill: (paint) => ({ fill: HEX_PAINT[paint] }),
};

export const GAME_ART_IDS = Object.keys(ART);

/** Which drawing to use: the game itself, or its creativity-mode version */
export type GameArtVariant = 'play' | 'create';

// The release flag is compared inline so that flag-off bundles drop the
// creative art (only /create/* and the creative home draw it, both flag-on only)
const artFor = (variant: GameArtVariant) =>
  process.env.NEXT_PUBLIC_CREATIVE_MODE === 'on' && variant === 'create' ? CREATIVE_ART : ART;
const glyphsFor = (variant: GameArtVariant) =>
  process.env.NEXT_PUBLIC_CREATIVE_MODE === 'on' && variant === 'create' ? CREATIVE_GLYPHS : GLYPHS;

/** The letters a game's art draws, e.g. to subset a font for it */
export function gameArtText(gameId: string, variant: GameArtVariant = 'play'): string {
  return (glyphsFor(variant)[gameId] ?? []).map((glyph) => glyph.char).join('');
}

/** Baseline of the display face below the top of a 1em line box (next/og) */
const HEX_GLYPH_ASCENT = 0.88;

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
   * 'hex' paints literal colors for renderers without CSS variables or SVG
   * text (next/og): the letters become positioned text over the shapes,
   * set in a font named 'Black Han Sans' that the renderer must load.
   */
  palette?: 'css' | 'hex';
  /** 'play' (default) draws the game; 'create' draws its creativity-mode version */
  variant?: GameArtVariant;
}

export function GameArt({
  gameId,
  size = GAME_ART_WIDTH,
  className,
  label,
  palette = 'css',
  variant = 'play',
}: GameArtProps) {
  const draw = artFor(variant)[gameId];
  if (!draw) return null;

  const a11y = label
    ? { role: 'img' as const, 'aria-label': label }
    : { 'aria-hidden': true as const };
  const height = (size * GAME_ART_HEIGHT) / GAME_ART_WIDTH;
  const glyphs = glyphsFor(variant)[gameId] ?? [];

  if (palette === 'hex') {
    const scale = size / GAME_ART_WIDTH;
    return (
      <div className={className} style={{ display: 'flex', position: 'relative', width: size, height }} {...a11y}>
        <svg width={size} height={height} viewBox={`0 0 ${GAME_ART_WIDTH} ${GAME_ART_HEIGHT}`}>
          {draw(HEX_PAINTER)}
        </svg>
        {glyphs.map((glyph) => (
          <div
            key={glyph.char}
            style={{
              position: 'absolute',
              display: 'flex',
              justifyContent: 'center',
              left: (glyph.x - glyph.size) * scale,
              top: (glyph.y - glyph.size * HEX_GLYPH_ASCENT) * scale,
              width: glyph.size * 2 * scale,
              fontFamily: 'Black Han Sans',
              fontSize: glyph.size * scale,
              lineHeight: 1,
              color: HEX_PAINT[glyph.paint],
            }}
          >
            {glyph.char}
          </div>
        ))}
      </div>
    );
  }

  return (
    <svg
      width={size}
      height={height}
      viewBox={`0 0 ${GAME_ART_WIDTH} ${GAME_ART_HEIGHT}`}
      className={className}
      {...a11y}
    >
      {draw(CSS_PAINTER)}
      {glyphs.map((glyph) => (
        <text
          key={glyph.char}
          x={glyph.x}
          y={glyph.y}
          textAnchor="middle"
          fontSize={glyph.size}
          className="font-display"
          style={{ fill: CSS_PAINT[glyph.paint] }}
        >
          {glyph.char}
        </text>
      ))}
    </svg>
  );
}
