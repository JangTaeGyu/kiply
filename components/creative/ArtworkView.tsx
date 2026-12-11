'use client';

import { useEffect, useState, type SVGProps } from 'react';
import { useCreativeStore } from '@/stores/creativeStore';
import { useUserStore } from '@/stores/userStore';
import { useActiveProfileId } from '@/lib/profileScope';
import type { Artwork } from '@/types/creative';
import {
  artColor,
  findPicture,
  isColoringData,
  isShapesData,
  PICTURE_SIZE,
  SHAPE_CANVAS,
  SHAPE_PROMPTS,
  type ColoringPicture,
  type PictureRegion,
  type ShapeItem,
  type ShapeKind,
} from '@/types/creative-content/pictures';

/**
 * Drawing of the saved artworks (docs/planning/creative-mode.html §4, §6):
 * the same data draws the picture in the game, on the result screen, and in
 * the 나 gallery and the report. Colors are block tokens (CSS variables), so
 * high contrast applies to saved pictures too.
 */

type ShapeSvgProps = Omit<SVGProps<SVGElement>, 'ref'>;

/** One coloring region as its SVG element, with the given paint and handlers. */
export function RegionShape({ region, ...props }: { region: PictureRegion } & ShapeSvgProps) {
  // Spread as the element's own props; the union keeps each element's attributes apart
  const rest = props as Record<string, unknown>;
  switch (region.shape) {
    case 'rect':
      return <rect x={region.x} y={region.y} width={region.w} height={region.h} {...rest} />;
    case 'circle':
      return <circle cx={region.cx} cy={region.cy} r={region.r} {...rest} />;
    case 'ellipse':
      return <ellipse cx={region.cx} cy={region.cy} rx={region.rx} ry={region.ry} {...rest} />;
    case 'poly':
      return <polygon points={region.points.join(' ')} {...rest} />;
  }
}

/** A shape centered on (0, 0), `size` units across. 'half' is a dome, flat side down. */
export function ShapeOutline({ kind, size, ...props }: { kind: ShapeKind | string; size: number } & ShapeSvgProps) {
  const rest = props as Record<string, unknown>;
  const h = size / 2;
  switch (kind) {
    case 'circle':
      return <circle r={h} {...rest} />;
    case 'triangle':
      return <polygon points={`0,${-h} ${h},${h} ${-h},${h}`} {...rest} />;
    case 'half':
      return <path d={`M ${-h} ${size / 4} A ${h} ${h} 0 0 1 ${h} ${size / 4} Z`} {...rest} />;
    default:
      return <rect x={-h} y={-h} width={size} height={size} {...rest} />;
  }
}

/** The SVG transform of a placed shape */
export const shapeTransform = (item: Pick<ShapeItem, 'x' | 'y' | 'rotation'>) =>
  `translate(${item.x} ${item.y})${item.rotation ? ` rotate(${item.rotation})` : ''}`;

/**
 * Paint of a coloring region. Uncolored regions are white with a 2px ink
 * outline: line art is the one exception to spec §1 rule 1 (no borders) that
 * the plan allows, for this game only (plan §4 "04 · 색칠 놀이"). Colored
 * regions are flat; in high contrast they keep the ink outline too.
 */
export function regionPaint(fill: number | undefined): ShapeSvgProps {
  const color = fill !== undefined && fill >= 0 ? artColor(fill) : undefined;
  return color
    ? { fill: color.css, stroke: 'none', strokeWidth: 2, className: '[.high-contrast_&]:stroke-ink' }
    : { fill: 'var(--surface)', stroke: 'var(--ink)', strokeWidth: 2 };
}

/**
 * The outline of the whole picture, part of its line art: a picture whose
 * edge regions are painted in the color of the block behind it (a sky-blue
 * sky on the sky play area) keeps its edge. 4px centered on the edge, so 2px
 * shows inside the drawing.
 */
export function PictureFrame() {
  return (
    <rect
      width={PICTURE_SIZE}
      height={PICTURE_SIZE}
      fill="none"
      stroke="var(--ink)"
      strokeWidth={4}
      vectorEffect="non-scaling-stroke"
      pointerEvents="none"
      aria-hidden="true"
    />
  );
}

/** The regions of a picture with their fills and its frame, for a static drawing. */
export function ColoringRegions({ picture, fills }: { picture: ColoringPicture; fills: readonly number[] }) {
  return (
    <>
      {picture.regions.map((region, index) => (
        <RegionShape
          key={index}
          region={region}
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
          {...regionPaint(fills[index])}
        />
      ))}
      <PictureFrame />
    </>
  );
}

export interface ArtworkViewProps {
  artwork: Artwork;
  /** Width and height in px (the drawing is square) */
  size: number;
  /** Accessible name; without it the drawing is decorative (aria-hidden) */
  label?: string;
  className?: string;
}

/**
 * Any saved artwork as a flat SVG, drawn from its data: a coloring picture
 * with its fills, or the shapes on the cream canvas. Unknown or damaged data
 * draws an empty white square rather than failing.
 */
export function ArtworkView({ artwork, size, label, className = '' }: ArtworkViewProps) {
  const a11y = label ? { role: 'img' as const, 'aria-label': label } : { 'aria-hidden': true as const };
  const data = artwork.data;

  if (isColoringData(data)) {
    const picture = findPicture(data.pictureId);
    if (picture) {
      return (
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${PICTURE_SIZE} ${PICTURE_SIZE}`}
          className={`block bg-surface ${className}`}
          {...a11y}
        >
          <ColoringRegions picture={picture} fills={data.fills} />
        </svg>
      );
    }
  }

  if (isShapesData(data)) {
    return (
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${SHAPE_CANVAS.width} ${SHAPE_CANVAS.height}`}
        className={`block bg-ground ${className}`}
        {...a11y}
      >
        {data.items.map((item, index) => (
          <g key={index} transform={shapeTransform(item)}>
            <ShapeOutline kind={item.shape} size={item.size} fill={artColor(item.color)?.css ?? 'var(--ink)'} />
          </g>
        ))}
      </svg>
    );
  }

  return <svg width={size} height={size} className={`block bg-surface ${className}`} {...a11y} />;
}

/** A spoken name for a saved artwork: "집과 나무 색칠 그림", "로봇 도형 그림, 도형 12개". */
export function describeArtwork(artwork: Artwork): string {
  const data = artwork.data;
  if (isColoringData(data)) return `${findPicture(data.pictureId)?.name ?? ''} 색칠 그림`.trim();
  if (isShapesData(data)) {
    const topic = data.prompt ? SHAPE_PROMPTS.find((p) => p.id === data.prompt)?.label : undefined;
    return `${topic ? `${topic} ` : ''}도형 그림, 도형 ${data.items.length}개`;
  }
  return '작품';
}

const NO_ARTWORKS: Artwork[] = [];

/**
 * The active profile's saved artworks, oldest first. Null until mounted and
 * the stores have read localStorage, so the first render matches the server
 * (CLAUDE.md hydration rule); re-renders when the profile changes.
 */
export function useProfileArtworks(): Artwork[] | null {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const profileId = useActiveProfileId();
  const usersHydrated = useUserStore((s) => s._hasHydrated);
  const creativeHydrated = useCreativeStore((s) => s._hasHydrated);
  const artworks = useCreativeStore((s) => s.byProfile[profileId]?.artworks);

  if (!mounted || !usersHydrated || !creativeHydrated) return null;
  return artworks ?? NO_ARTWORKS;
}
