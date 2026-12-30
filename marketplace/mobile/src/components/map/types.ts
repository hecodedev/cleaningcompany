import type { StyleProp, ViewStyle } from "react-native";
import type { CategoryIcon, Coordinates } from "@/domain/types";

export interface MapMarker {
  id: string;
  position: Coordinates;
  label: string;
  color: string;
  icon: CategoryIcon;
}

/**
 * Contrato independente de fornecedor, no mesmo formato do site. As telas só
 * conhecem estas props; cada provedor implementa o mesmo formato.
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
  /** Quando definido, tocar no mapa escolhe um ponto. */
  onPick?: (point: Coordinates) => void;
  /** Ajusta o enquadramento para mostrar todos os marcadores. */
  fitToMarkers?: boolean;
  /** Em prévias, evita capturar a rolagem da tela. */
  preview?: boolean;
  /** Permite arrastar. Em prévias dentro de telas roláveis fica desligado. */
  draggable?: boolean;
  label: string;
  style?: StyleProp<ViewStyle>;
}
