// O nome do app vem do mesmo arquivo de marca usado pelo site:
// marketplace/src/config/brand.ts. app.json guarda o restante da configuração
// (e o projectId que o EAS grava depois).
const fs = require("node:fs");
const path = require("node:path");

const SHARED_BRAND = path.join(__dirname, "../src/config/brand.ts");
// Usado só se o arquivo compartilhado não existir (por exemplo, pasta do app isolada).
const FALLBACK_NAME = "Marketplace de Serviços";

function readBrandName() {
  if (!fs.existsSync(SHARED_BRAND)) return FALLBACK_NAME;
  const source = fs.readFileSync(SHARED_BRAND, "utf8");
  const match = source.match(/\bname\s*:\s*(["'`])((?:\\.|(?!\1).)+)\1/);
  return match ? match[2].replace(/\\(.)/g, "$1") : FALLBACK_NAME;
}

module.exports = ({ config }) => ({ ...config, name: readBrandName() });
