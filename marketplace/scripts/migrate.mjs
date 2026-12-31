// Aplica as migrations pendentes. Uso: npm run db:migrate
import { connect, isLocalUrl, loadEnv, migrate, pgConfig } from "./lib.mjs";

loadEnv();
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Defina DATABASE_URL em .env.local com a string de conexão do banco (Session pooler).");
  process.exit(1);
}
if (!isLocalUrl(url) && !pgConfig(url).ssl.rejectUnauthorized) {
  console.warn("Aviso: conexão criptografada sem verificar o certificado. Defina DATABASE_CA_FILE para verificá-lo.");
}
const client = await connect(url).catch((e) => {
  console.error(`Não foi possível conectar ao banco: ${e.message}`);
  process.exit(1);
});
try {
  const { rows } = await client.query("select to_regclass('auth.users') as users, to_regclass('storage.buckets') as buckets");
  if (!rows[0].users || !rows[0].buckets) throw new Error("Este banco não tem os esquemas auth e storage do Supabase.");
  const n = await migrate(client, console.log);
  console.log(n ? `${n} migration(s) aplicada(s).` : "Banco já está atualizado.");
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
