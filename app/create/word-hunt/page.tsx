import { notFound } from 'next/navigation';
import { CREATIVE_MODE_RELEASED } from '@/lib/creativeFlag';
import { CreativeComingSoon } from '@/components/creative';

// Placeholder until the creative game is built (docs/planning/creative-mode.html §9).
// Replace the body with the game's client component, keeping the release check.
const HOW_TO = [
  '글자 타일을 눌러 단어를 만들어요',
  '한 글자를 여러 단어에 다시 써도 돼요',
  '두 글자, 세 글자, 네 글자 단어를 모두 찾아봐요',
];

export default function Page() {
  if (!CREATIVE_MODE_RELEASED) notFound();
  return <CreativeComingSoon gameId="word-hunt" howTo={HOW_TO} />;
}
