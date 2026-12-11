import { notFound } from 'next/navigation';
import { CREATIVE_MODE_RELEASED } from '@/lib/creativeFlag';
import { ColorTouchCreate } from './ColorTouchCreate';

// Server wrapper: the release switch answers 404 before the client game loads.
export default function Page() {
  if (!CREATIVE_MODE_RELEASED) notFound();
  return <ColorTouchCreate />;
}
