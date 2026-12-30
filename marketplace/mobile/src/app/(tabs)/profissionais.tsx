import { FlatList, TextInput, View } from "react-native";
import { CategoryChips } from "@/components/category";
import { PageHeader, TabScreen } from "@/components/layout/screen";
import { ProfessionalCard } from "@/components/professionals/professional-card";
import { useCatalog, useExplore, useShortcuts } from "@/components/providers";
import { ChipGroup, inputText, Select } from "@/components/ui/field";
import { Search, UserSearch, X } from "@/components/ui/icons";
import { Button, Chip, EmptyState, IconButton, T } from "@/components/ui/primitives";
import { filterProfessionals, sortOptions, type ProfessionalFilters, type ProfessionalSort } from "@/domain/filters";
import { plural } from "@/domain/format";
import { hasProfessionalFilters, professionalPreset } from "@/lib/filters";
import { colors, GUTTER, row, shadows } from "@/theme";

const sorts = sortOptions.map((s) => ({ value: s.id, label: s.label }));

export default function ProfessionalsRoute() {
  return <TabScreen><Explorer /></TabScreen>;
}

function Explorer() {
  const { professionals, categories, neighborhoods } = useCatalog();
  const { professionals: f, setProfessionals } = useExplore();
  const go = useShortcuts();
  const set = (patch: Partial<ProfessionalFilters>) => setProfessionals((p) => ({ ...p, ...patch }));
  const clear = () => setProfessionals(professionalPreset());
  const results = filterProfessionals(professionals, f, categories);

  const header = (
    <View style={{ gap: 12, paddingTop: 16, paddingBottom: 8 }}>
      <PageHeader title="Profissionais" description="Compare avaliações, portfólio e preços de quem atende no seu bairro." />
      <View style={[row, { gap: 10, minHeight: 50, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, paddingLeft: 16, paddingRight: 4, boxShadow: shadows.card }]}>
        <Search size={20} color={colors.muted} />
        <TextInput
          aria-label="Buscar profissional ou serviço"
          placeholder="Ex.: eletricista, vazamento, pintura"
          placeholderTextColor={colors.placeholder}
          value={f.query}
          onChangeText={(query) => set({ query })}
          returnKeyType="search"
          autoCorrect={false}
          cursorColor={colors.brand600}
          style={inputText}
        />
        {!!f.query && <IconButton plain icon={X} label="Limpar busca" onPress={() => set({ query: "" })} />}
      </View>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Select compact style={{ flex: 1 }} label="Bairro atendido" value={f.neighborhoodId} onChange={(neighborhoodId) => set({ neighborhoodId })} options={[{ value: "", label: "Toda a cidade" }, ...neighborhoods.map((n) => ({ value: n.id, label: n.name }))]} />
        <Select compact style={{ flex: 1 }} label="Ordenar profissionais" value={f.sort} onChange={(v) => set({ sort: v as ProfessionalSort })} options={sorts} />
      </View>
      <CategoryChips categories={categories} value={f.categoryId} onChange={(categoryId) => set({ categoryId })} />
      <ChipGroup>
        <Chip label="Disponíveis agora" active={f.onlyAvailable} onPress={() => set({ onlyAvailable: !f.onlyAvailable })} />
        <Chip label="Verificados" active={f.onlyVerified} onPress={() => set({ onlyVerified: !f.onlyVerified })} />
      </ChipGroup>
      <View style={[row, { justifyContent: "space-between", minHeight: 44 }]}>
        <T size={14} weight="semibold" aria-live="polite" testID="pro-count">{plural(results.length, "profissional", "profissionais")}</T>
        {hasProfessionalFilters(f) && results.length > 0 && <Button variant="ghost" size="sm" onPress={clear}>Limpar filtros</Button>}
      </View>
    </View>
  );

  return (
    <FlatList
      data={results}
      keyExtractor={(p) => p.id}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      ListHeaderComponent={header}
      ListEmptyComponent={
        <EmptyState
          icon={UserSearch}
          title="Nenhum profissional encontrado"
          description="Tente outro termo ou remova filtros. Você também pode publicar o serviço e receber propostas."
          action={
            <>
              <Button onPress={clear}>Limpar filtros</Button>
              <Button variant="secondary" onPress={() => go.publish(f.categoryId)}>Publicar serviço</Button>
            </>
          }
        />
      }
      contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: 28 }}
      ItemSeparatorComponent={Separator}
      renderItem={({ item }) => <ProfessionalCard pro={item} />}
    />
  );
}

const Separator = () => <View style={{ height: 12 }} />;
