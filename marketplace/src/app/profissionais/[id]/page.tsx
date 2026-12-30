import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ProfileView } from "@/components/professionals/profile-view";
import { catalog, getDisplayCategories } from "@/data";
import { getViewer } from "@/server/supabase";

type Props = { params: Promise<{ id: string }> };

const load = cache((id: string) => catalog.getProfessional(id));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).id);
  return { title: p ? `${p.name}, ${p.headline}` : "Profissional" };
}

export default async function ProfessionalPage({ params }: Props) {
  const { id } = await params;
  const [pro, categories, neighborhoods, viewer] = await Promise.all([
    load(id),
    getDisplayCategories(),
    catalog.listNeighborhoods(),
    getViewer(),
  ]);
  if (!pro) notFound();
  return (
    <ProfileView
      key={id}
      pro={pro}
      isOwner={viewer?.professionalId === id}
      categories={pro.categoryIds.flatMap((c) => categories.filter((x) => x.id === c))}
      neighborhoods={neighborhoods.filter((n) => pro.neighborhoodIds.includes(n.id))}
    />
  );
}
