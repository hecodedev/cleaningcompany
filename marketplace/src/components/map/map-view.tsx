"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { mapConfig } from "@/config/map";
import type { MapViewProps } from "./types";

const providers: Record<typeof mapConfig.provider, ComponentType<MapViewProps>> = {
  leaflet: dynamic(() => import("./providers/leaflet-map"), {
    ssr: false,
    loading: () => (
      <div className="grid size-full place-items-center bg-[#e9eef5] text-sm text-muted">Carregando mapa…</div>
    ),
  }),
};

export function MapView({ className = "", ...props }: MapViewProps) {
  const Provider = providers[mapConfig.provider];
  return (
    <div className={`relative isolate overflow-hidden bg-[#e9eef5] ${className}`}>
      <Provider {...props} />
    </div>
  );
}
