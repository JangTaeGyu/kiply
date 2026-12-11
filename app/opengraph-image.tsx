import { ImageResponse } from 'next/og';
import { GAMES } from '@/types/game';
import {
  loadOgFonts,
  OG_BODY_FONT,
  OG_COLORS,
  OG_CONTENT_TYPE,
  OG_DISPLAY_FONT,
  OG_SIZE,
} from '@/lib/ogImage';

// No `runtime = 'edge'` on purpose: it opted this route out of static
// generation, so every crawler hit re-rendered the card and re-fetched its
// fonts. Rendered once at build instead.
export const alt = 'Kiply - 놀면서 자라는 우리 아이';
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

const WORDMARK = 'Kiply';
const HEADLINE = ['오늘은', '뭐하고 놀까?'];

/**
 * The home hero as a share card (spec §8, mockup C-Block): cobalt ground,
 * cream wordmark and headline (6.19:1), the hero's yellow circle, sky square
 * and pink triangle at 2.6×, and the seven game colors along the bottom edge
 * where the game bands start in the app.
 */
export default async function Image() {
  const fonts = await loadOgFonts(WORDMARK + HEADLINE.join(''));
  const display = { fontFamily: OG_DISPLAY_FONT, fontWeight: 400 } as const;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          background: OG_COLORS.cobalt,
          color: OG_COLORS.cream,
          fontFamily: OG_BODY_FONT,
        }}
      >
        {/* Hero shapes: app/page.tsx HeroShapes, 2.6× from the right edge */}
        <svg width="520" height="416" viewBox="0 0 200 160" style={{ position: 'absolute', top: 0, right: 0 }}>
          <circle cx="170" cy="80" r="70" fill={OG_COLORS.yellow} />
          <rect x="30" y="20" width="22" height="22" fill={OG_COLORS.sky} />
        </svg>
        <svg width="208" height="182" viewBox="120 190 80 70" style={{ position: 'absolute', right: 0, bottom: 56 }}>
          <path d="M120 260l40-70 40 70z" fill={OG_COLORS.pink} />
        </svg>

        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: '60px 72px 0' }}>
          <div style={{ ...display, fontSize: 64, lineHeight: 1 }}>{WORDMARK}</div>
          <div style={{ ...display, display: 'flex', flexDirection: 'column', marginTop: 44, fontSize: 116, lineHeight: 1.12 }}>
            {HEADLINE.map((line) => (
              <div key={line}>{line}</div>
            ))}
          </div>
          <div style={{ marginTop: 28, fontSize: 34 }}>{`6~12세 어린이를 위한 교육용 미니게임 ${GAMES.length}개`}</div>
        </div>

        {/* The game bands, one block per game color */}
        <div style={{ display: 'flex', height: 56 }}>
          {GAMES.map((game) => (
            <div key={game.id} style={{ flex: 1, background: game.color }} />
          ))}
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts }
  );
}
