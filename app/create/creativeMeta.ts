import type { Metadata } from 'next';
import { CREATIVE_GAMES, CreativeGameId } from '@/types/creative';

/**
 * Page metadata of a creativity-mode route (app/create/<id>/layout.tsx), the
 * creative counterpart of lib/gameMetadata.tsx. Share cards for /create/* are
 * Phase 4 (docs/planning/creative-mode.html §7); until then the site card applies.
 */
export function creativeMetadata(gameId: CreativeGameId): Metadata {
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
