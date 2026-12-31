import { uuid } from "@/domain/backend";
import type { CatalogRepository } from "../contracts";
import type { Api, Catalog } from "./api";

const valid = (id: string) => uuid.safeParse(id).success;

export function createSupabaseCatalogRepository(
  api: Api,
  getCatalog: () => Promise<Catalog>,
  getViewer: () => Promise<{ preferredNeighborhoodId: string | null } | null>,
): CatalogRepository {
  const context = async (id: string) => (valid(id) && (await getViewer()) ? api.getOpportunityContext(id) : null);
  return {
    listCategories: async () => (await getCatalog()).categories,
    listNeighborhoods: async () => (await getCatalog()).neighborhoods,
    async getDefaultNeighborhood() {
      const [c, viewer] = await Promise.all([getCatalog(), getViewer()]);
      return c.neighborhoods.find((n) => n.id === viewer?.preferredNeighborhoodId) ?? c.defaultNeighborhood;
    },
    listProfessionals: async () => api.searchProfessionals({ cityId: (await getCatalog()).city.id }),
    getProfessional: async (id) => (valid(id) ? api.getProfessional(id) : null),
    listOpportunities: async () => api.searchOpportunities({ cityId: (await getCatalog()).city.id }),
    getOpportunity: async (id) => (valid(id) ? api.getOpportunity(id) : null),
    listReceivedProposals: async (id) => (await context(id))?.proposals ?? [],
    async getPrivateData(id) {
      const address = (await context(id))?.fullAddress;
      return address ? { opportunityId: id, fullAddress: address } : null;
    },
  };
}
