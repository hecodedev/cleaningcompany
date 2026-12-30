import { defaultMarket } from "@/config/market";
import type { Market } from "@/domain/types";

/**
 * Configuração do mapa no app. Centro e limites vêm do mercado ativo.
 * - Outro servidor de blocos: EXPO_PUBLIC_MAP_TILE_URL e EXPO_PUBLIC_MAP_ATTRIBUTION.
 * - Outra biblioteca (MapLibre, Google Maps): implemente MapViewProps em providers/
 *   e registre o provedor em map-view.tsx.
 */
const customTiles = process.env.EXPO_PUBLIC_MAP_TILE_URL;

export const mapConfig = {
  provider: "tiles" as "tiles",
  center: defaultMarket.center,
  bounds: defaultMarket.bounds,
  zoom: 12,
  minZoom: 10,
  maxZoom: 17,
  /** Raio exibido ao redor de uma localização aproximada. */
  approximateRadiusMeters: 600,
  tileUrl: customTiles || "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution: process.env.EXPO_PUBLIC_MAP_ATTRIBUTION || "© OpenStreetMap",
  attributionUrl: customTiles ? process.env.EXPO_PUBLIC_MAP_ATTRIBUTION_URL || "" : "https://www.openstreetmap.org/copyright",
  /** A política do OpenStreetMap exige identificar o aplicativo. */
  userAgent: "marketplace-servicos-mobile/0.1 (prototipo)",
};

export function setMapMarket(market: Market) {
  mapConfig.center = market.center;
  mapConfig.bounds = market.bounds;
}
