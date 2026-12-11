import { gameOgImage } from '@/lib/gameMetadata';
import { creativeImageMetadata } from '../creativeMeta';

// No image metadata without the release flag (creativeImageMetadata), and
// the image answers 404 then, like the page
export function generateImageMetadata() {
  return creativeImageMetadata('memory-match');
}

export default function Image() {
  return gameOgImage('memory-match', 'create');
}
