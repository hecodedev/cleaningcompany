import type {
  ActivityState,
  HiringProgress,
  Market,
  Category,
  Neighborhood,
  NewOpportunityInput,
  NewProposalInput,
  Opportunity,
  PrivateOpportunityData,
  ProfessionalProfile,
  ProfessionalSummary,
  Proposal,
} from "@/domain/types";

/**
 * Leitura do catálogo. Para ligar o backend real, crie outra implementação
 * desta interface e troque a instância em src/services/index.ts.
 */
export interface CatalogRepository {
  /** Cidade atendida para o usuário atual. */
  getMarket(): Promise<Market>;
  listCategories(): Promise<Category[]>;
  listNeighborhoods(): Promise<Neighborhood[]>;
  getDefaultNeighborhood(): Promise<Neighborhood>;
  listProfessionals(): Promise<ProfessionalSummary[]>;
  getProfessional(id: string): Promise<ProfessionalProfile | null>;
  listOpportunities(): Promise<Opportunity[]>;
  getOpportunity(id: string): Promise<Opportunity | null>;
  /** Propostas recebidas. Retorna lista vazia se o usuário não for o dono. */
  listReceivedProposals(opportunityId: string): Promise<Proposal[]>;
  /** Dados privados. Retorna null sem autorização. */
  getPrivateData(opportunityId: string): Promise<PrivateOpportunityData | null>;
}

/**
 * Escrita e dados do usuário. Uma implementação real chamaria as RPCs do
 * Supabase compartilhado com o site.
 */
export interface ActivityRepository {
  load(): Promise<ActivityState>;
  publishOpportunity(input: NewOpportunityInput, neighborhood: Neighborhood): Promise<Opportunity>;
  sendProposal(input: NewProposalInput): Promise<Proposal>;
  withdrawProposal(proposalId: string): Promise<void>;
  acceptProposal(opportunityId: string, proposalId: string): Promise<void>;
  updateHiringStatus(opportunityId: string, status: HiringProgress["status"]): Promise<void>;
}

export const emptyActivity: ActivityState = {
  published: [],
  privateData: [],
  sentProposals: [],
  hirings: {},
};
