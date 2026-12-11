import type { ReactNode } from 'react';
import { PageHeader } from '@/components/ui';

/** Shapes in the ink band's right side, clear of the title (spec §1 rule 3) */
function HeaderShapes() {
  return (
    <svg
      width="132"
      height="150"
      viewBox="0 0 132 150"
      className="absolute right-0 bottom-0"
      aria-hidden="true"
    >
      <circle cx="104" cy="34" r="24" style={{ fill: 'var(--block-yellow)' }} />
      <path d="M62 150l30-52 30 52z" style={{ fill: 'var(--block-pink)' }} />
      <rect x="44" y="70" width="26" height="26" style={{ fill: 'var(--block-sky)' }} />
    </svg>
  );
}

function Bullet({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span aria-hidden="true" className="mt-[0.7em] h-2 w-2 shrink-0 bg-ink" />
      <span>{children}</span>
    </li>
  );
}

const GAME_BLOCKS = [
  { id: 'math-pop', name: '숫자 팡팡', desc: '덧셈, 뺄셈 연습' },
  { id: 'memory-match', name: '짝꿍 찾기', desc: '기억력 향상' },
  { id: 'word-hunt', name: '단어 퍼즐', desc: '어휘력 발달' },
  { id: 'color-touch', name: '색깔 터치', desc: '집중력 강화' },
  { id: 'mole-math', name: '두더지 암산', desc: '암산 능력 향상' },
  { id: 'sequence', name: '순서 맞추기', desc: '패턴 인식력' },
  { id: 'shape-match', name: '도형 맞추기', desc: '공간 지각력' },
];

export default function AboutPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        tone="ink"
        title="Kiply 소개"
        subtitle="놀면서 자라는 우리 아이"
        decoration={<HeaderShapes />}
      />

      <div className="space-y-10 px-5 pt-8 pb-10 text-base leading-[1.7] break-keep text-ink">
        <section>
          <h2 className="mb-3 text-[22px] leading-[1.3]">Kiply란?</h2>
          <p>
            Kiply는 <strong className="font-extrabold">Kids + Play</strong>의 합성어로, 6~12세 어린이를 위한
            교육용 미니게임 플랫폼입니다. 재미있는 게임을 통해 수학, 언어, 기억력,
            집중력 등 다양한 능력을 자연스럽게 발달시킬 수 있습니다.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-[22px] leading-[1.3]">우리의 목표</h2>
          <ul className="space-y-2">
            <Bullet>놀이를 통한 자연스러운 학습 경험 제공</Bullet>
            <Bullet>아이들의 자기주도 학습 능력 향상</Bullet>
            <Bullet>안전하고 광고 없는 학습 환경 조성</Bullet>
            <Bullet>부모님이 안심하고 맡길 수 있는 교육 콘텐츠</Bullet>
          </ul>
        </section>

        <section>
          <h2 className="mb-3 text-[22px] leading-[1.3]">제공 게임</h2>
          <ul className="grid grid-cols-2 gap-1.5">
            {GAME_BLOCKS.map((game) => (
              <li
                key={game.id}
                className="px-4 py-3 leading-tight"
                style={{ backgroundColor: `var(--game-${game.id})` }}
              >
                <div className="font-display text-lg">{game.name}</div>
                <div className="mt-1 text-xs font-extrabold">{game.desc}</div>
              </li>
            ))}
          </ul>
        </section>

        {/*<section>*/}
        {/*  <h2 className="mb-3 text-[22px] leading-[1.3]">문의</h2>*/}
        {/*  <p>*/}
        {/*    서비스 이용 중 궁금한 점이 있으시면 언제든지 문의해 주세요.*/}
        {/*  </p>*/}
        {/*  <p className="mt-2 font-extrabold">*/}
        {/*    ttggbbgg2@gmail.com*/}
        {/*  </p>*/}
        {/*</section>*/}
      </div>
    </div>
  );
}
