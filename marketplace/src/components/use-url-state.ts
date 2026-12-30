"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback } from "react";

/**
 * Guarda filtros na URL para que continuem aplicados ao voltar de uma
 * página de detalhe e possam ser compartilhados por link.
 */
export function useUrlState() {
  const params = useSearchParams();
  const pathname = usePathname();

  const update = useCallback(
    (changes: Record<string, string | null>, replaceAll = false) => {
      const next = new URLSearchParams(replaceAll ? "" : window.location.search);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      const qs = next.toString();
      window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
    },
    [pathname],
  );

  return { get: (key: string) => params.get(key) ?? "", update };
}
