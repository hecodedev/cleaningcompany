"use client";

import L from "leaflet";
import { LocateFixed, Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CategoryIcon } from "@/components/category-icon";
import { mapConfig } from "@/config/map";
import type { MapMarker, MapViewProps } from "../types";

const BRAND = "#2563eb";
const NO_MARKERS: MapMarker[] = [];

export default function LeafletMap({
  center, zoom = mapConfig.zoom, markers = NO_MARKERS, selectedId, onSelect,
  origin, radiusKm, area, onPick, fitToMarkers, preview, label,
}: MapViewProps) {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<L.Map | null>(null);
  const [pins, setPins] = useState<{ marker: MapMarker; el: HTMLElement; leaflet: L.Marker }[]>([]);
  const [tilesFailed, setTilesFailed] = useState(false);
  const [currentZoom, setCurrentZoom] = useState(zoom);

  const handlers = useRef({ onSelect, onPick });
  useEffect(() => {
    handlers.current = { onSelect, onPick };
  });
  const initial = useRef({ center, zoom, preview });

  useEffect(() => {
    const { center: c, zoom: z, preview: isPreview } = initial.current;
    const g = mapConfig.bounds;
    const inside = c.lat > g.south && c.lat < g.north && c.lng > g.west && c.lng < g.east;
    // Fora da região inicial, os limites acompanham a cidade vinda do banco.
    const b = inside ? g : { south: c.lat - 0.3, north: c.lat + 0.3, west: c.lng - 0.35, east: c.lng + 0.35 };
    const instance = L.map(container.current!, {
      center: [c.lat, c.lng],
      zoom: z,
      minZoom: mapConfig.minZoom,
      maxZoom: mapConfig.maxZoom,
      maxBounds: [[b.south - 0.1, b.west - 0.15], [b.north + 0.1, b.east + 0.15]],
      zoomControl: false,
      zoomSnap: 0.25,
      zoomDelta: 1,
      scrollWheelZoom: !isPreview,
      dragging: !(isPreview && L.Browser.mobile),
    });
    instance.attributionControl.setPrefix(false);
    let errors = 0;
    L.tileLayer(mapConfig.tileUrl, { attribution: mapConfig.attribution, maxZoom: 19 })
      .on("tileerror", () => ++errors > 3 && setTilesFailed(true))
      .on("tileload", () => setTilesFailed(false))
      .addTo(instance);
    instance.on("click", (e: L.LeafletMouseEvent) => {
      handlers.current.onPick?.({ lat: e.latlng.lat, lng: e.latlng.lng });
      handlers.current.onSelect?.(null);
    });
    instance.on("zoomend", () => setCurrentZoom(instance.getZoom()));
    const observer = new ResizeObserver(() => instance.invalidateSize());
    observer.observe(container.current!);
    setMap(instance);
    return () => {
      observer.disconnect();
      instance.remove();
      setMap(null);
    };
  }, []);

  // Marcadores
  const markerKey = markers.map((m) => `${m.id}:${m.position.lat},${m.position.lng}`).join("|");
  const markersRef = useRef(markers);
  useEffect(() => {
    markersRef.current = markers;
  });
  useEffect(() => {
    if (!map) return;
    const created = markersRef.current.map((marker) => {
      const el = document.createElement("span");
      el.style.setProperty("--pin", marker.color);
      const leaflet = L.marker([marker.position.lat, marker.position.lng], {
        icon: L.divIcon({ html: el, className: "map-pin", iconSize: [38, 38], iconAnchor: [19, 19] }),
        title: marker.label,
        keyboard: true,
        riseOnHover: true,
      }).addTo(map);
      const root = leaflet.getElement()!;
      root.setAttribute("role", "button");
      root.setAttribute("aria-label", marker.label);
      root.dataset.markerId = marker.id;
      leaflet.on("click", () => handlers.current.onSelect?.(marker.id));
      root.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          handlers.current.onSelect?.(marker.id);
        }
      });
      return { marker, el, leaflet };
    });
    setPins(created);
    return () => created.forEach((p) => p.leaflet.remove());
  }, [map, markerKey]);

  useEffect(() => {
    for (const p of pins) {
      const selected = p.marker.id === selectedId;
      const root = p.leaflet.getElement();
      if (root) {
        root.dataset.selected = String(selected);
        root.setAttribute("aria-pressed", String(selected));
      }
      p.leaflet.setZIndexOffset(selected ? 1000 : 0);
      if (selected && map) {
        // Mantém o marcador visível acima do cartão de resumo.
        const narrow = map.getSize().x < 640;
        map.panInside(p.leaflet.getLatLng(), {
          paddingTopLeft: [40, 40],
          paddingBottomRight: narrow ? [40, 230] : [40, 40],
        });
      }
    }
  }, [map, pins, selectedId]);

  // Origem, raio e área
  const oLat = origin?.lat, oLng = origin?.lng, aLat = area?.lat, aLng = area?.lng;
  useEffect(() => {
    if (!map) return;
    const group = L.layerGroup().addTo(map);
    if (oLat !== undefined && oLng !== undefined) {
      if (radiusKm) {
        L.circle([oLat, oLng], { radius: radiusKm * 1000, color: BRAND, weight: 1.5, dashArray: "6 6", fillOpacity: 0.06, interactive: false }).addTo(group);
      }
      L.marker([oLat, oLng], {
        icon: L.divIcon({ className: "map-origin", iconSize: [18, 18] }),
        interactive: false, keyboard: false, zIndexOffset: -500,
      }).addTo(group);
    }
    if (aLat !== undefined && aLng !== undefined) {
      L.circle([aLat, aLng], { radius: mapConfig.approximateRadiusMeters, color: BRAND, weight: 2, fillOpacity: 0.18, interactive: false }).addTo(group);
      L.circleMarker([aLat, aLng], { radius: 6, color: "white", weight: 3, fillColor: BRAND, fillOpacity: 1, interactive: false }).addTo(group);
    }
    return () => {
      group.remove();
    };
  }, [map, oLat, oLng, radiusKm, aLat, aLng]);

  // Enquadramento
  const frame = useRef<() => void>(() => {});
  const { lat, lng } = center;
  useEffect(() => {
    if (!map) return;
    frame.current = () => {
      const list = markersRef.current;
      if (radiusKm && oLat !== undefined && oLng !== undefined) {
        map.fitBounds(L.latLng(oLat, oLng).toBounds(radiusKm * 2000), { padding: [16, 16], animate: false });
      } else if (fitToMarkers && list.length > 1) {
        map.fitBounds(L.latLngBounds(list.map((m) => [m.position.lat, m.position.lng])), { padding: [36, 36], maxZoom: 14, animate: false });
      } else if (fitToMarkers && list.length === 1) {
        map.setView([list[0].position.lat, list[0].position.lng], 14, { animate: false });
      } else {
        map.setView([lat, lng], zoom, { animate: false });
      }
    };
    frame.current();
  }, [map, lat, lng, zoom, radiusKm, oLat, oLng, fitToMarkers, markerKey]);

  const ctrl = "grid size-10 place-items-center text-ink transition hover:bg-brand-50 disabled:opacity-40 disabled:cursor-default";

  return (
    <div className="relative size-full">
      <div ref={container} role="region" aria-label={label} className={`size-full ${onPick ? "cursor-crosshair!" : ""}`} />
      {pins.map((p) => createPortal(<CategoryIcon icon={p.marker.icon} className="size-[18px]" />, p.el, p.marker.id))}
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-2">
        <div className="flex flex-col divide-y divide-line overflow-hidden rounded-2xl bg-white shadow-card">
          <button type="button" className={ctrl} aria-label="Aproximar mapa" disabled={currentZoom >= mapConfig.maxZoom} onClick={() => map?.zoomIn()}>
            <Plus className="size-5" aria-hidden />
          </button>
          <button type="button" className={ctrl} aria-label="Afastar mapa" disabled={currentZoom <= mapConfig.minZoom} onClick={() => map?.zoomOut()}>
            <Minus className="size-5" aria-hidden />
          </button>
        </div>
        <button type="button" className={`${ctrl} rounded-2xl bg-white shadow-card`} aria-label="Recentralizar mapa" onClick={() => frame.current()}>
          <LocateFixed className="size-5" aria-hidden />
        </button>
      </div>
      {tilesFailed && (
        <p className="absolute top-3 left-3 z-10 max-w-[70%] rounded-xl bg-white/95 px-3 py-2 text-xs text-muted shadow-card">
          Não foi possível carregar o fundo do mapa. Os marcadores continuam funcionando.
        </p>
      )}
    </div>
  );
}
