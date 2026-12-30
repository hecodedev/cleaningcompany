import type { ActivityState, Opportunity, Proposal } from "./types";

/** Combina os dados do catálogo com as ações do usuário atual. */
export function applyActivity(o: Opportunity, state: ActivityState): Opportunity {
  const sent = state.sentProposals.filter((p) => p.opportunityId === o.id).length;
  const hiring = state.hirings[o.id];
  if (!sent && !hiring) return o;
  return { ...o, proposalCount: o.proposalCount + sent, status: hiring?.status ?? o.status };
}

export function mergeOpportunities(base: Opportunity[], state: ActivityState): Opportunity[] {
  return [...state.published, ...base].map((o) => applyActivity(o, state));
}

export function applyHiring(proposals: Proposal[], acceptedId?: string): Proposal[] {
  if (!acceptedId) return proposals;
  return proposals.map((p) => ({ ...p, status: p.id === acceptedId ? "aceita" : "recusada" }));
}
