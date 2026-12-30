// Cria .env.local a partir de .env.example. Uso: npm run env:init
import { copyFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const target = path.join(root, ".env.local");
if (existsSync(target)) {
  console.log(".env.local já existe e não foi alterado.");
} else {
  copyFileSync(path.join(root, ".env.example"), target);
  console.log(".env.local criado. Abra o arquivo e preencha os valores.");
}
