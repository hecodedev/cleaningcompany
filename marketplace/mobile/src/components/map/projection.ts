import type { Coordinates, GeoBounds } from "@/domain/types";

/** Matemática da projeção Web Mercator usada por mapas de blocos. */
export const TILE = 256;

export interface Point { x: number; y: number }
export interface Size { width: number; height: number }
export interface Camera { center: Coordinates; zoom: number }
export type Bounds = GeoBounds;

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Converte coordenadas em pixels do mundo no zoom informado. */
export function project({ lat, lng }: Coordinates, zoom: number): Point {
  const scale = TILE * 2 ** zoom;
  const s = Math.sin((clamp(lat, -85, 85) * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * scale, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * scale };
}

export function unproject({ x, y }: Point, zoom: number): Coordinates {
  const scale = TILE * 2 ** zoom;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  return { lat: (180 / Math.PI) * Math.atan(Math.sinh(n)), lng: (x / scale) * 360 - 180 };
}

export function toScreen(point: Coordinates, cam: Camera, size: Size): Point {
  const c = project(cam.center, cam.zoom);
  const p = project(point, cam.zoom);
  return { x: p.x - c.x + size.width / 2, y: p.y - c.y + size.height / 2 };
}

export function fromScreen(p: Point, cam: Camera, size: Size): Coordinates {
  const c = project(cam.center, cam.zoom);
  return unproject({ x: c.x + p.x - size.width / 2, y: c.y + p.y - size.height / 2 }, cam.zoom);
}

/** Move a câmera `dx`, `dy` pixels. */
export function panBy(cam: Camera, dx: number, dy: number, bounds?: Bounds): Camera {
  const c = project(cam.center, cam.zoom);
  const next = unproject({ x: c.x + dx, y: c.y + dy }, cam.zoom);
  return {
    zoom: cam.zoom,
    center: bounds ? { lat: clamp(next.lat, bounds.south, bounds.north), lng: clamp(next.lng, bounds.west, bounds.east) } : next,
  };
}

export function metersToPixels(meters: number, lat: number, zoom: number): number {
  const metersPerPixel = (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (TILE * 2 ** zoom);
  return meters / metersPerPixel;
}

/** `extraRight` reserva espaço para os controles do mapa. */
export function fitPoints(points: Coordinates[], size: Size, padding: number, minZoom: number, maxZoom: number, extraRight = 0): Camera {
  const ps = points.map((p) => project(p, 0));
  const xs = ps.map((p) => p.x), ys = ps.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const w = Math.max(size.width - padding * 2 - extraRight, 40), h = Math.max(size.height - padding * 2, 40);
  const zoom = Math.log2(Math.min(w / Math.max(x1 - x0, 1e-9), h / Math.max(y1 - y0, 1e-9)));
  const fitted = { center: unproject({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, 0), zoom: clamp(zoom, minZoom, maxZoom) };
  return extraRight ? panBy(fitted, extraRight / 2, 0) : fitted;
}

export function fitRadius(center: Coordinates, meters: number, size: Size, padding: number, minZoom: number, maxZoom: number): Camera {
  const diameter = metersToPixels(meters, center.lat, 0) * 2;
  const room = Math.max(Math.min(size.width, size.height) - padding * 2, 40);
  return { center, zoom: clamp(Math.log2(room / diameter), minZoom, maxZoom) };
}

export interface Tile { z: number; x: number; y: number; left: number; top: number; size: number }

/** Blocos visíveis. `margin` acrescenta blocos fora da tela para cobrir o arraste. */
export function visibleTiles(cam: Camera, size: Size, margin = 1): Tile[] {
  const z = clamp(Math.round(cam.zoom), 0, 19);
  const tileSize = TILE * 2 ** (cam.zoom - z);
  const c = project(cam.center, cam.zoom);
  const left = c.x - size.width / 2, top = c.y - size.height / 2;
  const tiles: Tile[] = [];
  const max = 2 ** z - 1;
  for (let x = Math.floor(left / tileSize) - margin; x <= Math.floor((left + size.width) / tileSize) + margin; x++) {
    for (let y = Math.floor(top / tileSize) - margin; y <= Math.floor((top + size.height) / tileSize) + margin; y++) {
      if (x < 0 || y < 0 || x > max || y > max) continue;
      tiles.push({ z, x, y, left: x * tileSize - left, top: y * tileSize - top, size: tileSize });
    }
  }
  return tiles;
}

export const tileUrl = (template: string, t: Pick<Tile, "z" | "x" | "y">) =>
  template.replace("{z}", String(t.z)).replace("{x}", String(t.x)).replace("{y}", String(t.y));

/** Deslocamento necessário para manter um ponto dentro da área livre do mapa. */
export function keepInside(p: Point, size: Size, inset: { top: number; side: number; bottom: number }): Point {
  const bottom = Math.max(inset.top, size.height - inset.bottom);
  const x = clamp(p.x, inset.side, Math.max(inset.side, size.width - inset.side));
  const y = clamp(p.y, inset.top, bottom);
  return { x: p.x - x, y: p.y - y };
}
