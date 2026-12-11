import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: {
    // Creativity-mode release switch (lib/creativeFlag.ts). Always defined, so
    // builds without the flag inline 'off' and the minifier can drop the
    // creative branches; an unset NEXT_PUBLIC_ variable is left as a runtime
    // lookup instead.
    NEXT_PUBLIC_CREATIVE_MODE: process.env.NEXT_PUBLIC_CREATIVE_MODE ?? "off",
  },
};

export default nextConfig;
