import type { CookieOptions } from "@supabase/ssr";

/** A sessão só é lida no servidor, então os cookies ficam inacessíveis ao JavaScript. */
export function sessionCookie(options: CookieOptions, secure: boolean): CookieOptions {
  return { ...options, httpOnly: true, sameSite: "lax", secure, path: "/" };
}
