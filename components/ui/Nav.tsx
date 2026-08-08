'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';

export function Nav() {
  const pathname = usePathname();

  // Don't show nav on game play pages
  const isGamePage = pathname?.startsWith('/games/') && pathname !== '/games';

  if (isGamePage) return null;

  return (
    <nav className="sticky top-0 z-50 bg-paper/90 backdrop-blur-md border-b-2 border-line">
      <div className="max-w-4xl mx-auto px-4">
        <div className="flex items-center justify-center h-14">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 min-h-[44px] px-2">
            <Image
              src="/images/mascot.svg"
              alt="Kiply"
              width={32}
              height={32}
            />
            <span className="font-display text-lg text-primary-deep">Kiply</span>
          </Link>
        </div>
      </div>
    </nav>
  );
}
