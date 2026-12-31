import { brand } from "@/config/brand";
import type {
  AvailabilityStatus,
  BillingModel,
  Budget,
  Cents,
  IsoDate,
  OpportunityStatus,
  ReferencePrice,
} from "./types";

export function formatMoney(cents: Cents, currency: string = brand.currency): string {
  const hasCents = cents % 100 !== 0;
  return new Intl.NumberFormat(brand.locale, {
    style: "currency",
    currency,
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function formatBudget(budget: Budget): string {
  if (budget.type === "orcamento") return "A combinar";
  if (budget.min === budget.max) return formatMoney(budget.min, budget.currency);
  return `${formatMoney(budget.min, budget.currency)} – ${formatMoney(budget.max, budget.currency)}`;
}

export const billingLabels: Record<BillingModel, string> = {
  diaria: "diária",
  hora: "hora",
  servico: "serviço",
};

export function formatPrice(price: ReferencePrice): string {
  return `${formatMoney(price.amount, price.currency)}/${billingLabels[price.model]}`;
}

export function formatRating(rating: number): string {
  return rating.toLocaleString(brand.locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

export function formatDistance(km: number): string {
  if (km < 1) return "menos de 1 km";
  return `${km.toLocaleString(brand.locale, { maximumFractionDigits: 1 })} km`;
}

/** Formata telefones brasileiros; outros formatos são mantidos. */
export function formatPhone(phone: string): string {
  const m = /^(?:\+55)?(\d{2})(\d{4,5})(\d{4})$/.exec(phone);
  return m ? `${phone.startsWith("+") ? "+55 " : ""}(${m[1]}) ${m[2]}-${m[3]}` : phone;
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Data de hoje no fuso da cidade atendida. */
export function todayIso(now: Date = new Date(), timeZone: string = brand.timeZone): IsoDate {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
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
  return new Intl.DateTimeFormat(brand.locale, {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  })
    .format(toUtc(date))
    .replace(".", "");
}

export function formatLongDate(date: IsoDate): string {
  return new Intl.DateTimeFormat(brand.locale, {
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
  cancelada: "Cancelado",
};

/** Converte texto digitado ("1.250,50", "300") em centavos. */
export function parseMoney(input: string): Cents | null {
  const clean = input.replace(/R\$|\s/g, "");
  if (!clean) return null;
  let normalized = clean;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(clean) || /^\d+(,\d{1,2})?$/.test(clean)) {
    normalized = clean.replace(/\./g, "").replace(",", ".");
  } else if (!/^\d+\.\d{1,2}$/.test(clean)) {
    return null;
  }
  return Math.round(Number(normalized) * 100);
}
