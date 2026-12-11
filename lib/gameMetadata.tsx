import type { Metadata } from 'next';
import { ImageResponse } from 'next/og';
import { notFound } from 'next/navigation';
import { GAMES } from '@/types/game';
import { CREATIVE_GAMES, isCreativeGameId } from '@/types/creative';
import { GameArt, gameArtText, type GameArtVariant } from '@/components/art';
import { CREATIVE_MODE_RELEASED } from '@/lib/creativeFlag';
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
 *
 * The creativity-mode routes (/create/<id>) get the same card in their
 * 'create' variant (names from `CREATIVE_GAMES`); their page metadata is
 * creativeMetadata() in app/create/creativeMeta.ts.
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

/** The names a card shows: the game's own, or its creativity-mode version's */
function cardText(gameId: string, variant: GameArtVariant) {
  const game = getGame(gameId);
  if (!game) return null;
  if (variant === 'play') return { name: game.nameKo, category: game.category, description: game.description };
  if (!isCreativeGameId(gameId)) return null;
  const creative = CREATIVE_GAMES[gameId];
  return { name: creative.nameKo, category: creative.category, description: creative.description };
}

export function gameOgAlt(gameId: string, variant: GameArtVariant = 'play'): string {
  // Next.js puts the alt in the tags of the route's 404 page as well
  if (variant === 'create' && !CREATIVE_MODE_RELEASED) return 'Kiply';
  const text = cardText(gameId, variant);
  if (!text) return 'Kiply';
  return variant === 'create' ? `${text.name} · 창의력 모드 - Kiply` : `${text.name} - Kiply`;
}

/**
 * Two title lines. The play card breaks at the first space, like the ready
 * screen; creative names break where the two lines come out most even
 * ("10 만들기 / 두더지"), like splitTitle() in CreativeReadyScreen.
 */
function titleLines(name: string, variant: GameArtVariant): string[] {
  const words = name.split(' ');
  if (words.length < 2) return [name];
  if (variant === 'play') return [words[0], words.slice(1).join(' ')];
  let best = 1;
  for (let i = 2; i < words.length; i++) {
    const longest = (at: number) => Math.max(words.slice(0, at).join(' ').length, words.slice(at).join(' ').length);
    if (longest(i) < longest(best)) best = i;
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

/**
 * Share card in the game's own band (spec §8, mockup C-Block): the game
 * color as the ground, ink text, the game's GameArt anchored bottom-right
 * like the home band. Ink on every game color is >= 6.29:1.
 *
 * variant 'create' is the creativity-mode card of /create/<id>: the same
 * band with the creative name, category and art, and the ink "창의력 모드"
 * tag of the creative ready screen. Without the release flag it answers 404
 * like the page, so a hidden route's card reveals nothing.
 */
export async function gameOgImage(gameId: string, variant: GameArtVariant = 'play') {
  if (variant === 'create' && !CREATIVE_MODE_RELEASED) notFound();

  const index = GAMES.findIndex((game) => game.id === gameId);
  const game = GAMES[index];
  const text = cardText(gameId, variant);
  if (!game || !text) throw new Error(`Unknown game id: ${gameId}`);

  const lines = titleLines(text.name, variant);
  const number = String(index + 1).padStart(2, '0');
  const fonts = await loadOgFonts(`${text.name}Kiply${gameArtText(game.id, variant)}`);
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
          <GameArt gameId={game.id} size={600} palette="hex" variant={variant} />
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
            <div style={{ display: 'flex', alignItems: 'center', gap: 18, fontSize: 34, fontWeight: 800 }}>
              <div>{`${number} · ${text.category}`}</div>
              {variant === 'create' && (
                // Cream on ink: the one dark tag the creative screens use
                <div style={{ display: 'flex', background: OG_COLORS.ink, color: OG_COLORS.cream, fontSize: 28, padding: '6px 16px' }}>
                  창의력 모드
                </div>
              )}
            </div>
            <div style={{ ...display, display: 'flex', flexDirection: 'column', marginTop: 14, fontSize: 132, lineHeight: 1.04 }}>
              {lines.map((line) => (
                <div key={line}>{line}</div>
              ))}
            </div>
            {/* Creative descriptions run longer: a size down, kept clear of the art */}
            <div style={variant === 'create' ? { marginTop: 24, fontSize: 30, maxWidth: 580 } : { marginTop: 24, fontSize: 34 }}>
              {text.description}
            </div>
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
