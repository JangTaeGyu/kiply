'use client';

import { BulbIcon } from '@/components/icons';

interface CreativeToggleProps {
  on: boolean;
  onToggle: () => void;
  /**
   * Slide the knob and recolor the track. Only for a change the child made
   * with this switch; a restored state (page load, profile switch) jumps.
   */
  animate: boolean;
}

/**
 * Fixed ids, not useId(): the toggle hydrates inside the next/dynamic
 * CreativeHomeTop, where the server renders an extra PreloadChunks child, so
 * React's generated ids differ between server and client there. There is
 * one toggle per page.
 */
const LABEL_ID = 'creative-toggle-label';
const DESC_ID = 'creative-toggle-desc';

/**
 * The creativity-mode switch at the bottom of the home hero (plan §3, mockup
 * boards 01/02): a full-width cream block, 72px tall, that is one
 * role="switch" button. Bulb icon, title and one-line caption, state word,
 * and the settings-screen switch look (square track, round knob; off =
 * ink-soft track + white knob, on = ink track + yellow knob).
 */
export function CreativeToggle({ on, onToggle, animate }: CreativeToggleProps) {
  const motion = animate ? ' transition duration-150' : '';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-labelledby={LABEL_ID}
      aria-describedby={DESC_ID}
      onClick={onToggle}
      className="press relative flex min-h-[72px] w-full items-center gap-3 bg-ground px-4 py-2 text-left text-ink"
    >
      <BulbIcon size={28} className={`shrink-0${on ? ' fill-block-yellow' : ''}`} />
      <span className="min-w-0 flex-1">
        <span id={LABEL_ID} className="block font-display text-[22px] leading-[1.1]">
          창의력 모드
        </span>
        <span id={DESC_ID} className="mt-0.5 block text-xs font-extrabold whitespace-nowrap text-ink-soft">
          {on ? '정답이 여러 개예요' : '켜면 놀이가 바뀌어요'}
        </span>
      </span>
      {/* aria-checked already says it; the word is for eyes */}
      <span aria-hidden="true" className="shrink-0 text-xs font-extrabold">
        {on ? '켜짐' : '꺼짐'}
      </span>
      <span aria-hidden="true" className={`relative h-9 w-16 shrink-0 ${on ? 'bg-ink' : 'bg-ink-soft'}${motion}`}>
        <span
          className={`absolute top-1 left-1 h-7 w-7 rounded-round ${
            on ? 'translate-x-7 bg-block-yellow' : 'bg-surface'
          }${motion}`}
        />
      </span>
    </button>
  );
}
