import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { FlaskConical } from "lucide-react";
import { brand, cityLabel } from "@/config/brand";
import { NavigationTracker } from "@/components/layout/back-link";
import { BottomNav, Header } from "@/components/layout/navigation";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: { default: `${brand.name} | ${cityLabel}`, template: `%s | ${brand.name}` },
  description: brand.description,
  robots: { index: false, follow: false },
};

// As datas da demonstração são relativas ao dia atual.
export const revalidate = 3600;

export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={brand.locale} className="antialiased">
      <body className="flex min-h-dvh flex-col">
        <Providers>
          <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2">
            Pular para o conteúdo
          </a>
          <div className="bg-brand-900 px-4 py-1.5 text-center text-xs font-medium text-white">
            <FlaskConical className="mr-1.5 inline size-3.5 align-[-2px]" aria-hidden />
            <strong>Demonstração:</strong> todos os dados são fictícios.
          </div>
          <Header />
          <main id="conteudo" className="flex-1 pb-28 md:pb-16">{children}</main>
          <footer className="hidden border-t border-line bg-white md:block">
            <div className="container-page flex flex-wrap justify-between gap-2 py-6 text-sm text-muted">
              <p>{brand.name} · {cityLabel}</p>
              <p>Protótipo navegável com dados fictícios. Suas ações ficam salvas só neste navegador.</p>
            </div>
          </footer>
          <BottomNav />
          <NavigationTracker />
        </Providers>
      </body>
    </html>
  );
}
