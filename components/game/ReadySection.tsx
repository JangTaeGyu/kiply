'use client';

import { useId, type ReactNode } from 'react';

interface ReadySectionProps {
  /** Section heading, display 22 (h2) */
  title: ReactNode;
  children: ReactNode;
  /** Heading id, for a radiogroup inside that wants aria-labelledby. Generated when omitted. */
  headingId?: string;
}

/** A titled block of the ready screen: "모드", "난이도", or a game's own option. */
export function ReadySection({ title, children, headingId }: ReadySectionProps) {
  const generatedId = useId();
  const id = headingId ?? generatedId;

  return (
    <section aria-labelledby={id} className="flex flex-col gap-2.5">
      <h2 id={id} className="text-[22px] leading-[26px]">
        {title}
      </h2>
      {children}
    </section>
  );
}

export interface ReadyOption<T extends string> {
  value: T;
  /** Display label, Black Han Sans 18 */
  label: string;
  /** Optional 12px line under the label */
  caption?: string;
  /** Optional icon above the label (an SVG icon, or a content emoji such as a card theme) */
  icon?: ReactNode;
}

export interface ReadyOptionGroupProps<T extends string> {
  title: string;
  options: ReadyOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Blocks per row. Default: all options on one row. */
  columns?: number;
}

/**
 * Single-choice row for a game's own ready-screen option (color-touch's play
 * style, memory-match's card count and theme). Same blocks as the difficulty
 * row: surface when unselected, ink with cream text when selected.
 */
export function ReadyOptionGroup<T extends string>({
  title,
  options,
  value,
  onChange,
  columns,
}: ReadyOptionGroupProps<T>) {
  const headingId = useId();

  return (
    <ReadySection title={title} headingId={headingId}>
      <div
        role="radiogroup"
        aria-labelledby={headingId}
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(${columns ?? options.length}, minmax(0, 1fr))` }}
      >
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option.value)}
              className={`press flex min-h-[64px] flex-col items-center justify-center gap-1 px-2 py-2 text-center ${
                selected ? 'bg-ink text-on-dark' : 'bg-surface text-ink'
              }`}
            >
              {option.icon && <div aria-hidden="true">{option.icon}</div>}
              <div className="font-display text-lg leading-none">{option.label}</div>
              {option.caption && (
                <span className="break-keep text-xs font-extrabold leading-tight">{option.caption}</span>
              )}
            </button>
          );
        })}
      </div>
    </ReadySection>
  );
}
