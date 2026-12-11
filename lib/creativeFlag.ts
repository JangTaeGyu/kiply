/**
 * Release switch for creativity mode (docs/planning/creative-mode.html §9).
 *
 * The mode ships only when all seven creative games are done. Until then the
 * home toggle is hidden and /create/* answers 404 in builds without the flag.
 *
 * Turn it on locally with `NEXT_PUBLIC_CREATIVE_MODE=on` (e.g. in .env.local,
 * or `NEXT_PUBLIC_CREATIVE_MODE=on npx next dev`). Next.js inlines the value at
 * build time, so the production build on Vercel stays hidden until the
 * variable is set there (or this default flips at release).
 */
export const CREATIVE_MODE_RELEASED = process.env.NEXT_PUBLIC_CREATIVE_MODE === 'on';
