import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getConfig } from "@/config/mode";
import { isPrivatePath } from "@/domain/backend";
import { sessionCookie } from "@/server/cookies";

/**
 * Renova a sessão e desvia visitantes de páginas privadas. A autorização
 * definitiva acontece em cada página, em cada Server Action e no banco.
 */
export async function proxy(request: NextRequest) {
  const config = getConfig();
  if (config.mode !== "live") return NextResponse.next();

  let response = NextResponse.next({ request });
  const secure = (config.siteUrl ?? request.nextUrl.origin).startsWith("https:");
  let signedIn = false;

  if (request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) {
    const client = createServerClient(config.supabaseUrl, config.supabaseKey, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list, cacheHeaders) => {
          for (const { name, value } of list) request.cookies.set(name, value);
          const previous = response.cookies.getAll();
          response = NextResponse.next({ request });
          for (const c of previous) response.cookies.set(c);
          for (const { name, value, options } of list) response.cookies.set(name, value, sessionCookie(options, secure));
          for (const [k, v] of Object.entries(cacheHeaders ?? {})) response.headers.set(k, v);
        },
      },
    });
    const { data } = await client.auth.getClaims();
    signedIn = Boolean(data?.claims?.sub);
  }

  const { pathname, search } = request.nextUrl;
  if (!signedIn && request.method === "GET" && isPrivatePath(pathname)) {
    const target = request.nextUrl.clone();
    target.pathname = "/entrar";
    target.search = `?next=${encodeURIComponent(pathname + search)}`;
    const redirect = NextResponse.redirect(target);
    for (const c of response.cookies.getAll()) redirect.cookies.set(c);
    return redirect;
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|demo/|icon.svg|favicon.ico).*)"],
};
