import path from "node:path";
import type { NextConfig } from "next";

// NEXT_OUTPUT=standalone (set by the Dockerfile only) builds the self-contained server for the image: a server.js
// with just the files it needs, traced from the workspace root so the pnpm packages come along. Vercel never sets
// it, so the Vercel build is unchanged.
const standalone = process.env.NEXT_OUTPUT === "standalone";

const nextConfig: NextConfig = {
  /* config options here */
  ...(standalone ? { output: "standalone" as const, outputFileTracingRoot: path.join(process.cwd(), "../..") } : {}),
  cacheComponents: true,
  partialPrefetching: true,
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
