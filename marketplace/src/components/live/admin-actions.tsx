"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { unwrap } from "@/data/client";
import { resolveReportAction, reviewVerificationAction } from "@/server/actions";
import { useAction } from "./use-action";

export function ReportActions({ id, targetType }: { id: string; targetType: string }) {
  const action = useAction();
  const [confirm, setConfirm] = useState(false);
  const resolve = (a: string) => action.run(() => unwrap(resolveReportAction(id, a)), { key: a, success: "Denúncia analisada." });
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <Button size="sm" variant="secondary" disabled={action.busy} onClick={() => resolve("dismiss")}>Arquivar</Button>
      {["opportunity", "review", "professional"].includes(targetType) && (
        <Button size="sm" variant="soft" disabled={action.busy} onClick={() => resolve("hide")}>Ocultar conteúdo</Button>
      )}
      <Button size="sm" variant="danger" disabled={action.busy} onClick={() => setConfirm(true)}>Suspender conta</Button>
      <Dialog open={confirm} onClose={() => setConfirm(false)} title="Suspender esta conta?"
        footer={<>
          <Button variant="secondary" className="flex-1" onClick={() => setConfirm(false)}>Voltar</Button>
          <Button variant="danger" className="flex-1" disabled={action.busy} onClick={async () => { await resolve("suspend"); setConfirm(false); }}>Suspender</Button>
        </>}>
        <p className="text-muted">A conta responsável deixa de aparecer nas buscas e não poderá publicar nem enviar propostas.</p>
      </Dialog>
    </div>
  );
}

export function VerificationActions({ id }: { id: string }) {
  const action = useAction();
  const review = (ok: boolean) => action.run(() => unwrap(reviewVerificationAction(id, ok)), { success: ok ? "Verificação aprovada." : "Verificação recusada." });
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" disabled={action.busy} onClick={() => review(true)}>Aprovar</Button>
      <Button size="sm" variant="danger" disabled={action.busy} onClick={() => review(false)}>Recusar</Button>
    </div>
  );
}
