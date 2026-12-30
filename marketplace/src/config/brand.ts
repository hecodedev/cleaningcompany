/**
 * Identidade da marca. Para trocar o nome do produto, edite este arquivo
 * e as cores em src/app/globals.css (bloco @theme).
 */
export const brand = {
  name: "Marketplace de Serviços",
  shortName: "Marketplace",
  tagline: "Profissionais autônomos perto de você",
  description:
    "Encontre profissionais autônomos e oportunidades de serviço em Goiânia - GO.",
  city: "Goiânia",
  state: "GO",
  locale: "pt-BR",
  currency: "BRL",
  timeZone: "America/Sao_Paulo",
  /** Prefixo usado para guardar dados no navegador. */
  storageKey: "marketplace-servicos",
} as const;

/** Descrição usada no modo real, sem cidade fixa. */
export const genericDescription = "Encontre profissionais autônomos e oportunidades de serviço perto de você.";

export const cityLabel = `${brand.city} - ${brand.state}`;
