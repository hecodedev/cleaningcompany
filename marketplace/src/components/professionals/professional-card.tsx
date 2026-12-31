import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { Badge, Photo, Rating } from "@/components/ui/primitives";
import { availabilityLabels, billingLabels, formatMoney, plural } from "@/domain/format";
import type { AvailabilityStatus, ProfessionalSummary, VerificationStatus } from "@/domain/types";

export function VerifiedIcon({ status, className = "size-4" }: { status: VerificationStatus; className?: string }) {
  if (status !== "verificado") return null;
  return <BadgeCheck className={`${className} shrink-0 fill-brand-600 text-white`} role="img" aria-label="Perfil verificado" />;
}

export function AvailabilityBadge({ status }: { status: AvailabilityStatus }) {
  const tone = status === "disponivel" ? "success" : status === "agenda_parcial" ? "warning" : "neutral";
  return <Badge tone={tone}>{availabilityLabels[status]}</Badge>;
}

export function Price({ pro }: { pro: Pick<ProfessionalSummary, "referencePrice"> }) {
  return (
    <span className="whitespace-nowrap">
      <span className="text-base font-extrabold">{formatMoney(pro.referencePrice.amount, pro.referencePrice.currency)}</span>
      <span className="text-xs text-muted">/{billingLabels[pro.referencePrice.model]}</span>
    </span>
  );
}

/** Cartão horizontal, usado na busca e na lista do celular. */
export function ProfessionalCard({ pro }: { pro: ProfessionalSummary }) {
  return (
    <Link href={`/profissionais/${pro.id}`} className="card group flex h-full gap-3 p-3 sm:gap-4 transition hover:shadow-float active:scale-[0.99]">
      <div className="relative w-24 shrink-0 min-[380px]:w-28 self-stretch overflow-hidden rounded-2xl bg-line min-h-32 sm:w-32">
        <Photo src={pro.photo} alt={`Foto de ${pro.name}`} sizes="160px" className="object-top transition duration-300 group-hover:scale-105" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col py-1 pr-1">
        <p className="truncate text-xs font-medium text-muted">{pro.headline}</p>
        <h3 className="mt-0.5 flex items-center gap-1 font-bold">
          <span className="truncate">{pro.name}</span>
          <VerifiedIcon status={pro.verification} />
        </h3>
        <div className="mt-1 flex flex-wrap items-center gap-x-2">
          <Rating value={pro.rating} count={pro.reviewCount} />
          <span className="text-xs text-muted">{plural(pro.experienceYears, "ano", "anos")} de exp.</span>
        </div>
        <div className="mt-2"><AvailabilityBadge status={pro.availability} /></div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
          <Price pro={pro} />
          <span className="rounded-full bg-brand-600 px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-white transition group-hover:bg-brand-700">
            Ver perfil
          </span>
        </div>
      </div>
    </Link>
  );
}

/** Cartão vertical, usado na vitrine da página inicial. */
export function FeaturedProfessionalCard({ pro }: { pro: ProfessionalSummary }) {
  return (
    <Link href={`/profissionais/${pro.id}`} className="card group flex h-full flex-col p-2.5 transition hover:shadow-float active:scale-[0.99]">
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-line">
        <Photo src={pro.photo} alt={`Foto de ${pro.name}`} sizes="(min-width: 1024px) 280px, 220px" className="object-top transition duration-300 group-hover:scale-105" />
        <div className="absolute bottom-2 left-2 rounded-full bg-white shadow-sm">
          <AvailabilityBadge status={pro.availability} />
        </div>
      </div>
      <div className="flex flex-1 flex-col px-1.5 pt-3 pb-1">
        <h3 className="flex items-center gap-1 font-bold">
          <span className="truncate">{pro.name}</span>
          <VerifiedIcon status={pro.verification} />
        </h3>
        <p className="mb-3 truncate text-sm text-muted">{pro.headline}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <Rating value={pro.rating} count={pro.reviewCount} />
          <Price pro={pro} />
        </div>
      </div>
    </Link>
  );
}
