import { notFound } from 'next/navigation';
import { CREATIVE_MODE_RELEASED } from '@/lib/creativeFlag';
import { CreativeComingSoon } from '@/components/creative';

// Placeholder until the creative game is built (docs/planning/creative-mode.html §9).
// Replace the body with the game's client component, keeping the release check.
const HOW_TO = [
  '앞면이 보이는 카드 중에서 두 장을 골라요',
  '두 카드가 왜 짝인지 이유를 골라요',
  '같은 두 장이라도 이유가 다르면 다른 짝이에요',
];

export default function Page() {
  if (!CREATIVE_MODE_RELEASED) notFound();
  return <CreativeComingSoon gameId="memory-match" howTo={HOW_TO} />;
}
