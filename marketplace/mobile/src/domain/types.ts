/**
 * Tipos públicos do domínio. Nada aqui deve conter telefone, documento ou
 * endereço completo: esses dados ficam em tipos privados separados.
 */

/** Valor monetário na menor unidade da moeda do mercado (centavos). */
export type Cents = number;
/** Data no formato AAAA-MM-DD. */
export type IsoDate = string;

export interface Coordinates {
  lat: number;
  lng: number;
}

export type CategoryIcon =
  | "pedreiro"
  | "jardineiro"
  | "eletricista"
  | "encanador"
  | "vidraceiro"
  | "pintor"
  | "gesseiro"
  | "serralheiro"
  | "montador"
  | "outros";

export interface Category {
  id: string;
  name: string;
  /** Nome curto para chips e marcadores. */
  shortName: string;
  icon: CategoryIcon;
  color: string;
  popular: boolean;
  /** Termos extras usados na busca (ex.: "vazamento"). */
  keywords: string[];
}

export interface GeoBounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

/** Cidade atendida e suas convenções regionais. */
export interface Market {
  id: string;
  city: string;
  /** Estado ou província. */
  state: string;
  /** País em ISO 3166-1 (ex.: "BR"). */
  country: string;
  /** Idioma e formatação em BCP 47 (ex.: "pt-BR"). */
  locale: string;
  /** Moeda em ISO 4217 (ex.: "BRL"). */
  currency: string;
  timeZone: string;
  center: Coordinates;
  bounds: GeoBounds;
}

export interface Neighborhood {
  id: string;
  name: string;
  region: string;
  center: Coordinates;
}

export interface Photo {
  url: string;
  alt: string;
}

export type BillingModel = "diaria" | "hora" | "servico";

export interface ReferencePrice {
  label: string;
  amount: Cents;
  model: BillingModel;
}

export type AvailabilityStatus = "disponivel" | "agenda_parcial" | "indisponivel";

export interface Availability {
  status: AvailabilityStatus;
  days: string[];
  hours: string;
}

export type VerificationStatus = "verificado" | "em_analise" | "nao_verificado";

export interface Review {
  id: string;
  /** Toda avaliação pertence a uma contratação concluída. */
  hiringId: string;
  jobTitle: string;
  authorName: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  date: IsoDate;
}

export interface ProfessionalSummary {
  id: string;
  name: string;
  headline: string;
  photo: string;
  categoryIds: string[];
  neighborhoodIds: string[];
  experienceYears: number;
  completedJobs: number;
  rating: number | null;
  reviewCount: number;
  referencePrice: ReferencePrice;
  availability: AvailabilityStatus;
  verification: VerificationStatus;
  featured: boolean;
}

export interface ProfessionalProfile extends ProfessionalSummary {
  bio: string;
  prices: ReferencePrice[];
  portfolio: Photo[];
  reviews: Review[];
  schedule: Availability;
}

export type Budget =
  | { type: "faixa"; min: Cents; max: Cents }
  | { type: "orcamento" };

export interface PublicLocation {
  neighborhoodId: string;
  neighborhood: string;
  region: string;
  /** Coordenada aproximada, nunca a posição exata do imóvel. */
  approx: Coordinates;
}

export type OpportunityStatus = "aberta" | "contratada" | "em_andamento" | "concluida";

export interface Opportunity {
  id: string;
  categoryId: string;
  title: string;
  description: string;
  photos: Photo[];
  location: PublicLocation;
  startDate: IsoDate;
  duration: string;
  budget: Budget;
  professionalsNeeded: number;
  clientName: string;
  publishedAt: IsoDate;
  proposalCount: number;
  status: OpportunityStatus;
  /** Verdadeiro quando a oportunidade pertence ao usuário atual. */
  isMine: boolean;
}

/** Dados privados de uma oportunidade, visíveis só ao dono e ao contratado. */
export interface PrivateOpportunityData {
  opportunityId: string;
  fullAddress: string;
}

export type ProposalStatus = "enviada" | "aceita" | "recusada";

export interface Proposal {
  id: string;
  opportunityId: string;
  professional: {
    id: string | null;
    name: string;
    photo: string | null;
    rating: number | null;
    reviewCount: number;
    completedJobs: number;
    verified: boolean;
  };
  price: Cents;
  duration: string;
  availableDate: IsoDate;
  description: string;
  message: string;
  status: ProposalStatus;
  isMine: boolean;
}

export interface NewOpportunityInput {
  categoryId: string;
  title: string;
  description: string;
  photos: Photo[];
  neighborhoodId: string;
  approx: Coordinates;
  fullAddress: string;
  startDate: IsoDate;
  duration: string;
  budget: Budget;
  professionalsNeeded: number;
}

export interface NewProposalInput {
  opportunityId: string;
  price: Cents;
  duration: string;
  availableDate: IsoDate;
  description: string;
  message: string;
}

export interface HiringProgress {
  acceptedProposalId: string;
  status: Exclude<OpportunityStatus, "aberta">;
}

/** Ações do usuário atual. */
export interface ActivityState {
  published: Opportunity[];
  privateData: PrivateOpportunityData[];
  sentProposals: Proposal[];
  hirings: Record<string, HiringProgress>;
}
