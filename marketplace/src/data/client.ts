import type { Result } from "@/domain/backend";
import type { NewOpportunityInput } from "@/domain/types";
import { createOpportunityAction, submitProposalAction, withdrawProposalAction } from "@/server/actions";
import { emptyActivity, type ActivityRepository } from "./contracts";
import { createMockActivityRepository } from "./mock/activity-repository";
import { uploadImage } from "./upload";

/** Converte o resultado de uma Server Action, lançando o erro para a interface. */
export async function unwrap<T>(pending: Promise<Result<T>>): Promise<T> {
  let result: Result<T>;
  try {
    result = await pending;
  } catch {
    throw new Error("Falha de conexão. Verifique sua internet e tente novamente.");
  }
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

export function toPayload({ photos, ...input }: NewOpportunityInput) {
  return { ...input, photoPaths: photos.flatMap((p) => (p.path ? [p.path] : [])) };
}

const unsupported = async (): Promise<never> => {
  throw new Error("Ação indisponível.");
};

/** No modo real o estado vem do servidor; as ações revalidam as páginas. */
const liveActivity: ActivityRepository = {
  load: async () => emptyActivity,
  async publishOpportunity(input) {
    const photos = await Promise.all(
      input.photos.map(async (p) => ({ ...p, path: (await uploadImage("opportunity-photos", p.url)).path })),
    );
    return unwrap(createOpportunityAction(toPayload({ ...input, photos })));
  },
  sendProposal: (input) => unwrap(submitProposalAction(input)),
  withdrawProposal: async (id) => void (await unwrap(withdrawProposalAction(id))),
  acceptProposal: unsupported,
  updateHiringStatus: unsupported,
};

const demoActivity = createMockActivityRepository(() => window.localStorage);

/** Ponto único de escolha da fonte de dados das ações do usuário. */
export const activityFor = (live: boolean): ActivityRepository => (live ? liveActivity : demoActivity);
