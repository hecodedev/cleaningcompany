"use client";

import { useEffect, useRef, useState } from "react";
import { errorMessage } from "@/components/providers";
import { unwrap } from "@/data/client";
import type { Result } from "@/domain/backend";

/**
 * Executa a busca no servidor quando os filtros mudam. Sem filtros ativos,
 * usa a lista que já veio com a página.
 */
export function useSearch<F, T>(filters: F, enabled: boolean, initial: T[], search: (f: F) => Promise<Result<T[]>>, delay = 0) {
  const key = JSON.stringify(filters);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: T[]; error?: string } | null>(null);
  const latest = useRef({ filters, search });
  useEffect(() => { latest.current = { filters, search }; });
  const fullKey = `${attempt}:${key}`;

  useEffect(() => {
    if (!enabled) return;
    let stale = false;
    const timer = setTimeout(() => {
      unwrap(latest.current.search(latest.current.filters)).then(
        (data) => !stale && setResult({ key: fullKey, data }),
        (e) => !stale && setResult({ key: fullKey, error: errorMessage(e) }),
      );
    }, delay);
    return () => { stale = true; clearTimeout(timer); };
  }, [enabled, fullKey, delay, initial]);

  if (!enabled) return { data: initial, loading: false, error: undefined, retry: () => {} };
  const fresh = result?.key === fullKey;
  return {
    data: result?.data ?? initial,
    loading: !fresh,
    error: fresh ? result?.error : undefined,
    retry: () => setAttempt((n) => n + 1),
  };
}
