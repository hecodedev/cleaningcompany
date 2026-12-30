import type { ActivityRepository, CatalogRepository } from "@/data/contracts";
import { createMockActivityRepository } from "@/data/mock/activity-repository";
import { createMockCatalogRepository } from "@/data/mock/catalog-repository";
import { deviceStorage } from "./storage";

/**
 * Ponto único de troca da fonte de dados do app.
 * Para ligar o backend real, implemente os mesmos contratos com o Supabase
 * compartilhado com o site (Auth, RLS, RPCs e Storage) e substitua as
 * instâncias abaixo. As telas não precisam mudar.
 */
export const catalog: CatalogRepository = createMockCatalogRepository();

export const activity: ActivityRepository = createMockActivityRepository(() => deviceStorage);
