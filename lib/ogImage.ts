import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * Shared pieces of the share cards (app/opengraph-image.tsx and every
 * game's card through lib/gameMetadata.tsx), spec §8.
 *
 * The cards render once at build (next/og), in the app's two faces: body
 * text in Pretendard, read from the pretendard package the app already
 * self-hosts, and display text in Black Han Sans, fetched from Google Fonts
 * (where next/og's own fallback fetches Hangul from) subset to the card's
 * text. Both are named explicitly: next/og picks any loaded font that has a
 * glyph, so with only the display subset loaded, body text would borrow its
 * letters. If a font cannot be loaded the card still builds, in next/og's
 * default face.
 */

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = 'image/png';

/** Literal spec §2 colors: next/og has no CSS variables */
export const OG_COLORS = {
  ink: '#10213A',
  cream: '#FFF4D6',
  cobalt: '#2B44E8',
  yellow: '#FFC83D',
  pink: '#FF8FB8',
  sky: '#4CC3FF',
} as const;

export const OG_DISPLAY_FONT = 'Black Han Sans';
export const OG_BODY_FONT = 'Pretendard';

type OgFont = { name: string; data: ArrayBuffer | Buffer; weight: 400 | 800; style: 'normal' };

/** Pretendard Regular and ExtraBold (the 12/800 label weight) */
async function loadBodyFonts(): Promise<OgFont[]> {
  const dir = join(process.cwd(), 'node_modules/pretendard/dist/public/static');
  try {
    const [regular, extraBold] = await Promise.all([
      readFile(join(dir, 'Pretendard-Regular.otf')),
      readFile(join(dir, 'Pretendard-ExtraBold.otf')),
    ]);
    return [
      { name: OG_BODY_FONT, data: regular, weight: 400, style: 'normal' },
      { name: OG_BODY_FONT, data: extraBold, weight: 800, style: 'normal' },
    ];
  } catch {
    return [];
  }
}

/** Black Han Sans, only the glyphs in `text`; [] when it cannot be fetched */
async function loadDisplayFont(text: string): Promise<OgFont[]> {
  try {
    const glyphs = Array.from(new Set(text)).join('');
    const css = await fetch(
      `https://fonts.googleapis.com/css2?family=Black+Han+Sans&text=${encodeURIComponent(glyphs)}`
    ).then((res) => (res.ok ? res.text() : ''));
    const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!url) return [];
    const res = await fetch(url);
    if (!res.ok) return [];
    return [{ name: OG_DISPLAY_FONT, data: await res.arrayBuffer(), weight: 400, style: 'normal' }];
  } catch {
    return [];
  }
}

/** Body faces plus the display face subset to `displayText` */
export async function loadOgFonts(displayText: string): Promise<OgFont[]> {
  const [body, display] = await Promise.all([loadBodyFonts(), loadDisplayFont(displayText)]);
  return [...body, ...display];
}
