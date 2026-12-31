"use client";

import { useCallback, useState } from "react";
import { errorMessage, useToast } from "@/components/providers";

/** Controla carregamento, sucesso e erro de uma ação assíncrona. */
export function useAction() {
  const notify = useToast();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async (fn: () => Promise<unknown>, opts: { key?: string; success?: string; inline?: boolean } = {}) => {
    setPending(opts.key ?? "default");
    setError(null);
    try {
      await fn();
      if (opts.success) notify(opts.success);
      return true;
    } catch (e) {
      if (opts.inline) setError(errorMessage(e));
      else notify(errorMessage(e), "error");
      return false;
    } finally {
      setPending(null);
    }
  }, [notify]);

  return { pending, busy: pending !== null, error, setError, run };
}
