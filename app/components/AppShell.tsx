'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Footer, TabBar } from '@/components/ui';
import { hidesAppChrome } from '@/lib/appChrome';

/**
 * Pathname-dependent app chrome (spec §6). The root layout is a server
 * component, so this client wrapper owns:
 * - the app column: full width on phones, 560px centered from 640px up
 * - the footer and bottom tab bar, both hidden on game and result routes
 * - bottom padding equal to the tab bar (+ safe area) so nothing hides under it
 * - on game routes, a column exactly one screen tall: the play screen's
 *   field flexes to fit between the header and the item tray instead of
 *   growing the page. min-h-0 lets <main> shrink to it. A ready screen,
 *   which is taller, still overflows the column and scrolls the page.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const chromeless = hidesAppChrome(pathname);
  const isGame = pathname?.startsWith('/games/') ?? false;

  return (
    <div
      className={`app-column flex flex-col ${isGame ? 'h-dvh' : 'min-h-dvh'} ${
        chromeless ? '' : 'pb-[calc(var(--tabbar-height)+env(safe-area-inset-bottom))]'
      }`}
    >
      <main
        id="main-content"
        className={`flex flex-1 flex-col ${isGame ? 'min-h-0' : ''}`}
        role="main"
      >
        {children}
      </main>
      <Footer />
      <TabBar />
    </div>
  );
}
