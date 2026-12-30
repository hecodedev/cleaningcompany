import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfessionalsExplorer } from "@/components/professionals/professionals-explorer";
import { catalog } from "@/data";

export const metadata: Metadata = { title: "Profissionais" };

export default async function ProfessionalsPage() {
  const [professionals, categories, neighborhoods] = await Promise.all([
    catalog.listProfessionals(),
    catalog.listCategories(),
    catalog.listNeighborhoods(),
  ]);
  return (
    <Suspense>
      <ProfessionalsExplorer {...{ professionals, categories, neighborhoods }} />
    </Suspense>
  );
}
