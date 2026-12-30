import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { PublishForm } from "@/components/publish/publish-form";
import { catalog, getCity } from "@/data";
import { requireViewer } from "@/server/supabase";

export const metadata: Metadata = { title: "Publicar serviço" };

export default async function PublishPage({ searchParams }: { searchParams: Promise<{ categoria?: string | string[] }> }) {
  const { categoria } = await searchParams;
  await requireViewer(typeof categoria === "string" ? `/publicar?categoria=${encodeURIComponent(categoria)}` : "/publicar");
  const [categories, neighborhoods, city] = await Promise.all([catalog.listCategories(), catalog.listNeighborhoods(), getCity()]);
  const initialCategory = categories.find((c) => c.id === categoria)?.id ?? "";
  return (
    <div className="container-page pt-6 md:pt-10">
      <PageHeader title="Publicar serviço" description="Descreva o que você precisa e receba propostas de profissionais da região." />
      <PublishForm key={initialCategory} {...{ categories, neighborhoods, initialCategory }} today={city.today} />
    </div>
  );
}
