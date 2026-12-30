import { z } from "zod";
import { parseMoney } from "./format";
import type {
  AvailabilityStatus, BillingModel, Cents, Coordinates, IsoDate, Opportunity, Proposal, VerificationStatus,
} from "./types";
import { collect, CONTACT_PATTERN, futureDate, MAX_PHOTOS, MAX_PRICE, moneyError, publicText, type FieldErrors, type ValidationResult } from "./validation";

/** Tipos e validações usados somente no modo real. */

export interface City {
  id: string;
  name: string;
  state: string;
  country: string;
  currency: string;
  locale: string;
  timeZone: string;
  center: Coordinates;
}

export interface Viewer {
  id: string;
  email: string;
  name: string;
  avatar: string | null;
  phone: string;
  preferredNeighborhoodId: string | null;
  professionalId: string | null;
  isAdmin: boolean;
  suspended: boolean;
}

export type ContractStatus = "accepted" | "in_progress" | "completed" | "cancelled";

export const contractLabels: Record<ContractStatus, string> = {
  accepted: "Contratado",
  in_progress: "Em andamento",
  completed: "Concluído",
  cancelled: "Cancelado",
};

export interface Contract {
  id: string;
  opportunityId: string;
  opportunityTitle: string;
  professionalId: string;
  role: "client" | "professional";
  counterpartName: string;
  counterpartPhoto: string | null;
  counterpartPhone: string | null;
  fullAddress: string | null;
  price: Cents;
  currency: string;
  status: ContractStatus;
  createdAt: IsoDate;
  review: { id: string; rating: number; comment: string } | null;
}

export interface OpportunityContext {
  fullAddress: string | null;
  canEdit: boolean;
  proposals: Proposal[];
  myProposal: Proposal | null;
  contracts: Contract[];
}

export interface MyActivity {
  opportunities: Opportunity[];
  proposals: Proposal[];
  contracts: Contract[];
}

export interface MyProfessional {
  id: string;
  headline: string;
  bio: string;
  experienceYears: number;
  availability: AvailabilityStatus;
  days: number[];
  hours: string;
  published: boolean;
  categoryIds: string[];
  wholeCity: boolean;
  neighborhoodIds: string[];
  prices: { label: string; amount: Cents; model: BillingModel }[];
  portfolio: { id: string; url: string }[];
  verification: VerificationStatus;
  verificationRejected: boolean;
}

export type Result<T = null> = { ok: true; data: T } | { ok: false; error: string; code?: string };

/* ---------- Autenticação ---------- */

const email = z.string().trim().toLowerCase().min(1, "Informe seu e-mail.").max(254).pipe(z.email("Informe um e-mail válido."));
const newPassword = z.string().min(8, "A senha precisa ter pelo menos 8 caracteres.").max(72, "Use no máximo 72 caracteres.");
const displayName = publicText(2, 80, "seu nome");

export const signUpSchema = z.object({ name: displayName, email, password: newPassword });
export const signInSchema = z.object({ email, password: z.string().min(1, "Informe sua senha.").max(200) });
export const recoverSchema = z.object({ email });
export const resetSchema = z
  .object({ password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "As senhas não conferem." });

export function check<T>(schema: z.ZodType<T>, input: unknown): ValidationResult<T, T> {
  const r = schema.safeParse(input);
  return r.success ? { ok: true, data: r.data } : { ok: false, errors: collect<T>(r.error) };
}

/** Aceita apenas caminhos internos, evitando redirecionamento para outro site. */
export function safeNext(value: unknown, fallback = "/conta"): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return fallback;
  if (/[\\\u0000-\u001f]/.test(value) || value.length > 500) return fallback;
  try {
    const url = new URL(value, "http://local");
    return url.origin === "http://local" ? url.pathname + url.search : fallback;
  } catch {
    return fallback;
  }
}

export const PRIVATE_PATHS = ["/conta", "/publicar", "/admin", "/redefinir-senha"];
export const isPrivatePath = (path: string) =>
  PRIVATE_PATHS.some((p) => path === p || path.startsWith(`${p}/`)) || /^\/oportunidades\/[^/]+\/editar/.test(path);

/* ---------- Esquemas aplicados no servidor ---------- */

export const uuid = z.uuid("Identificador inválido.");
const money = z.number().int().min(1, "O valor precisa ser maior que zero.").max(MAX_PRICE, "Valor acima do permitido.");
const storagePath = z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/, "Arquivo inválido.");
export const filePathSchema = storagePath;
const duration = z.string().trim().min(1).max(40);
const noContact = (max: number) =>
  z.string().trim().max(max, `Use no máximo ${max} caracteres.`)
    .refine((v) => !CONTACT_PATTERN.test(v), "Não inclua telefone ou e-mail no texto.");
export const addressSchema = z.string().trim().min(5, "Informe o endereço completo.").max(160, "Use no máximo 160 caracteres.");

export const opportunitySchema = (today: IsoDate) =>
  z.object({
    categoryId: uuid,
    neighborhoodId: uuid,
    title: publicText(8, 80, "o título do serviço"),
    description: publicText(30, 1000, "a descrição do serviço"),
    approx: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
    fullAddress: z.union([z.literal(""), addressSchema]),
    startDate: futureDate(today, "Informe a data desejada para início."),
    duration,
    professionalsNeeded: z.number().int().min(1).max(10),
    budget: z.discriminatedUnion("type", [
      z.object({ type: z.literal("orcamento") }),
      z.object({ type: z.literal("faixa"), min: money, max: money })
        .refine((b) => b.max >= b.min, "O valor máximo deve ser maior ou igual ao mínimo."),
    ]),
    photoPaths: z.array(storagePath).max(MAX_PHOTOS, `Envie até ${MAX_PHOTOS} fotos.`),
  });
export type OpportunityPayload = z.infer<ReturnType<typeof opportunitySchema>>;

export const proposalSchema = (today: IsoDate) =>
  z.object({
    opportunityId: uuid,
    price: money,
    duration,
    availableDate: futureDate(today, "Informe a data em que pode começar."),
    description: publicText(20, 800, "o que está incluído na proposta"),
    message: noContact(400),
  });

export const accountSchema = z.object({
  name: displayName,
  phone: z.string().trim().max(25)
    .transform((v) => v.replace(/[\s().-]/g, ""))
    .refine((v) => v === "" || /^\+?\d{8,15}$/.test(v), "Informe um telefone válido com DDD."),
  preferredNeighborhoodId: z.union([z.literal(""), uuid]),
});

export const reviewSchema = z.object({
  rating: z.number().int().min(1, "Escolha de 1 a 5 estrelas.").max(5),
  comment: noContact(600),
});

export const reportReasons = {
  fraud: "Golpe ou fraude",
  inappropriate: "Conteúdo impróprio",
  spam: "Spam ou anúncio repetido",
  unsafe: "Comportamento inseguro",
  other: "Outro motivo",
} as const;
export type ReportReason = keyof typeof reportReasons;
export const reportTargets = ["professional", "opportunity", "proposal", "review"] as const;
export type ReportTarget = (typeof reportTargets)[number];
export const reportSchema = z.object({
  target: z.enum(reportTargets),
  targetId: uuid,
  reason: z.enum(Object.keys(reportReasons) as [ReportReason, ...ReportReason[]], "Escolha um motivo."),
  details: z.string().trim().max(600, "Use no máximo 600 caracteres."),
});

export const contractStatusSchema = z.enum(["in_progress", "completed", "cancelled"]);

/* ---------- Perfil profissional ---------- */

export const weekDays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
export const MAX_CATEGORIES = 5;
export const MAX_PRICES = 6;
export const MAX_PORTFOLIO = 12;

export const professionalSchema = z
  .object({
    headline: publicText(5, 80, "sua especialidade"),
    bio: publicText(30, 1500, "uma apresentação"),
    experienceYears: z.number("Informe os anos de experiência.").int("Use um número inteiro.").min(0, "Valor inválido.").max(70, "Máximo de 70 anos."),
    availability: z.enum(["disponivel", "agenda_parcial", "indisponivel"]),
    days: z.array(z.number().int().min(1).max(7)).min(1, "Escolha ao menos um dia.").max(7),
    hours: noContact(60),
    published: z.boolean(),
    categoryIds: z.array(uuid).min(1, "Escolha ao menos uma categoria.").max(MAX_CATEGORIES, `Escolha até ${MAX_CATEGORIES} categorias.`),
    wholeCity: z.boolean(),
    neighborhoodIds: z.array(uuid).max(300),
    prices: z.array(z.object({
      label: publicText(2, 60, "a descrição do preço"),
      amount: money,
      model: z.enum(["diaria", "hora", "servico"]),
    })).min(1, "Informe ao menos um preço.").max(MAX_PRICES),
  })
  .refine((v) => v.wholeCity || v.neighborhoodIds.length > 0, { path: ["neighborhoodIds"], message: "Escolha ao menos um bairro." });
export type ProfessionalPayload = z.infer<typeof professionalSchema>;

export type ProfessionalForm = Omit<ProfessionalPayload, "experienceYears" | "prices"> & {
  experienceYears: string;
  prices: { label: string; amount: string; model: BillingModel }[];
};

export function validateProfessional(form: ProfessionalForm): ValidationResult<ProfessionalPayload, ProfessionalForm> {
  const years = form.experienceYears.trim();
  const parsed = professionalSchema.safeParse({
    ...form,
    experienceYears: /^\d+$/.test(years) ? Number(years) : NaN,
    prices: form.prices.map((p) => ({ ...p, amount: parseMoney(p.amount) || 1 })),
  });
  const errors: FieldErrors<ProfessionalForm> = parsed.success ? {} : collect(parsed.error);
  for (const p of form.prices) {
    const e = moneyError(p.amount, "Informe o valor de cada preço.");
    if (e) errors.prices ??= e;
  }
  if (!form.wholeCity && !form.neighborhoodIds.length) errors.neighborhoodIds ??= "Escolha ao menos um bairro.";
  if (!parsed.success || Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data: parsed.data };
}
