import type { CategoryIcon, Coordinates } from "@/domain/types";

export interface MapMarker {
  id: string;
  position: Coordinates;
  label: string;
  color: string;
  icon: CategoryIcon;
}

/**
 * Contrato independente de fornecedor. As telas só conhecem estas props;
 * cada provedor (Leaflet, MapLibre, Google Maps...) implementa o mesmo formato.
 */
export interface MapViewProps {
  center: Coordinates;
  zoom?: number;
  markers?: MapMarker[];
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  /** Ponto de referência do usuário. */
  origin?: Coordinates;
  /** Raio de busca em volta da origem. */
  radiusKm?: number | null;
  /** Área aproximada destacada. */
  area?: Coordinates | null;
  /** Quando definido, clicar no mapa escolhe um ponto. */
  onPick?: (point: Coordinates) => void;
  /** Ajusta o enquadramento para mostrar todos os marcadores. */
  fitToMarkers?: boolean;
  /** Em prévias, evita capturar a rolagem da página. */
  preview?: boolean;
  label: string;
  className?: string;
}
