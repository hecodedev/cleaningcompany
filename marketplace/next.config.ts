import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // O protótipo fica dentro de outro projeto Next.js; fixar a raiz evita conflito.
  turbopack: {
    root: path.join(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  outputFileTracingRoot: path.join(__dirname),
  devIndicators: false,
};

export default nextConfig;
