"use client";

import { Flag } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useSession } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, fieldA11y, Select, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/primitives";
import { unwrap } from "@/data/client";
import { check, reportReasons, reportSchema, type ReportTarget } from "@/domain/backend";
import { createReportAction } from "@/server/actions";
import { useAction } from "./use-action";

export function ReportButton({ target, targetId, className = "" }: { target: ReportTarget; targetId: string; className?: string }) {
  const { live, user } = useSession();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [error, setError] = useState<string>();
  const action = useAction();
  if (!live || !user) return null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const r = check(reportSchema, { target, targetId, reason, details });
    setError(r.ok ? undefined : r.errors.reason);
    if (!r.ok) return;
    if (await action.run(() => unwrap(createReportAction(r.data)), { success: "Denúncia enviada para análise.", inline: true })) {
      setOpen(false);
      setReason("");
      setDetails("");
    }
  }

  return (
    <>
      <button type="button" onClick={() => { action.setError(null); setOpen(true); }}
        className={`inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-muted hover:text-danger ${className}`}>
        <Flag className="size-4" aria-hidden /> Denunciar
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Fazer uma denúncia">
        <form onSubmit={submit} noValidate className="space-y-4">
          {action.error && <Notice tone="danger">{action.error}</Notice>}
          <Field id="reason" label="Motivo" error={error}>
            <Select {...fieldA11y("reason", error)} value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="">Selecione</option>
              {Object.entries(reportReasons).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <Field id="details" label="Detalhes" optional>
            <Textarea {...fieldA11y("details")} maxLength={600} value={details} onChange={(e) => setDetails(e.target.value)} />
          </Field>
          <Button type="submit" block disabled={action.busy}>{action.busy ? "Enviando…" : "Enviar denúncia"}</Button>
        </form>
      </Dialog>
    </>
  );
}
