import type { ComponentType } from "react";
import { View } from "react-native";
import { colors } from "@/theme";
import { mapConfig } from "./config";
import TileMap from "./providers/tile-map";
import type { MapViewProps } from "./types";

const providers: Record<typeof mapConfig.provider, ComponentType<MapViewProps>> = {
  tiles: TileMap,
};

export function MapView({ style, ...props }: MapViewProps) {
  const Provider = providers[mapConfig.provider];
  return (
    <View style={[{ overflow: "hidden", backgroundColor: colors.mapBackground }, style]}>
      <Provider {...props} />
    </View>
  );
}
