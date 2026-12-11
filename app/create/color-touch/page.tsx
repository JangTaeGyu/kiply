import { notFound } from 'next/navigation';
import { CREATIVE_MODE_RELEASED } from '@/lib/creativeFlag';
import { CreativeComingSoon } from '@/components/creative';

// Placeholder until the creative game is built (docs/planning/creative-mode.html §9).
// Replace the body with the game's client component, keeping the release check.
const HOW_TO = [
  '색을 고르고 그림의 칸을 눌러 칠해요',
  '마음에 드는 색으로 마음대로 칠해요',
  '완성을 누르면 내 작품으로 저장돼요',
];

export default function Page() {
  if (!CREATIVE_MODE_RELEASED) notFound();
  return <CreativeComingSoon gameId="color-touch" howTo={HOW_TO} />;
}
