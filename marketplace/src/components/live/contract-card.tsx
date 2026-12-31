"use client";

import Link from "next/link";
import { Check, MapPin, Phone, Star } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, fieldA11y, Textarea } from "@/components/ui/field";
import { Avatar, Badge, Notice, Stars } from "@/components/ui/primitives";
import { unwrap } from "@/data/client";
import { check, contractLabels, reviewSchema, type Contract, type ContractStatus } from "@/domain/backend";
import { formatMoney, formatPhone } from "@/domain/format";
import { createReviewAction, updateContractAction, updateReviewAction } from "@/server/actions";
import { useAction } from "./use-action";

const steps: ContractStatus[] = ["accepted", "in_progress", "completed"];

export function ContractCard({ contract: c, showTitle }: { contract: Contract; showTitle?: boolean }) {
  const action = useAction();
  const [cancelling, setCancelling] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const current = steps.indexOf(c.status);
  const isClient = c.role === "client";
  const active = c.status === "accepted" || c.status === "in_progress";

  const move = (status: ContractStatus, success: string) =>
    action.run(() => unwrap(updateContractAction(c.id, status)), { key: status, success });

  return (
    <article className="card p-5" aria-label={`Contratação com ${c.counterpartName}`}>
      {showTitle && (
        <Link href={`/oportunidades/${c.opportunityId}`} className="mb-3 block font-bold hover:text-brand-700 hover:underline">{c.opportunityTitle}</Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={c.counterpartName} src={c.counterpartPhoto} />
          <div className="min-w-0">
            <p className="text-xs text-muted">{isClient ? "Profissional contratado" : "Contratante"}</p>
            {isClient
              ? <Link href={`/profissionais/${c.professionalId}`} className="font-bold hover:underline">{c.counterpartName}</Link>
              : <p className="font-bold">{c.counterpartName}</p>}
          </div>
        </div>
        <p className="text-lg font-extrabold">{formatMoney(c.price, c.currency)}</p>
      </div>

      {c.status === "cancelled" ? (
        <div className="mt-4"><Badge tone="danger">Contratação cancelada</Badge></div>
      ) : (
        <ol className="mt-5 grid grid-cols-3">
          {steps.map((s, i) => (
            <li key={s} aria-current={i === current ? "step" : undefined} className="relative flex flex-col items-center text-center">
              {i > 0 && <span aria-hidden className={`absolute top-4 right-1/2 h-0.5 w-full ${i <= current ? "bg-brand-600" : "bg-line"}`} />}
              <span className={`relative z-10 grid size-8 place-items-center rounded-full text-sm font-bold ${i <= current ? "bg-brand-600 text-white" : "bg-canvas text-muted ring-1 ring-line"}`}>
                {i < current || (s === "completed" && i === current) ? <Check className="size-4" aria-hidden /> : i + 1}
              </span>
              <span className={`mt-2 text-xs ${i === current ? "font-bold" : "text-muted"}`}>{contractLabels[s]}</span>
            </li>
          ))}
        </ol>
      )}

      {active && (
        <div className="mt-5 space-y-2 rounded-2xl bg-canvas p-4 text-sm">
          <p className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden /><span className="break-words">{c.fullAddress}</span></p>
          <p className="flex gap-2">
            <Phone className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden />
            {c.counterpartPhone
              ? <a href={`tel:${c.counterpartPhone}`} className="font-semibold text-brand-700 hover:underline">{formatPhone(c.counterpartPhone)}</a>
              : <span className="text-muted">{c.counterpartName.split(" ")[0]} ainda não cadastrou um telefone.</span>}
          </p>
        </div>
      )}

      {active && (
        <div className="mt-4 flex flex-wrap gap-2">
          {c.status === "accepted" && (
            <Button variant="soft" disabled={action.busy} onClick={() => move("in_progress", "Serviço marcado como em andamento.")}>
              {action.pending === "in_progress" ? "Salvando…" : "Iniciar serviço"}
            </Button>
          )}
          {c.status === "in_progress" && (isClient ? (
            <Button disabled={action.busy} onClick={() => move("completed", "Serviço concluído. Agora você pode avaliar.")}>
              {action.pending === "completed" ? "Salvando…" : "Concluir serviço"}
            </Button>
          ) : <p className="self-center text-sm text-muted">O contratante confirma a conclusão.</p>)}
          <Button variant="ghost" disabled={action.busy} onClick={() => setCancelling(true)}>Cancelar contratação</Button>
        </div>
      )}

      {c.status === "completed" && (
        <div className="mt-5 border-t border-line pt-4">
          {c.review ? (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-2 text-sm font-semibold">{isClient ? "Sua avaliação" : "Avaliação recebida"} <Stars value={c.review.rating} /></p>
                {isClient && <Button size="sm" variant="ghost" onClick={() => setReviewing(true)}>Editar avaliação</Button>}
              </div>
              {c.review.comment && <p className="mt-1 text-sm break-words text-muted">{c.review.comment}</p>}
            </div>
          ) : isClient ? (
            <Button onClick={() => setReviewing(true)}><Star className="size-4" aria-hidden />Avaliar profissional</Button>
          ) : <p className="text-sm text-muted">Aguardando a avaliação do contratante.</p>}
        </div>
      )}

      <Dialog open={cancelling} onClose={() => setCancelling(false)} title="Cancelar contratação?"
        footer={<>
          <Button variant="secondary" className="flex-1" onClick={() => setCancelling(false)}>Voltar</Button>
          <Button variant="danger" className="flex-1" disabled={action.busy}
            onClick={async () => { await move("cancelled", "Contratação cancelada."); setCancelling(false); }}>
            {action.busy ? "Cancelando…" : "Sim, cancelar"}
          </Button>
        </>}>
        <p className="text-muted">A vaga volta a ficar disponível e o compartilhamento de endereço e telefone é encerrado.</p>
      </Dialog>
      <Dialog open={reviewing} onClose={() => setReviewing(false)} title={`Avaliar ${c.counterpartName}`}>
        <ReviewForm contract={c} onDone={() => setReviewing(false)} />
      </Dialog>
    </article>
  );
}

function ReviewForm({ contract: c, onDone }: { contract: Contract; onDone: () => void }) {
  const [rating, setRating] = useState(c.review?.rating ?? 0);
  const [comment, setComment] = useState(c.review?.comment ?? "");
  const [errors, setErrors] = useState<{ rating?: string; comment?: string }>({});
  const action = useAction();

  async function submit(e: FormEvent) {
    e.preventDefault();
    const r = check(reviewSchema, { rating, comment });
    setErrors(r.ok ? {} : r.errors);
    if (!r.ok) return;
    const ok = await action.run(
      () => unwrap(c.review ? updateReviewAction(c.review.id, r.data) : createReviewAction(c.id, r.data)),
      { success: "Avaliação salva.", inline: true },
    );
    if (ok) onDone();
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {action.error && <Notice tone="danger">{action.error}</Notice>}
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Nota</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="grid size-12 cursor-pointer place-items-center rounded-xl has-focus-visible:ring-4 has-focus-visible:ring-brand-200">
              <input type="radio" name="rating" className="sr-only" checked={rating === n} onChange={() => setRating(n)} aria-label={`${n} ${n === 1 ? "estrela" : "estrelas"}`} />
              <Star className={`size-8 ${n <= rating ? "fill-star text-star" : "text-slate-400"}`} aria-hidden />
            </label>
          ))}
        </div>
        {errors.rating && <p className="text-sm font-medium text-danger">{errors.rating}</p>}
      </fieldset>
      <Field id="comment" label="Comentário" optional error={errors.comment} hint="A avaliação e o título do serviço ficam públicos no perfil do profissional.">
        <Textarea maxLength={600} {...fieldA11y("comment", errors.comment, true)} value={comment} onChange={(e) => setComment(e.target.value)} />
      </Field>
      <Button type="submit" size="lg" block disabled={action.busy}>{action.busy ? "Salvando…" : "Salvar avaliação"}</Button>
    </form>
  );
}
