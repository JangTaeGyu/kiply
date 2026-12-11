import type { ReactNode, SVGProps } from 'react';

export interface IconProps
  extends Omit<SVGProps<SVGSVGElement>, 'children' | 'width' | 'height'> {
  /** Width and height in px (or any CSS length). Default 24. */
  size?: number | string;
  /**
   * Accessible name. Give it when the icon is the only thing that says what
   * it means (role="img" + aria-label). Leave it out for icons next to a
   * visible label — they are then aria-hidden.
   */
  label?: string;
}

export type IconComponent = ((props: IconProps) => ReactNode) & { displayName?: string };

/**
 * Line icon on a 24 grid: currentColor stroke, 2.4 wide, round caps/joins
 * (spec §5). Pass strokeWidth to go up to 2.8 for small sizes, or fill to
 * fill a closed shape (e.g. a full heart).
 */
export function createIcon(displayName: string, shape: ReactNode): IconComponent {
  function Icon({ size = 24, label, strokeWidth = 2.4, ...rest }: IconProps) {
    const a11y = label
      ? { role: 'img' as const, 'aria-label': label }
      : { 'aria-hidden': true as const };

    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        {...a11y}
        {...rest}
      >
        {shape}
      </svg>
    );
  }
  Icon.displayName = displayName;
  return Icon;
}
