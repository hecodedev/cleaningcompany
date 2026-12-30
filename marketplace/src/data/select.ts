import type { AppConfig } from "@/config/mode";
import type { CatalogRepository } from "./contracts";

/**
 * Encaminha cada leitura para uma única fonte, conforme o modo.
 * Erros da fonte real são propagados: nunca há troca silenciosa para a demonstração.
 */
export function selectCatalog(
  getConfig: () => Promise<AppConfig>,
  demo: CatalogRepository,
  live: () => Promise<CatalogRepository>,
): CatalogRepository {
  const pick = async () => {
    const config = await getConfig();
    if (config.mode === "demo") return demo;
    if (config.mode === "live") return live();
    throw new Error("Configuração inválida.");
  };
  const methods: (keyof CatalogRepository)[] = [
    "listCategories", "listNeighborhoods", "getDefaultNeighborhood", "listProfessionals",
    "getProfessional", "listOpportunities", "getOpportunity", "listReceivedProposals", "getPrivateData",
  ];
  return Object.fromEntries(
    methods.map((m) => [m, async (...args: unknown[]) => ((await pick())[m] as (...a: unknown[]) => unknown)(...args)]),
  ) as unknown as CatalogRepository;
}
