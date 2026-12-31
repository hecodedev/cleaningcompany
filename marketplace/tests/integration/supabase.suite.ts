import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApi, type Api, type Catalog } from "@/data/supabase/api";
import { createAuth } from "@/data/supabase/auth";
import type { OpportunityPayload } from "@/domain/backend";
import { addDays, todayIso } from "@/domain/format";

const url = process.env.TEST_SUPABASE_URL!;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const make = () => createClient(url, process.env.TEST_SUPABASE_PUBLISHABLE_KEY!, opts);
const admin = createClient(url, process.env.TEST_SUPABASE_SECRET_KEY!, opts);
const image = new Uint8Array(readFileSync(path.resolve(__dirname, "../../public/demo/pia.webp")));
const created: string[] = [];
const today = todayIso();
let catalog: Catalog;

interface Actor { id: string; email: string; client: SupabaseClient; api: Api }

async function actor(name: string): Promise<Actor> {
  const email = `t-${randomUUID()}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: "senha-teste-1", email_confirm: true, user_metadata: { display_name: name } });
  if (error) throw error;
  created.push(data.user.id);
  const client = make();
  await createAuth(client.auth, "http://localhost:3001").signIn({ email, password: "senha-teste-1" });
  return { id: data.user.id, email, client, api: createApi(client) };
}

async function professional(name: string) {
  const a = await actor(name);
  const proId = await a.api.saveProfessional(catalog.city.id, {
    headline: "Encanador residencial", bio: "Atendo vazamentos e instalações hidráulicas.", experienceYears: 5,
    availability: "disponivel", days: [1, 2, 3], hours: "8h às 17h", published: true,
    categoryIds: [catalog.categories[0].id], wholeCity: true, neighborhoodIds: [],
    prices: [{ label: "Visita", amount: 12000, model: "servico" }],
  });
  return { ...a, proId };
}

const payload = (patch: Partial<OpportunityPayload> = {}): OpportunityPayload => ({
  categoryId: catalog.categories[0].id, neighborhoodId: catalog.defaultNeighborhood.id, title: "Conserto de vazamento",
  description: "Vazamento embaixo da pia da cozinha há dois dias.", approx: catalog.defaultNeighborhood.center,
  fullAddress: "Rua Privada, 77", startDate: addDays(today, 3), duration: "1 dia", professionalsNeeded: 1,
  budget: { type: "faixa", min: 10000, max: 30000 }, photoPaths: [], ...patch,
});
const proposal = (opportunityId: string, price = 20000) => ({
  opportunityId, price, duration: "1 dia", availableDate: addDays(today, 4), description: "Inclui peças e mão de obra completa.", message: "",
});

beforeAll(async () => { catalog = await createApi(make()).getCatalog(); });

afterAll(async () => {
  if (!created.length) return;
  const list = `(${created.join(",")})`;
  const del = (t: string) => admin.from(t).delete();
  await del("reviews").or(`reviewer_id.in.${list},reviewee_id.in.${list}`);
  await del("contracts").or(`client_id.in.${list},professional_user_id.in.${list}`);
  const { data: opps } = await admin.from("opportunities").select("id").in("client_id", created);
  if (opps?.length) await del("proposals").in("opportunity_id", opps.map((o) => o.id));
  await del("opportunities").in("client_id", created);
  await del("professional_profiles").in("user_id", created);
  for (const b of ["avatars", "portfolio", "opportunity-photos", "identity-documents"]) {
    for (const u of created) {
      const { data } = await admin.storage.from(b).list(u);
      if (data?.length) await admin.storage.from(b).remove(data.map((f) => `${u}/${f.name}`));
    }
  }
  for (const u of created) await admin.auth.admin.deleteUser(u);
});

describe("autenticação real", () => {
  it("cadastra, entra, mantém e encerra a sessão", async () => {
    const email = `c-${randomUUID()}@example.com`;
    const client = make();
    const auth = createAuth(client.auth, "http://localhost:3001");
    const { needsConfirmation } = await auth.signUp({ name: "Joana Teste", email, password: "senha-teste-1" });
    const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
    const user = data.users.find((u) => u.email === email)!;
    created.push(user.id);
    if (needsConfirmation) await admin.auth.admin.updateUserById(user.id, { email_confirm: true });
    await auth.signOut();
    expect(await auth.currentUser()).toBeNull();
    await expect(auth.signIn({ email, password: "errada-123" })).rejects.toThrow("E-mail ou senha incorretos.");
    expect(await auth.signIn({ email, password: "senha-teste-1" })).toBe(user.id);
    expect((await auth.currentUser())?.id).toBe(user.id);
    expect(await createApi(client).getViewer(email)).toMatchObject({ name: "Joana Teste", isAdmin: false });
  });

  it("recupera a senha pelo link", async () => {
    const a = await actor("Recuperação Teste");
    const client = make();
    const auth = createAuth(client.auth, "http://localhost:3001");
    await auth.requestReset({ email: a.email });
    const mail = process.env.TEST_MAIL_URL;
    let token: string;
    if (mail) {
      const found = await (await fetch(`${mail}/api/v1/search?query=${encodeURIComponent(`to:${a.email}`)}`)).json();
      const msg = await (await fetch(`${mail}/api/v1/message/${found.messages[0].ID}`)).json();
      token = /token_hash=([^&"]+)/.exec(msg.HTML)![1];
    } else {
      token = (await admin.auth.admin.generateLink({ type: "recovery", email: a.email })).data.properties!.hashed_token;
    }
    expect(await auth.confirm(new URLSearchParams({ token_hash: token, type: "recovery" }))).toBe("/redefinir-senha");
    await auth.updatePassword({ password: "nova-senha-2", confirm: "nova-senha-2" });
    expect(await createAuth(make().auth, "").signIn({ email: a.email, password: "nova-senha-2" })).toBe(a.id);
  });
});

describe("fluxo completo pela API", () => {
  it("publica com foto, busca por raio, contrata, conclui e avalia", async () => {
    const client = await actor("Cliente Integração");
    const p1 = await professional("Profissional Um");
    const p2 = await professional("Profissional Dois");
    const anon = createApi(make());

    await client.api.updateAccount(client.id, { name: "Cliente Integração", phone: "62999990000", preferredNeighborhoodId: catalog.defaultNeighborhood.id });
    const photo = await client.api.upload(client.id, "opportunity-photos", image);
    expect((await fetch(photo.url!)).status).toBe(200);
    const id = await client.api.createOpportunity(payload({ photoPaths: [photo.path] }));

    const near = await anon.searchOpportunities({ origin: catalog.defaultNeighborhood.center, radiusKm: 2 });
    const found = near.find((o) => o.id === id)!;
    expect(found.photos).toHaveLength(1);
    expect(JSON.stringify(found)).not.toContain("Privada");
    expect((await anon.searchProfessionals({ query: "encanador" })).some((p) => p.id === p1.proId)).toBe(true);

    const a = await p1.api.submitProposal(proposal(id));
    await p2.api.submitProposal(proposal(id, 25000));
    await expect(p1.api.submitProposal(proposal(id))).rejects.toMatchObject({ code: "duplicate_proposal" });
    expect((await p2.api.getOpportunityContext(id))!.fullAddress).toBeNull();

    const contract = await client.api.acceptProposal(a, { expectedPrice: 20000 });
    const ctx = (await p1.api.getOpportunityContext(id))!;
    expect(ctx.fullAddress).toBe("Rua Privada, 77");
    expect(ctx.contracts[0].counterpartPhone).toBe("62999990000");
    expect(await anon.getOpportunity(id)).toBeNull();

    await p1.api.updateContractStatus(contract, "in_progress");
    await client.api.updateContractStatus(contract, "completed");
    await client.api.createReview(contract, { rating: 5, comment: "Excelente" });
    const review = (await client.api.getMyActivity()).contracts[0].review!;
    await client.api.updateReview(review.id, { rating: 4, comment: "Muito bom" });
    await expect(p1.api.updateReview(review.id, { rating: 5, comment: "" })).rejects.toMatchObject({ code: "forbidden" });
    expect(await anon.getProfessional(p1.proId)).toMatchObject({ rating: 4, reviewCount: 1, completedJobs: 1 });
  });

  it("aceites simultâneos pela API respeitam as vagas", async () => {
    const client = await actor("Cliente Concorrência");
    const id = await client.api.createOpportunity(payload({ professionalsNeeded: 2 }));
    const pros = await Promise.all([1, 2, 3, 4, 5].map((i) => professional(`Concorrente ${i}`)));
    const ids = await Promise.all(pros.map((p) => p.api.submitProposal(proposal(id))));
    const results = await Promise.allSettled(ids.map((x) => client.api.acceptProposal(x)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(2);
  });

  it("bloqueia acesso direto indevido pela API", async () => {
    const a = await actor("Intruso Teste");
    const b = await actor("Vítima Teste");
    await b.api.createOpportunity(payload());
    expect((await make().from("opportunity_private").select("*")).error).toBeTruthy();
    expect((await make().rpc("get_my_activity")).error).toBeTruthy();
    expect((await a.client.from("opportunity_private").select("*")).data).toEqual([]);
    expect((await a.client.from("admin_users").insert({ profile_id: a.id })).error).toBeTruthy();
    expect((await a.client.from("profiles").update({ status: "suspended" }).eq("id", a.id)).error).toBeTruthy();
    await expect(a.api.updateAccount(b.id, { name: "Invadido", phone: "", preferredNeighborhoodId: "" })).rejects.toMatchObject({ code: "forbidden" });
    await expect(a.api.adminOverview()).rejects.toMatchObject({ code: "forbidden" });
  });
});

describe("armazenamento real", () => {
  it("aplica limites do bucket mesmo sem passar pelo site", async () => {
    const a = await actor("Upload Teste");
    const store = a.client.storage.from("avatars");
    expect((await store.upload(`${a.id}/${randomUUID()}.jpg`, new Uint8Array(3 * 1024 * 1024), { contentType: "image/jpeg" })).error).toBeTruthy();
    expect((await store.upload(`${a.id}/${randomUUID()}.jpg`, image, { contentType: "text/html" })).error).toBeTruthy();
    expect((await store.upload(`${randomUUID()}/${randomUUID()}.webp`, image, { contentType: "image/webp" })).error).toBeTruthy();
    const up = await a.api.upload(a.id, "avatars", image);
    await a.api.setAvatar(a.id, up.path);
    expect((await make().storage.from("avatars").list(a.id)).data ?? []).toHaveLength(0);
    await a.api.setAvatar(a.id, null);
    expect((await admin.storage.from("avatars").list(a.id)).data).toHaveLength(0);
  });

  it("mantém documentos de identidade privados", async () => {
    const p = await professional("Documento Teste");
    const other = await actor("Outro Teste");
    const doc = await p.api.upload(p.id, "identity-documents", new TextEncoder().encode("%PDF-1.4 documento de teste"));
    expect(doc.url).toBeNull();
    await p.api.requestVerification(doc.path);
    const publicUrl = p.client.storage.from("identity-documents").getPublicUrl(doc.path).data.publicUrl;
    expect((await fetch(publicUrl)).ok).toBe(false);
    expect((await other.client.storage.from("identity-documents").download(doc.path)).error).toBeTruthy();
    expect((await make().storage.from("identity-documents").download(doc.path)).error).toBeTruthy();
    expect((await p.client.storage.from("identity-documents").download(doc.path)).error).toBeNull();

    const boss = await actor("Admin Teste");
    await admin.from("admin_users").insert({ profile_id: boss.id });
    const v = (await boss.api.adminOverview()).verifications.find((x) => x.professionalId === p.proId)!;
    expect((await fetch(v.documentUrl!)).ok).toBe(true);
    await boss.api.adminReviewVerification(v.id, true);
    expect((await p.api.getProfessional(p.proId))!.verification).toBe("verificado");
    await admin.from("audit_logs").delete().eq("actor_id", boss.id);
  });
});
