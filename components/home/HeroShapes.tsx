interface HeroShapesProps {
  className?: string;
}

/** Hero shapes (mockup C-Block). Two pieces so the triangle stays on the bottom edge when the hero grows. */
export function HeroShapes({ className }: HeroShapesProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden${className ? ` ${className}` : ''}`}
    >
      <svg width="200" height="160" viewBox="0 0 200 160" className="absolute top-0 right-0">
        <circle cx="170" cy="80" r="70" className="fill-block-yellow" />
        <rect x="30" y="20" width="22" height="22" className="fill-block-sky" />
      </svg>
      <svg width="80" height="70" viewBox="120 190 80 70" className="absolute right-0 bottom-0">
        <path d="M120 260l40-70 40 70z" className="fill-block-pink" />
      </svg>
    </div>
  );
}

interface CreativeHeroShapesProps {
  /** Creativity mode is on: show the scattered shapes */
  on: boolean;
  /** Cross-fade the two sets (only for a change the toggle made) */
  fade: boolean;
}

/**
 * Both shape sets of the creativity-mode hero (plan §3, mockup boards 01/02),
 * stacked so a toggle can cross-fade them. Off is the classic set; on is the
 * scattered set of board 02, anchored to the right edge. Every on-shape that
 * sits level with the title stays inside the 72px right column the title's
 * padding keeps clear, so nothing overlaps text down to 320px wide.
 */
export function CreativeHeroShapes({ on, fade }: CreativeHeroShapesProps) {
  const transition = fade ? ' transition-opacity duration-300' : '';

  return (
    <>
      <HeroShapes className={`${on ? 'opacity-0' : 'opacity-100'}${transition}`} />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 overflow-hidden ${on ? 'opacity-100' : 'opacity-0'}${transition}`}
      >
        {/* Board 02 coordinates (x 236–390 of the 390 board), cut to the hero's upper part */}
        <svg width="154" height="276" viewBox="236 0 154 276" className="absolute top-0 right-0">
          <circle cx="344" cy="64" r="44" className="fill-block-yellow" />
          <rect x="236" y="22" width="22" height="22" className="fill-block-sky" />
          <rect x="322" y="112" width="30" height="10" className="fill-block-lavender" />
          <path d="M318 196l32-56 32 56z" className="fill-block-pink" />
          <circle cx="333" cy="250" r="13" className="fill-block-green" />
          <rect x="354" y="222" width="20" height="20" transform="rotate(20 364 232)" className="fill-block-orange" />
        </svg>
      </div>
    </>
  );
}
