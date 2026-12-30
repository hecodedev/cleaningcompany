"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Api } from "@/data/supabase/api";
import { parse } from "@/data/supabase/auth";
import {
  accountSchema, addressSchema, contractStatusSchema, filePathSchema, opportunitySchema, professionalSchema,
  proposalSchema, reportSchema, reviewSchema, safeNext, uuid, type Result,
} from "@/domain/backend";
import { AppError } from "@/domain/errors";
import { budgetOptions } from "@/domain/filters";
import { addDays, todayIso } from "@/domain/format";
import type { Opportunity, ProfessionalSummary, Proposal } from "@/domain/types";
import { getApi, getAuth, getLiveCatalog, getUser } from "./supabase";

function failure(e: unknown): { ok: false; error: string; code: string } {
  if (e instanceof AppError) return { ok: false, error: e.message, code: e.code };
  console.error("[action]", e);
  const fallback = new AppError("unavailable");
  return { ok: false, error: fallback.message, code: fallback.code };
}

async function attempt<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    return failure(e);
  }
}

/** Toda escrita exige usuário validado no servidor. As permissões ficam no banco. */
function mutate<T = void>(fn: (api: Api, userId: string) => Promise<T>): Promise<Result<T>> {
  return attempt(async () => {
    const api = await getApi();
    const user = await getUser();
    if (!user) throw new AppError("not_authenticated");
    try {
      return await fn(api, user.id);
    } finally {
      // Mesmo em caso de conflito, a tela passa a mostrar o estado atual.
      revalidatePath("/", "layout");
    }
  });
}

const done = async (p: Promise<unknown>) => { await p; return null; };
const id = (v: unknown) => parse(uuid, v);
const today = async () => todayIso(new Date(), (await getLiveCatalog()).city.timeZone);

/* ---------- Autenticação ---------- */

export async function signUpAction(input: unknown, next?: string) {
  return attempt(async () => {
    const r = await (await getAuth()).signUp(input, next);
    if (!r.needsConfirmation) revalidatePath("/", "layout");
    return { ...r, next: safeNext(next) };
  });
}

export async function signInAction(input: unknown, next?: string) {
  return attempt(async () => {
    await (await getAuth()).signIn(input);
    revalidatePath("/", "layout");
    return { next: safeNext(next) };
  });
}

export async function signOutAction() {
  await (await getAuth()).signOut();
  revalidatePath("/", "layout");
  redirect("/");
}

export async function requestResetAction(input: unknown) {
  return attempt(async () => done((await getAuth()).requestReset(input)));
}

export async function updatePasswordAction(input: unknown) {
  return attempt(async () => done((await getAuth()).updatePassword(input)));
}

/* ---------- Busca ---------- */

const searchSchema = z.object({
  originId: uuid,
  categoryId: z.string().max(40),
  maxDistanceKm: z.number().positive().max(100).nullable(),
  budget: z.string().max(20),
  withinDays: z.number().int().positive().max(365).nullable(),
});

export async function searchOpportunitiesAction(input: z.infer<typeof searchSchema>): Promise<Result<Opportunity[]>> {
  return attempt(async () => {
    const api = await getApi();
    const f = parse(searchSchema, input);
    const catalog = await getLiveCatalog();
    const origin = catalog.neighborhoods.find((n) => n.id === f.originId) ?? catalog.defaultNeighborhood;
    const budget = budgetOptions.find((b) => b.id === f.budget);
    const range = budget && budget.id !== "combinar" ? budget : null;
    return api.searchOpportunities({
      cityId: catalog.city.id,
      origin: origin.center,
      radiusKm: f.maxDistanceKm,
      categoryId: f.categoryId ? id(f.categoryId) : undefined,
      openBudget: budget ? !range : undefined,
      budgetMin: range?.min,
      budgetMax: range && Number.isFinite(range.max) ? range.max : undefined,
      startBefore: f.withinDays ? addDays(await today(), f.withinDays) : undefined,
      sort: f.maxDistanceKm ? "distance" : "recent",
    });
  });
}

const proSearchSchema = z.object({
  query: z.string().max(100),
  categoryId: z.string().max(40),
  neighborhoodId: z.string().max(40),
  onlyAvailable: z.boolean(),
  onlyVerified: z.boolean(),
  sort: z.enum(["relevancia", "avaliacao", "experiencia", "servicos"]),
});
const proSort = { relevancia: "relevance", avaliacao: "rating", experiencia: "experience", servicos: "jobs" } as const;

export async function searchProfessionalsAction(input: z.infer<typeof proSearchSchema>): Promise<Result<ProfessionalSummary[]>> {
  return attempt(async () => {
    const api = await getApi();
    const f = parse(proSearchSchema, input);
    return api.searchProfessionals({
      ...f, cityId: (await getLiveCatalog()).city.id, sort: proSort[f.sort],
      categoryId: f.categoryId ? id(f.categoryId) : undefined,
      neighborhoodId: f.neighborhoodId ? id(f.neighborhoodId) : undefined,
    });
  });
}

/* ---------- Conta e perfil ---------- */

export async function updateAccountAction(input: unknown) {
  return mutate((api, uid) => done(api.updateAccount(uid, parse(accountSchema, input))));
}
export async function setAvatarAction(path: string | null) {
  return mutate((api, uid) => done(api.setAvatar(uid, path === null ? null : parse(filePathSchema, path))));
}
export async function saveProfessionalAction(input: unknown) {
  return mutate(async (api) => api.saveProfessional((await getLiveCatalog()).city.id, parse(professionalSchema, input)));
}
export async function addPortfolioPhotoAction(path: string) {
  return mutate((api) => api.addPortfolioPhoto(parse(filePathSchema, path)));
}
export async function removePortfolioPhotoAction(photoId: string) {
  return mutate((api) => done(api.removePortfolioPhoto(id(photoId))));
}
export async function requestVerificationAction(path: string) {
  return mutate((api) => done(api.requestVerification(parse(filePathSchema, path))));
}

/* ---------- Oportunidades e propostas ---------- */

export async function createOpportunityAction(input: unknown): Promise<Result<Opportunity>> {
  return mutate(async (api) => {
    const created = await api.createOpportunity(parse(opportunitySchema(await today()), input));
    return (await api.getOpportunity(created))!;
  });
}
export async function updateOpportunityAction(opportunityId: string, input: unknown) {
  return mutate(async (api) => done(api.updateOpportunity(id(opportunityId), parse(opportunitySchema(await today()), input))));
}
export async function cancelOpportunityAction(opportunityId: string) {
  return mutate((api) => api.cancelOpportunity(id(opportunityId)));
}
export async function setAddressAction(opportunityId: string, address: string) {
  return mutate((api) => done(api.setAddress(id(opportunityId), parse(addressSchema, address))));
}

export async function submitProposalAction(input: unknown, replace = false): Promise<Result<Proposal>> {
  return mutate(async (api) => {
    const p = parse(proposalSchema(await today()), input);
    await api.submitProposal(p, replace === true);
    return (await api.getOpportunityContext(p.opportunityId))!.myProposal!;
  });
}
export async function withdrawProposalAction(proposalId: string) {
  return mutate((api) => done(api.withdrawProposal(id(proposalId))));
}
export async function rejectProposalAction(proposalId: string) {
  return mutate((api) => done(api.rejectProposal(id(proposalId))));
}
export async function acceptProposalAction(proposalId: string, expectedPrice: number, address?: string) {
  return mutate((api) => api.acceptProposal(id(proposalId), {
    expectedPrice: parse(z.number().int().positive(), expectedPrice),
    address: address ? parse(addressSchema, address) : undefined,
  }));
}

/* ---------- Contratações, avaliações e moderação ---------- */

export async function updateContractAction(contractId: string, status: string) {
  return mutate((api) => done(api.updateContractStatus(id(contractId), parse(contractStatusSchema, status))));
}
export async function createReviewAction(contractId: string, input: unknown) {
  return mutate((api) => done(api.createReview(id(contractId), parse(reviewSchema, input))));
}
export async function updateReviewAction(reviewId: string, input: unknown) {
  return mutate((api) => done(api.updateReview(id(reviewId), parse(reviewSchema, input))));
}
export async function createReportAction(input: unknown) {
  return mutate((api) => done(api.createReport(parse(reportSchema, input))));
}
export async function resolveReportAction(reportId: string, action: string) {
  return mutate((api) => done(api.adminResolveReport(id(reportId), parse(z.enum(["dismiss", "hide", "suspend"]), action))));
}
export async function reviewVerificationAction(requestId: string, approve: boolean) {
  return mutate((api) => done(api.adminReviewVerification(id(requestId), parse(z.boolean(), approve))));
}
