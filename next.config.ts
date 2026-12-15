/**
 * @file next.config.ts
 * @description Configures Next.js compiler, caching, partial prefetching, and Turbopack CSS loader options.
 * @usedBy Next.js App Router
 */
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
