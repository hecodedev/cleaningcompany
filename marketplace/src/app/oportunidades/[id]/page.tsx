import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OpportunityDetail } from "@/components/opportunities/opportunity-detail";
import { catalog, isLocalOpportunityId } from "@/data";
import { todayIso } from "@/domain/format";

type Props = { params: Promise<{ id: string }> };

export async function generateStaticParams() {
  return (await catalog.listOpportunities()).map(({ id }) => ({ id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const o = await catalog.getOpportunity((await params).id);
  return { title: o?.title ?? "Oportunidade" };
}

export default async function OpportunityPage({ params }: Props) {
  const { id } = await params;
  const opportunity = await catalog.getOpportunity(id);
  if (!opportunity && !isLocalOpportunityId(id)) notFound();

  const [categories, origin, proposals, privateData] = await Promise.all([
    catalog.listCategories(),
    catalog.getDefaultNeighborhood(),
    catalog.listReceivedProposals(id),
    catalog.getPrivateData(id),
  ]);

  return <OpportunityDetail key={id} {...{ id, opportunity, proposals, privateData, categories, origin }} today={todayIso()} />;
}
