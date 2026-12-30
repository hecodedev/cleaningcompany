import { View } from "react-native";
import { availabilityLabels, billingLabels, formatMoney, plural } from "@/domain/format";
import type { AvailabilityStatus, ProfessionalSummary, VerificationStatus } from "@/domain/types";
import { openProfessional } from "@/lib/navigation";
import { card, colors, divider, row, wrap } from "@/theme";
import { BadgeCheck } from "../ui/icons";
import { Badge, Muted, Photo, Rating, T, Tap } from "../ui/primitives";

export function VerifiedIcon({ status, size = 17 }: { status: VerificationStatus; size?: number }) {
  if (status !== "verificado") return null;
  return (
    <View accessible role="img" aria-label="Perfil verificado">
      <BadgeCheck size={size} color={colors.white} fill={colors.brand600} />
    </View>
  );
}

export function AvailabilityBadge({ status }: { status: AvailabilityStatus }) {
  const tone = status === "disponivel" ? "success" : status === "agenda_parcial" ? "warning" : "neutral";
  return <Badge tone={tone}>{availabilityLabels[status]}</Badge>;
}

export function Price({ pro }: { pro: Pick<ProfessionalSummary, "referencePrice"> }) {
  return (
    <T size={16} weight="extrabold" numberOfLines={1}>
      {formatMoney(pro.referencePrice.amount)}
      <Muted size={12}>/{billingLabels[pro.referencePrice.model]}</Muted>
    </T>
  );
}

export function ProfessionalCard({ pro }: { pro: ProfessionalSummary }) {
  return (
    <Tap onPress={() => openProfessional(pro.id)} aria-label={`Ver perfil de ${pro.name}, ${pro.headline}`} style={[card, { flexDirection: "row", gap: 12, padding: 12 }]}>
      <View style={{ width: 108, minHeight: 136, borderRadius: 16, overflow: "hidden", backgroundColor: colors.line }}>
        <Photo src={pro.photo} top />
      </View>
      <View style={{ flex: 1, paddingVertical: 2, gap: 4 }}>
        <Muted size={12} weight="medium" numberOfLines={1}>{pro.headline}</Muted>
        <View style={[row, { gap: 4 }]}>
          <T size={16} weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>{pro.name}</T>
          <VerifiedIcon status={pro.verification} />
        </View>
        <View style={[wrap, { alignItems: "center", columnGap: 8 }]}>
          <Rating value={pro.rating} count={pro.reviewCount} />
          <Muted size={12}>{plural(pro.experienceYears, "ano", "anos")} de exp.</Muted>
        </View>
        <AvailabilityBadge status={pro.availability} />
        <View style={[wrap, { marginTop: "auto", paddingTop: 6, alignItems: "center", justifyContent: "space-between", gap: 6 }]}>
          <Price pro={pro} />
          <View style={{ borderRadius: 999, backgroundColor: colors.brand600, paddingHorizontal: 12, paddingVertical: 7 }}>
            <T size={12} weight="semibold" color={colors.white}>Ver perfil</T>
          </View>
        </View>
      </View>
    </Tap>
  );
}

export function FeaturedProfessionalCard({ pro }: { pro: ProfessionalSummary }) {
  return (
    <Tap onPress={() => openProfessional(pro.id)} aria-label={`Ver perfil de ${pro.name}, ${pro.headline}`} style={[card, { width: 224, padding: 10 }]}>
      <View style={{ aspectRatio: 1, borderRadius: 16, overflow: "hidden", backgroundColor: colors.line }}>
        <Photo src={pro.photo} top />
        <View style={{ position: "absolute", bottom: 8, left: 8, borderRadius: 999, backgroundColor: colors.white }}>
          <AvailabilityBadge status={pro.availability} />
        </View>
      </View>
      <View style={{ paddingHorizontal: 6, paddingTop: 12, paddingBottom: 4 }}>
        <View style={[row, { gap: 4 }]}>
          <T size={16} weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>{pro.name}</T>
          <VerifiedIcon status={pro.verification} />
        </View>
        <Muted numberOfLines={1} style={{ marginBottom: 12 }}>{pro.headline}</Muted>
        <View style={[wrap, divider, { alignItems: "center", justifyContent: "space-between", gap: 6, paddingTop: 12 }]}>
          <Rating value={pro.rating} count={pro.reviewCount} />
          <Price pro={pro} />
        </View>
      </View>
    </Tap>
  );
}
