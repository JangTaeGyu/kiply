'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChartIcon, HomeIcon, TrophyIcon, UserIcon, type IconComponent } from '@/components/icons';
import { hidesAppChrome } from '@/lib/appChrome';

interface Tab {
  href: string;
  label: string;
  Icon: IconComponent;
  /** Other routes that belong to this tab (highlighted, aria-current="true") */
  section?: string[];
}

const TABS: Tab[] = [
  { href: '/', label: '홈', Icon: HomeIcon },
  { href: '/leaderboard', label: '랭킹', Icon: TrophyIcon },
  { href: '/report', label: '리포트', Icon: ChartIcon },
  // Settings is reached from 나 (spec §6), so it lights this tab too
  { href: '/profile', label: '나', Icon: UserIcon, section: ['/settings'] },
];

const matches = (pathname: string, route: string) =>
  route === '/' ? pathname === '/' : pathname === route || pathname.startsWith(`${route}/`);

/**
 * Bottom tab bar (spec §6): ink bar, cream icons + labels, current tab
 * yellow. 76px + safe-area inset, centered in the 560px app column.
 * Renders nothing on game and result routes.
 */
export function TabBar() {
  const pathname = usePathname();
  if (hidesAppChrome(pathname)) return null;

  return (
    <nav
      aria-label="메인 메뉴"
      className="on-dark app-column fixed inset-x-0 bottom-0 z-30 bg-ink pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="grid h-[var(--tabbar-height)] grid-cols-4 px-3 pt-1.5 pb-3">
        {TABS.map(({ href, label, Icon, section }) => {
          const isPage = pathname !== null && matches(pathname, href);
          const inSection = !isPage && pathname !== null && !!section?.some((r) => matches(pathname, r));
          const current = isPage || inSection;

          return (
            <li key={href} className="flex">
              <Link
                href={href}
                aria-current={isPage ? 'page' : inSection ? 'true' : undefined}
                className={`flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-extrabold leading-none touch-target ${
                  current ? 'text-block-yellow' : 'text-on-dark'
                }`}
              >
                <Icon size={22} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
