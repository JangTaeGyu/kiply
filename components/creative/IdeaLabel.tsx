import type { MathOp } from '@/types/creative-content/math';
import { OpGlyph } from './OpGlyph';

const SIGN_OPS: Record<string, MathOp> = { '+': '+', '−': '-', '×': '*' };

/**
 * An idea label in display type ("7 + 5", "3 × 4 − 2", "가방", "🍎 🍌 · 과일"),
 * with the operator signs between spaces drawn as OpGlyph strokes: Black Han
 * Sans sets + − × small and thin next to its heavy digits. The label stays a
 * plain string in data; screen readers still get the sign as text.
 */
export function IdeaLabel({ label, className = '' }: { label: string; className?: string }) {
  const parts = label.split(/ ([+−×]) /);
  if (parts.length === 1) return <div className={className}>{label}</div>;

  return (
    <div className={`flex items-center gap-[0.22em] ${className}`}>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} className="flex items-center">
            <OpGlyph op={SIGN_OPS[part]} size="0.72em" />
            <span className="sr-only">{` ${part} `}</span>
          </span>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </div>
  );
}
