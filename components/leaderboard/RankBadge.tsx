interface RankBadgeProps {
  rank: number;
  size?: 'md' | 'lg';
  /**
   * The badge sits on a yellow row (the current profile's). The yellow
   * first-place circle would vanish there, so it inverts to an ink circle
   * with a yellow numeral.
   */
  onYellow?: boolean;
}

// Podium circles (spec §7.5): 1 yellow, 2 blue, 3 orange, ink numerals
const PODIUM_BG: Record<number, string> = {
  1: 'bg-block-yellow text-ink',
  2: 'bg-block-blue text-ink',
  3: 'bg-block-orange text-ink',
};

const SIZES = {
  md: 'h-10 w-10 text-lg',
  lg: 'h-12 w-12 text-[22px]',
};

export function RankBadge({ rank, size = 'md', onYellow = false }: RankBadgeProps) {
  const podium = PODIUM_BG[rank];
  const fill = podium
    ? rank === 1 && onYellow
      ? 'bg-ink text-block-yellow'
      : podium
    : 'text-ink';

  return (
    <div
      className={`${SIZES[size]} ${podium ? 'rounded-round' : ''} ${fill} flex shrink-0 items-center justify-center font-display leading-none tabular-nums`}
    >
      {rank}
      <span className="sr-only">위</span>
    </div>
  );
}
