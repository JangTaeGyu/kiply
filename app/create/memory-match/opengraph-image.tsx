import { gameOgAlt, gameOgImage, OG_CONTENT_TYPE, OG_SIZE } from '@/lib/gameMetadata';

export const alt = gameOgAlt('memory-match', 'create');
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

// 404 without the release flag, like the page
export default function Image() {
  return gameOgImage('memory-match', 'create');
}
