import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { OpportunityDetail } from "@/components/opportunities/opportunity-detail";
import { catalog, getCity, getDisplayCategories, isLocalOpportunityId } from "@/data";
import { getApi, getViewer, isLive } from "@/server/supabase";

type Props = { params: Promise<{ id: string }> };

const load = cache((id: string) => catalog.getOpportunity(id));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const o = await load((await params).id);
  return { title: o?.title ?? "Oportunidade" };
}

export default async function OpportunityPage({ params }: Props) {
  const { id } = await params;
  const opportunity = await load(id);
  if (!opportunity && !(await isLocalOpportunityId(id))) notFound();

  const [categories, origin, city, live] = await Promise.all([
    getDisplayCategories(), catalog.getDefaultNeighborhood(), getCity(), isLive(),
  ]);

  if (live) {
    const context = (await getViewer()) ? await (await getApi()).getOpportunityContext(id) : null;
    return <OpportunityDetail key={id} {...{ id, opportunity, categories, origin }} proposals={[]} privateData={null} today={city.today} live={{ context }} />;
  }

  const [proposals, privateData] = await Promise.all([catalog.listReceivedProposals(id), catalog.getPrivateData(id)]);
  return <OpportunityDetail key={id} {...{ id, opportunity, proposals, privateData, categories, origin }} today={city.today} />;
}
