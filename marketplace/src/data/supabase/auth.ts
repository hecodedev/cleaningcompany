import type { EmailOtpType, SupabaseClient } from "@supabase/supabase-js";
import { recoverSchema, resetSchema, safeNext, signInSchema, signUpSchema } from "@/domain/backend";
import { AppError, fromAuthError } from "@/domain/errors";
import type { z } from "zod";

type AuthClient = Pick<SupabaseClient["auth"],
  "signUp" | "signInWithPassword" | "signOut" | "resetPasswordForEmail" | "updateUser" | "getUser" | "verifyOtp" | "exchangeCodeForSession">;

export function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const r = schema.safeParse(input);
  if (!r.success) throw new AppError("invalid_data", r.error.issues[0]?.message);
  return r.data;
}

const otpTypes: EmailOtpType[] = ["email", "signup", "recovery", "invite", "magiclink", "email_change"];

/** Operações de autenticação sobre o Supabase Auth. */
export function createAuth(auth: AuthClient, siteUrl: string) {
  const callback = (next: string) => `${siteUrl}/auth/confirm?next=${encodeURIComponent(next)}`;

  return {
    async signUp(input: unknown, next?: string) {
      const { name, email, password } = parse(signUpSchema, input);
      const { data, error } = await auth.signUp({
        email, password,
        options: { data: { display_name: name }, emailRedirectTo: callback(safeNext(next)) },
      });
      if (error) throw fromAuthError(error);
      // Sem sessão, o projeto exige confirmação por e-mail.
      return { needsConfirmation: !data.session };
    },

    async signIn(input: unknown) {
      const { data, error } = await auth.signInWithPassword(parse(signInSchema, input));
      if (error) throw fromAuthError(error);
      return data.user.id;
    },

    async signOut() {
      const { error } = await auth.signOut({ scope: "local" });
      if (error && error.status !== 401 && error.status !== 403 && error.name !== "AuthSessionMissingError") throw fromAuthError(error);
    },

    async requestReset(input: unknown) {
      const { email } = parse(recoverSchema, input);
      const { error } = await auth.resetPasswordForEmail(email, { redirectTo: callback("/redefinir-senha") });
      if (error) throw fromAuthError(error);
    },

    async updatePassword(input: unknown) {
      const { password } = parse(resetSchema, input);
      const { data } = await auth.getUser();
      if (!data.user) throw new AppError("not_authenticated");
      const { error } = await auth.updateUser({ password });
      if (error) throw fromAuthError(error);
    },

    /** Valida o usuário no servidor de autenticação, sem confiar só no cookie. */
    async currentUser() {
      const { data, error } = await auth.getUser();
      if (error || !data.user) return null;
      return { id: data.user.id, email: data.user.email ?? "" };
    },

    /** Conclui links de e-mail (token_hash ou código PKCE). Devolve o destino. */
    async confirm(params: URLSearchParams): Promise<string> {
      const tokenHash = params.get("token_hash");
      const type = params.get("type") as EmailOtpType | null;
      const code = params.get("code");
      const next = safeNext(params.get("next"), type === "recovery" ? "/redefinir-senha" : "/conta");
      if (tokenHash && type && otpTypes.includes(type)) {
        const { error } = await auth.verifyOtp({ token_hash: tokenHash, type });
        if (!error) return type === "recovery" ? "/redefinir-senha" : next;
      } else if (code) {
        const { error } = await auth.exchangeCodeForSession(code);
        if (!error) return next;
      }
      return "/entrar?erro=link";
    },
  };
}
