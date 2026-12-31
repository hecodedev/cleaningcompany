import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { resolveConfig } from "@/config/mode";
import type { CatalogRepository } from "@/data/contracts";
import { createMockCatalogRepository } from "@/data/mock/catalog-repository";
import { selectCatalog } from "@/data/select";
import { createAuth } from "@/data/supabase/auth";
import {
  accountSchema, check, isPrivatePath, opportunitySchema, reviewSchema, safeNext, signUpSchema, validateProfessional,
  type ProfessionalForm,
} from "@/domain/backend";
import { errorMessages, fromDbError } from "@/domain/errors";
import { checkFile, prepareFile, sniffType } from "@/domain/files";

const root = path.resolve(__dirname, "..");
const ID = "3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b";
const creds = { SUPABASE_URL: "https://exemplo.supabase.co", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_teste" };

describe("modo de operação", () => {
  it("escolhe demonstração ou real de forma explícita", () => {
    expect(resolveConfig({})).toEqual({ mode: "demo", reason: "unconfigured" });
    expect(resolveConfig(creds).mode).toBe("live");
    expect(resolveConfig({ ...creds, APP_MODE: "demo" })).toEqual({ mode: "demo", reason: "explicit" });
  });

  it("não cai na demonstração com configuração incompleta", () => {
    expect(resolveConfig({ APP_MODE: "live" }).mode).toBe("invalid");
    expect(resolveConfig({ SUPABASE_URL: creds.SUPABASE_URL }).mode).toBe("invalid");
    expect(resolveConfig({ ...creds, APP_MODE: "prod" }).mode).toBe("invalid");
    expect(resolveConfig({ ...creds, SUPABASE_URL: "http://exemplo.com" }).mode).toBe("invalid");
  });

  it("recusa chaves secretas", () => {
    const jwt = `x.${btoa(JSON.stringify({ role: "service_role" }))}.y`;
    for (const key of ["sb_secret_abc", jwt]) {
      expect(resolveConfig({ ...creds, SUPABASE_PUBLISHABLE_KEY: key }).mode).toBe("invalid");
    }
  });

  it("não mistura dados fictícios quando o backend real falha", async () => {
    const demo = createMockCatalogRepository();
    const broken = { listOpportunities: async () => { throw new Error("fora do ar"); } } as unknown as CatalogRepository;
    await expect(selectCatalog(async () => resolveConfig(creds), demo, async () => broken).listOpportunities()).rejects.toThrow("fora do ar");
    const live = vi.fn();
    expect((await selectCatalog(async () => resolveConfig({}), demo, live).listOpportunities()).length).toBeGreaterThan(0);
    expect(live).not.toHaveBeenCalled();
  });
});

function fakeAuth(overrides: Record<string, unknown> = {}) {
  const ok = (data: unknown = {}) => vi.fn(async () => ({ data, error: null }));
  const client = {
    signUp: ok({ session: null }), signInWithPassword: ok({ user: { id: ID } }), signOut: ok(),
    resetPasswordForEmail: ok(), updateUser: ok(), getUser: ok({ user: { id: ID, email: "a@b.co" } }),
    verifyOtp: ok(), exchangeCodeForSession: ok(), ...overrides,
  };
  return { client, auth: createAuth(client as never, "https://site.test") };
}
const failing = (code: string, status = 400) => vi.fn(async () => ({ data: { user: null, session: null }, error: { code, status } }));

describe("autenticação", () => {
  const user = { name: "Maria Souza", email: " Maria@Exemplo.com ", password: "senha-forte" };

  it("valida o cadastro", () => {
    expect(check(signUpSchema, user)).toEqual({ ok: true, data: { ...user, email: "maria@exemplo.com" } });
    const r = check(signUpSchema, { name: "", email: "x", password: "123" });
    expect(!r.ok && Object.keys(r.errors).sort()).toEqual(["email", "name", "password"]);
  });

  it("cadastra enviando apenas o nome nos metadados", async () => {
    const { client, auth } = fakeAuth();
    expect(await auth.signUp({ ...user, is_admin: true }, "/publicar")).toEqual({ needsConfirmation: true });
    expect(client.signUp).toHaveBeenCalledWith({
      email: "maria@exemplo.com", password: "senha-forte",
      options: { data: { display_name: "Maria Souza" }, emailRedirectTo: "https://site.test/auth/confirm?next=%2Fpublicar" },
    });
  });

  it("faz login e traduz erros", async () => {
    expect(await fakeAuth().auth.signIn(user)).toBe(ID);
    await expect(fakeAuth({ signInWithPassword: failing("invalid_credentials") }).auth.signIn(user)).rejects.toThrow("E-mail ou senha incorretos.");
    await expect(fakeAuth({ signInWithPassword: failing("x", 429) }).auth.signIn(user)).rejects.toThrow(/Muitas tentativas/);
  });

  it("não chama o serviço com dados inválidos", async () => {
    const { client, auth } = fakeAuth();
    await expect(auth.signIn({ email: "x", password: "" })).rejects.toThrow();
    expect(client.signInWithPassword).not.toHaveBeenCalled();
  });

  it("recupera e redefine a senha", async () => {
    const { client, auth } = fakeAuth();
    await auth.requestReset({ email: "a@b.co" });
    expect(client.resetPasswordForEmail).toHaveBeenCalledWith("a@b.co", { redirectTo: "https://site.test/auth/confirm?next=%2Fredefinir-senha" });
    await expect(auth.updatePassword({ password: "nova-senha", confirm: "outra" })).rejects.toThrow("As senhas não conferem.");
    await auth.updatePassword({ password: "nova-senha", confirm: "nova-senha" });
    expect(client.updateUser).toHaveBeenCalledWith({ password: "nova-senha" });
  });

  it("valida o usuário e encerra a sessão", async () => {
    const { client, auth } = fakeAuth();
    expect(await auth.currentUser()).toEqual({ id: ID, email: "a@b.co" });
    await auth.signOut();
    expect(client.signOut).toHaveBeenCalled();
    const anon = fakeAuth({ getUser: failing("bad_jwt", 403) }).auth;
    expect(await anon.currentUser()).toBeNull();
    await expect(anon.updatePassword({ password: "nova-senha", confirm: "nova-senha" })).rejects.toThrow(/sessão/);
  });

  it("trata links de confirmação", async () => {
    const { auth } = fakeAuth();
    const q = (s: string) => new URLSearchParams(s);
    expect(await auth.confirm(q("token_hash=t&type=recovery&next=/"))).toBe("/redefinir-senha");
    expect(await auth.confirm(q("code=c&next=//mal.com"))).toBe("/conta");
    expect(await auth.confirm(q("token_hash=t&type=outro"))).toBe("/entrar?erro=link");
    expect(await fakeAuth({ verifyOtp: failing("otp_expired") }).auth.confirm(q("token_hash=t&type=email"))).toBe("/entrar?erro=link");
  });

  it("protege rotas e redirecionamentos", () => {
    for (const p of ["/conta", "/conta/profissional", "/publicar", "/admin", `/oportunidades/${ID}/editar`]) expect(isPrivatePath(p)).toBe(true);
    for (const p of ["/", "/oportunidades", "/contato", `/oportunidades/${ID}`]) expect(isPrivatePath(p)).toBe(false);
    expect(safeNext("/publicar?categoria=1")).toBe("/publicar?categoria=1");
    for (const bad of ["https://mal.com", "//mal.com", "/\\mal.com", "/\t/mal.com", undefined]) expect(safeNext(bad)).toBe("/conta");
  });
});

describe("validação no servidor", () => {
  const opp = {
    categoryId: ID, neighborhoodId: ID, title: "Pintura da sala", description: "Preciso pintar as paredes da sala de estar.",
    approx: { lat: -16.7, lng: -49.2 }, fullAddress: "", startDate: "2027-01-05", duration: "1 dia",
    professionalsNeeded: 2, budget: { type: "faixa", min: 100, max: 200 }, photoPaths: [],
  };
  const valid = (patch: object) => opportunitySchema("2026-12-30").safeParse({ ...opp, ...patch }).success;

  it("valida oportunidades", () => {
    expect(valid({})).toBe(true);
    expect(valid({ budget: { type: "orcamento" } })).toBe(true);
    expect(valid({ budget: { type: "faixa", min: 300, max: 200 } })).toBe(false);
    expect(valid({ categoryId: "pintores" })).toBe(false);
    expect(valid({ professionalsNeeded: 0 })).toBe(false);
    expect(valid({ photoPaths: ["../segredo.jpg"] })).toBe(false);
    expect(valid({ startDate: "2026-01-01" })).toBe(false);
  });

  it("valida conta e avaliação", () => {
    expect(accountSchema.parse({ name: "Ana", phone: "(62) 99999-0000", preferredNeighborhoodId: "" }).phone).toBe("62999990000");
    expect(accountSchema.safeParse({ name: "Ana", phone: "12", preferredNeighborhoodId: "" }).success).toBe(false);
    expect(reviewSchema.safeParse({ rating: 0, comment: "" }).success).toBe(false);
    expect(reviewSchema.safeParse({ rating: 5, comment: "" }).success).toBe(true);
  });

  it("valida o perfil profissional", () => {
    const form: ProfessionalForm = {
      headline: "Pintor residencial", bio: "Trabalho com pintura residencial há dez anos.", experienceYears: "10",
      availability: "disponivel", days: [1, 2], hours: "", published: true, categoryIds: [ID], wholeCity: true,
      neighborhoodIds: [], prices: [{ label: "Diária", amount: "250", model: "diaria" }],
    };
    const r = validateProfessional(form);
    expect(r.ok && r.data.prices[0].amount).toBe(25000);
    const bad = validateProfessional({ ...form, wholeCity: false, experienceYears: "", prices: [{ label: "Diária", amount: "", model: "diaria" }] });
    expect(!bad.ok && Object.keys(bad.errors).sort()).toEqual(["experienceYears", "neighborhoodIds", "prices"]);
  });
});

describe("arquivos", () => {
  const bytes = (...parts: (number[] | string)[]) =>
    Uint8Array.from(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));
  const text = (b: Uint8Array) => String.fromCharCode(...b);
  const seg = (m: number, body: string) => bytes([0xff, m, 0, body.length + 2], body);
  const jpeg = Uint8Array.from([0xff, 0xd8, ...seg(0xe0, "JFIF"), ...seg(0xe1, "Exif-GPS"), ...seg(0xda, "xx"), 1, 2, 3, 0xff, 0xd9]);

  it("identifica o tipo real e aplica limites", () => {
    expect(sniffType(jpeg)).toBe("image/jpeg");
    expect(prepareFile("avatars", bytes("<svg onload=alert(1)>")).ok).toBe(false);
    expect(checkFile("avatars", "image/png", 3 * 1024 * 1024)).toMatch(/2 MB/);
    const pdf = bytes("%PDF-1.7 conteudo");
    expect(prepareFile("portfolio", pdf).ok).toBe(false);
    expect(prepareFile("identity-documents", pdf).ok).toBe(true);
  });

  it("remove metadados de imagens públicas", () => {
    const r = prepareFile("opportunity-photos", jpeg);
    expect(r.ok && text(r.bytes)).toContain("JFIF");
    expect(r.ok && text(r.bytes)).not.toContain("GPS");

    const chunk = (t: string, d: string) => [...bytes([0, 0, 0, d.length], t, d), 0, 0, 0, 0];
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...chunk("eXIf", "GPS!"), ...chunk("IEND", "")]);
    const p = prepareFile("portfolio", png);
    expect(p.ok && text(p.bytes)).not.toContain("GPS");

    const webp = new Uint8Array(readFileSync(path.join(root, "public/demo/pia.webp")));
    expect(prepareFile("portfolio", webp).ok).toBe(true);
    expect(prepareFile("portfolio", jpeg.subarray(0, 14)).ok).toBe(false);
  });
});

describe("contrato com o banco", () => {
  const dir = path.join(root, "supabase/migrations");
  const files = readdirSync(dir).sort();
  const sql = files.map((f) => readFileSync(path.join(dir, f), "utf8")).join("\n");

  it("migrations têm versão única e ordenada", () => {
    expect(files.every((f) => /^\d{14}_[a-z_]+\.sql$/.test(f))).toBe(true);
    expect(new Set(files.map((f) => f.slice(0, 14))).size).toBe(files.length);
  });

  it("todo código de erro do banco tem tradução", () => {
    const codes = [...sql.matchAll(/private\.fail\('([a-z_]+)'\)/g)].map((m) => m[1]);
    expect(codes.length).toBeGreaterThan(20);
    expect(codes.filter((c) => !(c in errorMessages))).toEqual([]);
    expect(fromDbError({ code: "XX000", message: "detalhe interno" }).message).not.toContain("interno");
  });

  it("toda RPC usada pelo site existe nas migrations", () => {
    const api = readFileSync(path.join(root, "src/data/supabase/api.ts"), "utf8");
    const used = [...api.matchAll(/rpc(?:<[^(]*>)?\("([a-z_]+)"/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(20);
    expect(used.filter((fn) => !sql.includes(`function public.${fn}(`))).toEqual([]);
  });

  it("o código do site não usa chave de serviço", () => {
    const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true })
      .flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
    for (const f of walk(path.join(root, "src"))) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/SUPABASE_(SERVICE_ROLE|SECRET)/);
    }
  });
});
