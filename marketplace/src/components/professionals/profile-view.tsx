"use client";

import Link from "next/link";
import { BadgeCheck, CircleCheck, Clock, Images, MapPin, MessageSquareText, ShieldAlert, ShieldQuestion } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { CategoryIcon } from "@/components/category-icon";
import { ReportButton } from "@/components/live/report-button";
import { BackLink } from "@/components/layout/back-link";
import { ButtonLink } from "@/components/ui/button";
import { PhotoGrid } from "@/components/ui/gallery";
import { Avatar, Badge, EmptyState, Photo, Rating, Stars } from "@/components/ui/primitives";
import { billingLabels, formatLongDate, formatMoney, formatRating, plural } from "@/domain/format";
import type { Category, Neighborhood, ProfessionalProfile, ReferencePrice } from "@/domain/types";
import { AvailabilityBadge, Price, VerifiedIcon } from "./professional-card";

const tabs = [
  { id: "sobre", label: "Sobre" },
  { id: "portfolio", label: "Portfólio" },
  { id: "precos", label: "Preços" },
  { id: "avaliacoes", label: "Avaliações" },
] as const;
type TabId = (typeof tabs)[number]["id"];

const week = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

function VerificationBadge({ status }: { status: ProfessionalProfile["verification"] }) {
  if (status === "verificado") return <Badge tone="brand" icon={BadgeCheck}>Identidade verificada</Badge>;
  if (status === "em_analise") return <Badge tone="warning" icon={ShieldQuestion}>Verificação em análise</Badge>;
  return <Badge icon={ShieldAlert}>Não verificado</Badge>;
}

function PriceList({ prices }: { prices: ReferencePrice[] }) {
  return (
    <ul className="divide-y divide-line">
      {prices.map((p, i) => (
        <li key={`${p.label}-${i}`} className="flex items-center justify-between gap-4 py-3 text-sm">
          <span>{p.label}</span>
          <span className="text-right whitespace-nowrap">
            <strong>{formatMoney(p.amount, p.currency)}</strong>
            <span className="text-muted"> /{billingLabels[p.model]}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ProfileView({ pro, categories, neighborhoods, isOwner, wholeCity }: { pro: ProfessionalProfile; categories: Category[]; neighborhoods: Neighborhood[]; isOwner?: boolean; wholeCity?: string }) {
  const own = { url: pro.photo, alt: `Foto de ${pro.name}` };
  const gallery = pro.photo || !pro.portfolio.length ? [own, ...pro.portfolio.slice(0, 4)] : pro.portfolio.slice(0, 5);
  const [active, setActive] = useState(0);
  const [tab, setTab] = useState<TabId>("sobre");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const regions = [...new Set(neighborhoods.map((n) => n.region))];
  const publishHref = `/publicar?categoria=${pro.categoryIds[0]}`;
  const models = [...new Set(pro.prices.map((p) => billingLabels[p.model]))].join(", ");

  function onTabKey(e: KeyboardEvent, i: number) {
    const delta = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = (i + delta + tabs.length) % tabs.length;
    setTab(tabs[next].id);
    tabRefs.current[next]?.focus();
  }

  const stats = [
    { value: plural(pro.experienceYears, "ano", "anos"), label: "Experiência" },
    { value: String(pro.completedJobs), label: "Serviços feitos" },
    { value: pro.rating === null ? "–" : formatRating(pro.rating), label: "Avaliação" },
  ];

  return (
    <div className="md:container-page md:pt-8">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[26rem_1fr] lg:gap-10">
        <div className="lg:sticky lg:top-24">
          <div className="relative aspect-[5/4] max-h-[26rem] w-full overflow-hidden bg-line sm:aspect-[4/3] md:rounded-3xl lg:aspect-square lg:max-h-none">
            <Photo key={active} src={gallery[active].url} alt={gallery[active].alt} sizes="(min-width: 1024px) 420px, 100vw" preload className="object-[center_20%]" />
            <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/50 to-transparent" aria-hidden />
            <div className="absolute top-4 left-4"><BackLink href="/profissionais" /></div>
            {gallery.length > 1 && (
              <div className="no-scrollbar absolute inset-x-0 bottom-4 flex gap-2 overflow-x-auto px-4 py-1" role="group" aria-label="Fotos do profissional">
                {gallery.map((g, i) => (
                  <button
                    key={g.url}
                    type="button"
                    aria-label={`Mostrar: ${g.alt}`}
                    aria-pressed={active === i}
                    onClick={() => setActive(i)}
                    className={`relative size-14 shrink-0 overflow-hidden rounded-xl border-2 transition ${active === i ? "border-white ring-2 ring-brand-600" : "border-white/70 opacity-85 hover:opacity-100"}`}
                  >
                    <Photo src={g.url} alt="" sizes="64px" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0 px-5 md:px-0">
          <div className="flex flex-wrap gap-2">
            <VerificationBadge status={pro.verification} />
            <AvailabilityBadge status={pro.availability} />
          </div>
          <h1 className="mt-3 flex items-center gap-2 text-2xl font-extrabold md:text-3xl">
            {pro.name}
            <VerifiedIcon status={pro.verification} className="size-6" />
          </h1>
          <p className="mt-1 text-muted">{pro.headline}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <Rating value={pro.rating} count={pro.reviewCount} />
            <span className="flex items-center gap-1"><MapPin className="size-4" aria-hidden />{wholeCity ? `Toda a cidade de ${wholeCity}` : regions.join(", ")}</span>
          </div>

          <dl className="card mt-5 grid grid-cols-3 divide-x divide-line py-4">
            {stats.map((s) => (
              <div key={s.label} className="flex flex-col-reverse items-center px-2 text-center">
                <dt className="mt-0.5 text-xs text-muted">{s.label}</dt>
                <dd className="text-lg font-extrabold">{s.value}</dd>
              </div>
            ))}
          </dl>

          <div className="card mt-4 flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="text-xs text-muted">{pro.referencePrice.label}</p>
              <Price pro={pro} />
            </div>
            {isOwner ? (
              <ButtonLink href="/conta/profissional" className="grow sm:grow-0">Editar meu perfil</ButtonLink>
            ) : (
              <>
                <ButtonLink href={publishHref} className="grow sm:grow-0">Pedir orçamento</ButtonLink>
                <p className="w-full text-xs text-muted">
                  Publique seu serviço na categoria {categories[0]?.name} para receber propostas de profissionais da região.
                </p>
              </>
            )}
          </div>

          <div role="tablist" aria-label="Seções do perfil" className="no-scrollbar mt-6 flex justify-between gap-1 overflow-x-auto overflow-y-hidden border-b border-line sm:justify-start sm:gap-6">
            {tabs.map((t, i) => (
              <button
                key={t.id}
                ref={(el) => { tabRefs.current[i] = el; }}
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls={`panel-${t.id}`}
                tabIndex={tab === t.id ? 0 : -1}
                onClick={() => setTab(t.id)}
                onKeyDown={(e) => onTabKey(e, i)}
                className={`min-h-12 shrink-0 rounded-t-lg border-b-2 px-1.5 focus-visible:-outline-offset-2 text-sm font-semibold transition ${tab === t.id ? "border-brand-600 text-brand-700" : "border-transparent text-muted hover:text-ink"}`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="animate-rise space-y-6 pt-5" key={tab}>
            {tab === "sobre" && (
              <>
                <p className="leading-relaxed break-words whitespace-pre-line text-muted">{pro.bio}</p>
                <section>
                  <h2 className="mb-3 font-bold">Categorias</h2>
                  <ul className="flex flex-wrap gap-2">
                    {categories.map((c) => (
                      <li key={c.id}>
                        <Link href={`/profissionais?categoria=${c.id}`} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold shadow-card hover:text-brand-700">
                          <span style={{ color: c.color }}><CategoryIcon icon={c.icon} className="size-4" /></span>
                          {c.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
                <section className="card p-5">
                  <h2 className="font-bold">Disponibilidade</h2>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-muted"><Clock className="size-4" aria-hidden />{pro.schedule.hours}</p>
                  <ul className="mt-4 grid grid-cols-7 gap-1.5">
                    {week.map((d) => {
                      const on = pro.schedule.days.includes(d);
                      return (
                        <li key={d} className={`rounded-xl py-2 text-center text-xs font-semibold ${on ? "bg-brand-600 text-white" : "bg-canvas text-muted line-through"}`}>
                          {d}<span className="sr-only">{on ? ": atende" : ": não atende"}</span>
                        </li>
                      );
                    })}
                  </ul>
                  {pro.availability === "indisponivel" && <p className="mt-3 text-sm text-muted">A agenda está cheia no momento.</p>}
                </section>
                <section>
                  <h2 className="mb-3 font-bold">Regiões atendidas</h2>
                  <div className="space-y-3">
                    {wholeCity && <p className="text-sm text-muted">Atende todos os bairros de {wholeCity}.</p>}
                    {!wholeCity && regions.map((r) => (
                      <div key={r}>
                        <h3 className="mb-2 text-sm font-semibold text-muted">{r}</h3>
                        <ul className="flex flex-wrap gap-2">
                          {neighborhoods.filter((n) => n.region === r).map((n) => (
                            <li key={n.id} className="rounded-full border border-line bg-white px-3 py-1.5 text-sm">{n.name}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </section>
                {pro.portfolio.length > 0 && (
                  <section>
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="font-bold">Trabalhos recentes</h2>
                      <button type="button" onClick={() => { setTab("portfolio"); tabRefs.current[1]?.focus(); }} className="min-h-10 text-sm font-semibold text-brand-600 hover:text-brand-700">
                        Ver portfólio
                      </button>
                    </div>
                    <PhotoGrid photos={pro.portfolio.slice(0, 3)} className="grid-cols-3" />
                  </section>
                )}
              </>
            )}

            {tab === "portfolio" && (pro.portfolio.length ? (
              <PhotoGrid photos={pro.portfolio} />
            ) : (
              <EmptyState icon={Images} title="Portfólio vazio" description={`${pro.name.split(" ")[0]} ainda não adicionou fotos de trabalhos.`} />
            ))}

            {tab === "precos" && (
              <section className="card p-5">
                <h2 className="font-bold">Preços de referência</h2>
                <p className="mt-1 mb-2 text-sm text-muted">Cobrança por {models}. O valor final é definido na proposta.</p>
                <PriceList prices={pro.prices} />
              </section>
            )}

            {tab === "avaliacoes" && (pro.rating === null ? (
              <EmptyState icon={MessageSquareText} title="Ainda sem avaliações" description="As avaliações aparecem aqui depois que este profissional concluir serviços pela plataforma." />
            ) : (
              <>
                <div className="card flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
                  <div className="text-center sm:w-36">
                    <p className="text-4xl font-extrabold">{formatRating(pro.rating)}</p>
                    <Stars value={pro.rating} />
                    <p className="mt-1 text-sm text-muted">{plural(pro.reviewCount, "avaliação", "avaliações")}</p>
                  </div>
                  <ul className="flex-1 space-y-1.5">
                    {[5, 4, 3, 2, 1].map((n) => {
                      const count = pro.reviews.filter((r) => r.rating === n).length;
                      return (
                        <li key={n} className="flex items-center gap-2 text-xs text-muted" aria-label={`${n} estrelas: ${count}`}>
                          <span className="w-3">{n}</span>
                          <span className="h-2 flex-1 overflow-hidden rounded-full bg-canvas"><span className="block h-full rounded-full bg-star" style={{ width: `${(count / pro.reviewCount) * 100}%` }} /></span>
                          <span className="w-4 text-right">{count}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
                <p className="flex items-center gap-2 text-sm text-muted"><CircleCheck className="size-4 shrink-0 text-success" aria-hidden />Somente clientes com serviço concluído podem avaliar.</p>
                <ul className="space-y-3">
                  {pro.reviews.map((r) => (
                    <li key={r.id} className="card p-5">
                      <div className="flex items-center gap-3">
                        <Avatar name={r.authorName} size={40} />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold">{r.authorName}</p>
                          <p className="text-xs text-muted">{formatLongDate(r.date)}</p>
                        </div>
                        <Stars value={r.rating} size="size-3.5" />
                      </div>
                      {r.comment && <p className="mt-3 text-sm leading-relaxed break-words">{r.comment}</p>}
                      <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-success"><CircleCheck className="size-3.5 shrink-0" aria-hidden />Serviço concluído: {r.jobTitle}</p>
                      <ReportButton target="review" targetId={r.id} className="mt-1" />
                    </li>
                  ))}
                </ul>
              </>
            ))}
          </div>
          {!isOwner && <ReportButton target="professional" targetId={pro.id} className="mt-6" />}
        </div>
      </div>
    </div>
  );
}
