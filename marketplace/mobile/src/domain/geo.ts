import type { Coordinates } from "./types";

const EARTH_RADIUS_KM = 6371;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Distância em linha reta (fórmula de Haversine), em km. */
export function distanceKm(a: Coordinates, b: Coordinates): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/** Passo da grade pública: 0,005° ≈ 550 m. */
const GRID_STEP = 0.005;

/**
 * Converte uma coordenada em um ponto aproximado, encaixado no centro de uma
 * célula de grade. No produto final isso acontece no servidor, uma única vez,
 * e só o resultado é exposto publicamente.
 */
export function approximate(point: Coordinates): Coordinates {
  const snap = (v: number) =>
    Number(((Math.floor(v / GRID_STEP) + 0.5) * GRID_STEP).toFixed(4));
  return { lat: snap(point.lat), lng: snap(point.lng) };
}
