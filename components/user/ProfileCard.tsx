'use client';

import { CheckIcon } from '@/components/icons';
import { UserProfile } from '@/types/user';

interface ProfileCardProps {
  profile: UserProfile;
  isActive: boolean;
  onClick: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  showActions?: boolean;
}

/**
 * Profile row block: white, or yellow for the profile in use (the same "this
 * is me" color as the leaderboard). The row itself switches profiles; edit
 * and delete are separate blocks beside it, not nested inside it.
 */
export function ProfileCard({
  profile,
  isActive,
  onClick,
  onEdit,
  onDelete,
  showActions = false,
}: ProfileCardProps) {
  return (
    <div className={`flex items-stretch ${isActive ? 'bg-block-yellow' : 'bg-surface'}`}>
      <button
        type="button"
        onClick={onClick}
        aria-pressed={isActive}
        className="press touch-target flex min-h-[76px] min-w-0 flex-1 items-center gap-3 px-3 text-left text-ink"
      >
        <div
          aria-hidden="true"
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-round bg-ground text-[30px] leading-none"
        >
          {profile.avatar}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-[22px] leading-tight">{profile.name}</div>
          {isActive && <div className="mt-0.5 text-xs font-extrabold">현재 사용 중</div>}
        </div>
        {isActive && (
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-round bg-ink text-block-yellow">
            <CheckIcon size={16} strokeWidth={3} />
          </div>
        )}
      </button>

      {showActions && (onEdit || onDelete) && (
        <div className="flex shrink-0 items-center gap-1.5 pr-3">
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              aria-label={`${profile.name} 수정`}
              className="press touch-target h-12 bg-ink px-3 font-display text-base leading-none text-on-dark"
            >
              수정
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              aria-label={`${profile.name} 삭제`}
              className="press touch-target h-12 bg-block-red px-3 font-display text-base leading-none text-ink"
            >
              삭제
            </button>
          )}
        </div>
      )}
    </div>
  );
}
