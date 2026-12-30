"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, Map, MapPin, Plus, Users } from "lucide-react";
import { cityLabel } from "@/config/brand";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "./logo";

const items = [
  { href: "/", label: "Início", icon: House },
  { href: "/oportunidades", label: "Oportunidades", icon: Map },
  { href: "/profissionais", label: "Profissionais", icon: Users },
  { href: "/publicar", label: "Publicar", icon: Plus },
];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

export function Header() {
  const path = usePathname();
  return (
    <header className="z-40 border-b border-line/70 bg-white/90 backdrop-blur md:sticky md:top-0">
      <div className="container-page flex h-16 items-center justify-between gap-4 md:h-18">
        <Logo />
        <nav aria-label="Principal" className="hidden items-center gap-1 md:flex">
          {items.slice(0, 3).map(({ href, label }) => {
            const active = isActive(path, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-3 py-2.5 lg:px-4 text-sm font-semibold transition ${active ? "bg-brand-50 text-brand-700" : "text-muted hover:bg-canvas hover:text-ink"}`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-4">
          <span className="hidden items-center gap-1.5 text-sm font-medium text-muted min-[400px]:flex md:hidden lg:flex">
            <MapPin className="size-4 text-brand-600" aria-hidden />
            {cityLabel}
          </span>
          <div className="hidden md:block">
            <ButtonLink href="/publicar">
              <Plus className="size-4" aria-hidden />
              Publicar serviço
            </ButtonLink>
          </div>
        </div>
      </div>
    </header>
  );
}

export function BottomNav() {
  const path = usePathname();
  return (
    <nav aria-label="Principal" className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 md:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-4 rounded-3xl border border-line/60 bg-white/95 p-1.5 shadow-float backdrop-blur">
        {items.map(({ href, label, icon: Icon }) => {
          const active = isActive(path, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-[1.1rem] text-[11px] font-semibold transition ${active ? "bg-brand-50 text-brand-700" : "text-muted active:bg-canvas"}`}
              >
                <Icon className="size-5" strokeWidth={active ? 2.4 : 2} aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
