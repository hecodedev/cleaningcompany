import type { Metadata } from "next";
import Link from "next/link";
import { BriefcaseBusiness, Handshake, Inbox, Send, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { AccountForm, SignOutButton } from "@/components/account/account-form";
import { DemoOnly } from "@/components/account/auth-forms";
import { PageHeader } from "@/components/layout/page-header";
import { ContractCard } from "@/components/live/contract-card";
import { ProposalBadge } from "@/components/live/opportunity-panels";
import { ButtonLink } from "@/components/ui/button";
import { Badge, EmptyState, Notice } from "@/components/ui/primitives";
import { formatBudget, formatDate, formatMoney, plural, statusLabels } from "@/domain/format";
import { getApi, getLiveCatalog, requireViewer } from "@/server/supabase";

export const metadata: Metadata = { title: "Minha conta" };

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-3 text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

const row = "card flex flex-wrap items-center justify-between gap-3 p-4 transition hover:shadow-float";

export default async function AccountPage() {
  const viewer = await requireViewer("/conta");
  if (!viewer) return <DemoOnly />;
  const [activity, catalog] = await Promise.all([(await getApi()).getMyActivity(), getLiveCatalog()]);
  const contracts = [...activity.contracts].sort(
    (a, b) => Number(["completed", "cancelled"].includes(a.status)) - Number(["completed", "cancelled"].includes(b.status)),
  );

  return (
    <div className="container-page pt-6 md:pt-10">
      <PageHeader title={`Olá, ${viewer.name.split(" ")[0]}`} description="Acompanhe seus anúncios, propostas e contratações."
        action={<div className="flex flex-wrap gap-2">
          {viewer.isAdmin && <ButtonLink href="/admin" variant="soft"><ShieldCheck className="size-4" aria-hidden />Administração</ButtonLink>}
          <SignOutButton />
        </div>} />
      {viewer.suspended && <div className="mb-5"><Notice tone="danger">Sua conta está suspensa. Você pode consultar seus dados, mas não pode fazer alterações.</Notice></div>}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_22rem] lg:gap-8">
        <div className="min-w-0 space-y-8">
          <section className="card flex flex-wrap items-center gap-4 p-5">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600"><BriefcaseBusiness className="size-6" aria-hidden /></span>
            <div className="min-w-48 flex-1">
              <h2 className="font-bold">Perfil profissional</h2>
              <p className="text-sm text-muted">{viewer.professionalId ? "Atualize preços, disponibilidade e portfólio." : "Ofereça seus serviços usando esta mesma conta."}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {viewer.professionalId && <ButtonLink variant="secondary" href={`/profissionais/${viewer.professionalId}`}>Ver perfil</ButtonLink>}
              <ButtonLink href="/conta/profissional">{viewer.professionalId ? "Editar perfil" : "Criar perfil profissional"}</ButtonLink>
            </div>
          </section>

          <Section id="contratos" title="Contratações">
            {contracts.length ? <div className="space-y-3">{contracts.map((c) => <ContractCard key={c.id} contract={c} showTitle />)}</div>
              : <EmptyState icon={Handshake} title="Nenhuma contratação" description="Quando uma proposta for aceita, a contratação aparece aqui." />}
          </Section>

          <Section id="anuncios" title="Meus anúncios">
            {activity.opportunities.length ? (
              <ul className="space-y-3">
                {activity.opportunities.map((o) => (
                  <li key={o.id}>
                    <Link href={`/oportunidades/${o.id}`} className={row}>
                      <div className="min-w-0">
                        <p className="font-bold break-words">{o.title}</p>
                        <p className="mt-0.5 text-sm text-muted">{formatBudget(o.budget)} · {plural(o.proposalCount, "proposta", "propostas")} · início {formatDate(o.startDate)}</p>
                      </div>
                      <Badge tone={o.status === "aberta" ? "brand" : o.status === "cancelada" ? "neutral" : "success"}>{statusLabels[o.status]}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <EmptyState icon={Inbox} title="Nenhum anúncio" description="Publique um serviço para receber propostas." action={<ButtonLink href="/publicar">Publicar serviço</ButtonLink>} />}
          </Section>

          {viewer.professionalId && (
            <Section id="enviadas" title="Propostas enviadas">
              {activity.proposals.length ? (
                <ul className="space-y-3">
                  {activity.proposals.map((p) => (
                    <li key={p.id}>
                      <Link href={`/oportunidades/${p.opportunityId}`} className={row}>
                        <div className="min-w-0">
                          <p className="font-bold break-words">{p.opportunityTitle}</p>
                          <p className="mt-0.5 text-sm text-muted">{formatMoney(p.price, p.currency)} · {p.duration} · disponível {formatDate(p.availableDate)}</p>
                        </div>
                        <ProposalBadge status={p.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState icon={Send} title="Nenhuma proposta enviada" description="Encontre serviços perto de você." action={<ButtonLink href="/oportunidades">Ver oportunidades</ButtonLink>} />}
            </Section>
          )}
        </div>
        <aside className="space-y-3">
          <AccountForm viewer={viewer} neighborhoods={catalog.neighborhoods} />
          <Link href="/redefinir-senha" className="inline-flex min-h-10 items-center px-2 text-sm font-semibold text-brand-600 hover:underline">Alterar senha</Link>
        </aside>
      </div>
    </div>
  );
}
