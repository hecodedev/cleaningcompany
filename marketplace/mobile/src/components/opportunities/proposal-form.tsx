import { useRef, useState } from "react";
import { Keyboard, View } from "react-native";
import { addDays, formatBudget, todayIso } from "@/domain/format";
import type { Opportunity } from "@/domain/types";
import { durationOptions, validateProposal, type FieldErrors, type ProposalForm as Values } from "@/domain/validation";
import { colors } from "@/theme";
import { errorMessage, useActivity, useToast } from "../providers";
import { DateField, ErrorSummary, Field, Input, MoneyInput, Select } from "../ui/field";
import type { FormScrollHandle } from "../ui/keyboard";
import { Button, Muted, T } from "../ui/primitives";
import { Sheet } from "../ui/sheet";

const labels = {
  price: "Preço estimado",
  duration: "Prazo de execução",
  availableDate: "Data disponível",
  description: "Descrição da proposta",
  message: "Mensagem para o cliente",
};
const durations = durationOptions.map((d) => ({ value: d, label: d }));

export function ProposalSheet({ opportunity, open, onClose }: { opportunity: Opportunity; open: boolean; onClose: () => void }) {
  const scroll = useRef<FormScrollHandle>(null);
  return (
    <Sheet open={open} onClose={onClose} title="Enviar proposta" scrollRef={scroll}>
      <ProposalForm opportunity={opportunity} onDone={onClose} onInvalid={() => scroll.current?.scrollToTop()} />
    </Sheet>
  );
}

function ProposalForm({ opportunity, onDone, onInvalid }: { opportunity: Opportunity; onDone: () => void; onInvalid: () => void }) {
  const { run } = useActivity();
  const notify = useToast();
  const [today] = useState(() => todayIso());
  const [values, setValues] = useState<Values>({ price: "", duration: "", availableDate: "", description: "", message: "" });
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string>();

  const check = submitted ? validateProposal(values, opportunity.id, today) : null;
  const errors: FieldErrors<Values> = check && !check.ok ? check.errors : {};
  const bind = (key: keyof Values) => ({
    label: labels[key],
    value: values[key],
    invalid: !!errors[key],
    onChange: (v: string) => setValues((prev) => ({ ...prev, [key]: v })),
  });

  async function submit() {
    Keyboard.dismiss();
    setSubmitted(true);
    setSaveError(undefined);
    const result = validateProposal(values, opportunity.id, today);
    if (!result.ok) return onInvalid();
    setSaving(true);
    try {
      await run((repo) => repo.sendProposal(result.data));
      notify("Proposta enviada (demonstração).");
      onDone();
    } catch (err) {
      setSaveError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <View style={{ gap: 16 }}>
      <ErrorSummary errors={errors} labels={labels} />
      <View style={{ borderRadius: 16, backgroundColor: colors.canvas, paddingHorizontal: 16, paddingVertical: 12 }}>
        <Muted>Orçamento do cliente: <T size={14} weight="bold">{formatBudget(opportunity.budget)}</T></Muted>
      </View>
      <Field id="price" label={labels.price} error={errors.price}>
        <MoneyInput placeholder="0,00" {...bind("price")} />
      </Field>
      <Field id="duration" label={labels.duration} error={errors.duration}>
        <Select inline options={durations} {...bind("duration")} />
      </Field>
      <Field id="availableDate" label={labels.availableDate} error={errors.availableDate}>
        <DateField inline min={today} max={addDays(today, 365)} {...bind("availableDate")} />
      </Field>
      <Field id="description" label={labels.description} error={errors.description}>
        <Input lines={4} maxLength={800} placeholder="O que está incluído, materiais e como o serviço será feito." {...bind("description")} />
      </Field>
      <Field id="message" label={labels.message} error={errors.message} optional>
        <Input lines={2} maxLength={400} placeholder="Apresente-se em poucas palavras." {...bind("message")} />
      </Field>
      {saveError && <T size={14} weight="medium" color={colors.danger} role="alert">{saveError}</T>}
      <Button size="lg" onPress={submit} disabled={saving}>{saving ? "Enviando…" : "Enviar proposta"}</Button>
    </View>
  );
}
