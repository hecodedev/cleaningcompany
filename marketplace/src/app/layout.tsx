import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { FlaskConical, Settings } from "lucide-react";
import { brand, cityLabel, genericDescription } from "@/config/brand";
import { NavigationTracker } from "@/components/layout/back-link";
import { BottomNav, Header } from "@/components/layout/navigation";
import { Providers, type AppSession } from "@/components/providers";
import { EmptyState } from "@/components/ui/primitives";
import { getCity } from "@/data";
import { getViewer, runtimeConfig } from "@/server/supabase";

// O modo de operação e a sessão são lidos a cada requisição.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const demo = (await runtimeConfig()).mode === "demo";
  return {
    title: { default: demo ? `${brand.name} | ${cityLabel}` : brand.name, template: `%s | ${brand.name}` },
    description: demo ? brand.description : genericDescription,
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

async function loadSession(): Promise<AppSession> {
  // Se o banco falhar, o layout continua de pé e a página mostra o erro.
  const [city, viewer] = await Promise.all([getCity().catch(() => null), getViewer().catch(() => null)]);
  return {
    live: true,
    city: city?.name ?? "",
    cityLabel: city?.label ?? "",
    user: viewer && { name: viewer.name, avatar: viewer.avatar, isProfessional: Boolean(viewer.professionalId) },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const config = await runtimeConfig();

  if (config.mode === "invalid") {
    return (
      <html lang={brand.locale} className="antialiased">
        <body>
          <main className="container-page max-w-xl py-16">
            <h1 className="sr-only">Configuração incompleta</h1>
            <EmptyState icon={Settings} title="Configuração incompleta" description={config.problems.join(" ")} />
            <p className="mt-4 text-center text-sm text-muted">Revise as variáveis de ambiente e consulte docs/SUPABASE.md.</p>
          </main>
        </body>
      </html>
    );
  }

  const session = config.mode === "live" ? await loadSession() : undefined;
  return (
    <html lang={brand.locale} className="antialiased">
      <body className="flex min-h-dvh flex-col">
        <Providers session={session}>
          <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2">
            Pular para o conteúdo
          </a>
          {!session && (
            <div className="bg-brand-900 px-4 py-1.5 text-center text-xs font-medium text-white">
              <FlaskConical className="mr-1.5 inline size-3.5 align-[-2px]" aria-hidden />
              <strong>Demonstração:</strong> todos os dados são fictícios.
            </div>
          )}
          <Header />
          <main id="conteudo" className="flex-1 pb-28 md:pb-16">{children}</main>
          <footer className="hidden border-t border-line bg-white md:block">
            <div className="container-page flex flex-wrap justify-between gap-2 py-6 text-sm text-muted">
              <p>{brand.name} · {session ? session.cityLabel : cityLabel}</p>
              <p>{session ? "Endereços completos só são compartilhados após a contratação." : "Protótipo navegável com dados fictícios. Suas ações ficam salvas só neste navegador."}</p>
            </div>
          </footer>
          <BottomNav />
          <NavigationTracker />
        </Providers>
      </body>
    </html>
  );
}
