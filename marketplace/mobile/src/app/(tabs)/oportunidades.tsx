import { useMemo, useState } from "react";
import { FlatList, View } from "react-native";
import { CategoryChips } from "@/components/category";
import { PageHeader, TabScreen } from "@/components/layout/screen";
import { OpportunityCard } from "@/components/opportunities/opportunity-card";
import { OpportunityMap } from "@/components/opportunities/opportunity-map";
import { useActivity, useCatalog, useExplore } from "@/components/providers";
import { ChipGroup, Field, Select } from "@/components/ui/field";
import { SearchX, SlidersHorizontal } from "@/components/ui/icons";
import { Button, Chip, EmptyState, T, Tap } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/sheet";
import { mergeOpportunities } from "@/domain/activity";
import { budgetOptions, dateOptions, distanceOptions, emptyOpportunityFilters, filterOpportunities, withDistance, type OpportunityFilters } from "@/domain/filters";
import { plural } from "@/domain/format";
import { extraFilterCount, type OpportunityView } from "@/lib/filters";
import { center, colors, GUTTER, row, shadows, wrap } from "@/theme";

const sortOptions = [{ value: "perto", label: "Mais perto" }, { value: "recentes", label: "Mais recentes" }];

export default function OpportunitiesRoute() {
  return <TabScreen><Explorer /></TabScreen>;
}

function Explorer() {
  const { opportunities, categories, categoryById, neighborhoods, origin: defaultOrigin, today } = useCatalog();
  const { state } = useActivity();
  const { opportunities: current, setOpportunities } = useExplore();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { view, sort, filters } = current;
  const origin = neighborhoods.find((n) => n.id === current.originId) ?? defaultOrigin;

  const update = (patch: Partial<OpportunityView>) => setOpportunities((c) => ({ ...c, ...patch }));
  const setFilter = (patch: Partial<OpportunityFilters>) => setOpportunities((c) => ({ ...c, filters: { ...c.filters, ...patch } }));
  const clear = () => update({ filters: emptyOpportunityFilters });

  const results = useMemo(() => {
    const filtered = filterOpportunities(withDistance(mergeOpportunities(opportunities, state), origin.center), filters, today);
    return sort === "perto"
      ? filtered.sort((a, b) => a.distanceKm - b.distanceKm)
      : filtered.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  }, [opportunities, state, origin, filters, today, sort]);

  const extra = extraFilterCount(filters);
  const anyFilter = extra > 0 || !!filters.categoryId;
  const countLabel = plural(results.length, "oportunidade", "oportunidades");

  const groups = [
    { label: "Distância máxima", value: filters.maxDistanceKm ? String(filters.maxDistanceKm) : "", set: (v: string) => setFilter({ maxDistanceKm: v ? Number(v) : null }), options: distanceOptions.map((d) => ({ id: String(d), label: `Até ${d} km` })) },
    { label: "Orçamento", value: filters.budget, set: (v: string) => setFilter({ budget: v }), options: budgetOptions.map((b) => ({ id: b.id as string, label: b.label as string })) },
    { label: "Início desejado", value: filters.withinDays ? String(filters.withinDays) : "", set: (v: string) => setFilter({ withinDays: v ? Number(v) : null }), options: dateOptions.map((d) => ({ id: d.id as string, label: d.label as string })) },
  ];

  const empty = (compact?: boolean) => (
    <EmptyState compact={compact} icon={SearchX} title="Nenhuma oportunidade encontrada" description="Tente aumentar a distância ou remover algum filtro para ver mais serviços." action={<Button onPress={clear}>Limpar filtros</Button>} />
  );

  const header = (
    <View style={{ gap: 12, paddingTop: 16, paddingBottom: 12 }}>
      <PageHeader
        title="Oportunidades"
        description={`Perto de ${origin.name} · locais aproximados`}
        action={
          <View role="radiogroup" aria-label="Modo de visualização" style={[row, { borderRadius: 999, backgroundColor: colors.white, padding: 4, boxShadow: shadows.card }]}>
            {([["mapa", "Mapa"], ["lista", "Lista"]] as const).map(([id, label]) => (
              <Tap key={id} role="radio" aria-checked={view === id} aria-label={label} onPress={() => update({ view: id })} style={[center, { minHeight: 40, paddingHorizontal: 12, borderRadius: 999, backgroundColor: view === id ? colors.brand600 : "transparent" }]}>
                <T size={14} weight="semibold" color={view === id ? colors.white : colors.muted}>{label}</T>
              </Tap>
            ))}
          </View>
        }
      />
      <CategoryChips categories={categories} value={filters.categoryId} onChange={(categoryId) => setFilter({ categoryId })} />
      <View style={[wrap, { alignItems: "center", justifyContent: "space-between", gap: 8 }]}>
        <View style={[row, { gap: 12 }]}>
          <Button variant="secondary" size="sm" icon={SlidersHorizontal} badge={extra} onPress={() => setFiltersOpen(true)}>Filtros</Button>
          <T size={14} weight="semibold" aria-live="polite" testID="opp-count">{countLabel}</T>
        </View>
        <View style={[row, { gap: 4 }]}>
          {anyFilter && results.length > 0 && <Button variant="ghost" size="sm" onPress={clear} style={{ paddingHorizontal: 8 }}>Limpar filtros</Button>}
          {view === "lista" && <Select compact label="Ordenar oportunidades" value={sort} options={sortOptions} onChange={(v) => update({ sort: v as OpportunityView["sort"] })} />}
        </View>
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      {view === "mapa" ? (
        <View style={{ flex: 1, paddingHorizontal: GUTTER, paddingBottom: 12 }}>
          {header}
          <OpportunityMap opportunities={results} origin={origin.center} radiusKm={filters.maxDistanceKm} style={{ flex: 1, minHeight: 300 }} empty={empty(true)} />
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(o) => o.id}
          ListHeaderComponent={header}
          ListEmptyComponent={empty()}
          contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: 28 }}
          ItemSeparatorComponent={Separator}
          renderItem={({ item }) => <OpportunityCard opportunity={item} category={categoryById.get(item.categoryId)!} today={today} />}
        />
      )}

      <Sheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filtros"
        footer={
          <>
            <Button variant="secondary" onPress={clear} disabled={!anyFilter}>Limpar</Button>
            <Button style={{ flex: 1 }} onPress={() => setFiltersOpen(false)}>{`Ver ${countLabel}`}</Button>
          </>
        }
      >
        <View style={{ gap: 22 }}>
          <Field label="Perto de">
            <Select inline label="Perto de" value={origin.id} options={neighborhoods.map((n) => ({ value: n.id, label: n.name }))} onChange={(originId) => update({ originId })} />
          </Field>
          {groups.map((g) => (
            <View key={g.label} style={{ gap: 10 }}>
              <T size={14} weight="semibold">{g.label}</T>
              <ChipGroup>
                {[{ id: "", label: "Qualquer" }, ...g.options].map((o) => <Chip key={o.id} label={o.label} active={g.value === o.id} onPress={() => g.set(o.id)} />)}
              </ChipGroup>
            </View>
          ))}
        </View>
      </Sheet>
    </View>
  );
}

const Separator = () => <View style={{ height: 12 }} />;
