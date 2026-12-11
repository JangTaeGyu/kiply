'use client';

import Link from 'next/link';
import { GameArt, type GameArtVariant } from '@/components/art';
import { CREATIVE_GAMES, isCreativeGameId } from '@/types/creative';
import { GameConfig } from '@/types/game';

interface GameCardProps {
  game: GameConfig;
  /** Position in GAMES, shown as the "0N" number */
  index: number;
  /**
   * 'play' (default) is the game itself. 'create' is its creativity-mode
   * version (CREATIVE_GAMES): same band color, creative name, category and
   * art, an ink "만들기" tag, and a link to /create/<id>.
   */
  variant?: GameArtVariant;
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
export function GameCard({ game, index, variant = 'play' }: GameCardProps) {
  const number = String(index + 1).padStart(2, '0');
  // The release flag is compared inline (not CREATIVE_MODE_RELEASED) so that
  // webpack folds it and flag-off bundles lose the creative catalog
  const creative =
    process.env.NEXT_PUBLIC_CREATIVE_MODE === 'on' && variant === 'create' && isCreativeGameId(game.id)
      ? CREATIVE_GAMES[game.id]
      : null;

  return (
    <Link
      href={creative ? creative.path : game.path}
      aria-label={
        creative
          ? `${creative.nameKo} 만들기 놀이 시작하기 - ${creative.description}`
          : `${game.nameKo} 게임 시작하기 - ${game.description}`
      }
      className={`press relative flex min-h-[104px] flex-col justify-center overflow-hidden px-5 py-4 text-ink focus-visible:z-10 ${
        BAND_BG[game.id] ?? 'bg-block-yellow'
      }`}
    >
      <GameArt
        gameId={game.id}
        size={140}
        className="absolute top-0 right-0"
        variant={creative ? 'create' : 'play'}
      />
      <span className="relative text-xs font-extrabold">
        {number} · {creative ? creative.category : game.category}
        {creative && (
          <span className="ml-1.5 inline-block bg-ink px-1.5 align-[1px] text-2xs leading-4 text-on-dark">
            만들기
          </span>
        )}
      </span>
      <span className="relative mt-0.5 font-display text-[30px] leading-9">
        {creative ? creative.nameKo : game.nameKo}
      </span>
    </Link>
  );
}
