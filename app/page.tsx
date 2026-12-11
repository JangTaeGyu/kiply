'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { HeroShapes } from '@/components/home';
import { UserIcon } from '@/components/icons';
import { GameCard, ShareCard } from '@/components/ui';
import { ProfileSwitcher } from '@/components/user';
import { useActiveProfileId } from '@/lib/profileScope';
import { useAchievementStore } from '@/stores/achievementStore';
import { useUserStore } from '@/stores/userStore';
import { CREATIVE_GAME_IDS } from '@/types/creative';
import { GAMES } from '@/types/game';

const HANGUL_FIRST = 0xac00;
const HANGUL_LAST = 0xd7a3;

/**
 * First title line that calls the child by name: "민준아," / "지우야,".
 * The vocative particle follows the last syllable's final consonant (받침);
 * a name that doesn't end in Hangul gets no particle ("Alex,").
 */
function greetingLine(name: string): string {
  const last = Array.from(name.trim()).pop() ?? '';
  const code = last.codePointAt(0) ?? 0;
  if (code < HANGUL_FIRST || code > HANGUL_LAST) return `${name},`;
  const hasFinalConsonant = (code - HANGUL_FIRST) % 28 !== 0;
  return `${name}${hasFinalConsonant ? '아' : '야'},`;
}

/**
 * True from the first effect on. Persisted stores read localStorage while the
 * module loads, so on the client they already hold saved data during the
 * hydration render; gating on this keeps that render identical to the server.
 */
function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}

/**
 * Creativity-mode hero and bands, in their own chunk, only in a build with the
 * release flag. The flag is compared inline (not CREATIVE_MODE_RELEASED from
 * lib/creativeFlag.ts) at every use on this page: webpack folds the literal
 * comparison while parsing, so a flag-off build has no CreativeHomeTop chunk
 * and no creative strings — the home is what it was, and the creative store
 * is never evaluated or written.
 */
const CreativeHomeTop =
  process.env.NEXT_PUBLIC_CREATIVE_MODE === 'on' ? dynamic(() => import('@/components/home/CreativeHomeTop')) : null;

const AVATAR_BUTTON =
  'press touch-target flex h-12 w-12 items-center justify-center rounded-round bg-ground text-ink';

export default function Home() {
  const router = useRouter();
  const mounted = useMounted();
  const { profiles, currentProfileId, switchProfile, getCurrentProfile, _hasHydrated } = useUserStore();
  // Re-render on profile switch: the streak and the creativity toggle are per profile
  const activeProfileId = useActiveProfileId();
  const playStreak = useAchievementStore((s) => s.getPlayStreak());

  // Until mounted, render exactly what the server did: no profile, no streak
  const hydrated = mounted && _hasHydrated;
  const currentProfile = hydrated ? getCurrentProfile() : null;
  const hasProfiles = hydrated && profiles.length > 0;
  const streak = hydrated ? playStreak : 0;

  const subtitle = `게임 ${GAMES.length}개${streak >= 1 ? ` · ${streak}일째 연속 플레이 중` : ''}`;

  // Wordmark row, title and subtitle. The creative home passes its state in.
  const heroContent = (creativeOn = false, ideaCount = 0) => (
    <>
      <div className="relative z-10 flex min-h-12 items-center justify-between">
        <div className="font-display text-2xl leading-none">Kiply</div>
        {hasProfiles ? (
          <ProfileSwitcher
            profiles={profiles}
            currentProfileId={currentProfileId}
            onSwitch={switchProfile}
            onManage={() => router.push('/profile')}
          />
        ) : (
          <Link href="/profile" aria-label="프로필 만들기" className={AVATAR_BUTTON}>
            <UserIcon size={24} strokeWidth={2.6} />
          </Link>
        )}
      </div>

      {/* pr keeps both lines clear of the yellow circle; the name may wrap */}
      <h1 className="relative mt-7 pr-[72px] text-[clamp(32px,11.3vw,44px)] leading-[1.14] break-keep [overflow-wrap:anywhere]">
        {currentProfile ? greetingLine(currentProfile.name) : '오늘은'}
        <br />
        {process.env.NEXT_PUBLIC_CREATIVE_MODE === 'on' && creativeOn ? (
          // Kept on one line: at 320px it reaches ~7px into the right padding,
          // still well clear of the triangle beside it
          <span className="whitespace-nowrap">뭐 만들어 볼까?</span>
        ) : (
          '뭐하고 놀까?'
        )}
      </h1>
      <p className="relative mt-2.5 pr-[72px] text-sm font-extrabold break-keep">
        {process.env.NEXT_PUBLIC_CREATIVE_MODE === 'on' && creativeOn
          ? `만들기 놀이 ${CREATIVE_GAME_IDS.length}개${ideaCount > 0 ? ` · 모은 아이디어 ${ideaCount}개` : ''}`
          : subtitle}
      </p>
    </>
  );

  return (
    <div className="flex flex-1 flex-col">
      {/* Two slots, hero then bands, so the children keep their places (and
          ShareCard its useId) whether or not the creative home is built in */}
      {process.env.NEXT_PUBLIC_CREATIVE_MODE === 'on' && CreativeHomeTop ? (
        <CreativeHomeTop profileId={activeProfileId} ready={hydrated} renderHero={heroContent} />
      ) : (
        /* Cobalt hero — cream text, cream focus rings (on-dark) */
        <header className="on-dark relative flex min-h-[260px] flex-col bg-block-cobalt px-5 pt-5 pb-7 text-on-dark">
          <HeroShapes />
          {heroContent()}
        </header>
      )}

      {/* One full-width band per game, edge to edge (the creative home draws its own) */}
      {process.env.NEXT_PUBLIC_CREATIVE_MODE === 'on' ? null : (
        <nav aria-label="게임 목록">
          <ul className="flex flex-col">
            {GAMES.map((game, index) => (
              <li key={game.id} className="flex flex-col">
                <GameCard game={game} index={index} />
              </li>
            ))}
          </ul>
        </nav>
      )}

      <ShareCard />
    </div>
  );
}
