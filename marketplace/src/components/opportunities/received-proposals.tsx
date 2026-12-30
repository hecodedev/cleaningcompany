"use client";

import Link from "next/link";
import { Check, Inbox } from "lucide-react";
import { useState } from "react";
import { VerifiedIcon } from "@/components/professionals/professional-card";
import { errorMessage, useActivity, useToast } from "@/components/providers";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, fieldA11y, Input } from "@/components/ui/field";
import { ReportButton } from "@/components/live/report-button";
import { useAction } from "@/components/live/use-action";
import { unwrap } from "@/data/client";
import { addressSchema } from "@/domain/backend";
import { acceptProposalAction, rejectProposalAction } from "@/server/actions";
import { Avatar, Badge, chipClass, EmptyState, Notice, Rating } from "@/components/ui/primitives";
import { formatDate, formatMoney, plural, statusLabels } from "@/domain/format";
import type { HiringProgress, OpportunityStatus, Proposal } from "@/domain/types";

const steps: OpportunityStatus[] = ["aberta", "contratada", "em_andamento", "concluida"];
const nextStep: Partial<Record<OpportunityStatus, { status: HiringProgress["status"]; label: string; done: string }>> = {
  contratada: { status: "em_andamento", label: "Marcar como em andamento", done: "Serviço marcado como em andamento." },
  em_andamento: { status: "concluida", label: "Marcar como concluído", done: "Serviço marcado como concluído." },
};

const sorters = {
  preco: { label: "Menor preço", fn: (a: Proposal, b: Proposal) => a.price - b.price },
  nota: { label: "Melhor avaliação", fn: (a: Proposal, b: Proposal) => (b.professional.rating ?? 0) - (a.professional.rating ?? 0) },
  data: { label: "Começa antes", fn: (a: Proposal, b: Proposal) => a.availableDate.localeCompare(b.availableDate) },
};

export function HiringTracker({ opportunityId, status }: { opportunityId: string; status: OpportunityStatus }) {
  const { run } = useActivity();
  const notify = useToast();
  const current = steps.indexOf(status);
  const next = nextStep[status];

  return (
    <section className="card p-5" aria-labelledby="status-title">
      <h2 id="status-title" className="font-bold">Andamento da contratação</h2>
      <ol className="mt-4 grid grid-cols-4">
        {steps.map((s, i) => (
          <li key={s} aria-current={i === current ? "step" : undefined} className="relative flex flex-col items-center text-center">
            {i > 0 && <span aria-hidden className={`absolute top-4 right-1/2 h-0.5 w-full ${i <= current ? "bg-brand-600" : "bg-line"}`} />}
            <span className={`relative grid size-8 place-items-center rounded-full text-sm font-bold ${i <= current ? "bg-brand-600 text-white" : "bg-canvas text-muted ring-1 ring-line"}`}>
              {i < current || s === "concluida" && i === current ? <Check className="size-4" aria-hidden /> : i + 1}
            </span>
            <span className={`mt-2 px-0.5 text-xs leading-tight ${i === current ? "font-bold text-ink" : "text-muted"}`}>{statusLabels[s]}</span>
          </li>
        ))}
      </ol>
      {next && (
        <Button
          variant="soft"
          block
          className="mt-5"
          onClick={async () => {
            try {
              await run((r) => r.updateHiringStatus(opportunityId, next.status));
              notify(next.done);
            } catch (e) {
              notify(errorMessage(e), "error");
            }
          }}
        >
          {next.label}
        </Button>
      )}
    </section>
  );
}

/** Dados do modo real. Sem eles, o componente segue o comportamento da demonstração. */
export interface LiveProposals { openSlots: number; hasAddress: boolean }

export function ReceivedProposals({ opportunityId, proposals, live }: { opportunityId: string; proposals: Proposal[]; live?: LiveProposals }) {
  const { run } = useActivity();
  const notify = useToast();
  const [sort, setSort] = useState<keyof typeof sorters>("preco");
  const [confirming, setConfirming] = useState<Proposal | null>(null);
  const [rejecting, setRejecting] = useState<Proposal | null>(null);
  const [address, setAddress] = useState("");
  const [addressError, setAddressError] = useState<string>();
  const action = useAction();

  const decided = live ? live.openSlots <= 0 : proposals.some((p) => p.status === "aceita");
  const comparable = live ? proposals.filter((p) => p.status === "enviada") : proposals;
  const cheapest = Math.min(...comparable.map((p) => p.price));
  const priciest = Math.max(...comparable.map((p) => p.price));
  const needsAddress = live && !live.hasAddress;

  async function reject() {
    if (!rejecting) return;
    await action.run(() => unwrap(rejectProposalAction(rejecting.id)), { success: "Proposta recusada." });
    setRejecting(null);
  }
  const sorted = [...proposals].sort((a, b) => Number(b.status === "aceita") - Number(a.status === "aceita") || sorters[sort].fn(a, b));

  async function accept() {
    if (!confirming) return;
    if (live) {
      const parsed = addressSchema.safeParse(address);
      setAddressError(needsAddress && !parsed.success ? parsed.error.issues[0].message : undefined);
      if (needsAddress && !parsed.success) return;
      const ok = await action.run(
        () => unwrap(acceptProposalAction(confirming.id, confirming.price, needsAddress ? address : undefined)),
        { success: `Proposta de ${confirming.professional.name} aceita. Contratação criada.`, inline: true },
      );
      if (ok) setConfirming(null);
      return;
    }
    try {
      await run((r) => r.acceptProposal(opportunityId, confirming.id));
      notify(`Proposta de ${confirming.professional.name} aceita (demonstração).`);
    } catch (e) {
      notify(errorMessage(e), "error");
    }
    setConfirming(null);
  }

  return (
    <section aria-labelledby="proposals-title">
      <h2 id="proposals-title" className="mb-4 text-lg font-bold">Propostas recebidas ({proposals.length})</h2>
      {!proposals.length ? (
        <EmptyState
          icon={Inbox}
          title="Nenhuma proposta ainda"
          description="Quando profissionais da região enviarem propostas, você poderá compará-las aqui. Enquanto isso, conheça quem atende na sua área."
          action={<ButtonLink href="/profissionais" variant="soft">Ver profissionais</ButtonLink>}
        />
      ) : (
        <>
          {live && !decided && (
            <p className="-mt-2 mb-3 text-sm text-muted">
              {plural(live.openSlots, "vaga disponível", "vagas disponíveis")}
              {comparable.length > 1 && ` · preços de ${formatMoney(cheapest, proposals[0].currency)} a ${formatMoney(priciest, proposals[0].currency)}`}
            </p>
          )}
          {!decided && (
            <div role="group" aria-label="Ordenar propostas" className="no-scrollbar -mx-5 mb-4 flex gap-2 overflow-x-auto px-5 py-1 md:mx-0 md:px-0">
              {(Object.keys(sorters) as (keyof typeof sorters)[]).map((k) => (
                <button key={k} type="button" aria-pressed={sort === k} className={chipClass(sort === k)} onClick={() => setSort(k)}>{sorters[k].label}</button>
              ))}
            </div>
          )}
          <ul className="space-y-3">
            {sorted.map((p) => (
              <li key={p.id} className={`card p-5 ${p.status === "aceita" ? "ring-2 ring-success" : ""} ${p.status === "recusada" ? "opacity-70" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={p.professional.name} src={p.professional.photo} size={48} />
                    <div>
                      <h3 className="flex items-center gap-1 font-bold">
                        {p.professional.id ? (
                          <Link href={`/profissionais/${p.professional.id}`} className="hover:text-brand-700 hover:underline">{p.professional.name}</Link>
                        ) : p.professional.name}
                        <VerifiedIcon status={p.professional.verified ? "verificado" : "nao_verificado"} />
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                        <Rating value={p.professional.rating} count={p.professional.reviewCount} />
                        <span>{plural(p.professional.completedJobs, "serviço", "serviços")}</span>
                      </div>
                    </div>
                  </div>
                  <div className="sm:text-right">
                    <p className="text-xl font-extrabold">{formatMoney(p.price, p.currency)}</p>
                    {p.status === "aceita" ? <Badge tone="success" icon={Check}>Aceita</Badge>
                      : p.status === "recusada" ? <Badge>Não selecionada</Badge>
                      : p.price === cheapest && comparable.length > 1 && <Badge tone="brand">Menor preço</Badge>}
                  </div>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-canvas p-3 text-sm">
                  <div><dt className="text-xs text-muted">Prazo</dt><dd className="font-semibold">{p.duration}</dd></div>
                  <div><dt className="text-xs text-muted">Pode começar em</dt><dd className="font-semibold">{formatDate(p.availableDate)}</dd></div>
                </dl>
                <p className="mt-3 text-sm leading-relaxed">{p.description}</p>
                {p.message && <p className="mt-2 border-l-2 border-brand-200 pl-3 text-sm text-muted italic">“{p.message}”</p>}
                <div className="mt-4 flex flex-wrap gap-2">
                  {!decided && p.status === "enviada" && <Button onClick={() => { action.setError(null); setConfirming(p); }} aria-label={`Aceitar proposta de ${p.professional.name}`}>Aceitar proposta</Button>}
                  {p.professional.id && <ButtonLink variant="secondary" href={`/profissionais/${p.professional.id}`}>Ver perfil</ButtonLink>}
                  {live && p.status === "enviada" && <Button variant="ghost" onClick={() => setRejecting(p)} aria-label={`Recusar proposta de ${p.professional.name}`}>Recusar</Button>}
                  {live && <ReportButton target="proposal" targetId={p.id} className="ml-auto" />}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <Dialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title="Aceitar esta proposta?"
        footer={
          <>
            <Button variant="secondary" className="flex-1" onClick={() => setConfirming(null)}>Cancelar</Button>
            <Button className="flex-1" onClick={accept} disabled={action.busy}>{action.busy ? "Confirmando…" : "Confirmar"}</Button>
          </>
        }
      >
        {confirming && live && (
          <div className="space-y-4">
            {action.error && <Notice tone="danger">{action.error}</Notice>}
            <p className="leading-relaxed text-muted">
              Você vai contratar <strong className="text-ink">{confirming.professional.name}</strong> por{" "}
              <strong className="text-ink">{formatMoney(confirming.price, confirming.currency)}</strong>. O endereço completo e o
              telefone cadastrado ficarão visíveis para esse profissional durante o serviço.
              {live.openSlots === 1 ? " As outras propostas pendentes serão recusadas." : ` Vagas restantes depois deste aceite: ${live.openSlots - 1}.`}
            </p>
            {needsAddress && (
              <Field id="accept-address" label="Endereço completo" error={addressError} hint="Necessário para confirmar a contratação.">
                <Input {...fieldA11y("accept-address", addressError, true)} maxLength={160} autoComplete="street-address"
                  placeholder="Rua, número e complemento" value={address} onChange={(e) => setAddress(e.target.value)} />
              </Field>
            )}
          </div>
        )}
        {confirming && !live && (
          <p className="leading-relaxed text-muted">
            Você vai contratar <strong className="text-ink">{confirming.professional.name}</strong> por{" "}
            <strong className="text-ink">{formatMoney(confirming.price)}</strong>. As outras propostas serão recusadas e o
            endereço completo ficará visível para esse profissional. Nesta demonstração, ninguém é notificado.
          </p>
        )}
      </Dialog>
      <Dialog open={rejecting !== null} onClose={() => setRejecting(null)} title="Recusar esta proposta?"
        footer={<>
          <Button variant="secondary" className="flex-1" onClick={() => setRejecting(null)}>Voltar</Button>
          <Button variant="danger" className="flex-1" onClick={reject} disabled={action.busy}>{action.busy ? "Recusando…" : "Recusar"}</Button>
        </>}>
        <p className="text-muted">{rejecting?.professional.name} não poderá enviar outra proposta para esta oportunidade.</p>
      </Dialog>
    </section>
  );
}
