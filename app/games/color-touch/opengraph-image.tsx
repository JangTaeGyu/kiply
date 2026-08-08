import { gameOgAlt, gameOgImage, OG_CONTENT_TYPE, OG_SIZE } from '@/lib/gameMetadata';

export const alt = gameOgAlt('color-touch');
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return gameOgImage('color-touch');
}
