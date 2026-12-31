"use client";

import { LogOut } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useFormStatus } from "react-dom";
import { useAction } from "@/components/live/use-action";
import { Button } from "@/components/ui/button";
import { Field, fieldA11y, Input, Select } from "@/components/ui/field";
import { Avatar, Notice } from "@/components/ui/primitives";
import { unwrap } from "@/data/client";
import { accountSchema, check, type Viewer } from "@/domain/backend";
import { formatPhone } from "@/domain/format";
import type { Neighborhood } from "@/domain/types";
import { setAvatarAction, signOutAction, updateAccountAction } from "@/server/actions";
import { ImagePicker } from "./image-picker";

export function SignOutButton() {
  return <form action={signOutAction}><SignOutInner /></form>;
}
function SignOutInner() {
  const { pending } = useFormStatus();
  return <Button type="submit" variant="secondary" disabled={pending}><LogOut className="size-4" aria-hidden />{pending ? "Saindo…" : "Sair"}</Button>;
}

export function AccountForm({ viewer, neighborhoods }: { viewer: Viewer; neighborhoods: Neighborhood[] }) {
  const [values, setValues] = useState({ name: viewer.name, phone: formatPhone(viewer.phone), preferredNeighborhoodId: viewer.preferredNeighborhoodId ?? "" });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof values, string>>>({});
  const [saved, setSaved] = useState(false);
  const action = useAction();
  const bind = (k: keyof typeof values, hint = false) => ({
    ...fieldA11y(k, errors[k], hint), value: values[k],
    onChange: (e: { target: { value: string } }) => { setSaved(false); setValues({ ...values, [k]: e.target.value }); },
  });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaved(false);
    const r = check(accountSchema, values);
    setErrors(r.ok ? {} : r.errors);
    if (r.ok && (await action.run(() => unwrap(updateAccountAction(r.data)), { inline: true }))) setSaved(true);
  }

  return (
    <section className="card p-5 md:p-6" aria-labelledby="dados-title">
      <h2 id="dados-title" className="text-lg font-bold">Meus dados</h2>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <Avatar name={viewer.name} src={viewer.avatar} size={72} />
        <div className="flex flex-wrap gap-2">
          <ImagePicker bucket="avatars" label={viewer.avatar ? "Trocar foto" : "Adicionar foto"} maxSide={640}
            success="Foto atualizada." onUploaded={(p) => unwrap(setAvatarAction(p))} />
          {viewer.avatar && (
            <Button variant="ghost" disabled={action.busy} onClick={() => action.run(() => unwrap(setAvatarAction(null)), { success: "Foto removida." })}>Remover</Button>
          )}
        </div>
      </div>
      <form onSubmit={submit} noValidate className="mt-5 space-y-4">
        <p className="text-sm break-all text-muted">{viewer.email}</p>
        <Field id="name" label="Nome" error={errors.name}><Input autoComplete="name" maxLength={80} {...bind("name")} /></Field>
        <Field id="phone" label="Telefone" optional error={errors.phone} hint="Privado. Compartilhado só com a outra parte de uma contratação ativa.">
          <Input type="tel" autoComplete="tel" placeholder="(62) 99999-0000" {...bind("phone", true)} />
        </Field>
        <Field id="preferredNeighborhoodId" label="Meu bairro" optional error={errors.preferredNeighborhoodId} hint="Usado como ponto de partida nas buscas.">
          <Select {...bind("preferredNeighborhoodId", true)}>
            <option value="">Não informar</option>
            {neighborhoods.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
          </Select>
        </Field>
        {action.error && <Notice tone="danger">{action.error}</Notice>}
        {saved && <Notice>Dados salvos.</Notice>}
        <Button type="submit" block disabled={action.busy}>{action.busy ? "Salvando…" : "Salvar dados"}</Button>
      </form>
    </section>
  );
}
