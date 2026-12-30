import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { PublishForm } from "@/components/publish/publish-form";
import { catalog } from "@/data";
import { todayIso } from "@/domain/format";

export const metadata: Metadata = { title: "Publicar serviço" };

export default async function PublishPage({ searchParams }: { searchParams: Promise<{ categoria?: string | string[] }> }) {
  const [{ categoria }, categories, neighborhoods] = await Promise.all([
    searchParams,
    catalog.listCategories(),
    catalog.listNeighborhoods(),
  ]);
  const initialCategory = categories.find((c) => c.id === categoria)?.id ?? "";
  return (
    <div className="container-page pt-6 md:pt-10">
      <PageHeader title="Publicar serviço" description="Descreva o que você precisa e receba propostas de profissionais da região." />
      <PublishForm key={initialCategory} {...{ categories, neighborhoods, initialCategory }} today={todayIso()} />
    </div>
  );
}
