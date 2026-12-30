import { useCallback, useMemo, useState, type ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import type { OpportunityWithDistance } from "@/domain/filters";
import { formatBudget, formatDate, formatDistance } from "@/domain/format";
import type { Coordinates } from "@/domain/types";
import { openOpportunity } from "@/lib/navigation";
import { useBackHandler } from "@/lib/use-back";
import { colors, divider, fill, row, shadows } from "@/theme";
import { CategoryTag } from "../category";
import { MapView } from "../map/map-view";
import type { MapMarker } from "../map/types";
import { useCatalog } from "../providers";
import { ArrowRight, CalendarDays, MapPin, X } from "../ui/icons";
import { Button, IconButton, IconText, T } from "../ui/primitives";
import { OpportunityThumb } from "./opportunity-card";

interface Props {
  opportunities: OpportunityWithDistance[];
  origin: Coordinates;
  radiusKm?: number | null;
  style: StyleProp<ViewStyle>;
  preview?: boolean;
  empty?: ReactNode;
}

const overlay: ViewStyle = { position: "absolute", left: 12, right: 12, bottom: 26, borderRadius: 24, backgroundColor: colors.white, boxShadow: shadows.float, zIndex: 10 };

export function OpportunityMap({ opportunities, origin, radiusKm, style, preview, empty }: Props) {
  const { categoryById, market } = useCatalog();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const close = useCallback(() => setSelectedId(null), []);

  const markers = useMemo<MapMarker[]>(() => opportunities.flatMap((o) => {
    const c = categoryById.get(o.categoryId);
    return c ? [{ id: o.id, position: o.location.approx, color: c.color, icon: c.icon, label: `${c.shortName}: ${o.title}, ${o.location.neighborhood}` }] : [];
  }), [opportunities, categoryById]);

  const selected = opportunities.find((o) => o.id === selectedId);
  const category = selected && categoryById.get(selected.categoryId);
  useBackHandler(!!selected, close);

  return (
    <View style={[{ borderRadius: 24, overflow: "hidden", backgroundColor: colors.mapBackground }, style]}>
      <MapView style={fill} label={`Mapa de oportunidades em ${market.city}`} center={origin} zoom={12.5} origin={origin} radiusKm={radiusKm} markers={markers} selectedId={selected?.id ?? null} onSelect={setSelectedId} fitToMarkers={!preview} preview={preview} />
      {selected && category && (
        <View testID="map-summary" aria-live="polite" style={[overlay, { padding: 14 }]}>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <OpportunityThumb opportunity={selected} category={category} style={{ width: 76, height: 76 }} />
            <View style={{ flex: 1, gap: 3 }}>
              <CategoryTag category={category} />
              <T weight="bold" numberOfLines={2}>{selected.title}</T>
              <IconText icon={MapPin} lines={1}>{selected.location.neighborhood} · {formatDistance(selected.distanceKm)}</IconText>
            </View>
            <IconButton plain icon={X} label="Fechar resumo" onPress={close} style={{ marginTop: -8, marginRight: -8 }} />
          </View>
          <View style={[row, divider, { justifyContent: "space-between", gap: 8, marginTop: 12, paddingTop: 12 }]}>
            <View style={{ flexShrink: 1 }}>
              <T size={15} weight="extrabold" color={colors.brand700}>{formatBudget(selected.budget)}</T>
              <IconText icon={CalendarDays}>Início {formatDate(selected.startDate)}</IconText>
            </View>
            <Button size="sm" iconRight={ArrowRight} style={{ paddingHorizontal: 12, gap: 6 }} onPress={() => openOpportunity(selected.id)}>Ver detalhes</Button>
          </View>
        </View>
      )}
      {!opportunities.length && empty && <View style={overlay}>{empty}</View>}
    </View>
  );
}
