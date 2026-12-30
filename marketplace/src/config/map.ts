/**
 * Configuração do mapa. Para trocar o fornecedor de blocos (tiles), defina
 * NEXT_PUBLIC_MAP_TILE_URL e NEXT_PUBLIC_MAP_ATTRIBUTION. Para trocar a
 * biblioteca de mapa, implemente MapViewProps em components/map/providers
 * e registre o novo provedor em components/map/map-view.tsx.
 */
export const mapConfig = {
  provider: "leaflet" as const,
  center: { lat: -16.6869, lng: -49.2648 },
  zoom: 12,
  minZoom: 10,
  maxZoom: 17,
  /** Limites aproximados da região metropolitana de Goiânia. */
  bounds: { south: -16.95, west: -49.6, north: -16.4, east: -48.95 },
  tileUrl:
    process.env.NEXT_PUBLIC_MAP_TILE_URL ||
    "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution:
    process.env.NEXT_PUBLIC_MAP_ATTRIBUTION ||
    '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
  /** Raio exibido ao redor de uma localização aproximada. */
  approximateRadiusMeters: 600,
};
