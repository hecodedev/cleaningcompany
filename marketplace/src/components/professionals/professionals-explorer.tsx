"use client";

import { Search, UserSearch, X } from "lucide-react";
import { useState } from "react";
import { CategoryChips } from "@/components/category-chips";
import { PageHeader } from "@/components/layout/page-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { chipClass, EmptyState } from "@/components/ui/primitives";
import { useUrlState } from "@/components/use-url-state";
import { SearchError } from "@/components/live/search-error";
import { useSearch } from "@/components/live/use-search";
import { useSession } from "@/components/providers";
import { searchProfessionalsAction } from "@/server/actions";
import { filterProfessionals, sortOptions } from "@/domain/filters";
import { plural } from "@/domain/format";
import type { Category, Neighborhood, ProfessionalSummary } from "@/domain/types";
import { ProfessionalCard } from "./professional-card";

interface Props {
  professionals: ProfessionalSummary[];
  categories: Category[];
  neighborhoods: Neighborhood[];
}

export function ProfessionalsExplorer({ professionals, categories, neighborhoods }: Props) {
  const { get, update } = useUrlState();
  const [query, setQuery] = useState(() => get("q"));

  const categoryId = categories.some((c) => c.id === get("categoria")) ? get("categoria") : "";
  const neighborhoodId = neighborhoods.some((n) => n.id === get("bairro")) ? get("bairro") : "";
  const onlyAvailable = get("disponivel") === "1";
  const onlyVerified = get("verificado") === "1";
  const sort = sortOptions.find((s) => s.id === get("ordem"))?.id ?? "relevancia";

  const { live, user } = useSession();
  const filters = { query, categoryId, neighborhoodId, onlyAvailable, onlyVerified, sort };
  const anyFilter = Boolean(query || categoryId || neighborhoodId || onlyAvailable || onlyVerified);
  const search = useSearch({ ...filters, query: query.trim().slice(0, 100) },
    live && (anyFilter || sort !== "relevancia"), professionals, searchProfessionalsAction, 250);
  const results = live ? search.data : filterProfessionals(professionals, filters, categories);

  const changeQuery = (q: string) => {
    setQuery(q);
    update({ q: q.trim() ? q : null });
  };
  const clear = () => {
    setQuery("");
    update({}, true);
  };

  return (
    <div className="container-page pt-6 md:pt-10">
      <PageHeader title="Profissionais" description="Compare avaliações, portfólio e preços de quem atende no seu bairro." />

      <div className="grid gap-3 md:grid-cols-[1fr_16rem_15rem]">
        <div className="relative" role="search">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            aria-label="Buscar profissional ou serviço"
            placeholder="Ex.: eletricista, vazamento, pintura"
            value={query}
            onChange={(e) => changeQuery(e.target.value)}
            className="h-12 w-full rounded-full border border-line bg-white pr-12 pl-12 text-base shadow-card placeholder:text-slate-500 focus:border-brand-500 focus:ring-4 focus:ring-brand-100 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button type="button" aria-label="Limpar busca" onClick={() => changeQuery("")} className="absolute top-1/2 right-1 grid size-10 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-canvas">
              <X className="size-4" aria-hidden />
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 md:contents">
          <Select className="[&_select]:px-3 [&_select]:pr-8 [&_svg]:right-2.5" aria-label="Bairro atendido" value={neighborhoodId} onChange={(e) => update({ bairro: e.target.value })}>
            <option value="">Toda a cidade</option>
            {neighborhoods.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
          </Select>
          <Select className="[&_select]:px-3 [&_select]:pr-8 [&_svg]:right-2.5" aria-label="Ordenar profissionais" value={sort} onChange={(e) => update({ ordem: e.target.value === "relevancia" ? null : e.target.value })}>
            {sortOptions.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </Select>
        </div>
      </div>

      <div className="mt-4">
        <CategoryChips categories={categories} value={categoryId} onChange={(id) => update({ categoria: id })} />
      </div>

      <div className="my-4 flex flex-wrap items-center gap-2">
        <button type="button" aria-pressed={onlyAvailable} className={chipClass(onlyAvailable)} onClick={() => update({ disponivel: onlyAvailable ? null : "1" })}>Disponíveis agora</button>
        <button type="button" aria-pressed={onlyVerified} className={chipClass(onlyVerified)} onClick={() => update({ verificado: onlyVerified ? null : "1" })}>Verificados</button>
        <div className="flex w-full items-center justify-between gap-2 sm:ml-auto sm:w-auto">
          <p className="py-2 text-sm font-semibold" aria-live="polite">{search.loading ? "Buscando…" : plural(results.length, "profissional", "profissionais")}</p>
          {anyFilter && <Button variant="ghost" size="sm" onClick={clear}>Limpar filtros</Button>}
        </div>
      </div>

      {search.error ? <SearchError message={search.error} retry={search.retry} /> : results.length ? (
        <ul className="grid gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
          {results.map((p) => <li key={p.id} className="min-w-0"><ProfessionalCard pro={p} /></li>)}
        </ul>
      ) : search.loading ? (
        <div className="card h-40 animate-pulse" aria-label="Carregando" />
      ) : live && !anyFilter ? (
        <EmptyState icon={UserSearch} title="Nenhum profissional cadastrado ainda"
          description="Publique seu serviço para receber propostas ou cadastre-se como profissional."
          action={<>
            <ButtonLink href="/publicar">Publicar serviço</ButtonLink>
            {!user?.isProfessional && <ButtonLink variant="secondary" href="/conta/profissional">Quero trabalhar</ButtonLink>}
          </>} />
      ) : (
        <EmptyState
          icon={UserSearch}
          title="Nenhum profissional encontrado"
          description="Tente outro termo ou remova filtros. Você também pode publicar o serviço e receber propostas."
          action={
            <>
              <Button onClick={clear}>Limpar filtros</Button>
              <ButtonLink variant="secondary" href={categoryId ? `/publicar?categoria=${categoryId}` : "/publicar"}>Publicar serviço</ButtonLink>
            </>
          }
        />
      )}
    </div>
  );
}
