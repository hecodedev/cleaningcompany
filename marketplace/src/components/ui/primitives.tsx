import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Star, UserRound, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { formatRating, plural } from "@/domain/format";

type Tone = "neutral" | "brand" | "success" | "warning" | "danger";
const tones: Record<Tone, string> = {
  neutral: "bg-canvas text-muted",
  brand: "bg-brand-50 text-brand-700",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
};

export function Badge({ tone = "neutral", icon: Icon, children }: { tone?: Tone; icon?: LucideIcon; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${tones[tone]}`}>
      {Icon && <Icon className="size-3.5" aria-hidden />}
      {children}
    </span>
  );
}

export function Rating({ value, count }: { value: number | null; count?: number }) {
  if (value === null) return <span className="text-sm text-muted">Sem avaliações</span>;
  return (
    <span className="inline-flex items-center gap-1 text-sm whitespace-nowrap">
      <Star className="size-4 fill-star text-star" aria-hidden />
      <span className="font-bold">
        <span className="sr-only">Nota </span>
        {formatRating(value)}
      </span>
      {count !== undefined && (
        <span className="text-muted">
          <span aria-hidden>({count})</span>
          <span className="sr-only">, {plural(count, "avaliação", "avaliações")}</span>
        </span>
      )}
    </span>
  );
}

export function Stars({ value, size = "size-4" }: { value: number; size?: string }) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`${formatRating(value)} de 5 estrelas`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} aria-hidden className={`${size} ${i <= Math.round(value) ? "fill-star text-star" : "fill-line text-line"}`} />
      ))}
    </span>
  );
}

export function SectionHeader({ title, href, linkLabel = "Ver todos", id }: { title: string; href?: string; linkLabel?: string; id?: string }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-4">
      <h2 id={id} className="text-lg font-bold md:text-xl">{title}</h2>
      {href && (
        <Link href={href} className="-mr-2 inline-flex min-h-10 shrink-0 items-center gap-0.5 rounded-full px-2 text-sm font-semibold text-brand-600 hover:text-brand-700">
          {linkLabel}
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action, compact }: { icon: LucideIcon; title: string; description: string; action?: ReactNode; compact?: boolean }) {
  return (
    <div className={`flex flex-col items-center text-center ${compact ? "px-4 py-6" : "card px-6 py-12"}`}>
      <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
        <Icon className="size-7" aria-hidden />
      </span>
      <h3 className="text-base font-bold">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted">{description}</p>
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

/** Imagem que preenche o contêiner pai (que precisa ser `relative`). */
export function Photo({ src, alt, sizes, preload, className = "" }: { src: string; alt: string; sizes: string; preload?: boolean; className?: string }) {
  if (!src) {
    return (
      <span role={alt ? "img" : undefined} aria-label={alt || undefined} className="absolute inset-0 grid place-items-center bg-brand-100 text-brand-500">
        <UserRound className="size-1/3 max-h-24 max-w-24" aria-hidden />
      </span>
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      preload={preload}
      unoptimized={!src.startsWith("/")}
      className={`object-cover ${className}`}
    />
  );
}

export function Avatar({ name, src, size = 44 }: { name: string; src?: string | null; size?: number }) {
  const initials = name.split(" ").slice(0, 2).map((p) => p[0]).join("").toUpperCase();
  return (
    <span
      className="relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-brand-100 text-sm font-bold text-brand-700"
      style={{ width: size, height: size }}
      aria-hidden
    >
      {src ? <Photo src={src} alt="" sizes={`${size * 2}px`} className="object-top" /> : initials}
    </span>
  );
}

export function chipClass(active: boolean) {
  return `inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition active:scale-[0.97] ${
    active ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white text-muted hover:border-brand-200 hover:text-ink"
  }`;
}

export function Notice({ tone = "success", children }: { tone?: "success" | "danger" | "brand" | "warning"; children: ReactNode }) {
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={`rounded-2xl px-4 py-3 text-sm font-medium ${tones[tone]}`}>
      {children}
    </div>
  );
}
