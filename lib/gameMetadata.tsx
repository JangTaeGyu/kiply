import type { Metadata } from 'next';
import { ImageResponse } from 'next/og';
import { GAMES } from '@/types/game';
import { GameArt, gameArtText } from '@/components/art';
import {
  loadOgFonts,
  OG_BODY_FONT,
  OG_COLORS,
  OG_CONTENT_TYPE,
  OG_DISPLAY_FONT,
  OG_SIZE,
} from '@/lib/ogImage';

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

export { OG_SIZE, OG_CONTENT_TYPE };

export function gameOgAlt(gameId: string): string {
  const game = getGame(gameId);
  return game ? `${game.nameKo} - Kiply` : 'Kiply';
}

/**
 * Share card in the game's own band (spec §8, mockup C-Block): the game
 * color as the ground, ink text, the game's GameArt anchored bottom-right
 * like the home band. Ink on every game color is >= 6.29:1.
 */
export async function gameOgImage(gameId: string) {
  const index = GAMES.findIndex((game) => game.id === gameId);
  const game = GAMES[index];
  if (!game) throw new Error(`Unknown game id: ${gameId}`);

  // Two lines from the first space, like the ready screen title
  const [firstWord, ...restWords] = game.nameKo.split(' ');
  const number = String(index + 1).padStart(2, '0');
  const fonts = await loadOgFonts(`${game.nameKo}Kiply${gameArtText(game.id)}`);
  const display = { fontFamily: OG_DISPLAY_FONT, fontWeight: 400 } as const;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          position: 'relative',
          background: game.color,
          color: OG_COLORS.ink,
          fontFamily: OG_BODY_FONT,
        }}
      >
        <div style={{ position: 'absolute', right: 0, bottom: 0, display: 'flex' }}>
          <GameArt gameId={game.id} size={600} palette="hex" />
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '64px 72px',
            width: '100%',
            height: '100%',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 34, fontWeight: 800 }}>{`${number} · ${game.category}`}</div>
            <div style={{ ...display, display: 'flex', flexDirection: 'column', marginTop: 14, fontSize: 132, lineHeight: 1.04 }}>
              <div>{firstWord}</div>
              {restWords.length > 0 && <div>{restWords.join(' ')}</div>}
            </div>
            <div style={{ marginTop: 24, fontSize: 34 }}>{game.description}</div>
          </div>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: 16 }}>
            <div style={{ ...display, fontSize: 52 }}>Kiply</div>
            <div style={{ fontSize: 28 }}>놀면서 자라는 우리 아이</div>
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts }
  );
}
