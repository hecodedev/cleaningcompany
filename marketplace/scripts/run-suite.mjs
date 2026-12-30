// Executa as suítes que dependem de serviços externos.
// Uso: npm run test:db | npm run test:integration
import { spawnSync } from "node:child_process";
import path from "node:path";
import { isLocalUrl, loadEnv, root } from "./lib.mjs";

loadEnv();
const suite = process.argv[2];
const required = {
  db: ["TEST_DATABASE_URL"],
  integration: ["TEST_SUPABASE_URL", "TEST_SUPABASE_PUBLISHABLE_KEY", "TEST_SUPABASE_SECRET_KEY"],
}[suite];

const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Defina em .env.local: ${missing.join(", ")}. Veja docs/SUPABASE.md.`);
  process.exit(1);
}
// Estes testes criam e apagam dados. Rodam só em ambiente local, salvo autorização explícita.
const target = process.env[required[0]];
if (!isLocalUrl(target) && process.env.ALLOW_REMOTE_TESTS !== "1") {
  console.error("Os testes gravam dados e só rodam em um banco local. Para um projeto remoto descartável, defina ALLOW_REMOTE_TESTS=1.");
  process.exit(1);
}

const vitest = path.join(root, "node_modules", "vitest", "vitest.mjs");
const r = spawnSync(process.execPath, [vitest, "run", "--config", "vitest.suites.config.mts", ...process.argv.slice(3)], {
  cwd: root, stdio: "inherit", env: { ...process.env, TEST_SUITE: suite },
});
process.exit(r.status ?? 1);
