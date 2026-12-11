'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserIcon } from '@/components/icons';
import { GameCard, ShareCard } from '@/components/ui';
import { ProfileSwitcher } from '@/components/user';
import { useActiveProfileId } from '@/lib/profileScope';
import { useAchievementStore } from '@/stores/achievementStore';
import { useUserStore } from '@/stores/userStore';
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

const AVATAR_BUTTON =
  'press touch-target flex h-12 w-12 items-center justify-center rounded-round bg-ground text-ink';

/** Hero shapes (mockup C-Block). Two pieces so the triangle stays on the bottom edge when the hero grows. */
function HeroShapes() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <svg width="200" height="160" viewBox="0 0 200 160" className="absolute top-0 right-0">
        <circle cx="170" cy="80" r="70" className="fill-block-yellow" />
        <rect x="30" y="20" width="22" height="22" className="fill-block-sky" />
      </svg>
      <svg width="80" height="70" viewBox="120 190 80 70" className="absolute right-0 bottom-0">
        <path d="M120 260l40-70 40 70z" className="fill-block-pink" />
      </svg>
    </div>
  );
}

export default function Home() {
  const router = useRouter();
  const mounted = useMounted();
  const { profiles, currentProfileId, switchProfile, getCurrentProfile, _hasHydrated } = useUserStore();
  // Re-render on profile switch: the streak is read for the active profile
  useActiveProfileId();
  const playStreak = useAchievementStore((s) => s.getPlayStreak());

  // Until mounted, render exactly what the server did: no profile, no streak
  const hydrated = mounted && _hasHydrated;
  const currentProfile = hydrated ? getCurrentProfile() : null;
  const hasProfiles = hydrated && profiles.length > 0;
  const streak = hydrated ? playStreak : 0;

  const subtitle = `게임 ${GAMES.length}개${streak >= 1 ? ` · ${streak}일째 연속 플레이 중` : ''}`;

  return (
    <div className="flex flex-1 flex-col">
      {/* Cobalt hero — cream text, cream focus rings (on-dark) */}
      <header className="on-dark relative flex min-h-[260px] flex-col bg-block-cobalt px-5 pt-5 pb-7 text-on-dark">
        <HeroShapes />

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
          뭐하고 놀까?
        </h1>
        <p className="relative mt-2.5 pr-[72px] text-sm font-extrabold break-keep">{subtitle}</p>
      </header>

      {/* One full-width band per game, edge to edge */}
      <nav aria-label="게임 목록">
        <ul className="flex flex-col">
          {GAMES.map((game, index) => (
            <li key={game.id} className="flex flex-col">
              <GameCard game={game} index={index} />
            </li>
          ))}
        </ul>
      </nav>

      <ShareCard />
    </div>
  );
}
