import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { CategoryIcon } from "@/components/category";
import { NotFound } from "@/components/layout/not-found";
import { BackButton, DetailScreen } from "@/components/layout/screen";
import { AvailabilityBadge, Price, VerifiedIcon } from "@/components/professionals/professional-card";
import { LoadError, useCatalog, useShortcuts } from "@/components/providers";
import { PhotoGrid } from "@/components/ui/gallery";
import { BadgeCheck, CircleCheck, Clock, Images, MapPin, MessageSquareText, ShieldAlert, ShieldQuestion } from "@/components/ui/icons";
import { Avatar, Badge, Button, Card, EmptyState, IconText, LinkText, Loading, Muted, Photo, Rating, Stars, T, Tap } from "@/components/ui/primitives";
import { billingLabels, formatLongDate, formatMoney, formatRating, plural } from "@/domain/format";
import type { ProfessionalProfile } from "@/domain/types";
import { useQuery } from "@/lib/use-query";
import { catalog } from "@/services";
import { card, colors, divider, GUTTER, row, shadows, wrap } from "@/theme";

const tabs = [
  { id: "sobre", label: "Sobre" },
  { id: "portfolio", label: "Portfólio" },
  { id: "precos", label: "Preços" },
  { id: "avaliacoes", label: "Avaliações" },
] as const;
type TabId = (typeof tabs)[number]["id"];
const week = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

function VerificationBadge({ status }: { status: ProfessionalProfile["verification"] }) {
  if (status === "verificado") return <Badge tone="brand" icon={BadgeCheck}>Identidade verificada</Badge>;
  if (status === "em_analise") return <Badge tone="warning" icon={ShieldQuestion}>Verificação em análise</Badge>;
  return <Badge icon={ShieldAlert}>Não verificado</Badge>;
}

export default function ProfessionalRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useQuery(id, () => catalog.getProfessional(id));
  if (query.error) return <DetailScreen fallback="/profissionais"><LoadError retry={query.retry} /></DetailScreen>;
  if (query.data === undefined) return <DetailScreen fallback="/profissionais"><Loading /></DetailScreen>;
  if (query.data === null) return <NotFound />;
  return <Profile pro={query.data} />;
}

function Profile({ pro }: { pro: ProfessionalProfile }) {
  const data = useCatalog();
  const go = useShortcuts();
  const categories = pro.categoryIds.flatMap((c) => data.categoryById.get(c) ?? []);
  const neighborhoods = data.neighborhoods.filter((n) => pro.neighborhoodIds.includes(n.id));
  const gallery = [{ url: pro.photo, alt: `Foto de ${pro.name}` }, ...pro.portfolio.slice(0, 4)];
  const [active, setActive] = useState(0);
  const [tab, setTab] = useState<TabId>("sobre");
  const regions = [...new Set(neighborhoods.map((n) => n.region))];
  const models = [...new Set(pro.prices.map((p) => billingLabels[p.model]))].join(", ");
  const stats = [
    { value: plural(pro.experienceYears, "ano", "anos"), label: "Experiência" },
    { value: String(pro.completedJobs), label: "Serviços feitos" },
    { value: pro.rating === null ? "–" : formatRating(pro.rating), label: "Avaliação" },
  ];

  return (
    <DetailScreen bare>
      <View style={{ aspectRatio: 5 / 4, maxHeight: 420, backgroundColor: colors.line, overflow: "hidden" }}>
        <Photo src={gallery[active].url} alt={gallery[active].alt} top />
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 130, pointerEvents: "none" }}>
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#000" stopOpacity={0} />
                <Stop offset="1" stopColor="#000" stopOpacity={0.55} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#fade)" />
          </Svg>
        </View>
        <View style={{ position: "absolute", top: 16, left: 16 }}><BackButton fallback="/profissionais" /></View>
        {gallery.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ position: "absolute", left: 0, right: 0, bottom: 12 }} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 4, gap: 8 }}>
            {gallery.map((g, i) => (
              <Pressable key={i} role="button" aria-label={`Mostrar: ${g.alt}`} aria-selected={active === i} onPress={() => setActive(i)} style={{ width: 58, height: 58, borderRadius: 14, borderWidth: 3, borderColor: active === i ? colors.brand600 : "transparent", overflow: "hidden", opacity: active === i ? 1 : 0.85 }}>
                <View style={{ flex: 1, borderRadius: 11, borderWidth: 2, borderColor: colors.white, overflow: "hidden" }}>
                  <Photo src={g.url} />
                </View>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>

      <View style={{ paddingHorizontal: GUTTER, paddingTop: 20 }}>
        <View style={[wrap, { gap: 8 }]}>
          <VerificationBadge status={pro.verification} />
          <AvailabilityBadge status={pro.availability} />
        </View>
        <View style={[row, { gap: 8, marginTop: 12 }]}>
          <T heading size={24} weight="extrabold" style={{ flexShrink: 1 }}>{pro.name}</T>
          <VerifiedIcon status={pro.verification} size={24} />
        </View>
        <Muted size={15} style={{ marginTop: 2 }}>{pro.headline}</Muted>
        <View style={[wrap, { alignItems: "center", columnGap: 16, rowGap: 4, marginTop: 8 }]}>
          <Rating value={pro.rating} count={pro.reviewCount} />
          <IconText icon={MapPin} size={14}>{regions.join(", ")}</IconText>
        </View>

        <View style={[card, { flexDirection: "row", marginTop: 20, paddingVertical: 16 }]}>
          {stats.map((s, i) => (
            <View key={s.label} style={[{ flex: 1, alignItems: "center", paddingHorizontal: 6 }, i > 0 && { borderLeftWidth: 1, borderLeftColor: colors.line }]}>
              <T size={18} weight="extrabold">{s.value}</T>
              <Muted size={12} align="center">{s.label}</Muted>
            </View>
          ))}
        </View>

        <Card style={{ marginTop: 16, padding: 16, gap: 12 }}>
          <View style={[wrap, { alignItems: "center", justifyContent: "space-between", gap: 12 }]}>
            <View style={{ flexShrink: 1 }}>
              <Muted size={12}>{pro.referencePrice.label}</Muted>
              <Price pro={pro} />
            </View>
            <Button style={{ flexGrow: 1 }} onPress={() => go.publish(pro.categoryIds[0])}>Pedir orçamento</Button>
          </View>
          <Muted size={12}>Publique seu serviço na categoria {categories[0]?.name} para receber propostas de profissionais da região.</Muted>
        </Card>

        <View role="tablist" aria-label="Seções do perfil" style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 20, borderBottomWidth: 1, borderBottomColor: colors.line }}>
          {tabs.map((t) => (
            <Pressable key={t.id} role="tab" aria-selected={tab === t.id} aria-label={t.label} onPress={() => setTab(t.id)} style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: 6, borderBottomWidth: 2, borderBottomColor: tab === t.id ? colors.brand600 : "transparent" }}>
              <T size={14} weight="semibold" color={tab === t.id ? colors.brand700 : colors.muted}>{t.label}</T>
            </Pressable>
          ))}
        </View>

        <View style={{ gap: 22, paddingTop: 20 }}>
          {tab === "sobre" && (
            <>
              <Muted size={15} style={{ lineHeight: 24 }}>{pro.bio}</Muted>
              <View style={{ gap: 12 }}>
                <T heading size={16} weight="bold">Categorias</T>
                <View style={[wrap, { gap: 8 }]}>
                  {categories.map((c) => (
                    <Tap key={c.id} onPress={() => go.professionals({ categoryId: c.id })} aria-label={`Ver profissionais em ${c.name}`} style={[row, { gap: 8, minHeight: 44, borderRadius: 999, backgroundColor: colors.white, paddingHorizontal: 16, boxShadow: shadows.card }]}>
                      <CategoryIcon icon={c.icon} color={c.color} size={16} />
                      <T size={14} weight="semibold">{c.name}</T>
                    </Tap>
                  ))}
                </View>
              </View>
              <Card style={{ gap: 6 }}>
                <T heading size={16} weight="bold">Disponibilidade</T>
                <IconText icon={Clock} size={14}>{pro.schedule.hours}</IconText>
                <View style={{ flexDirection: "row", gap: 5, marginTop: 10 }}>
                  {week.map((d) => {
                    const on = pro.schedule.days.includes(d);
                    return (
                      <View key={d} accessible aria-label={`${d}: ${on ? "atende" : "não atende"}`} style={{ flex: 1, alignItems: "center", borderRadius: 10, paddingVertical: 9, backgroundColor: on ? colors.brand600 : colors.canvas }}>
                        <T size={11} weight="semibold" color={on ? colors.white : colors.muted} style={!on && { textDecorationLine: "line-through" }}>{d}</T>
                      </View>
                    );
                  })}
                </View>
                {pro.availability === "indisponivel" && <Muted style={{ marginTop: 6 }}>A agenda está cheia no momento.</Muted>}
              </Card>
              <View style={{ gap: 12 }}>
                <T heading size={16} weight="bold">Regiões atendidas</T>
                {regions.map((r) => (
                  <View key={r} style={{ gap: 8 }}>
                    <Muted weight="semibold">{r}</Muted>
                    <View style={[wrap, { gap: 8 }]}>
                      {neighborhoods.filter((n) => n.region === r).map((n) => (
                        <View key={n.id} style={{ borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, paddingHorizontal: 12, paddingVertical: 6 }}>
                          <T size={14}>{n.name}</T>
                        </View>
                      ))}
                    </View>
                  </View>
                ))}
              </View>
              {pro.portfolio.length > 0 && (
                <View style={{ gap: 6 }}>
                  <View style={[row, { justifyContent: "space-between" }]}>
                    <T heading size={16} weight="bold">Trabalhos recentes</T>
                    <LinkText chevron={false} onPress={() => setTab("portfolio")}>Ver portfólio</LinkText>
                  </View>
                  <PhotoGrid photos={pro.portfolio.slice(0, 3)} columns={3} />
                </View>
              )}
            </>
          )}

          {tab === "portfolio" && (pro.portfolio.length
            ? <PhotoGrid photos={pro.portfolio} />
            : <EmptyState icon={Images} title="Portfólio vazio" description={`${pro.name.split(" ")[0]} ainda não adicionou fotos de trabalhos.`} />)}

          {tab === "precos" && (
            <Card>
              <T heading size={16} weight="bold">Preços de referência</T>
              <Muted style={{ marginTop: 4, marginBottom: 8 }}>Cobrança por {models}. O valor final é definido na proposta.</Muted>
              {pro.prices.map((p, i) => (
                <View key={p.label} style={[row, { justifyContent: "space-between", gap: 16, paddingVertical: 12 }, i > 0 && divider]}>
                  <T size={14} style={{ flex: 1 }}>{p.label}</T>
                  <T size={14} weight="bold">{formatMoney(p.amount)}<Muted> /{billingLabels[p.model]}</Muted></T>
                </View>
              ))}
            </Card>
          )}

          {tab === "avaliacoes" && (pro.rating === null ? (
            <EmptyState icon={MessageSquareText} title="Ainda sem avaliações" description="As avaliações aparecem aqui depois que este profissional concluir serviços pela plataforma." />
          ) : (
            <>
              <Card style={{ gap: 20 }}>
                <View style={{ alignItems: "center", gap: 4 }}>
                  <T size={36} weight="extrabold">{formatRating(pro.rating)}</T>
                  <Stars value={pro.rating} />
                  <Muted>{plural(pro.reviewCount, "avaliação", "avaliações")}</Muted>
                </View>
                <View style={{ gap: 6 }}>
                  {[5, 4, 3, 2, 1].map((n) => {
                    const count = pro.reviews.filter((r) => r.rating === n).length;
                    return (
                      <View key={n} accessible aria-label={`${n} estrelas: ${count}`} style={[row, { gap: 8 }]}>
                        <Muted size={12} style={{ width: 12 }}>{n}</Muted>
                        <View style={{ flex: 1, height: 8, borderRadius: 4, overflow: "hidden", backgroundColor: colors.canvas }}>
                          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.star, width: `${Math.min(100, (count / Math.max(pro.reviewCount, 1)) * 100)}%` }} />
                        </View>
                        <Muted size={12} align="right" style={{ width: 20 }}>{count}</Muted>
                      </View>
                    );
                  })}
                </View>
              </Card>
              <IconText icon={CircleCheck} size={14} color={colors.success}>Somente clientes com serviço concluído podem avaliar.</IconText>
              <View style={{ gap: 12 }}>
                {pro.reviews.map((r) => (
                  <Card key={r.id} style={{ gap: 12 }}>
                    <View style={[row, { gap: 10 }]}>
                      <Avatar name={r.authorName} size={40} />
                      <View style={{ flex: 1 }}>
                        <T weight="semibold">{r.authorName}</T>
                        <Muted size={12}>{formatLongDate(r.date)}</Muted>
                      </View>
                      <Stars value={r.rating} size={13} />
                    </View>
                    <T size={14} style={{ lineHeight: 22 }}>{r.comment}</T>
                    <IconText icon={CircleCheck} color={colors.success} weight="medium">Serviço concluído: {r.jobTitle}</IconText>
                  </Card>
                ))}
              </View>
            </>
          ))}
        </View>
      </View>
    </DetailScreen>
  );
}
