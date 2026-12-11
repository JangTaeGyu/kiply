import { gameOgImage } from '@/lib/gameMetadata';
import { creativeImageMetadata } from '../creativeMeta';

// No image metadata without the release flag (creativeImageMetadata), and
// the image answers 404 then, like the page
export function generateImageMetadata() {
  return creativeImageMetadata('color-touch');
}

export default function Image() {
  return gameOgImage('color-touch', 'create');
}
