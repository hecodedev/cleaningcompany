import { daysBetween, formatMoney } from "./format";
import { distanceKm } from "./geo";
import type { Category, Coordinates, IsoDate, Opportunity, ProfessionalSummary } from "./types";

export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/* ---------- Oportunidades ---------- */

export const distanceOptions = [3, 5, 10, 15] as const;

/** Faixas de orçamento. Os rótulos seguem a moeda do mercado ativo. */
export const budgetOptions = [
  { id: "ate-500", get label() { return `Até ${formatMoney(50_000)}`; }, min: 0, max: 50_000 },
  { id: "500-1500", get label() { return `${formatMoney(50_000)} a ${formatMoney(150_000)}`; }, min: 50_000, max: 150_000 },
  { id: "1500-5000", get label() { return `${formatMoney(150_000)} a ${formatMoney(500_000)}`; }, min: 150_000, max: 500_000 },
  { id: "acima-5000", get label() { return `Acima de ${formatMoney(500_000)}`; }, min: 500_000, max: Infinity },
  { id: "combinar", label: "A combinar", min: 0, max: 0 },
] as const;

export const dateOptions = [
  { id: "7", label: "Próximos 7 dias", days: 7 },
  { id: "15", label: "Próximos 15 dias", days: 15 },
  { id: "30", label: "Próximos 30 dias", days: 30 },
] as const;

export interface OpportunityFilters {
  categoryId: string;
  maxDistanceKm: number | null;
  budget: string;
  withinDays: number | null;
}

export const emptyOpportunityFilters: OpportunityFilters = {
  categoryId: "",
  maxDistanceKm: null,
  budget: "",
  withinDays: null,
};

export type OpportunityWithDistance = Opportunity & { distanceKm: number };

export function withDistance(list: Opportunity[], origin: Coordinates): OpportunityWithDistance[] {
  return list.map((o) => ({ ...o, distanceKm: distanceKm(origin, o.location.approx) }));
}

function matchesBudget(o: Opportunity, filterId: string): boolean {
  const option = budgetOptions.find((b) => b.id === filterId);
  if (!option) return true;
  if (option.id === "combinar") return o.budget.type === "orcamento";
  if (o.budget.type === "orcamento") return false;
  // A faixa da oportunidade precisa se sobrepor à faixa escolhida.
  return o.budget.max >= option.min && o.budget.min <= option.max;
}

export function filterOpportunities(
  list: OpportunityWithDistance[],
  filters: OpportunityFilters,
  today: IsoDate,
): OpportunityWithDistance[] {
  return list.filter((o) => {
    if (filters.categoryId && o.categoryId !== filters.categoryId) return false;
    if (filters.maxDistanceKm !== null && o.distanceKm > filters.maxDistanceKm) return false;
    if (filters.budget && !matchesBudget(o, filters.budget)) return false;
    if (filters.withinDays !== null && daysBetween(today, o.startDate) > filters.withinDays)
      return false;
    return true;
  });
}

/* ---------- Profissionais ---------- */

export const sortOptions = [
  { id: "relevancia", label: "Relevância" },
  { id: "avaliacao", label: "Melhor avaliados" },
  { id: "experiencia", label: "Experiência" },
  { id: "servicos", label: "Mais serviços" },
] as const;

export type ProfessionalSort = (typeof sortOptions)[number]["id"];

export interface ProfessionalFilters {
  query: string;
  categoryId: string;
  neighborhoodId: string;
  onlyAvailable: boolean;
  onlyVerified: boolean;
  sort: ProfessionalSort;
}

export const emptyProfessionalFilters: ProfessionalFilters = {
  query: "",
  categoryId: "",
  neighborhoodId: "",
  onlyAvailable: false,
  onlyVerified: false,
  sort: "relevancia",
};

export function filterProfessionals(
  list: ProfessionalSummary[],
  filters: ProfessionalFilters,
  categories: Category[],
): ProfessionalSummary[] {
  const terms = normalize(filters.query).split(/\s+/).filter(Boolean);
  const byId = new Map(categories.map((c) => [c.id, c]));

  const result = list.filter((p) => {
    if (filters.categoryId && !p.categoryIds.includes(filters.categoryId)) return false;
    if (filters.neighborhoodId && !p.neighborhoodIds.includes(filters.neighborhoodId))
      return false;
    if (filters.onlyAvailable && p.availability !== "disponivel") return false;
    if (filters.onlyVerified && p.verification !== "verificado") return false;
    if (terms.length) {
      const haystack = normalize(
        [
          p.name,
          p.headline,
          ...p.categoryIds.flatMap((id) => {
            const c = byId.get(id);
            return c ? [c.name, c.shortName, ...c.keywords] : [];
          }),
        ].join(" "),
      );
      return terms.every((t) => haystack.includes(t));
    }
    return true;
  });

  const score = (p: ProfessionalSummary) => p.rating ?? 0;
  const sorters: Record<ProfessionalSort, (a: ProfessionalSummary, b: ProfessionalSummary) => number> = {
    relevancia: (a, b) =>
      Number(b.featured) - Number(a.featured) || score(b) - score(a) || b.completedJobs - a.completedJobs,
    avaliacao: (a, b) => score(b) - score(a) || b.reviewCount - a.reviewCount,
    experiencia: (a, b) => b.experienceYears - a.experienceYears,
    servicos: (a, b) => b.completedJobs - a.completedJobs,
  };
  return [...result].sort(sorters[filters.sort]);
}
