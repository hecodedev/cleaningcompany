import type { SupabaseClient } from "@supabase/supabase-js";
import {
  weekDays, type City, type Contract, type ContractStatus, type MyActivity, type MyProfessional,
  type OpportunityContext, type OpportunityPayload, type ProfessionalPayload, type ReportReason, type ReportTarget, type Viewer,
} from "@/domain/backend";
import { AppError, fromDbError } from "@/domain/errors";
import { buckets, prepareFile, type Bucket } from "@/domain/files";
import { todayIso } from "@/domain/format";
import type {
  AvailabilityStatus, BillingModel, Category, CategoryIcon, Coordinates, IsoDate, Neighborhood, NewProposalInput,
  Opportunity, OpportunityStatus, ProfessionalProfile, ProfessionalSummary, Proposal, ProposalStatus, ReferencePrice,
  Review, VerificationStatus,
} from "@/domain/types";

/**
 * Acesso às funções RPC do banco. Não depende do Next.js: recebe um cliente
 * Supabase autenticado como o usuário e converte as respostas para o domínio.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const invert = <A extends string, B extends string>(m: Record<A, B>) =>
  Object.fromEntries(Object.entries(m).map(([k, v]) => [v, k])) as Record<B, A>;

const availability: Record<string, AvailabilityStatus> = { available: "disponivel", limited: "agenda_parcial", unavailable: "indisponivel" };
const billing: Record<string, BillingModel> = { daily: "diaria", hourly: "hora", fixed: "servico" };
const verification: Record<string, VerificationStatus> = { verified: "verificado", pending: "em_analise", unverified: "nao_verificado", rejected: "nao_verificado" };
const oppStatus: Record<string, OpportunityStatus> = { open: "aberta", filled: "contratada", in_progress: "em_andamento", completed: "concluida", cancelled: "cancelada" };
const propStatus: Record<string, ProposalStatus> = { pending: "enviada", accepted: "aceita", rejected: "recusada", withdrawn: "retirada" };
const toAvailability = invert(availability);
const toBilling = invert(billing);

export interface Catalog {
  city: City;
  /** Inclui categorias desativadas, para exibir anúncios antigos. */
  allCategories: (Category & { active: boolean })[];
  categories: Category[];
  neighborhoods: Neighborhood[];
  defaultNeighborhood: Neighborhood;
}

export interface OpportunitySearch {
  cityId?: string;
  origin?: Coordinates;
  radiusKm?: number | null;
  categoryId?: string;
  budgetMin?: number;
  budgetMax?: number;
  openBudget?: boolean;
  startBefore?: IsoDate;
  sort?: "recent" | "distance";
  limit?: number;
}

export interface ProfessionalSearch {
  cityId?: string;
  query?: string;
  categoryId?: string;
  neighborhoodId?: string;
  onlyAvailable?: boolean;
  onlyVerified?: boolean;
  sort?: "relevance" | "rating" | "experience" | "jobs";
  limit?: number;
}

export interface AdminOverview {
  stats: Record<string, number>;
  reports: { id: string; targetType: string; targetId: string; targetLabel: string; reason: ReportReason; details: string; date: IsoDate }[];
  verifications: { id: string; professionalId: string; name: string; documentUrl: string | null; date: IsoDate }[];
}

export function createApi(client: SupabaseClient) {
  async function rpc<T = Row>(fn: string, args: Row = {}): Promise<T> {
    const { data, error } = await client.rpc(fn, args);
    if (error) {
      const e = fromDbError(error);
      if (e.code === "unavailable") console.error(`[supabase] ${fn}: ${error.code} ${error.message}`);
      throw e;
    }
    return data as T;
  }

  async function updateOwn(table: string, column: string, id: string, values: Row) {
    const { data, error } = await client.from(table).update(values).eq(column, id).select("id");
    if (error) throw fromDbError(error);
    if (!data?.length) throw new AppError("forbidden");
  }

  const url = (bucket: Bucket, path: string | null): string | null =>
    path ? client.storage.from(bucket).getPublicUrl(path).data.publicUrl : null;
  const day = (ts: string) => todayIso(new Date(ts));
  const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

  const toOpportunity = (r: Row): Opportunity => ({
    id: r.id,
    categoryId: r.category_id,
    title: r.title,
    description: r.description,
    photos: (r.photos as string[]).map((p, i) => ({ url: url("opportunity-photos", p)!, alt: `Foto ${i + 1}: ${r.title}` })),
    location: { neighborhoodId: r.neighborhood.id, neighborhood: r.neighborhood.name, region: r.neighborhood.region, approx: { lat: r.lat, lng: r.lng } },
    startDate: r.start_date,
    duration: r.estimated_duration,
    budget: r.is_open_budget ? { type: "orcamento" } : { type: "faixa", min: r.budget_min_minor, max: r.budget_max_minor, currency: r.currency },
    professionalsNeeded: r.professionals_needed,
    hiredCount: r.contracts_count,
    clientName: r.client_name,
    publishedAt: day(r.created_at),
    proposalCount: r.proposal_count,
    status: oppStatus[r.status],
    isMine: r.is_mine,
  });

  const toPrice = (p: Row): ReferencePrice => ({ label: p.label, amount: p.amount_minor, model: billing[p.billing_model], currency: p.currency });

  const toSummary = (r: Row): ProfessionalSummary => ({
    id: r.id,
    name: r.name,
    headline: r.headline,
    photo: url("avatars", r.avatar_path) ?? "",
    categoryIds: r.category_ids,
    neighborhoodIds: r.neighborhood_ids,
    experienceYears: r.experience_years,
    completedJobs: r.completed_jobs,
    rating: num(r.rating_avg),
    reviewCount: r.review_count,
    referencePrice: toPrice(r.prices[0]),
    availability: availability[r.availability],
    verification: verification[r.verification_status],
    featured: r.is_featured,
  });

  const toProposal = (r: Row): Proposal => ({
    id: r.id,
    opportunityId: r.opportunity_id,
    opportunityTitle: r.opportunity_title,
    professional: {
      id: r.professional.id, name: r.professional.name, photo: url("avatars", r.professional.avatar_path),
      rating: num(r.professional.rating_avg), reviewCount: r.professional.review_count,
      completedJobs: r.professional.completed_jobs, verified: r.professional.verified,
    },
    price: r.price_minor,
    currency: r.currency,
    duration: r.estimated_duration,
    availableDate: r.available_date,
    description: r.description,
    message: r.message,
    status: propStatus[r.status],
    isMine: r.is_mine,
  });

  const toContract = (r: Row): Contract => ({
    id: r.id, opportunityId: r.opportunity_id, opportunityTitle: r.opportunity_title, professionalId: r.professional_id,
    role: r.role, counterpartName: r.counterpart_name, counterpartPhoto: url("avatars", r.counterpart_avatar_path),
    counterpartPhone: r.counterpart_phone, fullAddress: r.full_address, price: r.agreed_price_minor,
    currency: r.currency, status: r.status, createdAt: day(r.created_at), review: r.review,
  });

  const oppArgs = (o: OpportunityPayload) => ({
    category_id: o.categoryId, neighborhood_id: o.neighborhoodId, title: o.title, description: o.description,
    lat: o.approx.lat, lng: o.approx.lng, full_address: o.fullAddress, start_date: o.startDate,
    estimated_duration: o.duration, professionals_needed: o.professionalsNeeded,
    is_open_budget: o.budget.type === "orcamento",
    budget_min_minor: o.budget.type === "faixa" ? o.budget.min : null,
    budget_max_minor: o.budget.type === "faixa" ? o.budget.max : null,
    photo_paths: o.photoPaths,
  });

  async function removeFile(bucket: Bucket, paths: string[]) {
    if (paths.length) await client.storage.from(bucket).remove(paths);
  }

  return {
    async getCatalog(cityId?: string): Promise<Catalog> {
      const r = await rpc("get_catalog", { p_city_id: cityId ?? null });
      if (!r.city || !r.neighborhoods.length) throw new AppError("unavailable", "Nenhuma cidade ativa cadastrada no banco.");
      const c = r.city;
      const allCategories = (r.categories as Row[]).map((k) => ({
        id: k.id, name: k.name, shortName: k.short_name, icon: k.icon as CategoryIcon, color: k.color,
        popular: k.is_popular, keywords: k.keywords, active: k.is_active,
      }));
      const neighborhoods: Neighborhood[] = (r.neighborhoods as Row[]).map((n) => ({
        id: n.id, name: n.name, region: n.region || c.name, center: { lat: n.lat, lng: n.lng },
      })).sort((a, b) => a.name.localeCompare(b.name, c.locale));
      const def = (r.neighborhoods as Row[]).find((n) => n.is_default)?.id;
      return {
        city: { id: c.id, name: c.name, state: c.state_code, country: c.country_code, currency: c.currency, locale: c.locale, timeZone: c.timezone, center: { lat: c.lat, lng: c.lng } },
        allCategories,
        categories: allCategories.filter((k) => k.active),
        neighborhoods,
        defaultNeighborhood: neighborhoods.find((n) => n.id === def) ?? neighborhoods[0],
      };
    },

    async searchOpportunities(s: OpportunitySearch = {}): Promise<Opportunity[]> {
      const rows = await rpc<Row[]>("search_opportunities", {
        p_city_id: s.cityId ?? null, p_lat: s.origin?.lat ?? null, p_lng: s.origin?.lng ?? null,
        p_radius_m: s.radiusKm ? Math.round(s.radiusKm * 1000) : null, p_category_id: s.categoryId || null,
        p_budget_min_minor: s.budgetMin ?? null, p_budget_max_minor: s.budgetMax ?? null,
        p_open_budget: s.openBudget ?? null, p_start_before: s.startBefore ?? null,
        p_sort: s.sort ?? "recent", p_limit: s.limit ?? 200,
      });
      return rows.map(toOpportunity);
    },

    async getOpportunity(id: string) {
      const r = await rpc<Row | null>("get_opportunity", { p_opportunity_id: id });
      return r ? toOpportunity(r) : null;
    },

    async getOpportunityContext(id: string): Promise<OpportunityContext | null> {
      const r = await rpc<Row | null>("get_opportunity_context", { p_opportunity_id: id });
      return r && {
        fullAddress: r.full_address, canEdit: r.can_edit,
        proposals: r.proposals.map(toProposal),
        myProposal: r.my_proposal ? toProposal(r.my_proposal) : null,
        contracts: r.contracts.map(toContract),
      };
    },

    async searchProfessionals(s: ProfessionalSearch = {}): Promise<ProfessionalSummary[]> {
      const rows = await rpc<Row[]>("search_professionals", {
        p_city_id: s.cityId ?? null, p_query: s.query || null, p_category_id: s.categoryId || null,
        p_neighborhood_id: s.neighborhoodId || null, p_only_available: !!s.onlyAvailable,
        p_only_verified: !!s.onlyVerified, p_sort: s.sort ?? "relevance", p_limit: s.limit ?? 200,
      });
      return rows.filter((r) => r.prices.length).map(toSummary);
    },

    async getProfessional(id: string): Promise<(ProfessionalProfile & { isMine: boolean }) | null> {
      const r = await rpc<Row | null>("get_professional", { p_professional_id: id });
      if (!r || !r.prices.length) return null;
      const summary = toSummary(r);
      return {
        ...summary,
        isMine: r.is_mine,
        bio: r.bio,
        prices: r.prices.map(toPrice),
        portfolio: (r.portfolio as Row[]).map((f, i) => ({ url: url("portfolio", f.storage_path)!, alt: f.caption || `Trabalho ${i + 1} de ${r.name}` })),
        reviews: (r.reviews as Row[]).map((v) => ({
          id: v.id, hiringId: v.contract_id, jobTitle: v.job_title, authorName: v.reviewer_name,
          rating: v.rating as Review["rating"], comment: v.comment, date: day(v.created_at),
        })),
        schedule: {
          status: summary.availability,
          days: (r.available_days as number[]).map((d) => weekDays[d - 1]),
          hours: r.available_hours || "Horário a combinar",
        },
      };
    },

    async getMyProfessional(id: string): Promise<MyProfessional | null> {
      const r = await rpc<Row | null>("get_professional", { p_professional_id: id });
      if (!r?.is_mine) return null;
      return {
        id: r.id, headline: r.headline, bio: r.bio, experienceYears: r.experience_years,
        availability: availability[r.availability], days: r.available_days, hours: r.available_hours,
        published: r.is_published, categoryIds: r.category_ids, wholeCity: r.whole_city,
        neighborhoodIds: r.whole_city ? [] : r.neighborhood_ids,
        prices: r.prices.map((p: Row) => ({ label: p.label, amount: p.amount_minor, model: billing[p.billing_model] })),
        portfolio: r.portfolio.map((f: Row) => ({ id: f.id, url: url("portfolio", f.storage_path)! })),
        verification: verification[r.verification_status], verificationRejected: r.verification_status === "rejected",
      };
    },

    async getViewer(email: string): Promise<Viewer | null> {
      const r = await rpc<Row | null>("get_my_account");
      return r && {
        id: r.id, email, name: r.display_name, avatar: url("avatars", r.avatar_path), phone: r.phone ?? "",
        preferredNeighborhoodId: r.preferred_neighborhood_id, professionalId: r.professional_id,
        isAdmin: r.is_admin, suspended: r.status !== "active",
      };
    },

    async getMyActivity(): Promise<MyActivity> {
      const r = await rpc("get_my_activity");
      return { opportunities: r.opportunities.map(toOpportunity), proposals: r.proposals.map(toProposal), contracts: r.contracts.map(toContract) };
    },

    /* ---------- Escrita ---------- */

    async updateAccount(userId: string, a: { name: string; phone: string; preferredNeighborhoodId: string }) {
      await updateOwn("profiles", "id", userId, { display_name: a.name });
      await updateOwn("profile_private", "profile_id", userId, { phone: a.phone || null, preferred_neighborhood_id: a.preferredNeighborhoodId || null });
    },

    async setAvatar(userId: string, path: string | null) {
      const { avatar_path: old } = await rpc("get_my_account");
      await updateOwn("profiles", "id", userId, { avatar_path: path });
      if (old && old !== path) await removeFile("avatars", [old]);
    },

    saveProfessional: (cityId: string, p: ProfessionalPayload) =>
      rpc<string>("save_professional_profile", {
        p_data: {
          city_id: cityId, headline: p.headline, bio: p.bio, experience_years: p.experienceYears,
          availability: toAvailability[p.availability], available_days: p.days, available_hours: p.hours,
          is_published: p.published, category_ids: p.categoryIds, whole_city: p.wholeCity,
          neighborhood_ids: p.wholeCity ? [] : p.neighborhoodIds,
          prices: p.prices.map((x) => ({ label: x.label, amount_minor: x.amount, billing_model: toBilling[x.model] })),
        },
      }),

    addPortfolioPhoto: (path: string) => rpc<string>("add_portfolio_photo", { p_storage_path: path }),
    async removePortfolioPhoto(id: string) {
      await removeFile("portfolio", [await rpc<string>("remove_portfolio_photo", { p_photo_id: id })]);
    },
    requestVerification: (path: string) => rpc<string>("request_verification", { p_document_path: path }),

    async createOpportunity(o: OpportunityPayload) {
      try {
        return await rpc<string>("create_opportunity", { p_data: oppArgs(o) });
      } catch (e) {
        await removeFile("opportunity-photos", o.photoPaths).catch(() => {});
        throw e;
      }
    },
    updateOpportunity: (id: string, o: OpportunityPayload) => rpc<void>("update_opportunity", { p_opportunity_id: id, p_data: oppArgs(o) }),
    cancelOpportunity: (id: string) => rpc<string>("cancel_opportunity", { p_opportunity_id: id }),
    setAddress: (id: string, address: string) => updateOwn("opportunity_private", "opportunity_id", id, { full_address: address }),

    submitProposal: (p: NewProposalInput, replace = false) =>
      rpc<string>("submit_proposal", {
        p_opportunity_id: p.opportunityId, p_price_minor: p.price, p_estimated_duration: p.duration,
        p_available_date: p.availableDate, p_description: p.description, p_message: p.message, p_replace: replace,
      }),
    withdrawProposal: (id: string) => rpc<void>("withdraw_proposal", { p_proposal_id: id }),
    rejectProposal: (id: string) => rpc<void>("reject_proposal", { p_proposal_id: id }),
    acceptProposal: (id: string, opts: { address?: string; expectedPrice?: number } = {}) =>
      rpc<string>("accept_proposal", { p_proposal_id: id, p_full_address: opts.address || null, p_expected_price_minor: opts.expectedPrice ?? null }),

    updateContractStatus: (id: string, status: ContractStatus) => rpc<void>("update_contract_status", { p_contract_id: id, p_status: status }),
    createReview: (contractId: string, r: { rating: number; comment: string }) =>
      rpc<string>("create_review", { p_contract_id: contractId, p_rating: r.rating, p_comment: r.comment }),
    updateReview: (id: string, r: { rating: number; comment: string }) => updateOwn("reviews", "id", id, r),

    createReport: (r: { target: ReportTarget; targetId: string; reason: ReportReason; details: string }) =>
      rpc<string>("create_report", { p_target_type: r.target, p_target_id: r.targetId, p_reason: r.reason, p_details: r.details }),

    async upload(userId: string, bucket: Bucket, bytes: Uint8Array) {
      const file = prepareFile(bucket, bytes);
      if (!file.ok) throw new AppError("invalid_file", file.error);
      const path = `${userId}/${crypto.randomUUID()}.${file.ext}`;
      const { error } = await client.storage.from(bucket).upload(path, file.bytes, { contentType: file.type, upsert: false });
      if (error) {
        console.error(`[storage] ${bucket}: ${error.message}`);
        throw new AppError("invalid_file", "Não foi possível enviar o arquivo. Verifique se você atingiu o limite de envios.");
      }
      return { path, url: buckets[bucket].isPublic ? url(bucket, path) : null };
    },

    async adminOverview(): Promise<AdminOverview> {
      const r = await rpc("admin_overview");
      const verifications = await Promise.all((r.verifications as Row[]).map(async (v) => {
        const { data } = await client.storage.from("identity-documents").createSignedUrl(v.document_path, 300);
        return { id: v.id, professionalId: v.professional_id, name: v.name, documentUrl: data?.signedUrl ?? null, date: day(v.created_at) };
      }));
      return {
        stats: r.stats,
        reports: (r.reports as Row[]).map((x) => ({
          id: x.id, targetType: x.target_type, targetId: x.target_id, targetLabel: x.target_label ?? "(removido)",
          reason: x.reason, details: x.details, date: day(x.created_at),
        })),
        verifications,
      };
    },
    adminResolveReport: (id: string, action: "dismiss" | "hide" | "suspend") =>
      rpc<void>("admin_resolve_report", { p_report_id: id, p_action: action }),
    adminReviewVerification: (id: string, approve: boolean) =>
      rpc<void>("admin_review_verification", { p_request_id: id, p_approve: approve }),
  };
}

export type Api = ReturnType<typeof createApi>;
