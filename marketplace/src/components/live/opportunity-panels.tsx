"use client";

import { useState, type FormEvent } from "react";
import { ProposalForm } from "@/components/opportunities/proposal-form";
import { ReceivedProposals } from "@/components/opportunities/received-proposals";
import { useSession } from "@/components/providers";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, fieldA11y, Input } from "@/components/ui/field";
import { Badge, Notice } from "@/components/ui/primitives";
import { unwrap } from "@/data/client";
import { addressSchema, type OpportunityContext } from "@/domain/backend";
import { formatDate, formatMoney, statusLabels } from "@/domain/format";
import type { Opportunity, ProposalStatus } from "@/domain/types";
import { cancelOpportunityAction, setAddressAction, withdrawProposalAction } from "@/server/actions";
import { ContractCard } from "./contract-card";
import { useAction } from "./use-action";

export const proposalLabels: Record<ProposalStatus, { label: string; tone: "brand" | "success" | "neutral" }> = {
  enviada: { label: "Aguardando resposta", tone: "brand" },
  aceita: { label: "Aceita", tone: "success" },
  recusada: { label: "Não selecionada", tone: "neutral" },
  retirada: { label: "Retirada", tone: "neutral" },
};

export function ProposalBadge({ status }: { status: ProposalStatus }) {
  return <Badge tone={proposalLabels[status].tone}>{proposalLabels[status].label}</Badge>;
}

export function LiveContracts({ context }: { context: OpportunityContext }) {
  if (!context.contracts.length) return null;
  return (
    <section aria-labelledby="contracts-title" className="space-y-3">
      <h2 id="contracts-title" className="text-lg font-bold">{context.contracts.length > 1 ? "Contratações" : "Contratação"}</h2>
      {context.contracts.map((c) => <ContractCard key={c.id} contract={c} />)}
    </section>
  );
}

export function LiveOwnerPanel({ o, context }: { o: Opportunity; context: OpportunityContext }) {
  const openSlots = o.status === "aberta" ? o.professionalsNeeded - (o.hiredCount ?? 0) : 0;
  return (
    <>
      <LiveContracts context={context} />
      <ReceivedProposals opportunityId={o.id} proposals={context.proposals} live={{ openSlots, hasAddress: Boolean(context.fullAddress) }} />
    </>
  );
}

export function LiveOwnerActions({ o, context }: { o: Opportunity; context: OpportunityContext }) {
  const [open, setOpen] = useState(false);
  const action = useAction();
  const hasActive = context.contracts.some((c) => c.status === "accepted" || c.status === "in_progress");
  return (
    <div className="mt-5 space-y-3">
      <Badge tone={o.status === "aberta" ? "brand" : o.status === "cancelada" ? "neutral" : "success"}>{statusLabels[o.status]}</Badge>
      {o.status === "aberta" && (
        <div className="flex flex-col gap-2">
          {context.canEdit && <ButtonLink variant="secondary" href={`/oportunidades/${o.id}/editar`}>Editar anúncio</ButtonLink>}
          {!hasActive && <Button variant="ghost" onClick={() => setOpen(true)}>Encerrar anúncio</Button>}
        </div>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} title="Encerrar anúncio?"
        footer={<>
          <Button variant="secondary" className="flex-1" onClick={() => setOpen(false)}>Voltar</Button>
          <Button variant="danger" className="flex-1" disabled={action.busy}
            onClick={async () => { await action.run(() => unwrap(cancelOpportunityAction(o.id)), { success: "Anúncio encerrado." }); setOpen(false); }}>
            {action.busy ? "Encerrando…" : "Encerrar"}
          </Button>
        </>}>
        <p className="text-muted">O anúncio sai das buscas e as propostas pendentes são recusadas. Não é possível reabrir.</p>
      </Dialog>
    </div>
  );
}

export function AddressEditor({ opportunityId, address }: { opportunityId: string; address: string | null }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(address ?? "");
  const [error, setError] = useState<string>();
  const action = useAction();

  async function submit(e: FormEvent) {
    e.preventDefault();
    const r = addressSchema.safeParse(value);
    setError(r.success ? undefined : r.error.issues[0].message);
    if (!r.success) return;
    if (await action.run(() => unwrap(setAddressAction(opportunityId, r.data)), { success: "Endereço salvo.", inline: true })) setOpen(false);
  }

  return (
    <>
      <button type="button" className="mt-1 min-h-9 font-semibold text-brand-600 hover:underline" onClick={() => { setValue(address ?? ""); setOpen(true); }}>
        {address ? "Alterar endereço" : "Informar endereço"}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Endereço completo">
        <form onSubmit={submit} noValidate className="space-y-4">
          {action.error && <Notice tone="danger">{action.error}</Notice>}
          <Field id="edit-address" label="Endereço" error={error} hint="Visível apenas para você e para os profissionais contratados.">
            <Input {...fieldA11y("edit-address", error, true)} maxLength={160} value={value} onChange={(e) => setValue(e.target.value)} />
          </Field>
          <Button type="submit" block disabled={action.busy}>{action.busy ? "Salvando…" : "Salvar endereço"}</Button>
        </form>
      </Dialog>
    </>
  );
}

export function LiveProposalPanel({ o, context }: { o: Opportunity; context: OpportunityContext | null }) {
  const { user } = useSession();
  const [dialog, setDialog] = useState<"new" | "edit" | "withdraw" | null>(null);
  const action = useAction();
  const close = () => setDialog(null);
  const sent = context?.myProposal;
  const open = o.status === "aberta";
  const here = encodeURIComponent(`/oportunidades/${o.id}`);

  if (!user) {
    return (
      <div className="mt-5">
        <ButtonLink size="lg" block href={`/entrar?next=${here}`}>Enviar proposta</ButtonLink>
        <p className="mt-2 text-center text-sm text-muted">Entre na sua conta para continuar.</p>
      </div>
    );
  }

  const canSend = open && (!sent || sent.status === "retirada");
  return (
    <div className="mt-5">
      {sent && sent.status !== "retirada" && (
        <div className="animate-rise rounded-2xl bg-canvas p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold">Sua proposta</p>
            <ProposalBadge status={sent.status} />
          </div>
          <dl className="mt-3 space-y-1.5 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted">Seu preço</dt><dd className="font-bold">{formatMoney(sent.price, sent.currency)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Prazo</dt><dd className="font-semibold">{sent.duration}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Disponível em</dt><dd className="font-semibold">{formatDate(sent.availableDate)}</dd></div>
          </dl>
          <p className="mt-3 text-sm break-words">{sent.description}</p>
          {sent.status === "enviada" && open && (
            <div className="mt-4 grid gap-2">
              <Button variant="secondary" size="sm" onClick={() => setDialog("edit")}>Editar proposta</Button>
              <Button variant="ghost" size="sm" onClick={() => setDialog("withdraw")}>Retirar proposta</Button>
            </div>
          )}
        </div>
      )}
      {canSend && (user.isProfessional ? (
        <>
          {sent && <p className="mb-3 text-sm text-muted">Você retirou sua proposta. Pode enviar novamente.</p>}
          <Button size="lg" block onClick={() => setDialog("new")}>Enviar proposta</Button>
        </>
      ) : (
        <>
          <ButtonLink size="lg" block href={`/conta/profissional?next=${here}`}>Criar perfil profissional</ButtonLink>
          <p className="mt-2 text-center text-sm text-muted">Necessário para enviar propostas.</p>
        </>
      ))}
      {!open && !sent && <Notice tone="brand">Esta oportunidade não recebe mais propostas.</Notice>}

      <Dialog open={dialog === "new" || dialog === "edit"} onClose={close} title={dialog === "edit" ? "Editar proposta" : "Enviar proposta"}>
        <ProposalForm opportunity={o} onDone={close} initial={dialog === "edit" ? sent ?? undefined : undefined} />
      </Dialog>
      <Dialog open={dialog === "withdraw"} onClose={close} title="Retirar proposta?"
        footer={<>
          <Button variant="secondary" className="flex-1" onClick={close}>Manter</Button>
          <Button variant="danger" className="flex-1" disabled={action.busy}
            onClick={async () => { if (sent) await action.run(() => unwrap(withdrawProposalAction(sent.id)), { success: "Proposta retirada." }); close(); }}>
            {action.busy ? "Retirando…" : "Retirar"}
          </Button>
        </>}>
        <p className="text-muted">Sua proposta deixará de aparecer para o cliente. Você poderá enviar outra depois.</p>
      </Dialog>
    </div>
  );
}
