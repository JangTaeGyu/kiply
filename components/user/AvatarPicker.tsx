'use client';

import { AVATAR_OPTIONS } from '@/types/user';

interface AvatarPickerProps {
  selected: string;
  onSelect: (avatar: string) => void;
  /** id of the visible label naming this group */
  labelledBy?: string;
}

/** Grid of round avatar buttons; the selected one is an ink circle */
export function AvatarPicker({ selected, onSelect, labelledBy }: AvatarPickerProps) {
  return (
    <div role="group" aria-labelledby={labelledBy} className="grid grid-cols-5 gap-2">
      {AVATAR_OPTIONS.map((avatar) => {
        const isSelected = selected === avatar;
        return (
          <button
            key={avatar}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(avatar)}
            className={`press touch-target flex aspect-square w-full items-center justify-center rounded-round text-[28px] leading-none ${
              isSelected ? 'bg-ink' : 'bg-surface'
            }`}
          >
            {avatar}
          </button>
        );
      })}
    </div>
  );
}
