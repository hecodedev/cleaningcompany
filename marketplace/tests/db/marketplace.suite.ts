import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { setupDb, type Db, type Json } from "./harness";

let db: Db;
beforeAll(async () => { db = await setupDb(); });
afterAll(async () => { await db?.teardown(); });

const denied = /permission denied/;

describe("estrutura", () => {
  it("todas as tabelas têm RLS, política, chave uuid e datas", async () => {
    const tables = await db.sql(`
      select c.relname as name, c.relrowsecurity as rls,
        (select count(*)::int from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as policies,
        (select data_type from information_schema.columns k where k.table_schema = 'public' and k.table_name = c.relname and k.column_name = 'id') as id_type,
        (select count(*)::int from information_schema.columns k where k.table_schema = 'public' and k.table_name = c.relname
           and k.column_name in ('created_at', 'updated_at')) as stamps
      from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'`);
    const names = tables.map((t) => t.name);
    for (const t of ["profiles", "professional_profiles", "categories", "professional_categories", "service_areas",
      "opportunities", "opportunity_photos", "proposals", "contracts", "reviews", "reports"]) expect(names).toContain(t);
    for (const t of tables) {
      expect(t, t.name).toMatchObject({ rls: true, id_type: "uuid", stamps: 2 });
      expect(t.policies, t.name).toBeGreaterThan(0);
    }
  });

  it("visitantes só executam as consultas públicas", async () => {
    const rows = await db.sql(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') order by 1`);
    expect(rows.map((r) => r.proname)).toEqual(
      ["get_catalog", "get_opportunity", "get_professional", "search_opportunities", "search_professionals"]);
  });

  it("suporta outro país, moeda e cidade", async () => {
    const tag = randomUUID().slice(0, 6);
    const c = await db.pool.connect();
    try {
      await c.query("begin");
      const one = async (q: string, p: unknown[] = []) => (await c.query(q, p)).rows[0].id;
      const cur = await one("insert into public.currencies (code, name) values ('XTS', 'Teste') returning id");
      const co = await one("insert into public.countries (iso_code, name, default_currency_id, default_locale) values ('ZZ', 'Teste', $1, 'pt-PT') returning id", [cur]);
      const st = await one("insert into public.states (country_id, code, name) values ($1, 'LX', 'Lisboa') returning id", [co]);
      const city = await one(`insert into public.cities (state_id, currency_id, slug, name, locale, timezone, center)
        values ($1, $2, $3, 'Lisboa', 'pt-PT', 'Europe/Lisbon', private.make_point(38.72, -9.14)) returning id`, [st, cur, `t-${tag}`]);
      const n = await one(`insert into public.neighborhoods (city_id, slug, name, center) values ($1, 'alfama', 'Alfama', private.make_point(38.71, -9.13)) returning id`, [city]);
      const u = await one("insert into auth.users (id, email) values (gen_random_uuid(), $1) returning id", [`${tag}@teste.local`]);
      await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: u })]);
      await c.query("set local role authenticated");
      const o = await one("select public.create_opportunity($1) as id", [db.oppData({ neighborhood_id: n, lat: 38.71, lng: -9.13 })]);
      const got = (await c.query("select public.get_opportunity($1) as r", [o])).rows[0].r;
      expect(got.currency).toBe("XTS");
      const list = (await c.query("select public.search_opportunities($1) as r", [city])).rows[0].r;
      expect(list.map((x: Json) => x.id)).toEqual([o]);
    } finally {
      await c.query("rollback");
      c.release();
    }
  });
});

describe("contas e permissões", () => {
  it("cria perfil no cadastro e ignora papéis enviados pelo usuário", async () => {
    const u = await db.user("Ana Paula", { role: "admin", is_admin: true });
    const acc = await db.rpc(u, "get_my_account");
    expect(acc).toMatchObject({ id: u, display_name: "Ana Paula", is_admin: false, professional_id: null });
    await expect(db.as(u, "insert into public.admin_users (profile_id) values ($1)", [u])).rejects.toThrow(denied);
    await expect(db.as(u, "select * from public.admin_users")).rejects.toThrow(denied);
    await expect(db.rpc(u, "admin_overview")).rejects.toThrow("forbidden");
    await expect(db.rpc(u, "admin_resolve_report", randomUUID(), "dismiss")).rejects.toThrow("forbidden");
  });

  it("usuário edita apenas o próprio perfil", async () => {
    const a = await db.user("Alice");
    const b = await db.pro("Bruno");
    expect(await db.as(a, "update public.profiles set display_name = 'Alice Nova' where id = $1 returning id", [a])).toHaveLength(1);
    expect(await db.as(a, "update public.profiles set display_name = 'Hacker' where id = $1 returning id", [b.id])).toHaveLength(0);
    expect(await db.as(a, "update public.profile_private set phone = '62999990000' where profile_id = $1 returning id", [b.id])).toHaveLength(0);
    await expect(db.as(a, "update public.profiles set status = 'suspended' where id = $1", [a])).rejects.toThrow(denied);
  });

  it("profissional edita só o próprio perfil e não altera reputação", async () => {
    const a = await db.pro();
    const b = await db.pro();
    expect(await db.as(a.id, "update public.professional_profiles set headline = 'Outro título' where id = $1 returning id", [b.proId])).toHaveLength(0);
    expect(await db.as(a.id, "update public.professional_profiles set headline = 'Meu título' where id = $1 returning id", [a.proId])).toHaveLength(1);
    await expect(db.as(a.id, "update public.professional_profiles set verification_status = 'verified' where id = $1", [a.proId])).rejects.toThrow(denied);
    await expect(db.as(a.id, "update public.professional_profiles set rating_avg = 5 where id = $1", [a.proId])).rejects.toThrow(denied);
    expect(await db.rpc(a.id, "save_professional_profile", db.proData({ headline: "Título salvo" }))).toBe(a.proId);
  });

  it("a mesma conta contrata e trabalha", async () => {
    const a = await db.pro();
    const other = await db.user();
    await db.opp(a.id);
    await db.propose(a.id, await db.opp(other));
    const act = await db.rpc(a.id, "get_my_activity");
    expect(act.opportunities).toHaveLength(1);
    expect(act.proposals).toHaveLength(1);
  });

  it("conta suspensa não escreve e some das buscas", async () => {
    const a = await db.pro();
    await db.sql("update public.profiles set status = 'suspended' where id = $1", [a.id]);
    await expect(db.opp(a.id)).rejects.toThrow("account_suspended");
    expect(await db.rpc(null, "get_professional", a.proId)).toBeNull();
  });
});

describe("profissionais", () => {
  it("valida categorias, áreas e preços", async () => {
    const u = await db.user();
    await expect(db.rpc(u, "save_professional_profile", db.proData({ category_ids: [] }))).rejects.toThrow("invalid_categories");
    await expect(db.rpc(u, "save_professional_profile", db.proData({ neighborhood_ids: [] }))).rejects.toThrow("invalid_service_areas");
    await expect(db.rpc(u, "save_professional_profile", db.proData({ prices: [] }))).rejects.toThrow("invalid_prices");
    await expect(db.rpc(u, "save_professional_profile", db.proData({ bio: "Fale comigo pelo telefone 62 99999-1234 agora." }))).rejects.toThrow("contact_info_not_allowed");
  });

  it("busca por texto sem acento, categoria e bairro", async () => {
    const a = await db.pro("Zuleica Teste", { category_ids: [db.cat("eletricistas")], headline: "Instalações elétricas" });
    const b = await db.pro("Zuleica Toda", { whole_city: true, neighborhood_ids: [] });
    const search = async (q: string, cat: string | null = null, n: string | null = null) =>
      (await db.rpc(null, "search_professionals", null, q, cat, n)).map((p: Json) => p.id);
    expect(await search("zuleica eletrica")).toEqual([a.proId]);
    expect(await search("zuleica", db.cat("pintores"))).toEqual([b.proId]);
    expect(await search("zuleica", null, db.area("setor-jao").id)).toEqual([b.proId]);
  });

  it("gerencia portfólio e verificação", async () => {
    const a = await db.pro();
    const b = await db.pro();
    const photo = await db.rpc(a.id, "add_portfolio_photo", await db.file(a.id, "portfolio"), "Sala");
    await expect(db.rpc(b.id, "remove_portfolio_photo", photo)).rejects.toThrow("not_found");
    await expect(db.rpc(b.id, "add_portfolio_photo", await db.file(a.id, "portfolio"))).rejects.toThrow("invalid_file");
    const req = await db.rpc(a.id, "request_verification", await db.file(a.id, "identity-documents", "pdf"));
    expect(await db.as(b.id, "select * from public.verification_requests")).toHaveLength(0);
    await expect(db.as(null, "select * from public.verification_requests")).rejects.toThrow(denied);
    const admin = await db.user("Admin");
    await db.sql("insert into public.admin_users (profile_id) values ($1)", [admin]);
    await db.rpc(admin, "admin_review_verification", req, true);
    expect((await db.rpc(null, "get_professional", a.proId)).verification_status).toBe("verified");
    expect(await db.as(admin, "select * from public.audit_logs where entity_id = $1", [a.proId])).toHaveLength(1);
    expect(await db.as(a.id, "select * from public.audit_logs")).toHaveLength(0);
  });
});

describe("oportunidades", () => {
  it("cria com fotos, orçamento e localização aproximada", async () => {
    const u = await db.user("Carlos Alberto Dias");
    const photo = await db.file(u, "opportunity-photos");
    const input = db.oppData({ photo_paths: [photo], professionals_needed: 2 });
    const id = await db.rpc(u, "create_opportunity", input);
    const o = await db.rpc(null, "get_opportunity", id);
    expect(o).toMatchObject({ status: "open", currency: "BRL", photos: [photo], professionals_needed: 2, client_name: "Carlos D.", is_mine: false });
    expect(o.lat).not.toBe(input.lat);
    const cell = o.lat / 0.005 - Math.floor(o.lat / 0.005);
    expect(cell).toBeCloseTo(0.5, 3);
    const open = await db.rpc(u, "get_opportunity", await db.opp(u, { is_open_budget: true }));
    expect(open).toMatchObject({ is_open_budget: true, budget_min_minor: null, is_mine: true });
  });

  it("rejeita dados inválidos", async () => {
    const u = await db.user();
    await expect(db.opp(u, { budget_max_minor: 100 })).rejects.toThrow(/opportunities_budget_check/);
    await expect(db.opp(u, { professionals_needed: 11 })).rejects.toThrow(/check/);
    await expect(db.opp(u, { start_date: db.inDays(-3) })).rejects.toThrow("invalid_date");
    await expect(db.opp(u, { lat: -23.5, lng: -46.6 })).rejects.toThrow("location_outside_neighborhood");
    await expect(db.opp(u, { photo_paths: [`${u}/${randomUUID()}.jpg`] })).rejects.toThrow("invalid_file");
    await expect(db.opp(u, { photo_paths: Array(6).fill("x") })).rejects.toThrow("too_many_photos");
    await expect(db.rpc(null, "create_opportunity", db.oppData())).rejects.toThrow(denied);
  });

  it("somente o dono edita ou cancela", async () => {
    const u = await db.user();
    const x = await db.user();
    const id = await db.opp(u);
    await expect(db.rpc(x, "update_opportunity", id, db.oppData())).rejects.toThrow("not_found");
    await expect(db.rpc(x, "cancel_opportunity", id)).rejects.toThrow("not_found");
    await expect(db.as(x, "update public.opportunities set title = 'Invadido aqui' where id = $1", [id])).rejects.toThrow(denied);
    expect(await db.as(x, "update public.opportunity_private set full_address = 'Rua Falsa 1' where opportunity_id = $1 returning id", [id])).toHaveLength(0);
    await db.rpc(u, "update_opportunity", id, db.oppData({ title: "Título atualizado" }));
    expect((await db.rpc(u, "get_opportunity", id)).title).toBe("Título atualizado");
    expect(await db.rpc(u, "cancel_opportunity", id)).toBe("cancelled");
    expect(await db.rpc(null, "get_opportunity", id)).toBeNull();
  });

  it("filtra por raio com PostGIS", async () => {
    const u = await db.user();
    const near = db.area("setor-oeste");
    const far = db.area("jardim-guanabara");
    const a = await db.opp(u, { neighborhood_id: near.id, lat: near.lat, lng: near.lng });
    const b = await db.opp(u, { neighborhood_id: far.id, lat: far.lat, lng: far.lng, is_open_budget: true });
    const search = (r: number | null, open: boolean | null = null): Promise<Json[]> =>
      db.rpc(null, "search_opportunities", null, near.lat, near.lng, r, null, null, null, open, null, "distance", 200);
    const small = await search(3000);
    expect(small.map((o) => o.id)).toContain(a);
    expect(small.map((o) => o.id)).not.toContain(b);
    expect(small.every((o) => o.distance_m <= 3000)).toBe(true);
    const large = (await search(15000)).map((o) => o.id);
    expect(large.indexOf(a)).toBeLessThan(large.indexOf(b));
    expect((await search(15000, true)).map((o) => o.id)).not.toContain(a);
    await expect(db.rpc(null, "search_opportunities", null, null, null, 1000)).rejects.toThrow("invalid_radius");
  });
});

describe("propostas", () => {
  it("recebe propostas de vários profissionais", async () => {
    const u = await db.user();
    const o = await db.opp(u);
    const pros = await Promise.all([db.pro(), db.pro(), db.pro()]);
    await Promise.all(pros.map((p, i) => db.propose(p.id, o, 50000 - i * 1000)));
    const ctx = await db.rpc(u, "get_opportunity_context", o);
    expect(ctx.proposals.map((p: Json) => p.price_minor)).toEqual([48000, 49000, 50000]);
    expect((await db.rpc(null, "get_opportunity", o)).proposal_count).toBe(3);
    const mine = await db.rpc(pros[0].id, "get_opportunity_context", o);
    expect(mine.proposals).toHaveLength(0);
    expect(mine.my_proposal.is_mine).toBe(true);
    expect(await db.as(pros[0].id, "select id from public.proposals where opportunity_id = $1", [o])).toHaveLength(1);
  });

  it("impede proposta duplicada, inclusive simultânea", async () => {
    const u = await db.user();
    const o = await db.opp(u);
    const p = await db.pro();
    const results = await Promise.allSettled([1, 2, 3, 4].map(() => db.propose(p.id, o)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    await expect(db.propose(p.id, o)).rejects.toThrow("duplicate_proposal");
    await expect(db.sql(`insert into public.proposals (opportunity_id, professional_id, price_minor, currency_id, estimated_duration, available_date, description)
      select opportunity_id, professional_id, price_minor, currency_id, estimated_duration, available_date, description from public.proposals where opportunity_id = $1`, [o]))
      .rejects.toThrow(/proposals_one_per_professional/);
  });

  it("exige perfil profissional e proíbe proposta na própria oportunidade", async () => {
    const p = await db.pro();
    const o = await db.opp(p.id);
    await expect(db.propose(p.id, o)).rejects.toThrow("own_opportunity");
    await expect(db.propose(await db.user(), o)).rejects.toThrow("professional_required");
  });

  it("controla quem edita, retira, rejeita e aceita", async () => {
    const u = await db.user();
    const o = await db.opp(u);
    const a = await db.pro();
    const b = await db.pro();
    const id = await db.propose(a.id, o);
    await expect(db.rpc(b.id, "withdraw_proposal", id)).rejects.toThrow("not_found");
    await expect(db.rpc(b.id, "accept_proposal", id)).rejects.toThrow("not_found");
    await expect(db.rpc(a.id, "accept_proposal", id)).rejects.toThrow("not_found");
    await expect(db.rpc(b.id, "reject_proposal", id)).rejects.toThrow("not_found");
    await expect(db.as(a.id, "update public.proposals set status = 'accepted' where id = $1", [id])).rejects.toThrow(denied);

    expect(await db.propose(a.id, o, 45000, true)).toBe(id);
    await expect(db.rpc(u, "accept_proposal", id, null, 40000)).rejects.toThrow("proposal_changed");
    await db.rpc(a.id, "withdraw_proposal", id);
    expect((await db.rpc(u, "get_opportunity_context", o)).proposals).toHaveLength(0);
    expect(await db.propose(a.id, o)).toBe(id);
    await db.rpc(u, "reject_proposal", id);
    await expect(db.propose(a.id, o, 30000, true)).rejects.toThrow("duplicate_proposal");
  });
});

describe("aceite e contratações", () => {
  it("respeita o limite de profissionais", async () => {
    const u = await db.user();
    const o = await db.opp(u, { professionals_needed: 2 });
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) ids.push(await db.propose((await db.pro()).id, o));
    await db.rpc(u, "accept_proposal", ids[0]);
    expect((await db.rpc(u, "get_opportunity", o)).status).toBe("open");
    await db.rpc(u, "accept_proposal", ids[1]);
    expect((await db.rpc(u, "get_opportunity", o))).toMatchObject({ status: "filled", contracts_count: 2 });
    await expect(db.rpc(u, "accept_proposal", ids[2])).rejects.toThrow("capacity_reached");
    const [third] = await db.sql("select status from public.proposals where id = $1", [ids[2]]);
    expect(third.status).toBe("rejected");
  });

  it("o gatilho impede exceder vagas mesmo fora da RPC", async () => {
    const c = await db.contract();
    const extra = await db.pro();
    await db.sql("update public.opportunities set status = 'open' where id = $1", [c.opp]);
    const pid = await db.propose(extra.id, c.opp);
    await db.sql("update public.proposals set status = 'accepted' where id = $1", [pid]);
    await expect(db.sql(`insert into public.contracts (opportunity_id, proposal_id, client_id, professional_id, professional_user_id, agreed_price_minor, currency_id)
      select opportunity_id, id, $2, professional_id, $3, price_minor, currency_id from public.proposals where id = $1`, [pid, c.client, extra.id]))
      .rejects.toThrow("capacity_reached");
  });

  it("aceites concorrentes nunca excedem as vagas", async () => {
    for (const slots of [1, 3]) {
      const u = await db.user();
      const o = await db.opp(u, { professionals_needed: slots });
      const pros = await Promise.all(Array.from({ length: 8 }, () => db.pro()));
      const ids = await Promise.all(pros.map((p) => db.propose(p.id, o)));

      // Segura a linha para que todas as conexões disputem ao mesmo tempo.
      const gate = await db.pool.connect();
      await gate.query("begin");
      await gate.query("select 1 from public.opportunities where id = $1 for update", [o]);
      const race = Promise.allSettled(ids.map((id) => db.rpc(u, "accept_proposal", id)));
      await new Promise((r) => setTimeout(r, 300));
      await gate.query("commit");
      gate.release();

      const results = await race;
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(slots);
      for (const r of results) if (r.status === "rejected") expect(String(r.reason)).toContain("capacity_reached");
      expect(await db.sql("select id from public.contracts where opportunity_id = $1", [o])).toHaveLength(slots);
    }
  });

  it("aceitar a mesma proposta duas vezes ao mesmo tempo gera uma contratação", async () => {
    const u = await db.user();
    const o = await db.opp(u, { professionals_needed: 3 });
    const id = await db.propose((await db.pro()).id, o);
    const r = await Promise.allSettled([db.rpc(u, "accept_proposal", id), db.rpc(u, "accept_proposal", id)]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  });

  it("exige endereço antes de contratar", async () => {
    const u = await db.user();
    const o = await db.opp(u, { full_address: "" });
    const id = await db.propose((await db.pro()).id, o);
    await expect(db.rpc(u, "accept_proposal", id)).rejects.toThrow("address_required");
    expect(await db.rpc(u, "accept_proposal", id, "Rua Nova, 45")).toBeTruthy();
  });

  it("conclui o serviço seguindo as transições", async () => {
    const c = await db.contract();
    const x = await db.user();
    await expect(db.rpc(x, "update_contract_status", c.id, "cancelled")).rejects.toThrow("not_found");
    await expect(db.rpc(c.client, "update_contract_status", c.id, "completed")).rejects.toThrow("invalid_transition");
    await db.rpc(c.pro.id, "update_contract_status", c.id, "in_progress");
    expect((await db.rpc(c.client, "get_opportunity", c.opp)).status).toBe("in_progress");
    await expect(db.rpc(c.pro.id, "update_contract_status", c.id, "completed")).rejects.toThrow("forbidden");
    await db.rpc(c.client, "update_contract_status", c.id, "completed");
    await expect(db.rpc(c.client, "update_contract_status", c.id, "cancelled")).rejects.toThrow("invalid_transition");
    expect((await db.rpc(c.client, "get_opportunity", c.opp)).status).toBe("completed");
    expect((await db.rpc(null, "get_professional", c.pro.proId)).completed_jobs).toBe(1);
    const events = await db.as(c.pro.id, "select to_status from public.contract_events where contract_id = $1 order by created_at", [c.id]);
    expect(events.map((e) => e.to_status)).toEqual(["accepted", "in_progress", "completed"]);
  });

  it("cancelar devolve a vaga", async () => {
    const c = await db.contract();
    await db.rpc(c.pro.id, "update_contract_status", c.id, "cancelled");
    expect((await db.rpc(null, "get_opportunity", c.opp)).status).toBe("open");
    await db.rpc(c.client, "accept_proposal", await db.propose((await db.pro()).id, c.opp));
  });
});

describe("avaliações", () => {
  it("só aceita avaliação do contratante após a conclusão, uma vez", async () => {
    const c = await db.contract();
    await expect(db.rpc(c.client, "create_review", c.id, 5, "Ótimo")).rejects.toThrow("contract_not_completed");
    await expect(db.sql("insert into public.reviews (contract_id, reviewer_id, rating) values ($1, $2, 5)", [c.id, c.client]))
      .rejects.toThrow("contract_not_completed");
    await db.complete(c);
    await expect(db.rpc(c.pro.id, "create_review", c.id, 5, "")).rejects.toThrow("forbidden");
    await expect(db.rpc(await db.user(), "create_review", c.id, 5, "")).rejects.toThrow("not_found");
    await expect(db.rpc(c.client, "create_review", randomUUID(), 5, "")).rejects.toThrow("not_found");
    await expect(db.rpc(c.client, "create_review", c.id, 6, "")).rejects.toThrow("invalid_rating");
    await expect(db.as(c.client, "insert into public.reviews (contract_id, reviewer_id, rating) values ($1, $2, 5)", [c.id, c.client])).rejects.toThrow(denied);
    await db.rpc(c.client, "create_review", c.id, 4, "Muito bom");
    await expect(db.rpc(c.client, "create_review", c.id, 5, "")).rejects.toThrow("duplicate_review");
    const p = await db.rpc(null, "get_professional", c.pro.proId);
    expect(p).toMatchObject({ rating_avg: 4, review_count: 1 });
    expect(p.reviews[0]).toMatchObject({ reviewer_name: "Maria L.", comment: "Muito bom" });
  });

  it("terceiros não alteram avaliações", async () => {
    const c = await db.contract();
    await db.complete(c);
    const r = await db.rpc(c.client, "create_review", c.id, 2, "Ruim");
    expect(await db.as(c.pro.id, "update public.reviews set rating = 5 where id = $1 returning id", [r])).toHaveLength(0);
    await expect(db.as(c.pro.id, "delete from public.reviews where id = $1", [r])).rejects.toThrow(denied);
    expect(await db.as(c.client, "update public.reviews set rating = 3 where id = $1 returning id", [r])).toHaveLength(1);
    expect((await db.rpc(null, "get_professional", c.pro.proId)).rating_avg).toBe(3);
  });
});

describe("dados privados", () => {
  it("não expõe endereço, telefone, propostas ou contratações", async () => {
    const c = await db.contract();
    await db.as(c.client, "update public.profile_private set phone = '62988887777' where profile_id = $1", [c.client]);
    const open = await db.opp(c.client, { exact_lat: -16.7061, exact_lng: -49.2741 });
    const x = await db.user();

    for (const t of ["profile_private", "opportunity_private", "proposals", "contracts", "contract_events", "reports", "audit_logs"]) {
      await expect(db.as(null, `select * from public.${t}`), t).rejects.toThrow(denied);
    }
    await expect(db.as(null, "select client_id from public.opportunities")).rejects.toThrow(denied);
    await expect(db.as(null, "select reviewer_id from public.reviews")).rejects.toThrow(denied);
    expect(await db.as(null, "select id from public.profiles where id = $1", [c.client])).toHaveLength(0);

    expect(await db.as(x, "select * from public.opportunity_private")).toHaveLength(0);
    expect(await db.as(x, "select * from public.contracts")).toHaveLength(0);
    expect(await db.as(x, "select * from public.contract_events")).toHaveLength(0);
    expect((await db.as(x, "select profile_id from public.profile_private")).map((r) => r.profile_id)).toEqual([x]);
    expect(await db.rpc(x, "get_opportunity_context", c.opp)).toBeNull();
    expect((await db.rpc(x, "get_opportunity_context", open)).full_address).toBeNull();

    const pub = JSON.stringify([await db.rpc(null, "get_opportunity", open), await db.rpc(null, "search_opportunities")]);
    expect(pub).not.toContain("Secreta");
    expect(pub).not.toContain("62988887777");
    expect(pub).not.toContain(c.client);
    expect(pub).not.toContain("-16.7061");
  });

  it("libera endereço e contato só durante a contratação ativa", async () => {
    const u = await db.user();
    await db.as(u, "update public.profile_private set phone = '62988887777' where profile_id = $1", [u]);
    const o = await db.opp(u);
    const p = await db.pro();
    const id = await db.propose(p.id, o);
    expect((await db.rpc(p.id, "get_opportunity_context", o)).full_address).toBeNull();
    const k = await db.rpc(u, "accept_proposal", id);
    const ctx = await db.rpc(p.id, "get_opportunity_context", o);
    expect(ctx.full_address).toBe("Rua Secreta, 123");
    expect(ctx.contracts[0].counterpart_phone).toBe("62988887777");
    expect(await db.as(p.id, "select * from public.opportunity_private")).toHaveLength(1);
    await db.complete({ client: u, id: k });
    const after = await db.rpc(p.id, "get_opportunity_context", o);
    expect(after.full_address).toBeNull();
    expect(after.contracts[0].counterpart_phone).toBeNull();
  });
});

describe("denúncias e moderação", () => {
  it("registra denúncia e permite moderação pelo admin", async () => {
    const u = await db.user();
    const r = await db.user();
    const o = await db.opp(u);
    const id = await db.rpc(r, "create_report", "opportunity", o, "spam", "Repetido");
    await expect(db.rpc(r, "create_report", "opportunity", o, "spam")).rejects.toThrow("duplicate_report");
    await expect(db.rpc(u, "create_report", "opportunity", o, "spam")).rejects.toThrow("invalid_target");
    expect(await db.as(u, "select * from public.reports")).toHaveLength(0);
    const admin = await db.user("Admin");
    await db.sql("insert into public.admin_users (profile_id) values ($1)", [admin]);
    expect((await db.rpc(admin, "admin_overview")).reports.some((x: Json) => x.id === id)).toBe(true);
    await db.rpc(admin, "admin_resolve_report", id, "hide", "Spam");
    expect(await db.rpc(null, "get_opportunity", o)).toBeNull();
  });
});

describe("armazenamento", () => {
  it("restringe escrita à pasta do usuário e protege documentos", async () => {
    const a = await db.pro();
    const b = await db.pro();
    const ins = "insert into storage.objects (bucket_id, name) values ($1, $2)";
    await expect(db.as(a.id, ins, ["avatars", `${b.id}/${randomUUID()}.jpg`])).rejects.toThrow(/row-level security/);
    await expect(db.as(a.id, ins, ["avatars", `${a.id}/${randomUUID()}.svg`])).rejects.toThrow(/row-level security/);
    const doc = `${a.id}/${randomUUID()}.pdf`;
    await db.as(a.id, ins, ["identity-documents", doc]);
    const sel = "select name from storage.objects where name = $1";
    expect(await db.as(a.id, sel, [doc])).toHaveLength(1);
    expect(await db.as(b.id, sel, [doc])).toHaveLength(0);
    expect(await db.as(null, sel, [doc])).toHaveLength(0);
    const [bucket] = await db.sql("select public from storage.buckets where id = 'identity-documents'");
    expect(bucket.public).toBe(false);
  });
});
