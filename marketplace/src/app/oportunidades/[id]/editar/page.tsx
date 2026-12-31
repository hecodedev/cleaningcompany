import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { PublishForm } from "@/components/publish/publish-form";
import { catalog, getCity } from "@/data";
import { getApi, requireViewer } from "@/server/supabase";

export const metadata: Metadata = { title: "Editar anúncio" };

export default async function EditOpportunityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await requireViewer(`/oportunidades/${id}/editar`))) notFound();
  const o = await catalog.getOpportunity(id);
  if (!o?.isMine) notFound();
  const [context, categories, neighborhoods, city] = await Promise.all([
    (await getApi()).getOpportunityContext(id), catalog.listCategories(), catalog.listNeighborhoods(), getCity(),
  ]);
  if (!context?.canEdit) redirect(`/oportunidades/${id}`);
  return (
    <div className="container-page pt-6 md:pt-10">
      <PageHeader title="Editar anúncio" description="Você pode editar enquanto não houver contratação." />
      <PublishForm {...{ categories, neighborhoods }} initialCategory={o.categoryId} today={city.today}
        editing={{ opportunity: o, fullAddress: context.fullAddress ?? "" }} />
    </div>
  );
}
