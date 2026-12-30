import type { Metadata } from "next";
import { Suspense } from "react";
import { OpportunitiesExplorer } from "@/components/opportunities/opportunities-explorer";
import { catalog } from "@/data";
import { todayIso } from "@/domain/format";

export const metadata: Metadata = { title: "Oportunidades" };

export default async function OpportunitiesPage() {
  const [opportunities, categories, neighborhoods, defaultOrigin] = await Promise.all([
    catalog.listOpportunities(),
    catalog.listCategories(),
    catalog.listNeighborhoods(),
    catalog.getDefaultNeighborhood(),
  ]);
  return (
    <Suspense>
      <OpportunitiesExplorer {...{ opportunities, categories, neighborhoods, defaultOrigin }} today={todayIso()} />
    </Suspense>
  );
}
