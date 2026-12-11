'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { motion, useReducedMotionConfig } from 'framer-motion';
import { IdeaLabel } from './IdeaLabel';
import { josa } from './korean';

/** What the tray needs of an idea (CreativeIdea from useCreativeSession fits). */
export interface IdeaTrayItem {
  key: string;
  label: string;
  isNew: boolean;
}

export interface IdeaTrayProps {
  ideas: IdeaTrayItem[];
  /** Display 20 on the left. Default '내 아이디어'; e.g. '찾은 조합', '찾은 단어'. */
  title?: string;
  /** Small line on the right. Default: "새 아이디어 N" once there is one, else the counting rule. */
  note?: ReactNode;
  /** Shown while the list is empty. */
  emptyHint?: string;
  /** Word used in the default note and the announcement. Default '아이디어'. */
  noun?: string;
  /** Spoken form of an idea for screen readers ("3 더하기 7"). Default: its label. */
  describe?: (idea: IdeaTrayItem) => string;
  className?: string;
}

/**
 * The cream bar at the bottom of a creative play screen (mockup boards 03, 05,
 * 07): this round's ideas as chips, the ones new to this profile in yellow
 * with an ink "새" tag. One row that scrolls sideways and keeps the newest
 * chip in view. Each accepted idea is announced politely.
 */
export function IdeaTray({
  ideas,
  title = '내 아이디어',
  note,
  emptyHint = '찾은 아이디어가 여기에 모여요',
  noun = '아이디어',
  describe,
  className = '',
}: IdeaTrayProps) {
  const reduceMotion = useReducedMotionConfig();
  const scrollerRef = useRef<HTMLUListElement>(null);
  const newCount = ideas.filter((idea) => idea.isNew).length;
  const last = ideas[ideas.length - 1];

  // Keep the newest chip in view
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || ideas.length === 0) return;
    scroller.scrollTo({ left: scroller.scrollWidth, behavior: reduceMotion ? 'auto' : 'smooth' });
  }, [ideas.length, reduceMotion]);

  const announcement = last
    ? `${describe ? describe(last) : last.label}, ${last.isNew ? `새 ${noun}` : noun} 인정. 모두 ${ideas.length}개`
    : '';

  return (
    <section
      aria-label={title}
      className={`flex shrink-0 flex-col gap-2 bg-ground px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] text-ink ${className}`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="shrink-0 text-xl leading-6">{title}</h2>
        <p className="min-w-0 truncate text-xs font-extrabold">
          {note ?? (newCount > 0 ? `새 ${noun} ${newCount}` : `같은 ${josa(noun, '은/는')} 한 번만 세요`)}
        </p>
      </div>

      {ideas.length === 0 ? (
        <p className="flex h-10 items-center text-sm font-extrabold text-ink-soft">{emptyHint}</p>
      ) : (
        <ul
          ref={scrollerRef}
          tabIndex={0}
          aria-label={`${title} ${ideas.length}개`}
          className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {ideas.map((idea) => (
            <motion.li
              key={idea.key}
              initial={reduceMotion ? false : { scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 520, damping: 24 }}
              className={`flex h-10 shrink-0 items-center gap-1.5 px-3 ${
                idea.isNew ? 'bg-block-yellow' : 'bg-surface'
              }`}
            >
              <IdeaLabel label={idea.label} className="whitespace-nowrap font-display text-xl leading-none tabular-nums" />
              {idea.isNew && (
                <span className="bg-ink px-1 py-px text-2xs font-extrabold leading-tight text-on-dark">새</span>
              )}
            </motion.li>
          ))}
        </ul>
      )}

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
    </section>
  );
}
