"use client";

import { useMemo } from "react";
import { OpportunityCard } from "@/components/opportunities/opportunity-card";
import { OpportunityMap } from "@/components/opportunities/opportunity-map";
import { useActivity } from "@/components/providers";
import { Inbox } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, SectionHeader } from "@/components/ui/primitives";
import { mergeOpportunities } from "@/domain/activity";
import { NEARBY_RADIUS_KM, withDistance } from "@/domain/filters";
import { plural } from "@/domain/format";
import type { Category, IsoDate, Neighborhood, Opportunity } from "@/domain/types";

interface Props {
  opportunities: Opportunity[];
  categories: Category[];
  origin: Neighborhood;
  /** Resultado da consulta por raio feita no banco (modo real). */
  nearby?: Opportunity[];
}

const NEARBY_KM = NEARBY_RADIUS_KM;

function useOpen({ opportunities, origin }: Props) {
  const { state } = useActivity();
  return useMemo(
    () => withDistance(mergeOpportunities(opportunities, state), origin.center),
    [opportunities, state, origin],
  );
}

export function NearbyMap(props: Props) {
  const all = useOpen({ ...props, opportunities: props.nearby ?? props.opportunities });
  const fromDb = Boolean(props.nearby);
  const nearby = useMemo(() => (fromDb ? all : all.filter((o) => o.distanceKm <= NEARBY_KM && o.status === "aberta")), [all, fromDb]);
  return (
    <section aria-labelledby="nearby-title">
      <SectionHeader id="nearby-title" title="Oportunidades perto de você" href="/oportunidades" linkLabel="Abrir mapa" />
      <p className="-mt-3 mb-4 text-sm text-muted">
        {plural(nearby.length, "serviço aberto", "serviços abertos")} a até {NEARBY_KM} km de {props.origin.name}. Toque em um marcador.
      </p>
      <OpportunityMap opportunities={nearby} categories={props.categories} origin={props.origin.center} preview className="h-96 md:h-[26rem]" />
    </section>
  );
}

export function RecentOpportunities(props: Props & { today: IsoDate }) {
  const recent = useOpen(props).slice(0, 6);
  return (
    <section aria-labelledby="recent-title">
      <SectionHeader id="recent-title" title="Oportunidades recentes" href="/oportunidades?ver=lista&ordem=recentes" linkLabel="Ver todas" />
      {!recent.length && (
        <EmptyState icon={Inbox} title="Nenhuma oportunidade publicada" description="Seja o primeiro a publicar um serviço na sua região."
          action={<ButtonLink href="/publicar">Publicar serviço</ButtonLink>} />
      )}
      <ul className="grid gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
        {recent.map((o) => (
          <li key={o.id} className="min-w-0">
            <OpportunityCard opportunity={o} category={props.categories.find((c) => c.id === o.categoryId)!} today={props.today} />
          </li>
        ))}
      </ul>
    </section>
  );
}
