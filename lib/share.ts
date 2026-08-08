import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from './siteMeta';

/**
 * Sharing the site link — used by `<ShareCard>`.
 *
 * ## What gets shared — not `location.href`
 *
 * The deployed origin, always. Handing out the current address means the dev
 * server shares `localhost:3000`, which the recipient cannot open. It also has
 * to match `og:url` so the preview card unfurls from the same place.
 *
 * ## Why several paths
 *
 * `navigator.share()` alone would be enough if desktop browsers had it — most
 * don't, so there's an explicit copy button beside it. On phones that one sheet
 * already reaches KakaoTalk and the rest, which is why there are no per-service
 * buttons here.
 *
 * The copy fallback chain matters for a reason that isn't obvious:
 *
 * | Order | Path                       | Where it's the only one that works  |
 * | ----- | -------------------------- | ----------------------------------- |
 * | 1     | Clipboard API              | Secure context (https / localhost)   |
 * | 2     | `execCommand('copy')`      | Phone opened at `http://192.168.x.x` |
 * | 3     | Console                    | Everything above blocked             |
 *
 * Drop step 2 and pressing copy does nothing at all when the dev server is
 * reached over the LAN — both the Clipboard API and the share sheet require a
 * secure context, and a private IP isn't one.
 */

/** The address we hand out. Same value the canonical URL is built from. */
export const SHARE_URL = SITE_URL;

/** Reuses `og:description` so the typed blurb and the preview card agree. */
export const SHARE_TEXT = `${SITE_NAME} - ${SITE_DESCRIPTION}`;

export type ShareOutcome =
  | 'shared'
  | 'copied'
  | 'logged'
  /** The user dismissed the share sheet. **Not a failure** — don't report it as one. */
  | 'cancelled';

/**
 * Opens the OS share sheet, falling back to copying the link.
 *
 * **Nothing is awaited before `navigator.share()`.** It only opens during the
 * transient activation from the tap that triggered it; awaiting anything first
 * lets that expire and the sheet silently never appears.
 */
export async function shareLink(): Promise<ShareOutcome> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: SITE_NAME, text: SHARE_TEXT, url: SHARE_URL });
      return 'shared';
    } catch (e) {
      // Dismissal arrives as `AbortError`. Anything else is a real failure,
      // so it falls through to the copy path.
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    }
  }

  return await copyLink();
}

/** The link alone, onto the clipboard. */
export async function copyLink(): Promise<'copied' | 'logged'> {
  try {
    await navigator.clipboard.writeText(SHARE_URL);
    return 'copied';
  } catch {
    // Not a secure context, or permission denied. Try the old road.
  }

  if (legacyCopy(SHARE_URL)) return 'copied';

  console.log('[공유] 링크 복사가 막혔습니다 —', SHARE_URL);
  return 'logged';
}

/**
 * `document.execCommand('copy')` — deprecated, but **the only thing that works
 * outside a secure context.**
 *
 * Laid over the page transparently rather than hidden. `display:none` and
 * off-screen coordinates both make the browser ignore the selection, which
 * copies an empty string. `readOnly` is what keeps iOS from raising the
 * keyboard.
 */
function legacyCopy(text: string): boolean {
  const el = document.createElement('textarea');
  el.value = text;
  el.readOnly = true;
  el.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  document.body.appendChild(el);

  try {
    el.select();
    el.setSelectionRange(0, text.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    el.remove();
  }
}

