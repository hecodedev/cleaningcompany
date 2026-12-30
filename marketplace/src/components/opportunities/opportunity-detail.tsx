"use client";

import { CalendarDays, CircleCheck, Clock, Lock, MapPin, SearchX, Send, Users, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { CategoryTag, CategoryTile } from "@/components/category-icon";
import { BackLink } from "@/components/layout/back-link";
import { MapView } from "@/components/map/map-view";
import { errorMessage, useActivity, useToast } from "@/components/providers";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { PhotoGrid } from "@/components/ui/gallery";
import { Avatar, Badge, EmptyState } from "@/components/ui/primitives";
import { applyActivity, applyHiring } from "@/domain/activity";
import { formatBudget, formatDate, formatDistance, formatLongDate, formatMoney, formatRelativePast, plural } from "@/domain/format";
import { distanceKm } from "@/domain/geo";
import type { Category, IsoDate, Neighborhood, Opportunity, PrivateOpportunityData, Proposal } from "@/domain/types";
import type { OpportunityContext } from "@/domain/backend";
import { AddressEditor, LiveContracts, LiveOwnerActions, LiveOwnerPanel, LiveProposalPanel } from "@/components/live/opportunity-panels";
import { ReportButton } from "@/components/live/report-button";
import { ProposalForm } from "./proposal-form";
import { HiringTracker, ReceivedProposals } from "./received-proposals";

interface Props {
  id: string;
  opportunity: Opportunity | null;
  proposals: Proposal[];
  privateData: PrivateOpportunityData | null;
  categories: Category[];
  origin: Neighborhood;
  today: IsoDate;
  /** Presente somente no modo real. */
  live?: { context: OpportunityContext | null };
}

function Fact({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex flex-col items-start gap-2 sm:flex-row sm:gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon className="size-5" aria-hidden /></span>
      <div className="min-w-0">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className="text-sm font-semibold">{value}</dd>
      </div>
    </div>
  );
}

export function OpportunityDetail({ id, opportunity, proposals, privateData, categories, origin, today, live }: Props) {
  const { state, ready, run } = useActivity();
  const notify = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  const base = opportunity ?? state.published.find((o) => o.id === id);
  if (!base) {
    return (
      <div className="container-page max-w-xl py-12">
        {ready ? (
          <EmptyState icon={SearchX} title="Oportunidade não encontrada" description="Os serviços publicados na demonstração ficam salvos apenas no navegador em que foram criados." action={<ButtonLink href="/oportunidades">Ver oportunidades</ButtonLink>} />
        ) : (
          <div className="card h-64 animate-pulse" aria-label="Carregando" />
        )}
      </div>
    );
  }

  const o = applyActivity(base, state);
  const category = categories.find((c) => c.id === o.categoryId)!;
  const ctx = live?.context ?? null;
  const address = live ? ctx?.fullAddress : (privateData ?? state.privateData.find((d) => d.opportunityId === id))?.fullAddress;
  const sent = state.sentProposals.find((p) => p.opportunityId === id);
  const received = applyHiring(proposals, state.hirings[id]?.acceptedProposalId);

  async function withdraw() {
    if (!sent) return;
    try {
      await run((r) => r.withdrawProposal(sent.id));
      notify("Proposta retirada.");
    } catch (e) {
      notify(errorMessage(e), "error");
    }
    setWithdrawOpen(false);
  }

  return (
    <div className="container-page pt-5 md:pt-8">
      <div className="mb-5 flex items-center gap-3">
        <BackLink href="/oportunidades" />
        <p className="text-sm font-semibold text-muted">Detalhes da oportunidade</p>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1fr_24rem] lg:gap-8">
        <div className="contents lg:block lg:space-y-6">
          <article className="card order-1 p-5 md:p-7">
            <div className="flex items-center gap-3">
              <CategoryTile category={category} />
              <div>
                <CategoryTag category={category} />
                <p className="text-xs text-muted">Publicado: {formatRelativePast(o.publishedAt, today).toLowerCase()}</p>
              </div>
              {o.isMine && <div className="ml-auto"><Badge tone="brand">Seu anúncio</Badge></div>}
            </div>
            <h1 className="mt-4 text-2xl font-extrabold break-words md:text-3xl">{o.title}</h1>
            <dl className="mt-6 grid grid-cols-2 gap-4">
              <Fact icon={MapPin} label={o.location.region} value={o.location.neighborhood} />
              <Fact icon={CalendarDays} label="Início desejado" value={formatLongDate(o.startDate)} />
              <Fact icon={Clock} label="Prazo estimado" value={o.duration} />
              <Fact icon={Users} label="Profissionais" value={plural(o.professionalsNeeded, "profissional", "profissionais") + (o.hiredCount ? ` (${o.hiredCount} ${o.hiredCount === 1 ? "contratado" : "contratados"})` : "")} />
            </dl>
          </article>

          {ctx && (o.isMine || ctx.contracts.length > 0) && (
            <div className="order-3 space-y-6">
              {o.isMine ? <LiveOwnerPanel o={o} context={ctx} /> : <LiveContracts context={ctx} />}
            </div>
          )}
          {o.isMine && !live && (
            <div className="order-3 space-y-6">
              <HiringTracker opportunityId={id} status={o.status} />
              <ReceivedProposals opportunityId={id} proposals={received} />
            </div>
          )}

          <section className="card order-4 p-5 md:p-7">
            <h2 className="text-lg font-bold">Sobre o serviço</h2>
            <p className="mt-2 leading-relaxed break-words whitespace-pre-line text-muted">{o.description}</p>
            {o.photos.length > 0 && (
              <>
                <h2 className="mt-6 mb-3 text-lg font-bold">Fotos</h2>
                <PhotoGrid photos={o.photos} />
              </>
            )}
            {!o.isMine && (
              <div className="mt-6 flex items-center gap-3 border-t border-line pt-5">
                <Avatar name={o.clientName} />
                <div>
                  <p className="text-xs text-muted">Publicado por</p>
                  <p className="font-semibold">{o.clientName}</p>
                </div>
                <ReportButton target="opportunity" targetId={o.id} className="ml-auto" />
              </div>
            )}
          </section>

          <section className="card order-5 p-5 md:p-7">
            <h2 className="text-lg font-bold">Localização aproximada</h2>
            <p className="mt-1 mb-4 text-sm text-muted">
              {o.location.neighborhood}, {o.location.region} · {formatDistance(distanceKm(origin.center, o.location.approx))} de {origin.name}
            </p>
            <MapView className="h-64 rounded-2xl" label={`Área aproximada em ${o.location.neighborhood}`} center={o.location.approx} zoom={14} area={o.location.approx} preview />
            <div className="mt-4 flex gap-3 rounded-2xl bg-canvas p-4 text-sm">
              <Lock className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden />
              {o.isMine ? (
                <div className="min-w-0">
                  <p className="font-semibold break-words">{address || "Endereço completo não informado"}</p>
                  <p className="mt-0.5 text-muted">
                    {o.status === "aberta" && !o.hiredCount
                      ? "Privado. Só você vê este endereço até confirmar a contratação."
                      : "Visível apenas para você e para o profissional contratado."}
                  </p>
                  {live && o.status !== "cancelada" && o.status !== "concluida" && <AddressEditor opportunityId={o.id} address={address ?? null} />}
                </div>
              ) : address ? (
                <div className="min-w-0">
                  <p className="font-semibold break-words">{address}</p>
                  <p className="mt-0.5 text-muted">Liberado para você durante a contratação.</p>
                </div>
              ) : (
                <p className="text-muted">O endereço completo é liberado somente depois que a contratação é confirmada.</p>
              )}
            </div>
          </section>
        </div>

        <aside className="card order-2 p-5 md:p-6 lg:sticky lg:top-24">
          <p className="text-sm text-muted">Orçamento</p>
          <p className="mt-0.5 text-2xl font-extrabold text-brand-700">{formatBudget(o.budget)}</p>
          {o.budget.type === "orcamento" && <p className="mt-1 text-sm text-muted">O cliente quer receber orçamentos dos profissionais.</p>}
          <p className="mt-3 flex items-center gap-2 text-sm text-muted">
            <Send className="size-4" aria-hidden />
            {o.isMine ? plural(o.proposalCount, "proposta recebida", "propostas recebidas") : plural(o.proposalCount, "proposta enviada", "propostas enviadas")}
          </p>

          {live && (o.isMine
            ? ctx && <LiveOwnerActions o={o} context={ctx} />
            : <LiveProposalPanel o={o} context={ctx} />)}
          {!live && !o.isMine && !sent && (
            <Button size="lg" block className="mt-5" onClick={() => setFormOpen(true)}>Enviar proposta</Button>
          )}
          {sent && (
            <div className="animate-rise mt-5 rounded-2xl bg-success-soft p-4">
              <p className="flex items-center gap-2 font-bold text-success"><CircleCheck className="size-5" aria-hidden />Proposta enviada</p>
              <p className="mt-1 text-sm text-muted">Aguardando resposta do cliente.</p>
              <dl className="mt-3 space-y-1.5 text-sm">
                <div className="flex justify-between gap-3"><dt className="text-muted">Seu preço</dt><dd className="font-bold">{formatMoney(sent.price)}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted">Prazo</dt><dd className="font-semibold">{sent.duration}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted">Disponível em</dt><dd className="font-semibold">{formatDate(sent.availableDate)}</dd></div>
              </dl>
              <p className="mt-3 text-sm break-words">{sent.description}</p>
              <Button variant="secondary" size="sm" block className="mt-4" onClick={() => setWithdrawOpen(true)}>Retirar proposta</Button>
            </div>
          )}
        </aside>
      </div>

      <Dialog open={formOpen} onClose={() => setFormOpen(false)} title="Enviar proposta">
        <ProposalForm opportunity={o} onDone={() => setFormOpen(false)} />
      </Dialog>
      <Dialog
        open={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        title="Retirar proposta?"
        footer={
          <>
            <Button variant="secondary" className="flex-1" onClick={() => setWithdrawOpen(false)}>Manter</Button>
            <Button variant="danger" className="flex-1" onClick={withdraw}>Retirar</Button>
          </>
        }
      >
        <p className="text-muted">Sua proposta deixará de aparecer para o cliente. Você poderá enviar outra depois.</p>
      </Dialog>
    </div>
  );
}
