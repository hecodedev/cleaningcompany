// Inicia o site em modo demonstração, ignorando as credenciais de .env.local.
// Uso: npm run dev:demo
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const child = spawn(process.execPath, [next, "dev", "-p", "3001", ...process.argv.slice(2)], {
  cwd: root, stdio: "inherit", env: { ...process.env, APP_MODE: "demo" },
});
child.on("exit", (code) => process.exit(code ?? 0));
