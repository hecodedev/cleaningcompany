"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { brand, cityLabel } from "@/config/brand";
import { activityFor } from "@/data/client";
import { emptyActivity, type ActivityRepository } from "@/data/contracts";
import type { ActivityState } from "@/domain/types";

interface ActivityContextValue {
  state: ActivityState;
  ready: boolean;
  /** Executa uma ação e atualiza o estado compartilhado entre as telas. */
  run: <T>(action: (repo: ActivityRepository) => Promise<T>) => Promise<T>;
}

export interface AppSession {
  live: boolean;
  city: string;
  cityLabel: string;
  user: { name: string; avatar: string | null; isProfessional: boolean } | null;
}

const demoSession: AppSession = { live: false, city: brand.city, cityLabel, user: null };
const SessionContext = createContext<AppSession>(demoSession);
export const useSession = () => useContext(SessionContext);

type Toast = { id: number; message: string; tone: "success" | "error" };

const ActivityContext = createContext<ActivityContextValue | null>(null);
const ToastContext = createContext<(message: string, tone?: Toast["tone"]) => void>(() => {});

export function Providers({ children, session = demoSession }: { children: ReactNode; session?: AppSession }) {
  const activity = activityFor(session.live);
  const [state, setState] = useState<ActivityState>(emptyActivity);
  const [ready, setReady] = useState(session.live);
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const refresh = () =>
      activity.load().then((s) => {
        setState(s);
        setReady(true);
      });
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [activity]);

  const run = useCallback(async <T,>(action: (repo: ActivityRepository) => Promise<T>) => {
    const result = await action(activity);
    setState(await activity.load());
    return result;
  }, [activity]);

  const notify = useCallback((message: string, tone: Toast["tone"] = "success") => {
    clearTimeout(timer.current);
    setToast({ id: Date.now(), message, tone });
    timer.current = setTimeout(() => setToast(null), 4000);
  }, []);

  const value = useMemo(() => ({ state, ready, run }), [state, ready, run]);

  return (
    <SessionContext.Provider value={session}>
    <ActivityContext.Provider value={value}>
      <ToastContext.Provider value={notify}>
        {children}
        <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex justify-center px-4">
          {toast && (
            <div key={toast.id} className="animate-rise flex max-w-md items-center gap-2.5 rounded-2xl bg-ink px-4 py-3 text-sm font-medium text-white shadow-float">
              {toast.tone === "success" ? (
                <CircleCheck className="size-5 shrink-0 text-green-400" aria-hidden />
              ) : (
                <CircleAlert className="size-5 shrink-0 text-red-400" aria-hidden />
              )}
              {toast.message}
            </div>
          )}
        </div>
      </ToastContext.Provider>
    </ActivityContext.Provider>
    </SessionContext.Provider>
  );
}

export function useActivity() {
  const ctx = useContext(ActivityContext);
  if (!ctx) throw new Error("useActivity precisa estar dentro de <Providers>.");
  return ctx;
}

export const useToast = () => useContext(ToastContext);

export const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : "Algo deu errado. Tente novamente.";
