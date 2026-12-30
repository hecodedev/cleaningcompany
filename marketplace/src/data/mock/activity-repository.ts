import { brand } from "@/config/brand";
import { todayIso } from "@/domain/format";
import { approximate } from "@/domain/geo";
import type { ActivityState, HiringProgress, Opportunity, Proposal } from "@/domain/types";
import { emptyActivity, type ActivityRepository } from "../contracts";

type KeyValueStorage = Pick<Storage, "getItem" | "setItem">;

export const USER_OPPORTUNITY_PREFIX = "demo-";
const KEY = `${brand.storageKey}:atividade:v1`;

const nextStatus: Record<HiringProgress["status"], HiringProgress["status"] | null> = {
  contratada: "em_andamento",
  em_andamento: "concluida",
  concluida: null,
};

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** Guarda as ações da demonstração no armazenamento do navegador. */
export function createMockActivityRepository(getStorage: () => KeyValueStorage): ActivityRepository {
  const read = (): ActivityState => {
    try {
      const raw = getStorage().getItem(KEY);
      return raw ? { ...emptyActivity, ...(JSON.parse(raw) as Partial<ActivityState>) } : emptyActivity;
    } catch {
      return emptyActivity;
    }
  };
  const write = (state: ActivityState) => {
    try {
      getStorage().setItem(KEY, JSON.stringify(state));
    } catch {
      throw new Error("Não foi possível salvar neste navegador. Tente usar menos fotos.");
    }
  };

  return {
    async load() {
      return read();
    },

    async publishOpportunity(input, neighborhood) {
      const state = read();
      const opportunity: Opportunity = {
        id: `${USER_OPPORTUNITY_PREFIX}${newId()}`,
        categoryId: input.categoryId,
        title: input.title,
        description: input.description,
        photos: input.photos,
        location: {
          neighborhoodId: neighborhood.id,
          neighborhood: neighborhood.name,
          region: neighborhood.region,
          approx: approximate(input.approx),
        },
        startDate: input.startDate,
        duration: input.duration,
        budget: input.budget,
        professionalsNeeded: input.professionalsNeeded,
        clientName: "Você",
        publishedAt: todayIso(),
        proposalCount: 0,
        status: "aberta",
        isMine: true,
      };
      write({
        ...state,
        published: [opportunity, ...state.published],
        privateData: input.fullAddress
          ? [...state.privateData, { opportunityId: opportunity.id, fullAddress: input.fullAddress }]
          : state.privateData,
      });
      return opportunity;
    },

    async sendProposal(input) {
      const state = read();
      if (state.sentProposals.some((p) => p.opportunityId === input.opportunityId)) {
        throw new Error("Você já enviou uma proposta para esta oportunidade.");
      }
      const proposal: Proposal = {
        ...input,
        id: `prop-${newId()}`,
        professional: { id: null, name: "Você", photo: null, rating: null, reviewCount: 0, completedJobs: 0, verified: false },
        status: "enviada",
        isMine: true,
      };
      write({ ...state, sentProposals: [proposal, ...state.sentProposals] });
      return proposal;
    },

    async withdrawProposal(proposalId) {
      const state = read();
      write({ ...state, sentProposals: state.sentProposals.filter((p) => p.id !== proposalId) });
    },

    async acceptProposal(opportunityId, proposalId) {
      const state = read();
      if (state.hirings[opportunityId]) throw new Error("Esta oportunidade já tem um profissional contratado.");
      write({
        ...state,
        hirings: { ...state.hirings, [opportunityId]: { acceptedProposalId: proposalId, status: "contratada" } },
      });
    },

    async updateHiringStatus(opportunityId, status) {
      const state = read();
      const current = state.hirings[opportunityId];
      if (!current || nextStatus[current.status] !== status) {
        throw new Error("Não é possível mudar para esse status agora.");
      }
      write({ ...state, hirings: { ...state.hirings, [opportunityId]: { ...current, status } } });
    },
  };
}
