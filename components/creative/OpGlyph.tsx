import type { MathOp } from '@/types/creative-content/math';

/**
 * + − × drawn as strokes: Black Han Sans sets these signs small and thin,
 * so on a balloon or a tile they would read weaker than the digits.
 * Ink by default (currentColor), sized in em so it follows the text around it.
 */
export function OpGlyph({ op, size = '0.8em' }: { op: MathOp; size?: string | number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={4.2}
      strokeLinecap="square"
      className="block"
    >
      {op === '+' && <path d="M12 3.5v17M3.5 12h17" />}
      {op === '-' && <path d="M3.5 12h17" />}
      {op === '*' && <path d="M5.5 5.5l13 13M18.5 5.5l-13 13" />}
    </svg>
  );
}
