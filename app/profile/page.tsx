'use client';

import { useCallback, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence, useReducedMotionConfig } from 'framer-motion';
import { Button, PageHeader } from '@/components/ui';
import { useModalFocus } from '@/hooks';
import { ArrowRightIcon, CloseIcon, SettingsIcon } from '@/components/icons';
import { AvatarPicker, ProfileCard } from '@/components/user';
// Direct, not the @/components/creative barrel (one concatenated module)
import { WorksGallery } from '@/components/creative/WorksGallery';
import { useUserStore } from '@/stores/userStore';
import { createProfileWithGuestData, deleteProfileWithData } from '@/lib/profileData';
import { AVATAR_OPTIONS, MAX_PROFILES } from '@/types/user';

type ModalState = 'none' | 'create' | 'edit' | 'delete';

/**
 * Flat modal: cream panel on an ink scrim. Escape or a scrim tap closes it;
 * Tab stays inside, and focus returns to the button that opened it (or to
 * `fallbackRef` when that button is gone, e.g. after a delete).
 */
function Dialog({
  titleId,
  onClose,
  fallbackRef,
  children,
}: {
  titleId: string;
  onClose: () => void;
  fallbackRef: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  useModalFocus(panelRef, onClose, fallbackRef);
  // Reduced motion: the dialog is just there (Framer would still fade it)
  const reduceMotion = useReducedMotionConfig();

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4"
      onClick={onClose}
    >
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        initial={reduceMotion ? false : { y: 16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 16, opacity: 0 }}
        className="w-full max-w-sm bg-ground p-5 text-ink"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

export default function ProfilePage() {
  const {
    profiles,
    currentProfileId,
    updateProfile,
    switchProfile,
    canCreateProfile,
    _hasHydrated,
  } = useUserStore();

  const [modalState, setModalState] = useState<ModalState>('none');
  const listRef = useRef<HTMLUListElement>(null);
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(AVATAR_OPTIONS[0]);

  const formTitleId = useId();
  const deleteTitleId = useId();
  const avatarLabelId = useId();
  const nameInputId = useId();

  const resetForm = useCallback(() => {
    setModalState('none');
    setEditingProfileId(null);
    setName('');
    setAvatar(AVATAR_OPTIONS[0]);
  }, []);

  const handleCreateProfile = () => {
    if (!name.trim()) return;
    createProfileWithGuestData(name.trim(), avatar);
    resetForm();
  };

  const handleUpdateProfile = () => {
    if (!editingProfileId || !name.trim()) return;
    updateProfile(editingProfileId, { name: name.trim(), avatar });
    resetForm();
  };

  const handleDeleteProfile = () => {
    if (!editingProfileId) return;
    deleteProfileWithData(editingProfileId);
    resetForm();
  };

  const openEditModal = (profileId: string) => {
    const profile = profiles.find((p) => p.id === profileId);
    if (profile) {
      setEditingProfileId(profileId);
      setName(profile.name);
      setAvatar(profile.avatar);
      setModalState('edit');
    }
  };

  const openDeleteModal = (profileId: string) => {
    setEditingProfileId(profileId);
    setModalState('delete');
  };

  const profileToDelete = editingProfileId
    ? profiles.find((p) => p.id === editingProfileId)
    : null;

  // Persisted profiles only exist on the client. Until the store reports
  // hydration, render exactly what the server rendered (CLAUDE.md, Hydration).
  const currentProfile = _hasHydrated
    ? profiles.find((p) => p.id === currentProfileId) ?? null
    : null;

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        tone="pink"
        title="프로필 관리"
        subtitle={`최대 ${MAX_PROFILES}개의 프로필을 만들 수 있어요`}
        action={
          <Link
            href="/settings"
            aria-label="설정"
            className="press touch-target flex h-12 w-12 items-center justify-center rounded-round bg-ground text-ink"
          >
            <SettingsIcon size={24} strokeWidth={2.6} />
          </Link>
        }
      />

      {/* Current profile */}
      {currentProfile && (
        <section aria-label="현재 프로필" className="flex items-center gap-4 bg-surface px-5 py-5 text-ink">
          <div
            aria-hidden="true"
            className="flex h-24 w-24 shrink-0 items-center justify-center rounded-round bg-block-pink text-[52px] leading-none"
          >
            {currentProfile.avatar}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-ink-soft">현재 사용 중</div>
            <div className="mt-1 truncate font-display text-[clamp(28px,9vw,34px)] leading-tight">
              {currentProfile.name}
            </div>
          </div>
        </section>
      )}

      <div className="flex-1 space-y-6 px-5 pt-6 pb-8">
        {/* The active profile's saved pictures and rhythms (creativity mode);
            the release flag inline (lib/creativeFlag.ts) so flag-off bundles fold it away */}
        {process.env.NEXT_PUBLIC_CREATIVE_MODE === 'on' && <WorksGallery className="pb-2" />}

        {_hasHydrated ? (
          <div className="space-y-2">
            {/* Profile List */}
            {/* tabIndex -1: where a dialog returns focus when its trigger is gone */}
            {profiles.length > 0 && (
              <ul ref={listRef} tabIndex={-1} aria-label="프로필 목록" className="flex flex-col gap-2">
                {profiles.map((profile) => (
                  <li key={profile.id}>
                    <ProfileCard
                      profile={profile}
                      isActive={profile.id === currentProfileId}
                      onClick={() => switchProfile(profile.id)}
                      onEdit={() => openEditModal(profile.id)}
                      onDelete={profiles.length > 1 ? () => openDeleteModal(profile.id) : undefined}
                      showActions
                    />
                  </li>
                ))}
              </ul>
            )}

            {/* Add Profile Button */}
            {canCreateProfile() && (
              <button
                type="button"
                onClick={() => setModalState('create')}
                className="press touch-target flex min-h-16 w-full items-center gap-3 bg-surface px-3 text-left text-ink"
              >
                <div
                  aria-hidden="true"
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-round bg-ink text-on-dark"
                >
                  <CloseIcon size={30} strokeWidth={3} className="rotate-45" />
                </div>
                <div className="font-display text-xl leading-tight">새 프로필 추가</div>
              </button>
            )}
          </div>
        ) : (
          <div aria-busy="true" className="min-h-40" />
        )}

        {/* Info */}
        <p className="text-sm text-ink-soft">프로필마다 별도의 통계와 기록이 저장됩니다</p>

        {/* Settings entry (spec §6: header button + list item) */}
        <Link
          href="/settings"
          className="press touch-target flex min-h-16 items-center gap-3 bg-block-lavender px-4 text-ink"
        >
          <SettingsIcon size={26} strokeWidth={2.6} />
          <div className="flex-1 font-display text-[22px] leading-none">설정</div>
          <ArrowRightIcon size={24} strokeWidth={2.8} />
        </Link>
      </div>

      {/* Create/Edit Modal */}
      <AnimatePresence>
        {(modalState === 'create' || modalState === 'edit') && (
          <Dialog titleId={formTitleId} onClose={resetForm} fallbackRef={listRef}>
            <h2 id={formTitleId} className="text-[28px] leading-tight">
              {modalState === 'create' ? '새 프로필 만들기' : '프로필 수정'}
            </h2>

            {/* Avatar Picker */}
            <div id={avatarLabelId} className="mt-5 text-xs font-extrabold">
              아바타 선택
            </div>
            <div className="mt-2">
              <AvatarPicker selected={avatar} onSelect={setAvatar} labelledBy={avatarLabelId} />
            </div>

            {/* Name Input */}
            <label htmlFor={nameInputId} className="mt-5 block text-xs font-extrabold">
              이름
            </label>
            <input
              id={nameInputId}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="이름을 입력하세요"
              maxLength={10}
              className="mt-2 h-14 w-full bg-surface px-4 text-lg font-bold text-ink placeholder:text-ink-soft"
            />

            {/* Actions */}
            <div className="mt-6 grid grid-cols-2 gap-2">
              <Button variant="surface" onClick={resetForm} fullWidth>
                취소
              </Button>
              <Button
                onClick={modalState === 'create' ? handleCreateProfile : handleUpdateProfile}
                fullWidth
                disabled={!name.trim()}
              >
                {modalState === 'create' ? '만들기' : '저장'}
              </Button>
            </div>
          </Dialog>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {modalState === 'delete' && profileToDelete && (
          <Dialog titleId={deleteTitleId} onClose={resetForm} fallbackRef={listRef}>
            <div className="flex flex-col items-center text-center">
              <div
                aria-hidden="true"
                className="flex h-24 w-24 items-center justify-center rounded-round bg-block-pink text-[52px] leading-none"
              >
                {profileToDelete.avatar}
              </div>
              <h2 id={deleteTitleId} className="mt-4 text-[28px] leading-tight">
                프로필을 삭제할까요?
              </h2>
              <p className="mt-2 text-base leading-relaxed text-ink-soft">
                &apos;{profileToDelete.name}&apos;의 모든 게임 기록이 삭제됩니다.
                <br />
                이 작업은 되돌릴 수 없어요.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-2">
              <Button variant="surface" onClick={resetForm} fullWidth>
                취소
              </Button>
              <Button variant="danger" onClick={handleDeleteProfile} fullWidth>
                삭제
              </Button>
            </div>
          </Dialog>
        )}
      </AnimatePresence>
    </div>
  );
}
