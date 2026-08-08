'use client';

import { motion } from 'framer-motion';
import { UserProfile } from '@/types/user';

interface ProfileCardProps {
  profile: UserProfile;
  isActive: boolean;
  onClick: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  showActions?: boolean;
}

export function ProfileCard({
  profile,
  isActive,
  onClick,
  onEdit,
  onDelete,
  showActions = false,
}: ProfileCardProps) {
  return (
    <motion.div
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={`sticker relative p-4 cursor-pointer transition-all
        ${isActive ? 'border-primary!' : ''}`}
    >
      <div className="flex items-center gap-3">
        <div className={`w-14 h-14 rounded-[var(--radius-chip)] border-2 border-line flex items-center justify-center text-3xl
          ${isActive ? 'bg-primary-light/40' : 'bg-paper'}`}
        >
          {profile.avatar}
        </div>
        <div className="flex-1">
          <h3 className="text-ink">{profile.name}</h3>
          {isActive && (
            <span className="text-xs text-primary-deep font-medium">현재 사용 중</span>
          )}
        </div>
        {isActive && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="w-6 h-6 bg-primary border-2 border-ink rounded-full flex items-center justify-center"
          >
            <span className="text-white text-sm">✓</span>
          </motion.div>
        )}
      </div>

      {showActions && (
        <div className="flex gap-2 mt-3 pt-3 border-t-2 border-line/50">
          {onEdit && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              className="flex-1 py-2 text-sm text-ink-soft hover:text-primary-deep transition-colors"
            >
              수정
            </button>
          )}
          {onDelete && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              className="flex-1 py-2 text-sm text-ink-soft hover:text-error-deep transition-colors"
            >
              삭제
            </button>
          )}
        </div>
      )}
    </motion.div>
  );
}
