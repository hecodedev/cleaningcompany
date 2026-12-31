import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import pg from "pg";

const root = path.resolve(__dirname, "../..");
const baseUrl = process.env.TEST_DATABASE_URL!;

function config(url: string): pg.ClientConfig {
  const u = new URL(url);
  if (["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)) return { connectionString: url };
  u.searchParams.delete("sslmode");
  return { connectionString: u.toString(), ssl: { rejectUnauthorized: false } };
}

export interface Catalog {
  city: { id: string; currency: string; timezone: string };
  categories: { id: string; slug: string }[];
  neighborhoods: { id: string; slug: string; lat: number; lng: number }[];
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Json = any;

export async function setupDb() {
  const admin = new pg.Client(config(baseUrl));
  await admin.connect();
  const { rows } = await admin.query("select to_regclass('auth.users') is not null as supabase");
  const isSupabase: boolean = rows[0].supabase;
  let url = baseUrl;
  let tempDb: string | null = null;

  if (!isSupabase) {
    // PostgreSQL comum: cria um banco descartável com o mínimo do Supabase.
    tempDb = `mkt_test_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
    await admin.query(`create database ${tempDb}`);
    const u = new URL(baseUrl);
    u.pathname = `/${tempDb}`;
    url = u.toString();
  }

  const pool = new pg.Pool({ ...config(url), max: 16 });
  pool.on("error", () => {});
  const users: string[] = [];

  async function teardown() {
    if (isSupabase && users.length) {
      const q = (sql: string) => pool.query(sql, [users]);
      await q("delete from public.reviews where reviewer_id = any($1) or reviewee_id = any($1)");
      await q("delete from public.contracts where client_id = any($1) or professional_user_id = any($1)");
      await q(`delete from public.proposals where opportunity_id in (select id from public.opportunities where client_id = any($1))
               or professional_id in (select id from public.professional_profiles where user_id = any($1))`);
      await q("delete from public.opportunities where client_id = any($1)");
      await q("delete from public.professional_profiles where user_id = any($1)");
      await q("delete from public.audit_logs where actor_id = any($1)");
      await q("delete from auth.users where id = any($1)");
    }
    await pool.end();
    if (tempDb) await new Promise((r) => setTimeout(r, 100));
    if (tempDb) await admin.query(`drop database ${tempDb}`);
    await admin.end();
  }

  try {
    if (!isSupabase) {
      await pool.query(readFileSync(path.join(root, "supabase/testing/supabase-shim.sql"), "utf8"));
      const dir = path.join(root, "supabase/migrations");
      for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
        await pool.query(readFileSync(path.join(dir, f), "utf8"));
      }
    } else {
      const r = await pool.query("select to_regclass('public.contracts') as t");
      if (!r.rows[0].t) throw new Error("Aplique as migrations antes (npm run db:migrate).");
    }
  } catch (e) {
    await teardown();
    throw e;
  }

  /** Abre uma transação com a identidade de um usuário (ou visitante). */
  async function begin(user: string | null) {
    const client = await pool.connect();
    const role = user ? "authenticated" : "anon";
    await client.query("begin");
    await client.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: user ?? undefined, role })]);
    await client.query(`set local role ${role}`);
    return client;
  }

  async function as(user: string | null, sql: string, params: unknown[] = []): Promise<Json[]> {
    const client = await begin(user);
    try {
      const r = await client.query(sql, params);
      await client.query("commit");
      return r.rows;
    } catch (e) {
      await client.query("rollback");
      throw e;
    } finally {
      client.release();
    }
  }

  async function rpc(user: string | null, fn: string, ...args: unknown[]): Promise<Json> {
    const list = args.map((_, i) => `$${i + 1}`).join(", ");
    const r = await as(user, `select public.${fn}(${list}) as r`, args);
    return r[0].r;
  }

  const sql = async (text: string, params: unknown[] = []): Promise<Json[]> => (await pool.query(text, params)).rows;

  const catalog: Catalog = await rpc(null, "get_catalog");
  const cat = (slug: string) => catalog.categories.find((c) => c.slug === slug)!.id;
  const area = (slug: string) => catalog.neighborhoods.find((n) => n.slug === slug)!;
  const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);

  async function user(name = "Maria Souza Lima", meta: object = {}) {
    const id = randomUUID();
    await sql("insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)", [
      id, `${id}@teste.local`, JSON.stringify({ display_name: name, ...meta }),
    ]);
    users.push(id);
    return id;
  }

  const proData = (patch: object = {}) => ({
    city_id: catalog.city.id, headline: "Pintor residencial", bio: "Trabalho com pintura residencial há muitos anos.",
    experience_years: 8, availability: "available", available_days: [1, 2, 3], available_hours: "8h às 17h",
    category_ids: [cat("pintores")], neighborhood_ids: [area("setor-bueno").id],
    prices: [{ label: "Diária", amount_minor: 25000, billing_model: "daily" }], ...patch,
  });

  async function pro(name = "João Pintor", patch: object = {}) {
    const id = await user(name);
    const proId: string = await rpc(id, "save_professional_profile", proData(patch));
    return { id, proId };
  }

  const oppData = (patch: object = {}) => {
    const n = area("setor-bueno");
    return {
      category_id: cat("pintores"), neighborhood_id: n.id, title: "Pintura da sala de estar",
      description: "Preciso pintar as paredes e o teto da sala de estar.", lat: n.lat + 0.00123, lng: n.lng + 0.00077,
      full_address: "Rua Secreta, 123", is_open_budget: false, budget_min_minor: 30000, budget_max_minor: 60000,
      start_date: inDays(5), estimated_duration: "1 dia", professionals_needed: 1, photo_paths: [], ...patch,
    };
  };

  const opp = (owner: string, patch: object = {}): Promise<string> => rpc(owner, "create_opportunity", oppData(patch));
  const propose = (u: string, o: string, price = 40000, replace = false): Promise<string> =>
    rpc(u, "submit_proposal", o, price, "1 dia", inDays(6), "Inclui mão de obra e limpeza final.", "", replace);

  async function file(owner: string, bucket: string, ext = "jpg") {
    const name = `${owner}/${randomUUID()}.${ext}`;
    await sql("insert into storage.objects (bucket_id, name) values ($1, $2)", [bucket, name]);
    return name;
  }

  /** Oportunidade com uma proposta aceita. */
  async function contract() {
    const client = await user();
    const p = await pro();
    const o = await opp(client);
    const proposal = await propose(p.id, o);
    const id: string = await rpc(client, "accept_proposal", proposal);
    return { client, pro: p, opp: o, proposal, id };
  }

  async function complete(c: { client: string; id: string }) {
    await rpc(c.client, "update_contract_status", c.id, "in_progress");
    await rpc(c.client, "update_contract_status", c.id, "completed");
  }

  return { isSupabase, pool, teardown, begin, as, rpc, sql, catalog, cat, area, inDays, user, pro, proData, opp, oppData, propose, file, contract, complete };
}

export type Db = Awaited<ReturnType<typeof setupDb>>;
