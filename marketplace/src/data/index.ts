import type { CatalogRepository } from "./contracts";
import { USER_OPPORTUNITY_PREFIX } from "./mock/activity-repository";
import { createMockCatalogRepository } from "./mock/catalog-repository";

/** Ponto único de troca da fonte de dados do catálogo. */
export const catalog: CatalogRepository = createMockCatalogRepository();

/** Na demonstração, oportunidades criadas pelo usuário existem só no navegador. */
export function isLocalOpportunityId(id: string): boolean {
  return id.startsWith(USER_OPPORTUNITY_PREFIX);
}
