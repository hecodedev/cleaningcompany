import { useMemo, useState } from "react";
import { Keyboard, ScrollView, TextInput, View } from "react-native";
import { CategoryTile, HScroll } from "@/components/category";
import { Logo, screenPadding, TabScreen } from "@/components/layout/screen";
import { OpportunityCard } from "@/components/opportunities/opportunity-card";
import { OpportunityMap } from "@/components/opportunities/opportunity-map";
import { FeaturedProfessionalCard } from "@/components/professionals/professional-card";
import { useActivity, useCatalog, useShortcuts } from "@/components/providers";
import { inputText } from "@/components/ui/field";
import { ArrowRight, BriefcaseBusiness, MapPin, Search, Wrench, type LucideIcon } from "@/components/ui/icons";
import { Muted, SectionHeader, T, Tap } from "@/components/ui/primitives";
import { marketLabel } from "@/config/market";
import { mergeOpportunities } from "@/domain/activity";
import { withDistance } from "@/domain/filters";
import { plural } from "@/domain/format";
import { card, center, colors, row, shadows, wrap } from "@/theme";

const NEARBY_KM = 6;

export default function HomeRoute() {
  return <TabScreen><Home /></TabScreen>;
}

function PathCard({ title, text, icon: Icon, primary, onPress }: { title: string; text: string; icon: LucideIcon; primary?: boolean; onPress: () => void }) {
  return (
    <Tap onPress={onPress} aria-label={`${title}. ${text}`} style={[card, { flex: 1, gap: 12, padding: 14, borderRadius: 24 }, primary && { backgroundColor: colors.brand600, boxShadow: shadows.brand }]}>
      <View style={[center, { width: 44, height: 44, borderRadius: 16, backgroundColor: primary ? "rgba(255,255,255,0.16)" : colors.brand50 }]}>
        <Icon size={20} color={primary ? colors.white : colors.brand600} />
      </View>
      <View style={{ gap: 2 }}>
        <T size={16} weight="bold" color={primary ? colors.white : colors.ink}>{title}</T>
        <T size={12} color={primary ? colors.brand50 : colors.muted}>{text}</T>
      </View>
    </Tap>
  );
}

function Home() {
  const { market, categories, categoryById, professionals, opportunities, origin, today } = useCatalog();
  const { state } = useActivity();
  const go = useShortcuts();
  const [query, setQuery] = useState("");

  const all = useMemo(() => withDistance(mergeOpportunities(opportunities, state), origin.center), [opportunities, state, origin]);
  const nearby = useMemo(() => all.filter((o) => o.distanceKm <= NEARBY_KM && o.status === "aberta"), [all]);

  const search = () => {
    Keyboard.dismiss();
    go.professionals({ query: query.trim() });
    setQuery("");
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[screenPadding, { gap: 32, paddingTop: 14 }]}>
      <View>
        <View style={[wrap, { alignItems: "center", justifyContent: "space-between", gap: 8 }]}>
          <Logo />
          <View style={[row, { gap: 4, borderRadius: 999, backgroundColor: colors.white, paddingHorizontal: 8, paddingVertical: 6, boxShadow: shadows.card }]}>
            <MapPin size={13} color={colors.brand600} />
            <Muted size={12} weight="semibold">{marketLabel(market)}</Muted>
          </View>
        </View>

        <T heading size={28} weight="extrabold" style={{ marginTop: 22 }}>
          De qual serviço você <T size={28} weight="extrabold" color={colors.brand600}>precisa hoje?</T>
        </T>
        <Muted size={15} style={{ marginTop: 10 }}>Profissionais autônomos do seu bairro, com avaliações de quem realmente contratou.</Muted>

        <View style={[row, { gap: 8, marginTop: 20 }]}>
          <View style={[row, { flex: 1, gap: 10, minHeight: 52, borderRadius: 999, backgroundColor: colors.white, paddingHorizontal: 16, boxShadow: shadows.card }]}>
            <Search size={20} color={colors.muted} />
            <TextInput
              aria-label="Buscar serviço"
              placeholder="Buscar eletricista, pintor…"
              placeholderTextColor={colors.placeholder}
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={search}
              returnKeyType="search"
              cursorColor={colors.brand600}
              style={inputText}
            />
          </View>
          <Tap onPress={search} aria-label="Buscar" style={[center, { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.brand600, boxShadow: shadows.brand }]}>
            <ArrowRight size={20} color={colors.white} />
          </Tap>
        </View>

        <View style={{ flexDirection: "row", gap: 12, marginTop: 20 }}>
          <PathCard primary title="Quero contratar" text="Publique um serviço e receba propostas" icon={Wrench} onPress={() => go.publish()} />
          <PathCard title="Quero trabalhar" text="Encontre serviços perto de você" icon={BriefcaseBusiness} onPress={() => go.opportunities()} />
        </View>
      </View>

      <View>
        <SectionHeader title="Categorias populares" linkLabel="Ver todas" onPress={() => go.professionals()} />
        <View style={[wrap, { rowGap: 16 }]}>
          {categories.filter((c) => c.popular).map((c) => (
            <Tap key={c.id} onPress={() => go.professionals({ categoryId: c.id })} aria-label={c.name} style={{ width: "25%", alignItems: "center", gap: 8 }}>
              <View style={[card, center, { width: 68, height: 68, borderRadius: 22 }]}>
                <CategoryTile category={c} size={44} />
              </View>
              <T size={12} weight="semibold" align="center">{c.shortName}</T>
            </Tap>
          ))}
        </View>
      </View>

      <View>
        <SectionHeader title="Profissionais em destaque" onPress={() => go.professionals()} />
        <HScroll gap={12} pad={14}>
          {professionals.filter((p) => p.featured).slice(0, 4).map((p) => <FeaturedProfessionalCard key={p.id} pro={p} />)}
        </HScroll>
      </View>

      <View>
        <SectionHeader title="Oportunidades perto de você" linkLabel="Abrir mapa" onPress={() => go.opportunities()} />
        <Muted style={{ marginTop: -8, marginBottom: 14 }}>
          {plural(nearby.length, "serviço aberto", "serviços abertos")} a até {NEARBY_KM} km de {origin.name}. Toque em um marcador.
        </Muted>
        <OpportunityMap opportunities={nearby} origin={origin.center} preview style={{ height: 384 }} />
      </View>

      <View>
        <SectionHeader title="Oportunidades recentes" linkLabel="Ver todas" onPress={() => go.opportunities({ view: "lista", sort: "recentes" })} />
        <View style={{ gap: 12 }}>
          {all.slice(0, 6).map((o) => <OpportunityCard key={o.id} opportunity={o} category={categoryById.get(o.categoryId)!} today={today} />)}
        </View>
      </View>
    </ScrollView>
  );
}
