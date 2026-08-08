import { ImageResponse } from 'next/og';

// No `runtime = 'edge'` on purpose: it opted this route out of static
// generation, so every crawler hit re-rendered the card and re-fetched the
// twemoji sprite. Rendered once at build instead.
export const alt = 'Kiply - 놀면서 자라는 우리 아이';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          background: 'linear-gradient(160deg, #2DD4BF 0%, #38BDF8 100%)',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'sans-serif',
        }}
      >
        {/* Fox mascot (emoji, rendered via twemoji at build) */}
        <div style={{ fontSize: 170, marginBottom: 30, display: 'flex' }}>🦊</div>

        {/* Title */}
        <div
          style={{
            fontSize: 80,
            fontWeight: 'bold',
            color: 'white',
            marginBottom: 20,
            textShadow: '2px 2px 10px rgba(0,0,0,0.2)',
          }}
        >
          Kiply
        </div>

        {/* Subtitle */}
        <div
          style={{
            fontSize: 36,
            color: 'rgba(255,255,255,0.9)',
            marginBottom: 40,
          }}
        >
          놀면서 자라는 우리 아이
        </div>

        {/* Description */}
        <div
          style={{
            fontSize: 24,
            color: 'rgba(255,255,255,0.8)',
            display: 'flex',
            gap: 20,
          }}
        >
          <span>🎮 교육용 미니게임</span>
          <span>📚 수학 · 언어 · 기억력</span>
          <span>👶 6~12세</span>
        </div>
      </div>
    ),
    {
      ...size,
      emoji: 'twemoji',
    }
  );
}
