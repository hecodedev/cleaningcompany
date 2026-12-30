"use client";

import { useMemo } from "react";
import { OpportunityCard } from "@/components/opportunities/opportunity-card";
import { OpportunityMap } from "@/components/opportunities/opportunity-map";
import { useActivity } from "@/components/providers";
import { SectionHeader } from "@/components/ui/primitives";
import { mergeOpportunities } from "@/domain/activity";
import { withDistance } from "@/domain/filters";
import { plural } from "@/domain/format";
import type { Category, IsoDate, Neighborhood, Opportunity } from "@/domain/types";

interface Props {
  opportunities: Opportunity[];
  categories: Category[];
  origin: Neighborhood;
}

const NEARBY_KM = 6;

function useOpen({ opportunities, origin }: Props) {
  const { state } = useActivity();
  return useMemo(
    () => withDistance(mergeOpportunities(opportunities, state), origin.center),
    [opportunities, state, origin],
  );
}

export function NearbyMap(props: Props) {
  const all = useOpen(props);
  const nearby = useMemo(() => all.filter((o) => o.distanceKm <= NEARBY_KM && o.status === "aberta"), [all]);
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
