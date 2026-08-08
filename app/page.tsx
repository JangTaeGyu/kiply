'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { GameCard, ShareCard } from '@/components/ui';
import { ProfileSwitcher } from '@/components/user';
import { useUserStore } from '@/stores/userStore';
import { GAMES } from '@/types/game';

// Quick action chip — white sticker on the hero gradient
function QuickActionChip({
  href,
  icon,
  label,
  delay,
}: {
  href: string;
  icon: string;
  label: string;
  delay: number;
}) {
  return (
    <Link href={href} aria-label={label}>
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay, type: 'spring', stiffness: 300, damping: 18 }}
        className="chip-sticker flex flex-col items-center gap-1 w-16 py-2 touch-target
                   active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow] duration-75"
      >
        <span className="text-xl" aria-hidden="true">{icon}</span>
        <span className="text-[11px] font-bold text-ink">{label}</span>
      </motion.div>
    </Link>
  );
}

export default function Home() {
  const router = useRouter();
  const { profiles, currentProfileId, switchProfile, getCurrentProfile, _hasHydrated } = useUserStore();

  const currentProfile = _hasHydrated ? getCurrentProfile() : null;

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Hero — the one place gradients are allowed */}
      <div className="relative bg-gradient-candy text-white px-6 pt-14 pb-16 border-b-2 border-ink overflow-hidden">
        {/* Profile Switcher */}
        {_hasHydrated && profiles.length > 0 && (
          <motion.div
            className="absolute top-4 left-4 z-10"
            initial={{ x: -50, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
          >
            <ProfileSwitcher
              profiles={profiles}
              currentProfileId={currentProfileId}
              onSwitch={switchProfile}
              onManage={() => router.push('/profile')}
            />
          </motion.div>
        )}

        {/* Main hero content */}
        <motion.div
          initial={{ opacity: 0, y: -30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center relative z-10"
        >
          {/* Mascot — the single allowed ambient animation */}
          <motion.div
            animate={{ y: [0, -10, 0] }}
            transition={{ repeat: Infinity, duration: 2.4, ease: 'easeInOut' }}
            className="mb-4 drop-shadow-lg flex justify-center"
            suppressHydrationWarning
          >
            {currentProfile ? (
              <span className="text-6xl inline-block">{currentProfile.avatar}</span>
            ) : (
              <span className="text-6xl inline-block" role="img" aria-label="Kiply 마스코트">🦊</span>
            )}
          </motion.div>

          <motion.h1
            className="text-3xl mb-2 drop-shadow-md"
            suppressHydrationWarning
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: 'spring' }}
          >
            {currentProfile ? (
              <>
                안녕, <span className="text-accent-light">{currentProfile.name}</span>! 👋
              </>
            ) : (
              <>Kiply</>
            )}
          </motion.h1>

          <motion.p
            className="text-white/90 text-base font-medium"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
          >
            🌟 놀면서 자라는 우리 아이 🌟
          </motion.p>
        </motion.div>

        {/* Quick actions */}
        <div className="flex justify-center gap-3 mt-8 relative z-10">
          <QuickActionChip href="/leaderboard" icon="🏆" label="리더보드" delay={0.45} />
          <QuickActionChip href="/report" icon="📊" label="리포트" delay={0.55} />
          <QuickActionChip href="/profile" icon="👤" label="프로필" delay={0.65} />
          <QuickActionChip href="/settings" icon="⚙️" label="설정" delay={0.75} />
        </div>
      </div>

      {/* Games section */}
      <div className="flex-1 px-5 -mt-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="sticker p-5"
        >
          {/* Section header */}
          <div className="flex items-center gap-3 mb-5 px-1">
            <span className="text-4xl leading-none" aria-hidden="true">🦊</span>
            <div>
              <h2 className="text-xl text-ink">게임 선택</h2>
              <p className="text-sm text-ink-soft">어떤 게임을 해볼까요?</p>
            </div>
          </div>

          {/* Game cards */}
          <div className="space-y-3.5">
            {GAMES.map((game, index) => (
              <GameCard key={game.id} game={game} index={index} />
            ))}
          </div>
        </motion.div>

        {/* Coming soon */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
          className="mt-6 text-center"
        >
          <div className="chip-sticker inline-flex items-center gap-2 px-5 py-3 rounded-[var(--radius-pill)]!">
            <span className="text-xl" aria-hidden="true">🚀</span>
            <span className="font-display text-sm text-ink">더 많은 게임이 곧 추가됩니다!</span>
          </div>
        </motion.div>

        {/* Share */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.9 }}
          className="mt-6 pb-8"
        >
          <ShareCard />
        </motion.div>
      </div>
    </div>
  );
}
