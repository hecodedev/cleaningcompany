import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Suítes que exigem banco (db) ou uma stack Supabase (integration).
const suite = process.env.TEST_SUITE === "integration" ? "integration" : "db";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: [`tests/${suite}/**/*.suite.ts`],
    testTimeout: 60_000,
    hookTimeout: 120_000,
    fileParallelism: false,
  },
});
