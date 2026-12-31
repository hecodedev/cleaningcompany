"use client";

import Link from "next/link";
import { FlaskConical, MailCheck } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import type { z } from "zod";
import { useAction } from "@/components/live/use-action";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, fieldA11y, Input } from "@/components/ui/field";
import { EmptyState, Notice } from "@/components/ui/primitives";
import { unwrap } from "@/data/client";
import { check, recoverSchema, resetSchema, signInSchema, signUpSchema } from "@/domain/backend";
import { requestResetAction, signInAction, signUpAction, updatePasswordAction } from "@/server/actions";

export function AuthCard({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="container-page max-w-md pt-8 md:pt-14">
      <div className="card p-6 md:p-8">
        <h1 className="text-2xl font-extrabold">{title}</h1>
        <p className="mt-1.5 mb-6 text-sm text-muted">{description}</p>
        {children}
      </div>
    </div>
  );
}

export function DemoOnly() {
  return (
    <div className="container-page max-w-xl py-12">
      <h1 className="sr-only">Indisponível na demonstração</h1>
      <EmptyState icon={FlaskConical} title="Contas não existem na demonstração"
        description="Este ambiente usa apenas dados fictícios. Cadastro e login ficam disponíveis no ambiente real."
        action={<ButtonLink href="/">Voltar ao início</ButtonLink>} />
    </div>
  );
}

interface FieldDef { name: string; label: string; type?: string; autoComplete: string; hint?: string }

function AuthForm<T>({ schema, fields, submit, busyLabel, onSubmit, footer }: {
  schema: z.ZodType<T>; fields: FieldDef[]; submit: string; busyLabel: string;
  onSubmit: (values: T) => Promise<void>; footer?: ReactNode;
}) {
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f.name, ""])));
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [leaving, setLeaving] = useState(false);
  const action = useAction();
  const busy = action.busy || leaving;

  async function handle(e: FormEvent) {
    e.preventDefault();
    const r = check(schema, values);
    setErrors(r.ok ? {} : (r.errors as Record<string, string>));
    if (!r.ok) return;
    await action.run(async () => {
      await onSubmit(r.data);
      setLeaving(true);
    }, { inline: true });
  }

  return (
    <form onSubmit={handle} noValidate className="space-y-4">
      {action.error && <Notice tone="danger">{action.error}</Notice>}
      {fields.map((f) => (
        <Field key={f.name} id={f.name} label={f.label} hint={f.hint} error={errors[f.name]}>
          <Input {...fieldA11y(f.name, errors[f.name], Boolean(f.hint))} type={f.type ?? "text"} autoComplete={f.autoComplete}
            value={values[f.name]} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })} />
        </Field>
      ))}
      <Button type="submit" size="lg" block disabled={busy}>{busy ? busyLabel : submit}</Button>
      {footer}
    </form>
  );
}

// Recarrega a página inteira para descartar qualquer estado da sessão anterior.
const go = (to: string) => window.location.assign(to);
const link = "font-semibold text-brand-600 hover:underline";
const emailField: FieldDef = { name: "email", label: "E-mail", type: "email", autoComplete: "email" };
const withNext = (path: string, next?: string) => (next ? `${path}?next=${encodeURIComponent(next)}` : path);

export function SignInForm({ next, linkError }: { next?: string; linkError?: boolean }) {
  return (
    <AuthCard title="Entrar" description="Use a mesma conta para contratar e para trabalhar.">
      {linkError && <div className="mb-4"><Notice tone="danger">Este link expirou ou já foi usado. Entre ou peça um novo link.</Notice></div>}
      <AuthForm schema={signInSchema} submit="Entrar" busyLabel="Entrando…"
        fields={[emailField, { name: "password", label: "Senha", type: "password", autoComplete: "current-password" }]}
        onSubmit={async (v) => go((await unwrap(signInAction(v, next))).next)}
        footer={
          <div className="space-y-3 pt-1 text-center text-sm">
            <p><Link className={link} href="/recuperar-senha">Esqueci minha senha</Link></p>
            <p className="text-muted">Ainda não tem conta? <Link className={link} href={withNext("/cadastro", next)}>Criar conta</Link></p>
          </div>
        } />
    </AuthCard>
  );
}

function MailSent({ title, text }: { title: string; text: string }) {
  return (
    <div className="container-page max-w-xl py-12" role="status">
      <h1 className="sr-only">{title}</h1>
      <EmptyState icon={MailCheck} title={title} description={text} action={<ButtonLink href="/entrar">Ir para o login</ButtonLink>} />
    </div>
  );
}

export function SignUpForm({ next }: { next?: string }) {
  const [sent, setSent] = useState<string | null>(null);
  if (sent) return <MailSent title="Confirme seu e-mail" text={`Enviamos um link de confirmação para ${sent}. Abra a mensagem para ativar sua conta.`} />;
  return (
    <AuthCard title="Criar conta" description="Uma única conta serve para contratar serviços e oferecer seu trabalho.">
      <AuthForm schema={signUpSchema} submit="Criar conta" busyLabel="Criando conta…"
        fields={[
          { name: "name", label: "Nome", autoComplete: "name" },
          emailField,
          { name: "password", label: "Senha", type: "password", autoComplete: "new-password", hint: "Pelo menos 8 caracteres." },
        ]}
        onSubmit={async (v) => {
          const r = await unwrap(signUpAction(v, next));
          if (r.needsConfirmation) setSent(v.email);
          else go(r.next);
        }}
        footer={<p className="pt-1 text-center text-sm text-muted">Já tem conta? <Link className={link} href={withNext("/entrar", next)}>Entrar</Link></p>} />
    </AuthCard>
  );
}

export function RecoverForm() {
  const [sent, setSent] = useState(false);
  if (sent) return <MailSent title="Verifique seu e-mail" text="Se houver uma conta com esse endereço, você receberá um link para criar uma nova senha." />;
  return (
    <AuthCard title="Recuperar senha" description="Informe o e-mail da sua conta e enviaremos um link para redefinir a senha.">
      <AuthForm schema={recoverSchema} submit="Enviar link" busyLabel="Enviando…" fields={[emailField]}
        onSubmit={async (v) => { await unwrap(requestResetAction(v)); setSent(true); }}
        footer={<p className="pt-1 text-center text-sm"><Link className={link} href="/entrar">Voltar ao login</Link></p>} />
    </AuthCard>
  );
}

export function ResetForm() {
  const [saved, setSaved] = useState(false);
  return (
    <AuthCard title="Nova senha" description="Escolha uma nova senha para sua conta.">
      {saved ? (
        <div className="space-y-4">
          <Notice>Senha alterada com sucesso.</Notice>
          <ButtonLink href="/conta" block>Ir para minha conta</ButtonLink>
        </div>
      ) : (
        <AuthForm schema={resetSchema} submit="Salvar nova senha" busyLabel="Salvando…"
          fields={[
            { name: "password", label: "Nova senha", type: "password", autoComplete: "new-password", hint: "Pelo menos 8 caracteres." },
            { name: "confirm", label: "Confirme a nova senha", type: "password", autoComplete: "new-password" },
          ]}
          onSubmit={async (v) => { await unwrap(updatePasswordAction(v)); setSaved(true); }} />
      )}
    </AuthCard>
  );
}
