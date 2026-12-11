import { notFound } from 'next/navigation';
import { CREATIVE_MODE_RELEASED } from '@/lib/creativeFlag';
import { CreativeComingSoon } from '@/components/creative';

// Placeholder until the creative game is built (docs/planning/creative-mode.html §9).
// Replace the body with the game's client component, keeping the release check.
const HOW_TO = [
  '도형 버튼을 누르면 캔버스에 놓여요',
  '옮기고 돌리고 크기와 색을 바꿔요',
  '완성을 누르면 내 작품으로 저장돼요',
];

export default function Page() {
  if (!CREATIVE_MODE_RELEASED) notFound();
  return <CreativeComingSoon gameId="shape-match" howTo={HOW_TO} />;
}
