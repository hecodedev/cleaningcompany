"use client";

import { useRef, useState, type FormEvent } from "react";
import { errorMessage, useActivity, useSession, useToast } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { ErrorSummary, Field, fieldA11y, Input, MoneyInput, Select, Textarea } from "@/components/ui/field";
import { addDays, formatBudget, todayIso } from "@/domain/format";
import { Notice } from "@/components/ui/primitives";
import { unwrap } from "@/data/client";
import type { Opportunity, Proposal } from "@/domain/types";
import { submitProposalAction } from "@/server/actions";
import { durationOptions, validateProposal, type FieldErrors, type ProposalForm as Values } from "@/domain/validation";

const labels = {
  price: "Preço estimado",
  duration: "Prazo de execução",
  availableDate: "Data disponível",
  description: "Descrição da proposta",
  message: "Mensagem para o cliente",
};

export function ProposalForm({ opportunity, onDone, initial }: { opportunity: Opportunity; onDone: () => void; initial?: Proposal }) {
  const { run } = useActivity();
  const { live } = useSession();
  const [failure, setFailure] = useState<string>();
  const notify = useToast();
  const [today] = useState(() => todayIso());
  const [values, setValues] = useState<Values>(initial
    ? { price: (initial.price / 100).toFixed(2).replace(".", ","), duration: initial.duration, availableDate: initial.availableDate, description: initial.description, message: initial.message }
    : { price: "", duration: "", availableDate: "", description: "", message: "" });
  const [errors, setErrors] = useState<FieldErrors<Values>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const summary = useRef<HTMLDivElement>(null);

  const set = (key: keyof Values, value: string) => {
    const next = { ...values, [key]: value };
    setValues(next);
    if (submitted) {
      const r = validateProposal(next, opportunity.id, today);
      setErrors(r.ok ? {} : r.errors);
    }
  };
  const bind = (key: keyof Values) => ({
    ...fieldA11y(key, errors[key]),
    value: values[key],
    onChange: (e: { target: { value: string } }) => set(key, e.target.value),
  });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    const result = validateProposal(values, opportunity.id, today);
    if (!result.ok) {
      setErrors(result.errors);
      requestAnimationFrame(() => summary.current?.focus());
      return;
    }
    setSaving(true);
    setFailure(undefined);
    try {
      if (initial) await unwrap(submitProposalAction(result.data, true));
      else await run((repo) => repo.sendProposal(result.data));
      notify(initial ? "Proposta atualizada." : live ? "Proposta enviada." : "Proposta enviada (demonstração).");
      onDone();
    } catch (err) {
      if (live) setFailure(errorMessage(err));
      else notify(errorMessage(err), "error");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <ErrorSummary ref={summary} errors={errors} labels={labels} />
      <p className="rounded-2xl bg-canvas px-4 py-3 text-sm text-muted">
        Orçamento do cliente: <strong className="text-ink">{formatBudget(opportunity.budget)}</strong>
      </p>
      <Field id="price" label={labels.price} error={errors.price}>
        <MoneyInput placeholder="0,00" {...bind("price")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="duration" label={labels.duration} error={errors.duration}>
          <Select {...bind("duration")}>
            <option value="">Selecione</option>
            {durationOptions.map((d) => <option key={d}>{d}</option>)}
          </Select>
        </Field>
        <Field id="availableDate" label={labels.availableDate} error={errors.availableDate}>
          <Input type="date" min={today} max={addDays(today, 365)} {...bind("availableDate")} />
        </Field>
      </div>
      <Field id="description" label={labels.description} error={errors.description}>
        <Textarea maxLength={800} placeholder="O que está incluído, materiais e como o serviço será feito." {...bind("description")} />
      </Field>
      <Field id="message" label={labels.message} error={errors.message} optional>
        <Textarea rows={2} maxLength={400} placeholder="Apresente-se em poucas palavras." {...bind("message")} />
      </Field>
      {failure && <Notice tone="danger">{failure}</Notice>}
      <Button type="submit" size="lg" block disabled={saving}>{saving ? "Enviando…" : initial ? "Salvar alterações" : "Enviar proposta"}</Button>
    </form>
  );
}
