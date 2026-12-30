import type { ActivityRepository } from "./contracts";
import { createMockActivityRepository } from "./mock/activity-repository";

/** Ponto único de troca da fonte de dados das ações do usuário. */
export const activity: ActivityRepository = createMockActivityRepository(() => window.localStorage);
