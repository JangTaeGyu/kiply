import { notFound } from 'next/navigation';
import { CREATIVE_MODE_RELEASED } from '@/lib/creativeFlag';
import { CreativeComingSoon } from '@/components/creative';

// Placeholder until the creative game is built (docs/planning/creative-mode.html §9).
// Replace the body with the game's client component, keeping the release check.
const HOW_TO = [
  '목표 숫자가 나오면 숫자 풍선과 기호 풍선을 차례로 터뜨려요',
  '식의 값이 목표와 같으면 아이디어 하나!',
  '덧셈, 뺄셈, 곱셈… 여러 방법으로 만들어 봐요',
];

export default function Page() {
  if (!CREATIVE_MODE_RELEASED) notFound();
  return <CreativeComingSoon gameId="math-pop" howTo={HOW_TO} />;
}
