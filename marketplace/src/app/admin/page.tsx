import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { DemoOnly } from "@/components/account/auth-forms";
import { PageHeader } from "@/components/layout/page-header";
import { ReportActions, VerificationActions } from "@/components/live/admin-actions";
import { Badge, EmptyState } from "@/components/ui/primitives";
import { reportReasons } from "@/domain/backend";
import { formatDate } from "@/domain/format";
import { getApi, requireAdmin } from "@/server/supabase";

export const metadata: Metadata = { title: "Administração" };

const statLabels: Record<string, string> = {
  users: "Usuários", professionals: "Profissionais", open_opportunities: "Oportunidades abertas",
  active_contracts: "Contratações ativas", completed_contracts: "Concluídas", reviews: "Avaliações",
};
const targetLabels: Record<string, string> = {
  profile: "Usuário", professional: "Profissional", opportunity: "Oportunidade", proposal: "Proposta", review: "Avaliação",
};
const targetHref = (type: string, id: string) =>
  type === "opportunity" ? `/oportunidades/${id}` : type === "professional" ? `/profissionais/${id}` : null;

export default async function AdminPage() {
  if (!(await requireAdmin())) return <DemoOnly />;
  const { stats, reports, verifications } = await (await getApi()).adminOverview();
  return (
    <div className="container-page max-w-5xl space-y-8 pt-6 md:pt-10">
      <PageHeader title="Administração" description="Moderação de denúncias e verificação de identidade." />
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {Object.entries(statLabels).map(([k, label]) => (
          <div key={k} className="card flex flex-col-reverse p-4"><dt className="text-xs text-muted">{label}</dt><dd className="text-2xl font-extrabold">{stats[k]}</dd></div>
        ))}
      </dl>
      <section>
        <h2 className="mb-3 text-lg font-bold">Denúncias abertas ({reports.length})</h2>
        {reports.length ? (
          <ul className="space-y-3">
            {reports.map((r) => {
              const href = targetHref(r.targetType, r.targetId);
              return (
                <li key={r.id} className="card p-5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted"><Badge tone="warning">{reportReasons[r.reason]}</Badge>{targetLabels[r.targetType]} · {formatDate(r.date)}</div>
                  <p className="mt-2 font-semibold break-words">{href ? <Link className="hover:underline" href={href}>{r.targetLabel}</Link> : r.targetLabel}</p>
                  {r.details && <p className="mt-1 text-sm break-words text-muted">{r.details}</p>}
                  <ReportActions id={r.id} targetType={r.targetType} />
                </li>
              );
            })}
          </ul>
        ) : <EmptyState icon={CircleCheck} title="Nenhuma denúncia aberta" description="Novas denúncias aparecem aqui." />}
      </section>
      <section>
        <h2 className="mb-3 text-lg font-bold">Verificações pendentes ({verifications.length})</h2>
        {verifications.length ? (
          <ul className="space-y-3">
            {verifications.map((v) => (
              <li key={v.id} className="card flex flex-wrap items-center justify-between gap-3 p-5">
                <div>
                  <Link href={`/profissionais/${v.professionalId}`} className="font-semibold hover:underline">{v.name}</Link>
                  <p className="text-sm text-muted">
                    {formatDate(v.date)} · {v.documentUrl
                      ? <a href={v.documentUrl} target="_blank" rel="noreferrer" className="font-semibold text-brand-600 hover:underline">Abrir documento</a>
                      : "Documento indisponível"}
                  </p>
                </div>
                <VerificationActions id={v.id} />
              </li>
            ))}
          </ul>
        ) : <EmptyState icon={CircleCheck} title="Nenhuma verificação pendente" description="Os documentos enviados por profissionais aparecem aqui." />}
      </section>
    </div>
  );
}
