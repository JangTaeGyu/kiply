/**
 * Release switch for creativity mode (docs/planning/creative-mode.html §9).
 *
 * Released on 2026-12-11: next.config.ts defaults the variable to 'on'.
 * Build with `NEXT_PUBLIC_CREATIVE_MODE=off` to hide the mode again — the home
 * toggle disappears and /create/* (pages and share images) answers 404.
 * Next.js inlines the value at build time, so the variable is a build-time
 * constant either way.
 *
 * Client modules shared with classic screens (home, app chrome, result,
 * profile, report, GameCard, GameArt) compare
 * `process.env.NEXT_PUBLIC_CREATIVE_MODE === 'on'` inline instead of importing
 * this constant: webpack folds the literal comparison while parsing and drops
 * the dead branch with its imports, but an imported constant from a shared
 * module stays a runtime value, so the creative branches would ship in
 * flag-off bundles. Server code (the /create pages, metadata, stores) uses
 * this constant.
 *
 * In flag-off builds the creative store never hydrates (stores/creativeStore.ts)
 * and nothing writes to it, so no `kiply-creative` key appears; code that
 * touches the store outside creative screens checks this flag first
 * (lib/profileData.ts, the creative badges in stores/playerStore.ts).
 */
export const CREATIVE_MODE_RELEASED = process.env.NEXT_PUBLIC_CREATIVE_MODE === 'on';
