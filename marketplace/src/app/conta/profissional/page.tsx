import type { Metadata } from "next";
import { DemoOnly } from "@/components/account/auth-forms";
import { PortfolioManager, ProfessionalForm } from "@/components/account/professional-form";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { safeNext } from "@/domain/backend";
import { getApi, getLiveCatalog, requireViewer } from "@/server/supabase";

export const metadata: Metadata = { title: "Perfil profissional" };

export default async function ProfessionalEditPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const raw = (await searchParams).next;
  const next = raw ? safeNext(raw) : undefined;
  const viewer = await requireViewer(next ? `/conta/profissional?next=${encodeURIComponent(next)}` : "/conta/profissional");
  if (!viewer) return <DemoOnly />;
  const [catalog, pro] = await Promise.all([
    getLiveCatalog(),
    viewer.professionalId ? (await getApi()).getMyProfessional(viewer.professionalId) : null,
  ]);
  return (
    <div className="container-page max-w-3xl pt-6 md:pt-10">
      <PageHeader title={pro ? "Editar perfil profissional" : "Criar perfil profissional"}
        description="Essas informações aparecem para quem procura serviços. Sua foto é a mesma da conta."
        action={!pro && <ButtonLink href="/oportunidades" variant="secondary">Só ver oportunidades</ButtonLink>} />
      <ProfessionalForm initial={pro} categories={catalog.categories} neighborhoods={catalog.neighborhoods} cityName={catalog.city.name} next={next} />
      {pro && <PortfolioManager pro={pro} />}
    </div>
  );
}
