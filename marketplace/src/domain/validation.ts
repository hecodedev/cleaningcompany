import { z } from "zod";
import { addDays, parseMoney } from "./format";
import type { IsoDate, NewOpportunityInput, NewProposalInput, Photo } from "./types";

/**
 * Regras de validação compartilhadas. Rodam no navegador e nas Server Actions.
 * No modo real, o banco de dados também aplica estas regras.
 */

export const MAX_PHOTOS = 5;
export const MAX_PRICE: number = 100_000_000; // R$ 1.000.000
export const durationOptions = [
  "Algumas horas",
  "1 dia",
  "2 a 3 dias",
  "Até 1 semana",
  "2 a 4 semanas",
  "Mais de 1 mês",
];

export type FieldErrors<T> = Partial<Record<keyof T, string>>;
export type ValidationResult<T, F> =
  | { ok: true; data: T }
  | { ok: false; errors: FieldErrors<F> };

export const CONTACT_PATTERN = /(\(?\d{2}\)?[\s.-]?)?9?\d{4}[\s.-]?\d{4}|[\w.+-]+@[\w-]+\.[\w.]+/;

export const publicText = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(1, `Informe ${label}.`)
    .min(min, `Escreva pelo menos ${min} caracteres.`)
    .max(max, `Use no máximo ${max} caracteres.`)
    .refine((v) => !CONTACT_PATTERN.test(v), "Não inclua telefone ou e-mail no texto.");

export const futureDate = (today: IsoDate, message: string) =>
  z
    .string()
    .min(1, message)
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Informe uma data válida.")
    .refine((v) => v >= today, "Escolha uma data a partir de hoje.")
    .refine((v) => v <= addDays(today, 365), "Escolha uma data dentro dos próximos 12 meses.");

export function moneyError(raw: string, emptyMessage: string): string | undefined {
  if (!raw.trim()) return emptyMessage;
  const value = parseMoney(raw);
  if (value === null) return "Digite um valor válido, como 350 ou 1.200,00.";
  if (value <= 0) return "O valor precisa ser maior que zero.";
  if (value > MAX_PRICE) return "O valor máximo é R$ 1.000.000.";
  return undefined;
}

export function collect<F>(error: z.ZodError): FieldErrors<F> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0]);
    errors[key] ??= issue.message;
  }
  return errors as FieldErrors<F>;
}

export interface OpportunityForm {
  categoryId: string;
  title: string;
  description: string;
  photos: Photo[];
  neighborhoodId: string;
  approx: { lat: number; lng: number } | null;
  fullAddress: string;
  startDate: string;
  duration: string;
  needsQuote: boolean;
  budgetMin: string;
  budgetMax: string;
  professionalsNeeded: number;
}

export function validateOpportunity(
  form: OpportunityForm,
  today: IsoDate,
): ValidationResult<NewOpportunityInput, OpportunityForm> {
  const schema = z.object({
    categoryId: z.string().min(1, "Escolha uma categoria."),
    title: publicText(8, 80, "o título do serviço"),
    description: publicText(30, 1000, "a descrição do serviço"),
    photos: z.array(z.object({ url: z.string(), alt: z.string(), path: z.string().optional() })).max(MAX_PHOTOS, `Envie até ${MAX_PHOTOS} fotos.`),
    neighborhoodId: z.string().min(1, "Escolha o bairro."),
    fullAddress: z.string().trim().max(160, "Use no máximo 160 caracteres."),
    startDate: futureDate(today, "Informe a data desejada para início."),
    duration: z.string().min(1, "Escolha o prazo estimado."),
    professionalsNeeded: z.number().int().min(1, "Mínimo de 1 profissional.").max(10, "Máximo de 10 profissionais."),
  });

  const parsed = schema.safeParse(form);
  const errors: FieldErrors<OpportunityForm> = parsed.success ? {} : collect(parsed.error);

  if (!form.needsQuote) {
    const minError = moneyError(form.budgetMin, "Informe o valor mínimo.");
    const maxError = moneyError(form.budgetMax, "Informe o valor máximo.");
    if (minError) errors.budgetMin = minError;
    if (maxError) errors.budgetMax = maxError;
    if (!minError && !maxError && parseMoney(form.budgetMax)! < parseMoney(form.budgetMin)!) {
      errors.budgetMax = "O valor máximo deve ser maior ou igual ao mínimo.";
    }
  }
  if (form.neighborhoodId && !form.approx) errors.approx = "Marque a localização aproximada no mapa.";

  if (!parsed.success || Object.keys(errors).length) return { ok: false, errors };

  return {
    ok: true,
    data: {
      ...parsed.data,
      approx: form.approx!,
      budget: form.needsQuote
        ? { type: "orcamento" }
        : { type: "faixa", min: parseMoney(form.budgetMin)!, max: parseMoney(form.budgetMax)! },
    },
  };
}

export interface ProposalForm {
  price: string;
  duration: string;
  availableDate: string;
  description: string;
  message: string;
}

export function validateProposal(
  form: ProposalForm,
  opportunityId: string,
  today: IsoDate,
): ValidationResult<NewProposalInput, ProposalForm> {
  const schema = z.object({
    duration: z.string().min(1, "Escolha o prazo de execução."),
    availableDate: futureDate(today, "Informe a data em que pode começar."),
    description: publicText(20, 800, "o que está incluído na proposta"),
    message: z
      .string()
      .trim()
      .max(400, "Use no máximo 400 caracteres.")
      .refine((v) => !CONTACT_PATTERN.test(v), "Não inclua telefone ou e-mail no texto."),
  });
  const parsed = schema.safeParse(form);
  const errors: FieldErrors<ProposalForm> = parsed.success ? {} : collect(parsed.error);
  const priceError = moneyError(form.price, "Informe o preço estimado.");
  if (priceError) errors.price = priceError;
  if (!parsed.success || priceError) return { ok: false, errors };
  return { ok: true, data: { ...parsed.data, opportunityId, price: parseMoney(form.price)! } };
}
