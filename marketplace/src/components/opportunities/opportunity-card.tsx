import Link from "next/link";
import { CalendarDays, MapPin, Send } from "lucide-react";
import { CategoryIcon, CategoryTag } from "@/components/category-icon";
import { Badge, Photo } from "@/components/ui/primitives";
import type { OpportunityWithDistance } from "@/domain/filters";
import { formatBudget, formatDate, formatDistance, formatRelativePast, plural, statusLabels } from "@/domain/format";
import type { Category, IsoDate, Opportunity } from "@/domain/types";

export function OpportunityThumb({ opportunity, category, className }: { opportunity: Opportunity; category: Category; className: string }) {
  const photo = opportunity.photos[0];
  return (
    <div className={`relative grid shrink-0 place-items-center overflow-hidden rounded-2xl ${className}`} style={{ color: category.color, backgroundColor: `${category.color}17` }}>
      {photo ? <Photo src={photo.url} alt="" sizes="200px" /> : <CategoryIcon icon={category.icon} className="size-8" />}
    </div>
  );
}

export function OpportunityCard({ opportunity: o, category, today }: { opportunity: OpportunityWithDistance; category: Category; today: IsoDate }) {
  return (
    <Link href={`/oportunidades/${o.id}`} className="card flex h-full gap-3.5 p-3 transition hover:shadow-float active:scale-[0.99]">
      <OpportunityThumb opportunity={o} category={category} className="min-h-28 w-24 sm:w-32" />
      <div className="flex min-w-0 flex-1 flex-col py-0.5">
        <div className="flex items-center justify-between gap-2">
          <CategoryTag category={category} />
          {o.isMine ? (
            <Badge tone={o.status === "aberta" ? "brand" : "success"}>{o.status === "aberta" ? "Seu anúncio" : statusLabels[o.status]}</Badge>
          ) : (
            <span className="text-xs whitespace-nowrap text-muted">{formatRelativePast(o.publishedAt, today)}</span>
          )}
        </div>
        <h3 className="mt-1 line-clamp-2 text-[15px] leading-snug font-bold">{o.title}</h3>
        <p className="mt-1.5 flex items-center gap-1 text-xs text-muted">
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{o.location.neighborhood} · {formatDistance(o.distanceKm)}</span>
        </p>
        <div className="mt-auto pt-2">
          <p className="text-[15px] font-extrabold text-brand-700">{formatBudget(o.budget)}</p>
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted">
            <span className="flex items-center gap-1"><CalendarDays className="size-3.5" aria-hidden /><span className="sr-only">Início em</span>{formatDate(o.startDate)}</span>
            <span className="flex items-center gap-1"><Send className="size-3.5" aria-hidden />{plural(o.proposalCount, "proposta", "propostas")}</span>
          </p>
        </div>
      </div>
    </Link>
  );
}
