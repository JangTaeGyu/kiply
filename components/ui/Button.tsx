'use client';

import { ReactNode } from 'react';

interface ButtonProps {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'accent' | 'success' | 'danger' | 'ghost' | 'candy';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  className?: string;
  disabled?: boolean;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
  icon?: string;
}

// 3D press button (signature): solid bottom edge drawn by .btn-press,
// compressed on :active. Edge color comes from --press-edge per variant.
const variantStyles: Record<
  NonNullable<ButtonProps['variant']>,
  { surface: string; edge: string }
> = {
  primary: { surface: 'bg-primary text-white', edge: 'var(--primary-deep)' },
  secondary: { surface: 'bg-paper-raised text-ink', edge: 'var(--line)' },
  accent: { surface: 'bg-accent text-ink', edge: 'var(--accent-deep)' },
  success: { surface: 'bg-success text-white', edge: 'var(--success-deep)' },
  danger: { surface: 'bg-error text-white', edge: 'var(--error-deep)' },
  ghost: { surface: 'bg-paper-raised text-ink', edge: 'var(--line)' },
  // Legacy alias — treated as primary
  candy: { surface: 'bg-primary text-white', edge: 'var(--primary-deep)' },
};

const sizeStyles = {
  sm: 'px-5 py-2 text-sm min-h-[44px]',
  md: 'px-7 py-3 text-base min-h-[52px]',
  lg: 'px-9 py-4 text-lg min-h-[60px]',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  disabled,
  onClick,
  type = 'button',
  icon,
}: ButtonProps) {
  const styles = variantStyles[variant];

  return (
    <button
      type={type}
      className={`
        btn-press
        ${styles.surface}
        ${sizeStyles[size]}
        ${fullWidth ? 'w-full' : ''}
        touch-target
        inline-flex items-center justify-center gap-2
      `.trim().replace(/\s+/g, ' ') + ` ${className}`}
      style={{ '--press-edge': styles.edge } as React.CSSProperties}
      disabled={disabled}
      onClick={onClick}
    >
      {icon && <span className="text-lg" aria-hidden="true">{icon}</span>}
      {children}
    </button>
  );
}
