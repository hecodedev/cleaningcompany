import "server-only";
import { cache } from "react";
import { brand, cityLabel } from "@/config/brand";
import { todayIso } from "@/domain/format";
import type { Category } from "@/domain/types";
import { getApi, getLiveCatalog, getViewer, isLive, runtimeConfig } from "@/server/supabase";
import type { CatalogRepository } from "./contracts";
import { USER_OPPORTUNITY_PREFIX } from "./mock/activity-repository";
import { createMockCatalogRepository } from "./mock/catalog-repository";
import { selectCatalog } from "./select";
import { createSupabaseCatalogRepository } from "./supabase/catalog-repository";

/** Ponto único de escolha da fonte de dados do catálogo. */
export const catalog: CatalogRepository = selectCatalog(runtimeConfig, createMockCatalogRepository(), async () =>
  createSupabaseCatalogRepository(await getApi(), getLiveCatalog, getViewer),
);

/** Na demonstração, oportunidades criadas pelo usuário existem só no navegador. */
export async function isLocalOpportunityId(id: string): Promise<boolean> {
  return (await runtimeConfig()).mode === "demo" && id.startsWith(USER_OPPORTUNITY_PREFIX);
}

export const getCity = cache(async () => {
  if (!(await isLive())) return { name: brand.city as string, label: cityLabel, today: todayIso() };
  const { city } = await getLiveCatalog();
  return { name: city.name, label: `${city.name} - ${city.state}`, today: todayIso(new Date(), city.timeZone) };
});

/** Categorias para exibição, incluindo as desativadas que ainda têm anúncios. */
export async function getDisplayCategories(): Promise<Category[]> {
  return (await isLive()) ? (await getLiveCatalog()).allCategories : catalog.listCategories();
}

/** Categorias ativas mais as desativadas que ainda aparecem na lista. */
export async function getCategoriesFor(used: string[]): Promise<Category[]> {
  if (!(await isLive())) return catalog.listCategories();
  const { allCategories } = await getLiveCatalog();
  return allCategories.filter((c) => c.active || used.includes(c.id));
}
