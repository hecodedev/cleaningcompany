"use client";

import { List, Map as MapIcon, SearchX, SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import { CategoryChips } from "@/components/category-chips";
import { PageHeader } from "@/components/layout/page-header";
import { SearchError } from "@/components/live/search-error";
import { useSearch } from "@/components/live/use-search";
import { useActivity, useSession } from "@/components/providers";
import { Button, ButtonLink } from "@/components/ui/button";
import { searchOpportunitiesAction } from "@/server/actions";
import { Dialog } from "@/components/ui/dialog";
import { Field, Select } from "@/components/ui/field";
import { chipClass, EmptyState } from "@/components/ui/primitives";
import { useUrlState } from "@/components/use-url-state";
import { mergeOpportunities } from "@/domain/activity";
import { budgetOptions, dateOptions, distanceOptions, filterOpportunities, withDistance, type OpportunityFilters } from "@/domain/filters";
import { plural } from "@/domain/format";
import type { Category, IsoDate, Neighborhood, Opportunity } from "@/domain/types";
import { OpportunityCard } from "./opportunity-card";
import { OpportunityMap } from "./opportunity-map";

interface Props {
  opportunities: Opportunity[];
  categories: Category[];
  neighborhoods: Neighborhood[];
  defaultOrigin: Neighborhood;
  today: IsoDate;
}

export function OpportunitiesExplorer({ opportunities, categories, neighborhoods, defaultOrigin, today }: Props) {
  const { state } = useActivity();
  const { get, update } = useUrlState();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const view = get("ver") === "lista" ? "lista" : "mapa";
  const origin = neighborhoods.find((n) => n.id === get("local")) ?? defaultOrigin;
  const sort = get("ordem") === "recentes" ? "recentes" : "perto";
  const filters: OpportunityFilters = {
    categoryId: categories.some((c) => c.id === get("categoria")) ? get("categoria") : "",
    maxDistanceKm: distanceOptions.find((d) => String(d) === get("distancia")) ?? null,
    budget: budgetOptions.find((b) => b.id === get("orcamento"))?.id ?? "",
    withinDays: dateOptions.find((d) => d.id === get("data"))?.days ?? null,
  };
  const { categoryId, maxDistanceKm, budget, withinDays } = filters;

  const { live } = useSession();
  const filtered = Boolean(categoryId || maxDistanceKm || budget || withinDays);
  // No modo real, filtros e raio são aplicados no banco (PostGIS).
  const search = useSearch({ originId: origin.id, ...filters }, live && filtered, opportunities, searchOpportunitiesAction);
  const source = search.data;

  const results = useMemo(() => {
    const all = withDistance(mergeOpportunities(source, state), origin.center);
    const filtered = live ? all : filterOpportunities(all, { categoryId, maxDistanceKm, budget, withinDays }, today);
    return sort === "perto"
      ? filtered.sort((a, b) => a.distanceKm - b.distanceKm)
      : filtered.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  }, [source, live, state, origin, categoryId, maxDistanceKm, budget, withinDays, today, sort]);

  const byId = new Map(categories.map((c) => [c.id, c]));
  const extraCount = [maxDistanceKm, budget, withinDays].filter(Boolean).length;
  const anyFilter = extraCount > 0 || Boolean(categoryId);
  const clear = () => update({ categoria: null, distancia: null, orcamento: null, data: null });
  const countLabel = search.loading ? "Buscando…" : plural(results.length, "oportunidade", "oportunidades");

  const groups = [
    { key: "distancia", label: "Distância máxima", value: maxDistanceKm ? String(maxDistanceKm) : "", options: distanceOptions.map((d) => ({ id: String(d), label: `Até ${d} km` })) },
    { key: "orcamento", label: "Orçamento", value: budget, options: budgetOptions.map((b) => ({ id: b.id as string, label: b.label as string })) },
    { key: "data", label: "Início desejado", value: withinDays ? String(withinDays) : "", options: dateOptions.map((d) => ({ id: d.id as string, label: d.label as string })) },
  ];

  const originOptions = neighborhoods.map((n) => <option key={n.id} value={n.id}>{n.name}</option>);
  const setOrigin = (id: string) => update({ local: id === defaultOrigin.id ? null : id });

  const empty = (compact?: boolean) => live && !anyFilter ? (
    <EmptyState compact={compact} icon={SearchX} title="Nenhuma oportunidade aberta"
      description="Ainda não há serviços publicados na sua região."
      action={<ButtonLink href="/publicar">Publicar serviço</ButtonLink>} />
  ) : (
    <EmptyState
      compact={compact}
      icon={SearchX}
      title="Nenhuma oportunidade encontrada"
      description="Tente aumentar a distância ou remover algum filtro para ver mais serviços."
      action={<Button onClick={clear}>Limpar filtros</Button>}
    />
  );

  return (
    <div className="container-page pt-5 md:pt-8">
      <PageHeader
        title="Oportunidades"
        description={`Perto de ${origin.name} · locais aproximados`}
        action={
          <div role="group" aria-label="Modo de visualização" className="grid grid-cols-2 rounded-full bg-white p-1 shadow-card">
            {([["mapa", "Mapa", MapIcon], ["lista", "Lista", List]] as const).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                aria-pressed={view === id}
                onClick={() => update({ ver: id === "mapa" ? null : id })}
                className={`flex min-h-10 items-center justify-center gap-1.5 rounded-full px-3.5 text-sm sm:px-6 font-semibold transition ${view === id ? "bg-brand-600 text-white" : "text-muted hover:text-ink"}`}
              >
                <Icon className="hidden size-4 sm:block" aria-hidden />
                {label}
              </button>
            ))}
          </div>
        }
      />

      <CategoryChips categories={categories} value={categoryId} onChange={(id) => update({ categoria: id })} />

      <div className="mt-4 hidden gap-3 lg:grid lg:grid-cols-4">
        <Field id="f-local" label="Perto de">
          <Select id="f-local" value={origin.id} onChange={(e) => setOrigin(e.target.value)}>{originOptions}</Select>
        </Field>
        {groups.map((g) => (
          <Field key={g.key} id={`f-${g.key}`} label={g.label}>
            <Select id={`f-${g.key}`} value={g.value} onChange={(e) => update({ [g.key]: e.target.value })}>
              <option value="">Qualquer</option>
              {g.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </Select>
          </Field>
        ))}
      </div>

      <div className="my-3 flex min-h-11 flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <Button variant="secondary" className="lg:hidden" onClick={() => setFiltersOpen(true)}>
            <SlidersHorizontal className="size-4" aria-hidden />
            Filtros
            {extraCount > 0 && <span className="grid size-5 place-items-center rounded-full bg-brand-600 text-xs text-white">{extraCount}</span>}
          </Button>
          <p className="text-sm font-semibold" aria-live="polite">{countLabel}</p>
        </div>
        <div className="flex items-center gap-2">
          {anyFilter && results.length > 0 && <Button variant="ghost" size="sm" onClick={clear}>Limpar filtros</Button>}
          {view === "lista" && (
            <select
              aria-label="Ordenar oportunidades"
              value={sort}
              onChange={(e) => update({ ordem: e.target.value === "perto" ? null : e.target.value })}
              className="min-h-10 rounded-full border border-line bg-white px-3 text-sm font-semibold"
            >
              <option value="perto">Mais perto</option>
              <option value="recentes">Mais recentes</option>
            </select>
          )}
        </div>
      </div>

      {search.error ? <SearchError message={search.error} retry={search.retry} /> : view === "mapa" ? (
        <OpportunityMap
          opportunities={results}
          categories={categories}
          origin={origin.center}
          radiusKm={maxDistanceKm}
          className="h-[max(24rem,calc(100dvh-25rem))] lg:h-[36rem]"
          empty={search.loading ? undefined : empty(true)}
        />
      ) : results.length ? (
        <ul className="grid gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
          {results.map((o) => (
            <li key={o.id}><OpportunityCard opportunity={o} category={byId.get(o.categoryId)!} today={today} /></li>
          ))}
        </ul>
      ) : search.loading ? (
        <div className="card h-40 animate-pulse" aria-label="Carregando" />
      ) : (
        empty()
      )}

      <Dialog
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filtros"
        footer={
          <>
            <Button variant="secondary" onClick={clear} disabled={!anyFilter}>Limpar</Button>
            <Button className="flex-1" onClick={() => setFiltersOpen(false)}>Ver {countLabel}</Button>
          </>
        }
      >
        <div className="space-y-6">
          <Field id="m-local" label="Perto de">
            <Select id="m-local" value={origin.id} onChange={(e) => setOrigin(e.target.value)}>{originOptions}</Select>
          </Field>
          {groups.map((g) => (
            <fieldset key={g.key}>
              <legend className="mb-2.5 text-sm font-semibold">{g.label}</legend>
              <div className="flex flex-wrap gap-2">
                {[{ id: "", label: "Qualquer" }, ...g.options].map((o) => (
                  <button key={o.id} type="button" aria-pressed={g.value === o.id} className={chipClass(g.value === o.id)} onClick={() => update({ [g.key]: o.id })}>
                    {o.label}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </Dialog>
    </div>
  );
}
