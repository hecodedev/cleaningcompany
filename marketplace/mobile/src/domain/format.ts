import { defaultMarket } from "@/config/market";
import type {
  AvailabilityStatus,
  BillingModel,
  Budget,
  Cents,
  IsoDate,
  Market,
  OpportunityStatus,
  ReferencePrice,
} from "./types";

type Regional = Pick<Market, "locale" | "currency" | "timeZone">;
let region: Regional = defaultMarket;

/** Aplica idioma, moeda e fuso do mercado carregado pela camada de dados. */
export function setRegion(market: Regional) {
  region = market;
}

export const currentLocale = () => region.locale;

export function currencySymbol(): string {
  const parts = new Intl.NumberFormat(region.locale, { style: "currency", currency: region.currency }).formatToParts(0);
  return parts.find((p) => p.type === "currency")?.value ?? region.currency;
}

export function formatMoney(cents: Cents): string {
  const hasCents = cents % 100 !== 0;
  return new Intl.NumberFormat(region.locale, {
    style: "currency",
    currency: region.currency,
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function formatBudget(budget: Budget): string {
  if (budget.type === "orcamento") return "A combinar";
  if (budget.min === budget.max) return formatMoney(budget.min);
  return `${formatMoney(budget.min)} – ${formatMoney(budget.max)}`;
}

export const billingLabels: Record<BillingModel, string> = {
  diaria: "diária",
  hora: "hora",
  servico: "serviço",
};

export function formatPrice(price: ReferencePrice): string {
  return `${formatMoney(price.amount)}/${billingLabels[price.model]}`;
}

export function formatRating(rating: number): string {
  return rating.toLocaleString(region.locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

export function formatDistance(km: number): string {
  if (km < 1) return "menos de 1 km";
  return `${km.toLocaleString(region.locale, { maximumFractionDigits: 1 })} km`;
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Data de hoje no fuso da cidade atendida. */
export function todayIso(now: Date = new Date()): IsoDate {
  // Monta a data pelas partes: o formato de "en-CA" varia entre motores JS (Hermes no Android).
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: region.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  const iso = `${get("year")}-${get("month").padStart(2, "0")}-${get("day").padStart(2, "0")}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

const toUtc = (date: IsoDate) => new Date(`${date}T12:00:00Z`);

export function addDays(date: IsoDate, days: number): IsoDate {
  const d = toUtc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / 86_400_000);
}

export function formatDate(date: IsoDate): string {
  return new Intl.DateTimeFormat(region.locale, {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  })
    .format(toUtc(date))
    .replace(".", "");
}

export function formatLongDate(date: IsoDate): string {
  return new Intl.DateTimeFormat(region.locale, {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(toUtc(date));
}

export function formatRelativePast(date: IsoDate, today: IsoDate): string {
  const days = daysBetween(date, today);
  if (days <= 0) return "Hoje";
  if (days === 1) return "Ontem";
  return `Há ${days} dias`;
}

export const availabilityLabels: Record<AvailabilityStatus, string> = {
  disponivel: "Disponível",
  agenda_parcial: "Poucos horários",
  indisponivel: "Agenda cheia",
};

export const statusLabels: Record<OpportunityStatus, string> = {
  aberta: "Recebendo propostas",
  contratada: "Profissional contratado",
  em_andamento: "Em andamento",
  concluida: "Concluído",
};

/** Converte texto digitado ("1.250,50", "300") em centavos. */
export function parseMoney(input: string): Cents | null {
  const clean = input.replace(currencySymbol(), "").replace(/\s/g, "");
  if (!clean) return null;
  let normalized = clean;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(clean) || /^\d+(,\d{1,2})?$/.test(clean)) {
    normalized = clean.replace(/\./g, "").replace(",", ".");
  } else if (!/^\d+\.\d{1,2}$/.test(clean)) {
    return null;
  }
  return Math.round(Number(normalized) * 100);
}
