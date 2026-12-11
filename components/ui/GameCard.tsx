'use client';

import Link from 'next/link';
import { GameArt } from '@/components/art';
import { GameConfig } from '@/types/game';

interface GameCardProps {
  game: GameConfig;
  /** Position in GAMES, shown as the "0N" number */
  index: number;
}

/**
 * Static class names so Tailwind generates them (a template string would
 * not be picked up). Values follow the --game-<id> tokens, so high-contrast
 * mode applies.
 */
const BAND_BG: Record<string, string> = {
  'math-pop': 'bg-game-math-pop',
  'memory-match': 'bg-game-memory-match',
  'word-hunt': 'bg-game-word-hunt',
  'color-touch': 'bg-game-color-touch',
  'mole-math': 'bg-game-mole-math',
  sequence: 'bg-game-sequence',
  'shape-match': 'bg-game-shape-match',
};

/**
 * One home band per game (spec §7.1, mockup C-Block): the whole band is the
 * link, painted in the game's color, number + category label and the name
 * on the left, the game's art anchored to the right edge.
 */
export function GameCard({ game, index }: GameCardProps) {
  const number = String(index + 1).padStart(2, '0');

  return (
    <Link
      href={game.path}
      aria-label={`${game.nameKo} 게임 시작하기 - ${game.description}`}
      className={`press relative flex min-h-[104px] flex-col justify-center overflow-hidden px-5 py-4 text-ink focus-visible:z-10 ${
        BAND_BG[game.id] ?? 'bg-block-yellow'
      }`}
    >
      <GameArt gameId={game.id} size={140} className="absolute top-0 right-0" />
      <span className="relative text-xs font-extrabold">
        {number} · {game.category}
      </span>
      {/* div, not span: .large-text pins every span to 1.1rem */}
      <div className="relative mt-0.5 font-display text-[30px] leading-9">{game.nameKo}</div>
    </Link>
  );
}
