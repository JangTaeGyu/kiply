/**
 * Single source for the deployed site's identity.
 *
 * The share UI needs the same values the metadata does — if they drift, the
 * link someone copies stops matching the preview card that unfurls from it.
 * `NEXT_PUBLIC_` is load-bearing: only that prefix is inlined into the client
 * bundle, and the share buttons run in the browser.
 */

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || 'https://kiply.jubrolab.dev';

export const SITE_NAME = 'Kiply';

export const SITE_TITLE = 'Kiply - 놀면서 자라는 우리 아이';

export const SITE_DESCRIPTION =
  '6~12세 어린이를 위한 교육용 미니게임 플랫폼. 수학, 언어, 기억력, 집중력을 재미있는 게임으로 키워보세요.';
