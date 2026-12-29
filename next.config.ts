import type { NextConfig } from "next";

/**
 * Mode `standalone` sengaja hanya aktif saat diminta (`ARUJI_BUILD_STANDALONE=1`)
 * oleh `Dockerfile` atau `bun run paket:build`.
 *
 * Build normal (`bun run build` / Vercel) tetap memakai keluaran standar Next.js.
 */
const isStandaloneBuild = process.env.ARUJI_BUILD_STANDALONE === "1";

const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), geolocation=(), microphone=(self)",
  },
];

const RAW_ASSET_TRACING_EXCLUDES = [
  "./public/audio/raw/**",
  "./public/monsters/aekashics/**",
  "./public/monsters/aekashics-animated/**",
  "./public/monsters/pipoya/**",
  "./public/monsters/*.zip",
  "./public/monsters/*.crdownload",
  "./public/backgrounds/__MACOSX/**",
  "./public/backgrounds/PNG/**",
  "./public/backgrounds/PSD/**",
  "./public/backgrounds/1/**",
  "./public/backgrounds/2/**",
  "./public/backgrounds/3/**",
  "./public/backgrounds/4/**",
  "./public/backgrounds/5/**",
  "./public/backgrounds/6/**",
  "./public/backgrounds/7/**",
  "./public/backgrounds/8/**",
  "./public/items/book/**",
  "./public/items/currency/**",
  "./public/items/fantasy/**",
  "./public/items/katana/**",
  "./public/items/potions/**",
  "./public/items/weapon/**",
  "./public/items/weapon-armor-dark-fantasy/**",
  "./public/items/generated/**",
  "./rilis/**",
  "./mp-server/**",
];

const nextConfig: NextConfig = {
  productionBrowserSourceMaps: false,
  enablePrerenderSourceMaps: false,
  experimental: {
    serverSourceMaps: false,
    turbopackSourceMaps: false,
  },
  serverExternalPackages: ["@libsql/client"],
  outputFileTracingExcludes: {
    "*": RAW_ASSET_TRACING_EXCLUDES,
  },
  ...(isStandaloneBuild ? { output: "standalone" as const } : {}),
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
