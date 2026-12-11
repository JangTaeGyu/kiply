import { notFound } from 'next/navigation';
import { CREATIVE_MODE_RELEASED } from '@/lib/creativeFlag';
import { CreativeComingSoon } from '@/components/creative';

// Placeholder until the creative game is built (docs/planning/creative-mode.html §9).
// Replace the body with the game's client component, keeping the release check.
const HOW_TO = [
  '소리 버튼을 눌러 리듬을 만들어요(최대 8칸)',
  '들어보기로 내 리듬을 들어 봐요',
  '저장하거나 친구에게 내 보세요',
];

export default function Page() {
  if (!CREATIVE_MODE_RELEASED) notFound();
  return <CreativeComingSoon gameId="sequence" howTo={HOW_TO} />;
}
