import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Carrega .env.local sem sobrescrever variáveis já definidas. Funciona no Windows. */
export function loadEnv() {
  for (const file of [".env.local", ".env"]) {
    const full = path.join(root, file);
    if (existsSync(full)) process.loadEnvFile(full);
  }
}

export function isLocalUrl(url) {
  const host = new URL(url).hostname;
  return ["localhost", "127.0.0.1", "[::1]", "::1"].includes(host);
}

export function pgConfig(url) {
  if (isLocalUrl(url)) return { connectionString: url };
  const parsed = new URL(url);
  parsed.searchParams.delete("sslmode");
  const caFile = process.env.DATABASE_CA_FILE;
  // Com o certificado do Supabase a conexão é verificada; sem ele, apenas criptografada.
  const ssl = caFile ? { ca: readFileSync(caFile, "utf8"), rejectUnauthorized: true } : { rejectUnauthorized: false };
  return { connectionString: parsed.toString(), ssl };
}

export async function connect(url) {
  const client = new pg.Client(pgConfig(url));
  await client.connect();
  return client;
}

export function migrationFiles() {
  const dir = path.join(root, "supabase", "migrations");
  return readdirSync(dir)
    .filter((f) => /^\d+_.+\.sql$/.test(f))
    .sort()
    .map((file) => {
      const [, version, name] = file.match(/^(\d+)_(.+)\.sql$/);
      return { file, version, name, sql: readFileSync(path.join(dir, file), "utf8") };
    });
}

/** Aplica migrations pendentes, registrando-as na mesma tabela usada pela Supabase CLI. */
export async function migrate(client, log = () => {}) {
  await client.query("select pg_advisory_lock(726354)");
  try {
    await client.query(`create schema if not exists supabase_migrations;
      create table if not exists supabase_migrations.schema_migrations
        (version text not null primary key, statements text[], name text);`);
    const { rows } = await client.query("select version from supabase_migrations.schema_migrations");
    const done = new Set(rows.map((r) => r.version));
    let applied = 0;
    for (const m of migrationFiles()) {
      if (done.has(m.version)) continue;
      await client.query("begin");
      try {
        await client.query(m.sql);
        await client.query(
          "insert into supabase_migrations.schema_migrations (version, name, statements) values ($1, $2, $3)",
          [m.version, m.name, [m.sql]],
        );
        await client.query("commit");
      } catch (e) {
        await client.query("rollback");
        throw new Error(`Falha em ${m.file}: ${e.message}`);
      }
      applied++;
      log(`Aplicada: ${m.file}`);
    }
    await client.query("notify pgrst, 'reload schema'");
    return applied;
  } finally {
    await client.query("select pg_advisory_unlock(726354)");
  }
}
