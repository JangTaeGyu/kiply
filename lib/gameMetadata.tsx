import type { Metadata } from 'next';
import { ImageResponse } from 'next/og';
import { GAMES } from '@/types/game';

/**
 * Per-game page metadata and share cards.
 *
 * Game pages are `'use client'`, so they cannot export `metadata` themselves —
 * each route gets a tiny server `layout.tsx` that calls `gameMetadata(id)`.
 * Everything is derived from the `GAMES` table, so adding a game only means
 * adding a row there plus two one-line files.
 */

const getGame = (gameId: string) => GAMES.find((game) => game.id === gameId);

export function gameMetadata(gameId: string): Metadata {
  const game = getGame(gameId);
  if (!game) return {};

  const title = game.nameKo;
  const description = `${game.description} 6~12세 어린이를 위한 교육용 미니게임 Kiply에서 무료로 즐겨보세요.`;

  return {
    title,
    description,
    alternates: { canonical: game.path },
    openGraph: {
      type: 'website',
      locale: 'ko_KR',
      siteName: 'Kiply',
      url: game.path,
      title: `${title} | Kiply`,
      description,
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | Kiply`,
      description,
    },
  };
}

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = 'image/png';

export function gameOgAlt(gameId: string): string {
  const game = getGame(gameId);
  return game ? `${game.nameKo} - Kiply` : 'Kiply';
}

/** Share card tinted with the game's own colour, so a shared game link does not
 *  look identical to every other one. */
export function gameOgImage(gameId: string) {
  const game = getGame(gameId);
  if (!game) throw new Error(`Unknown game id: ${gameId}`);

  return new ImageResponse(
    (
      <div
        style={{
          background: `linear-gradient(160deg, ${game.color} 0%, #FDF9F0 190%)`,
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ fontSize: 190, marginBottom: 24, display: 'flex' }}>{game.icon}</div>

        <div
          style={{
            fontSize: 78,
            fontWeight: 'bold',
            color: '#2D2A26',
            marginBottom: 16,
          }}
        >
          {game.nameKo}
        </div>

        <div style={{ fontSize: 34, color: 'rgba(45,42,38,0.75)', marginBottom: 44 }}>
          {game.description}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            fontSize: 30,
            color: 'rgba(45,42,38,0.7)',
          }}
        >
          <span>🦊</span>
          <span>Kiply · 놀면서 자라는 우리 아이</span>
        </div>
      </div>
    ),
    { ...OG_SIZE, emoji: 'twemoji' }
  );
}
