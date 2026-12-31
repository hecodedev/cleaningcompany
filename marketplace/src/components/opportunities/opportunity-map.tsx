"use client";

import { ArrowRight, CalendarDays, MapPin, X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { CategoryTag } from "@/components/category-icon";
import { MapView } from "@/components/map/map-view";
import type { MapMarker } from "@/components/map/types";
import { useSession } from "@/components/providers";
import { ButtonLink } from "@/components/ui/button";
import type { OpportunityWithDistance } from "@/domain/filters";
import { formatBudget, formatDate, formatDistance } from "@/domain/format";
import type { Category, Coordinates } from "@/domain/types";
import { OpportunityThumb } from "./opportunity-card";

interface Props {
  opportunities: OpportunityWithDistance[];
  categories: Category[];
  origin: Coordinates;
  radiusKm?: number | null;
  className: string;
  preview?: boolean;
  empty?: ReactNode;
}

export function OpportunityMap({ opportunities, categories, origin, radiusKm, className, preview, empty }: Props) {
  const { city } = useSession();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const markers = useMemo<MapMarker[]>(
    () =>
      opportunities.flatMap((o) => {
        const c = byId.get(o.categoryId);
        return c ? [{ id: o.id, position: o.location.approx, color: c.color, icon: c.icon, label: `${c.shortName}: ${o.title}, ${o.location.neighborhood}` }] : [];
      }),
    [opportunities, byId],
  );

  const selected = opportunities.find((o) => o.id === selectedId);
  const category = selected && byId.get(selected.categoryId);

  return (
    <div className={`relative isolate overflow-hidden rounded-3xl shadow-card ${className}`}>
      <MapView
        className="size-full"
        label={`Mapa de oportunidades em ${city}`}
        center={origin}
        zoom={12.5}
        origin={origin}
        radiusKm={radiusKm}
        markers={markers}
        selectedId={selected?.id ?? null}
        onSelect={setSelectedId}
        fitToMarkers={!preview}
        preview={preview}
      />
      {selected && category && (
        <div className="animate-rise absolute inset-x-3 bottom-6 z-20 rounded-3xl bg-white p-3.5 shadow-float sm:right-auto sm:w-96" aria-live="polite" data-testid="map-summary">
          <div className="flex gap-3">
            <OpportunityThumb opportunity={selected} category={category} className="size-20" />
            <div className="min-w-0 flex-1">
              <CategoryTag category={category} />
              <h3 className="mt-0.5 line-clamp-2 text-[15px] leading-snug font-bold">{selected.title}</h3>
              <p className="mt-1 flex items-center gap-1 text-xs text-muted">
                <MapPin className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{selected.location.neighborhood} · {formatDistance(selected.distanceKm)}</span>
              </p>
            </div>
            <button type="button" onClick={() => setSelectedId(null)} aria-label="Fechar resumo" className="-mt-1.5 -mr-1.5 grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-canvas">
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
            <div className="min-w-0">
              <p className="font-extrabold text-brand-700">{formatBudget(selected.budget)}</p>
              <p className="flex items-center gap-1 text-xs text-muted"><CalendarDays className="size-3.5" aria-hidden />Início {formatDate(selected.startDate)}</p>
            </div>
            <ButtonLink href={`/oportunidades/${selected.id}`} className="shrink-0">
              Ver detalhes <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
          </div>
        </div>
      )}
      {!opportunities.length && empty && (
        <div className="absolute inset-x-3 bottom-6 z-20 mx-auto max-w-sm rounded-3xl bg-white shadow-float">{empty}</div>
      )}
    </div>
  );
}
