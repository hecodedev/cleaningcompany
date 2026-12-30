import type { Market } from "@/domain/types";

/**
 * Mercado inicial da demonstração. Cidade, país, idioma, moeda e fuso ficam
 * reunidos aqui e chegam às telas pela camada de dados (getMarket).
 * Para atender outras cidades, o backend devolve o mercado do usuário.
 */
export const defaultMarket: Market = {
  id: "br-go-goiania",
  city: "Goiânia",
  state: "GO",
  country: "BR",
  locale: "pt-BR",
  currency: "BRL",
  timeZone: "America/Sao_Paulo",
  center: { lat: -16.6869, lng: -49.2648 },
  bounds: { south: -16.95, west: -49.6, north: -16.4, east: -48.95 },
};

export const marketLabel = (m: Pick<Market, "city" | "state">) => (m.state ? `${m.city} - ${m.state}` : m.city);
