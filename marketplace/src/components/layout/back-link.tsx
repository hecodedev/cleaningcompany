"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { useEffect } from "react";
import { iconButtonClass } from "@/components/ui/button";

// Controla se há navegação interna, para "voltar" preservar os filtros anteriores.
let visited = 0;
let lastPath: string | null = null;

export function NavigationTracker() {
  const path = usePathname();
  useEffect(() => {
    if (lastPath !== null && lastPath !== path) visited++;
    lastPath = path;
  }, [path]);
  return null;
}

export function BackLink({ href }: { href: string }) {
  const router = useRouter();
  return (
    <Link
      href={href}
      aria-label="Voltar"
      className={iconButtonClass}
      onClick={(e) => {
        if (visited > 0) {
          e.preventDefault();
          visited = Math.max(0, visited - 2);
          router.back();
        }
      }}
    >
      <ChevronLeft className="size-5" aria-hidden />
    </Link>
  );
}
