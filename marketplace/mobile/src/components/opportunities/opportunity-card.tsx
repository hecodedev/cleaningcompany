import { View, type StyleProp, type ViewStyle } from "react-native";
import type { OpportunityWithDistance } from "@/domain/filters";
import { formatBudget, formatDate, formatDistance, formatRelativePast, plural, statusLabels } from "@/domain/format";
import type { Category, IsoDate, Opportunity } from "@/domain/types";
import { openOpportunity } from "@/lib/navigation";
import { card, center, colors, tint, wrap } from "@/theme";
import { CategoryIcon, CategoryTag } from "../category";
import { CalendarDays, MapPin, Send } from "../ui/icons";
import { Badge, IconText, Muted, Photo, T, Tap } from "../ui/primitives";

export function OpportunityThumb({ opportunity, category, style }: { opportunity: Opportunity; category: Category; style: StyleProp<ViewStyle> }) {
  const photo = opportunity.photos[0];
  return (
    <View style={[center, { borderRadius: 16, overflow: "hidden", backgroundColor: tint(category.color) }, style]}>
      {photo ? <Photo src={photo.url} /> : <CategoryIcon icon={category.icon} color={category.color} size={32} />}
    </View>
  );
}

export function OpportunityCard({ opportunity: o, category, today }: { opportunity: OpportunityWithDistance; category: Category; today: IsoDate }) {
  return (
    <Tap onPress={() => openOpportunity(o.id)} aria-label={`${o.title}, ${o.location.neighborhood}, ${formatBudget(o.budget)}`} style={[card, { flexDirection: "row", gap: 14, padding: 12 }]}>
      <OpportunityThumb opportunity={o} category={category} style={{ width: 96, minHeight: 112 }} />
      <View style={{ flex: 1, gap: 5 }}>
        <View style={[wrap, { alignItems: "center", justifyContent: "space-between", gap: 6 }]}>
          <CategoryTag category={category} />
          {o.isMine
            ? <Badge tone={o.status === "aberta" ? "brand" : "success"}>{o.status === "aberta" ? "Seu anúncio" : statusLabels[o.status]}</Badge>
            : <Muted size={12}>{formatRelativePast(o.publishedAt, today)}</Muted>}
        </View>
        <T weight="bold" numberOfLines={2}>{o.title}</T>
        <IconText icon={MapPin} lines={1}>{o.location.neighborhood} · {formatDistance(o.distanceKm)}</IconText>
        <View style={{ marginTop: "auto", paddingTop: 3, gap: 3 }}>
          <T weight="extrabold" color={colors.brand700}>{formatBudget(o.budget)}</T>
          <View style={[wrap, { columnGap: 12, rowGap: 2 }]}>
            <IconText icon={CalendarDays}>{formatDate(o.startDate)}</IconText>
            <IconText icon={Send}>{plural(o.proposalCount, "proposta", "propostas")}</IconText>
          </View>
        </View>
      </View>
    </Tap>
  );
}
