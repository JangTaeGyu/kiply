'use client';

import { useId } from 'react';

interface AccessibilityToggleProps {
  label: string;
  description: string;
  enabled: boolean;
  onToggle: () => void;
}

/**
 * Settings row with a flat switch (spec §7.5). The whole white row is the
 * switch (role="switch", ≥48px tall): on = ink track + yellow knob,
 * off = ink-soft track + white knob. Square track, round knob.
 */
export function AccessibilityToggle({
  label,
  description,
  enabled,
  onToggle,
}: AccessibilityToggleProps) {
  const id = useId();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-labelledby={`${id}-label`}
      aria-describedby={`${id}-desc`}
      onClick={onToggle}
      className="press touch-target flex min-h-[72px] w-full items-center gap-4 bg-surface px-4 py-3 text-left text-ink"
    >
      <div className="min-w-0 flex-1">
        <div id={`${id}-label`} className="font-display text-lg leading-tight">
          {label}
        </div>
        <div id={`${id}-desc`} className="mt-1 text-sm text-ink-soft">
          {description}
        </div>
      </div>
      <div
        aria-hidden="true"
        className={`relative h-8 w-14 shrink-0 transition-colors duration-150 ${
          enabled ? 'bg-ink' : 'bg-ink-soft'
        }`}
      >
        <div
          className={`absolute top-1 left-1 h-6 w-6 rounded-round transition-transform duration-150 ${
            enabled ? 'translate-x-6 bg-block-yellow' : 'bg-surface'
          }`}
        />
      </div>
    </button>
  );
}
