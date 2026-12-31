/**
 * Escolha do modo de operação, feita no servidor a cada requisição.
 *
 * - APP_MODE=demo: dados fictícios. O Supabase nunca é acessado.
 * - APP_MODE=live: dados reais. Exige as credenciais do Supabase.
 * - APP_MODE vazio: "live" se houver credenciais, "demo" se não houver nenhuma.
 *
 * Configuração incompleta ou inválida resulta em erro. O modo real nunca
 * recorre a dados fictícios.
 */

export type AppConfig =
  | { mode: "demo"; reason: "explicit" | "unconfigured" }
  | { mode: "live"; supabaseUrl: string; supabaseKey: string; siteUrl: string | null }
  | { mode: "invalid"; problems: string[] };

type Env = Record<string, string | undefined>;

const isLocal = (host: string) => ["localhost", "127.0.0.1", "[::1]"].includes(host);

function parseUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" || (url.protocol === "http:" && isLocal(url.hostname))) return url;
  } catch {
    /* tratado abaixo */
  }
  return null;
}

/** Recusa chaves secretas colocadas por engano no lugar da chave pública. */
export function isSecretKey(key: string): boolean {
  if (key.startsWith("sb_secret_")) return true;
  const payload = key.split(".")[1];
  if (!payload) return false;
  try {
    const json = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return json?.role === "service_role";
  } catch {
    return false;
  }
}

export function resolveConfig(env: Env): AppConfig {
  const mode = env.APP_MODE?.trim().toLowerCase() ?? "";
  const url = env.SUPABASE_URL?.trim() ?? "";
  const key = env.SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";
  const site = env.SITE_URL?.trim() ?? "";

  if (mode === "demo") return { mode: "demo", reason: "explicit" };
  if (mode && mode !== "live") return { mode: "invalid", problems: ['APP_MODE deve ser "demo" ou "live".'] };
  if (!mode && !url && !key) return { mode: "demo", reason: "unconfigured" };

  const problems: string[] = [];
  const parsed = url ? parseUrl(url) : null;
  if (!url) problems.push("SUPABASE_URL não foi definida.");
  else if (!parsed) problems.push("SUPABASE_URL deve ser um endereço https válido.");
  if (!key) problems.push("SUPABASE_PUBLISHABLE_KEY não foi definida.");
  else if (isSecretKey(key)) problems.push("SUPABASE_PUBLISHABLE_KEY contém uma chave secreta. Use a chave publicável.");
  const parsedSite = site ? parseUrl(site) : null;
  if (site && !parsedSite) problems.push("SITE_URL deve ser um endereço https válido (ou http em localhost).");

  if (problems.length || !parsed) return { mode: "invalid", problems };
  return { mode: "live", supabaseUrl: parsed.origin, supabaseKey: key, siteUrl: parsedSite?.origin ?? null };
}

export const getConfig = () => resolveConfig(process.env);
