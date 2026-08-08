'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import Image from 'next/image';
import { GameConfig } from '@/types/game';

interface GameCardProps {
  game: GameConfig;
  index: number;
}

export function GameCard({ game, index }: GameCardProps) {
  // Reference the per-game CSS variable (not the raw hex) so
  // high-contrast mode can swap accents globally.
  const accent = `var(--game-${game.id}, ${game.color})`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, type: 'spring', stiffness: 200, damping: 20 }}
    >
      <Link
        href={game.path}
        aria-label={`${game.nameKo} 게임 시작하기 - ${game.description}`}
      >
        <div
          className="game-sticker flex items-center gap-4 p-4 cursor-pointer touch-target"
          style={{ '--g': accent } as React.CSSProperties}
        >
          {/* Icon on a white sticker tile */}
          <div
            className="w-14 h-14 flex-shrink-0 flex items-center justify-center bg-paper-raised"
            style={{
              border: `2px solid ${accent}`,
              borderRadius: 'var(--radius-btn)',
            }}
          >
            <Image src={game.iconImage} alt="" width={40} height={40} />
          </div>

          {/* Name & description */}
          <div className="flex-1 min-w-0">
            <h3 className="text-lg text-ink truncate">{game.nameKo}</h3>
            <p className="text-sm text-ink-soft truncate">{game.description}</p>
          </div>

          {/* Play arrow */}
          <div
            className="w-9 h-9 flex-shrink-0 rounded-full flex items-center justify-center border-2 border-ink"
            style={{ background: accent }}
          >
            <span className="text-white text-sm font-bold ml-0.5" aria-hidden="true">▶</span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
