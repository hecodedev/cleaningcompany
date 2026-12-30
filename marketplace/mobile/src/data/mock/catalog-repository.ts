import { defaultMarket } from "@/config/market";
import { todayIso } from "@/domain/format";
import type { IsoDate, ProfessionalProfile, ProfessionalSummary } from "@/domain/types";
import type { CatalogRepository } from "../contracts";
import { categories, defaultNeighborhoodId, neighborhoods } from "./catalog";
import { buildOpportunities, buildProposals, privateData } from "./opportunities";
import { buildProfessionals } from "./professionals";

function toSummary(p: ProfessionalProfile): ProfessionalSummary {
  // Seleção explícita de campos: o resumo nunca carrega dados extras.
  return {
    id: p.id, name: p.name, headline: p.headline, photo: p.photo,
    categoryIds: p.categoryIds, neighborhoodIds: p.neighborhoodIds,
    experienceYears: p.experienceYears, completedJobs: p.completedJobs,
    rating: p.rating, reviewCount: p.reviewCount, referencePrice: p.referencePrice,
    availability: p.availability, verification: p.verification, featured: p.featured,
  };
}

export function createMockCatalogRepository(getToday: () => IsoDate = todayIso): CatalogRepository {
  const opportunities = () => buildOpportunities(getToday());
  const find = (id: string) => opportunities().find((o) => o.id === id) ?? null;

  return {
    async getMarket() {
      return defaultMarket;
    },
    async listCategories() {
      return categories;
    },
    async listNeighborhoods() {
      return [...neighborhoods].sort((a, b) => a.name.localeCompare(b.name, defaultMarket.locale));
    },
    async getDefaultNeighborhood() {
      return neighborhoods.find((n) => n.id === defaultNeighborhoodId)!;
    },
    async listProfessionals() {
      return buildProfessionals(getToday()).map(toSummary);
    },
    async getProfessional(id) {
      return buildProfessionals(getToday()).find((p) => p.id === id) ?? null;
    },
    async listOpportunities() {
      return opportunities().sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    },
    async getOpportunity(id) {
      return find(id);
    },
    async listReceivedProposals(id) {
      if (!find(id)?.isMine) return [];
      const today = getToday();
      return buildProposals(today, buildProfessionals(today)).filter((p) => p.opportunityId === id);
    },
    async getPrivateData(id) {
      if (!find(id)?.isMine) return null;
      return privateData.find((d) => d.opportunityId === id) ?? null;
    },
  };
}
