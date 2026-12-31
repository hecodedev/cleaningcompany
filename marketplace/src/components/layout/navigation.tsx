"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, LogIn, Map, MapPin, Plus, UserRound, Users } from "lucide-react";
import { useSession } from "@/components/providers";
import { ButtonLink } from "@/components/ui/button";
import { Avatar } from "@/components/ui/primitives";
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
  const { live, cityLabel, user } = useSession();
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
                className={`rounded-full ${live ? "px-2 whitespace-nowrap" : "px-3"} py-2.5 lg:px-4 text-sm font-semibold transition ${active ? "bg-brand-50 text-brand-700" : "text-muted hover:bg-canvas hover:text-ink"}`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <div className={`flex items-center ${live ? "shrink-0 gap-2 lg:gap-4" : "gap-4"}`}>
          {cityLabel && <span className={`hidden items-center gap-1.5 text-sm font-medium text-muted ${live ? "xl:flex" : "min-[400px]:flex md:hidden lg:flex"}`}>
            <MapPin className="size-4 text-brand-600" aria-hidden />
            {cityLabel}
          </span>}
          {live && (user ? (
            <Link href="/conta" aria-label="Minha conta" className="order-last flex items-center gap-2 rounded-full text-sm font-semibold hover:text-brand-700">
              <Avatar name={user.name} src={user.avatar} size={40} />
              <span className="hidden max-w-28 truncate lg:block">{user.name.split(" ")[0]}</span>
            </Link>
          ) : (
            <ButtonLink href="/entrar" variant="secondary" className="order-last">
              <LogIn className="size-4" aria-hidden /> Entrar
            </ButtonLink>
          ))}
          <div className="hidden md:block">
            <ButtonLink href="/publicar">
              <Plus className="size-4" aria-hidden />
              {live ? <span>Publicar<span className="max-lg:sr-only"> serviço</span></span> : "Publicar serviço"}
            </ButtonLink>
          </div>
        </div>
      </div>
    </header>
  );
}

export function BottomNav() {
  const path = usePathname();
  const { live } = useSession();
  const links = live ? [...items, { href: "/conta", label: "Conta", icon: UserRound }] : items;
  return (
    <nav aria-label="Principal" className={`fixed ${live ? "inset-x-1.5" : "inset-x-3"} bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 md:hidden`}>
      <ul className={`mx-auto grid max-w-md ${live ? "grid-cols-[repeat(5,auto)] p-1" : "grid-cols-4 p-1.5"} rounded-3xl border border-line/60 bg-white/95 shadow-float backdrop-blur`}>
        {links.map(({ href, label, icon: Icon }) => {
          const active = isActive(path, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-[1.1rem] ${live ? "px-1 text-[10px] tracking-tight min-[400px]:text-[11px]" : "text-[11px]"} font-semibold transition ${active ? "bg-brand-50 text-brand-700" : "text-muted active:bg-canvas"}`}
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
