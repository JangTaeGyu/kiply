'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { hidesAppChrome } from '@/lib/appChrome';

const footerLinks = [
  { href: '/about', label: '소개' },
  { href: '/privacy', label: '개인정보처리방침' },
  { href: '/terms', label: '이용약관' },
];

/** Flat footer on the ground color (spec §6). Hidden on game and result routes. */
export function Footer() {
  const pathname = usePathname();
  if (hidesAppChrome(pathname)) return null;

  const currentYear = new Date().getFullYear();

  return (
    <footer className="mt-auto bg-ground px-5 pt-6 pb-8 text-ink">
      <nav aria-label="사이트 정보">
        {/* px-2 / -mx-2: 48px targets whose text still lines up with the left edge */}
        <ul className="-mx-2 flex flex-wrap items-center gap-x-2">
          {footerLinks.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="touch-target inline-flex items-center justify-center px-2 text-sm font-extrabold text-ink underline-offset-4 hover:underline"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <p className="mt-2 text-xs text-ink-soft">
        <span className="font-display text-sm text-ink">Kiply</span>
        <span className="mx-2" aria-hidden="true">·</span>
        놀면서 자라는 우리 아이
      </p>
      <p className="mt-1 text-xs text-ink-soft">© {currentYear} Kiply. All rights reserved.</p>
    </footer>
  );
}
