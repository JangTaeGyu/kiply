/**
 * Play routes: every game page, and the creativity-mode games while the mode
 * is released (docs/planning/creative-mode.html §7). The column is exactly one
 * screen tall there, so the play field flexes between header and tray.
 */
export function isPlayRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname.startsWith('/games/') ||
    // The release flag inline (lib/creativeFlag.ts), so flag-off bundles fold it away
    (process.env.NEXT_PUBLIC_CREATIVE_MODE === 'on' && pathname.startsWith('/create/'))
  );
}

/**
 * Routes that run full-screen, without the tab bar and footer (spec §6, §7.3):
 * every play route and the result screen.
 */
export function hidesAppChrome(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    isPlayRoute(pathname) ||
    pathname === '/result' ||
    pathname.startsWith('/result/')
  );
}
