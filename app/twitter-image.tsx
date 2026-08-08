import { ImageResponse } from 'next/og';

export const runtime = 'edge';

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
        {/* Fox mascot */}
        <svg
          width="200"
          height="200"
          viewBox="0 0 200 200"
          style={{ marginBottom: 30 }}
        >
          <path d="M42 84 L29 22 Q28 15 35 18 L90 43 Z" fill="#FB923C" stroke="#1E3A38" strokeWidth="7" strokeLinejoin="round" />
          <path d="M158 84 L171 22 Q172 15 165 18 L110 43 Z" fill="#FB923C" stroke="#1E3A38" strokeWidth="7" strokeLinejoin="round" />
          <path d="M47 62 L40 31 L69 45 Z" fill="#FFE8CC" />
          <path d="M153 62 L160 31 L131 45 Z" fill="#FFE8CC" />
          <ellipse cx="100" cy="115" rx="64" ry="58" fill="#FB923C" stroke="#1E3A38" strokeWidth="7" />
          <ellipse cx="100" cy="142" rx="42" ry="26" fill="#FFF6E8" />
          <ellipse cx="54" cy="126" rx="10" ry="6" fill="#FF9E9E" opacity="0.55" />
          <ellipse cx="146" cy="126" rx="10" ry="6" fill="#FF9E9E" opacity="0.55" />
          <circle cx="74" cy="108" r="8" fill="#1E3A38" />
          <circle cx="77" cy="105" r="3" fill="#FFFFFF" />
          <circle cx="126" cy="108" r="8" fill="#1E3A38" />
          <circle cx="129" cy="105" r="3" fill="#FFFFFF" />
          <path d="M91 130 Q100 125 109 130 Q106 141 100 144 Q94 141 91 130 Z" fill="#1E3A38" />
          <path d="M86 150 Q100 160 114 150" fill="none" stroke="#1E3A38" strokeWidth="5" strokeLinecap="round" />
          <path d="M167 22 L171 31 L181 32 L174 39 L176 49 L167 44 L158 49 L160 39 L153 32 L163 31 Z" fill="#FFE9A8" stroke="#1E3A38" strokeWidth="3.5" strokeLinejoin="round" />
        </svg>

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
    }
  );
}
