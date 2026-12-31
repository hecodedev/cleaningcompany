import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { getConfig } from "@/config/mode";
import { createApi } from "@/data/supabase/api";
import { createAuth } from "@/data/supabase/auth";
import { AppError } from "@/domain/errors";
import { sessionCookie } from "./cookies";

/** Lê a configuração em tempo de execução, nunca durante o build. */
export async function runtimeConfig() {
  await connection();
  return getConfig();
}

export async function isLive() {
  return (await runtimeConfig()).mode === "live";
}

async function liveConfig() {
  const config = await runtimeConfig();
  if (config.mode === "demo") throw new AppError("demo_mode");
  if (config.mode === "invalid") throw new AppError("unavailable", "Configuração do servidor inválida.");
  return config;
}

export async function requestOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3001";
  const proto = h.get("x-forwarded-proto")?.split(",")[0] ?? (/^(localhost|127\.0\.0\.1)/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}

export const getClient = cache(async () => {
  const config = await liveConfig();
  const store = await cookies();
  const secure = (config.siteUrl ?? (await requestOrigin())).startsWith("https:");
  return createServerClient(config.supabaseUrl, config.supabaseKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, sessionCookie(options, secure));
        } catch {
          // Server Components não gravam cookies; o proxy renova a sessão.
        }
      },
    },
  });
});

export const getApi = cache(async () => createApi(await getClient()));

export async function getAuth() {
  const config = await liveConfig();
  return createAuth((await getClient()).auth, config.siteUrl ?? (await requestOrigin()));
}

export const getUser = cache(async () => {
  const store = await cookies();
  if (!store.getAll().some((c) => c.name.startsWith("sb-"))) return null;
  return (await getAuth()).currentUser();
});

export const getViewer = cache(async () => {
  if (!(await isLive())) return null;
  const user = await getUser();
  return user ? (await getApi()).getViewer(user.email) : null;
});

export const getLiveCatalog = cache(async () => (await getApi()).getCatalog());

/** Exige sessão em páginas privadas. No modo demonstração devolve null. */
export async function requireViewer(next: string) {
  if (!(await isLive())) return null;
  const viewer = await getViewer();
  if (!viewer) redirect(`/entrar?next=${encodeURIComponent(next)}`);
  return viewer;
}

export async function requireAdmin() {
  const viewer = await requireViewer("/admin");
  if (viewer && !viewer.isAdmin) notFound();
  return viewer;
}
