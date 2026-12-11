import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: {
    // Creativity-mode release switch (lib/creativeFlag.ts). Released on
    // 2026-12-11, so it defaults to 'on'; build with NEXT_PUBLIC_CREATIVE_MODE=off
    // to hide the mode again. Always defined, so the value is inlined at build
    // time and the minifier can drop the creative branches when it is off.
    NEXT_PUBLIC_CREATIVE_MODE: process.env.NEXT_PUBLIC_CREATIVE_MODE ?? "on",
  },
};

export default nextConfig;
