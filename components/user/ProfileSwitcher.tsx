'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotionConfig } from 'framer-motion';
import { CheckIcon, SettingsIcon, UserIcon } from '@/components/icons';
import { UserProfile } from '@/types/user';

interface ProfileSwitcherProps {
  profiles: UserProfile[];
  currentProfileId: string | null;
  onSwitch: (id: string) => void;
  onManage: () => void;
}

/**
 * Round cream avatar button (home hero, spec §7.1) that drops a flat panel:
 * one row per profile (current = ink block) and a "프로필 관리" row.
 * Disclosure pattern — the button carries aria-expanded, Escape and an
 * outside tap close the panel, and closing with Escape returns focus to it.
 */
export function ProfileSwitcher({
  profiles,
  currentProfileId,
  onSwitch,
  onManage,
}: ProfileSwitcherProps) {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const currentProfile = profiles.find((p) => p.id === currentProfileId);

  const reduceMotion = useReducedMotionConfig();

  const close = useCallback((restoreFocus: boolean) => {
    setIsOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(true);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, close]);

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-controls={panelId}
        aria-label={currentProfile ? `프로필 바꾸기, 지금은 ${currentProfile.name}` : '프로필 선택'}
        className="press touch-target flex h-12 w-12 items-center justify-center rounded-round bg-ground text-[26px] leading-none text-ink"
      >
        {/* The button's aria-label names it, so the emoji itself is not read */}
        {currentProfile ? currentProfile.avatar : <UserIcon size={24} strokeWidth={2.6} />}
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            {/* Outside tap closes */}
            <div aria-hidden="true" onClick={() => close(false)} className="fixed inset-0 z-40" />

            {/* Panel — resets the hero's cream focus ring back to ink */}
            <motion.div
              id={panelId}
              role="group"
              aria-label="프로필 바꾸기"
              initial={reduceMotion ? false : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="absolute top-full right-0 z-50 mt-2 w-64 bg-ground text-ink [--focus-gap:var(--ground)] [--focus:var(--ink)]"
            >
              <ul>
                {profiles.map((profile) => {
                  const isCurrent = profile.id === currentProfileId;
                  return (
                    <li key={profile.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onSwitch(profile.id);
                          close(true);
                        }}
                        aria-current={isCurrent ? 'true' : undefined}
                        className={`press flex min-h-14 w-full items-center gap-3 px-4 text-left ${
                          isCurrent ? 'bg-ink text-on-dark' : 'bg-ground text-ink'
                        }`}
                      >
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-round bg-surface text-[22px] leading-none"
                          aria-hidden="true"
                        >
                          {profile.avatar}
                        </span>
                        <span className="min-w-0 flex-1 truncate font-display text-lg">{profile.name}</span>
                        {isCurrent && (
                          <CheckIcon size={20} strokeWidth={2.8} className="shrink-0 text-block-yellow" />
                        )}
                      </button>
                    </li>
                  );
                })}
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      close(false);
                      onManage();
                    }}
                    className="press flex min-h-14 w-full items-center gap-3 bg-block-pink px-4 text-left text-ink"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center">
                      <SettingsIcon size={22} />
                    </span>
                    <span className="font-display text-lg">프로필 관리</span>
                  </button>
                </li>
              </ul>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
