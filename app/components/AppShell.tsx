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
 */
export function AppShell({ children }: { children: ReactNode }) {
  const chromeless = hidesAppChrome(usePathname());

  return (
    <div
      className={`app-column flex min-h-dvh flex-col ${
        chromeless ? '' : 'pb-[calc(var(--tabbar-height)+env(safe-area-inset-bottom))]'
      }`}
    >
      <main id="main-content" className="flex flex-1 flex-col" role="main">
        {children}
      </main>
      <Footer />
      <TabBar />
    </div>
  );
}
