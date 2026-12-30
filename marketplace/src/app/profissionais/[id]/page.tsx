import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProfileView } from "@/components/professionals/profile-view";
import { catalog } from "@/data";

type Props = { params: Promise<{ id: string }> };

export async function generateStaticParams() {
  return (await catalog.listProfessionals()).map(({ id }) => ({ id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await catalog.getProfessional((await params).id);
  return { title: p ? `${p.name}, ${p.headline}` : "Profissional" };
}

export default async function ProfessionalPage({ params }: Props) {
  const { id } = await params;
  const [pro, categories, neighborhoods] = await Promise.all([
    catalog.getProfessional(id),
    catalog.listCategories(),
    catalog.listNeighborhoods(),
  ]);
  if (!pro) notFound();
  return (
    <ProfileView
      key={id}
      pro={pro}
      categories={pro.categoryIds.flatMap((c) => categories.filter((x) => x.id === c))}
      neighborhoods={neighborhoods.filter((n) => pro.neighborhoodIds.includes(n.id))}
    />
  );
}
