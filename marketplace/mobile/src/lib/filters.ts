import { emptyOpportunityFilters, emptyProfessionalFilters, type OpportunityFilters, type ProfessionalFilters } from "@/domain/filters";

export interface OpportunityView {
  view: "mapa" | "lista";
  sort: "perto" | "recentes";
  originId: string;
  filters: OpportunityFilters;
}

export const initialOpportunityView: OpportunityView = { view: "mapa", sort: "perto", originId: "", filters: emptyOpportunityFilters };

export const extraFilterCount = (f: OpportunityFilters) => [f.maxDistanceKm, f.budget, f.withinDays].filter(Boolean).length;

export const hasProfessionalFilters = (f: ProfessionalFilters) =>
  Boolean(f.query || f.categoryId || f.neighborhoodId || f.onlyAvailable || f.onlyVerified);

export const professionalPreset = (preset: Partial<ProfessionalFilters> = {}): ProfessionalFilters => ({ ...emptyProfessionalFilters, ...preset });
