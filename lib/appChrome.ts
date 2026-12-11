/**
 * Routes that run full-screen, without the tab bar and footer (spec §6, §7.3):
 * every game page and the result screen.
 */
export function hidesAppChrome(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname.startsWith('/games/') ||
    pathname === '/result' ||
    pathname.startsWith('/result/')
  );
}
