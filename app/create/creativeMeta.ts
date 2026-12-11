import type { Metadata } from 'next';
import { CREATIVE_MODE_RELEASED } from '@/lib/creativeFlag';
import { gameOgAlt, OG_CONTENT_TYPE, OG_SIZE } from '@/lib/gameMetadata';
import { CREATIVE_GAMES, CreativeGameId } from '@/types/creative';

/**
 * Page metadata of a creativity-mode route (app/create/<id>/layout.tsx), the
 * creative counterpart of gameMetadata() in lib/gameMetadata.tsx. The share
 * card is the route's opengraph-image.tsx / twitter-image.tsx (gameOgImage
 * with variant 'create'), which Next.js adds to these tags by itself.
 *
 * Without the release flag the page answers 404, and the 404 page carries the
 * segment's metadata: return none, so a hidden route names no creative game.
 */
export function creativeMetadata(gameId: CreativeGameId): Metadata {
  if (!CREATIVE_MODE_RELEASED) return {};

  const game = CREATIVE_GAMES[gameId];
  const title = `${game.nameKo} · 창의력 모드`;
  const description = `${game.description}. ${game.basedOn}의 창의력 놀이 — 6~12세 어린이를 위한 Kiply.`;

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

/**
 * Image metadata of a route's share card (generateImageMetadata of
 * app/create/<id>/opengraph-image.tsx and twitter-image.tsx). Without the
 * release flag there is none, so the route's 404 names no creative image URL,
 * not even in its RSC payload; the image itself answers 404 too.
 */
export function creativeImageMetadata(gameId: CreativeGameId) {
  if (!CREATIVE_MODE_RELEASED) return [];
  return [{ id: 'card', alt: gameOgAlt(gameId, 'create'), size: OG_SIZE, contentType: OG_CONTENT_TYPE }];
}
