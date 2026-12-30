import type { Metadata } from "next";
import { Suspense } from "react";
import { OpportunitiesExplorer } from "@/components/opportunities/opportunities-explorer";
import { catalog, getCategoriesFor, getCity } from "@/data";

export const metadata: Metadata = { title: "Oportunidades" };

export default async function OpportunitiesPage() {
  const [opportunities, neighborhoods, defaultOrigin, city] = await Promise.all([
    catalog.listOpportunities(),
    catalog.listNeighborhoods(),
    catalog.getDefaultNeighborhood(),
    getCity(),
  ]);
  const categories = await getCategoriesFor(opportunities.map((o) => o.categoryId));
  return (
    <Suspense>
      <OpportunitiesExplorer {...{ opportunities, categories, neighborhoods, defaultOrigin }} today={city.today} />
    </Suspense>
  );
}
