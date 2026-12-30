"use client";

import { Plus, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { CategoryIcon } from "@/components/category-icon";
import { useAction } from "@/components/live/use-action";
import { Button, ButtonLink, iconButtonClass } from "@/components/ui/button";
import { ErrorSummary, Field, FieldError, fieldA11y, Input, MoneyInput, Select, Textarea } from "@/components/ui/field";
import { Badge, chipClass, Notice, Photo } from "@/components/ui/primitives";
import { unwrap } from "@/data/client";
import { MAX_CATEGORIES, MAX_PORTFOLIO, MAX_PRICES, validateProfessional, weekDays, type MyProfessional, type ProfessionalForm as Values } from "@/domain/backend";
import { availabilityLabels } from "@/domain/format";
import type { AvailabilityStatus, BillingModel, Category, Neighborhood } from "@/domain/types";
import type { FieldErrors } from "@/domain/validation";
import { addPortfolioPhotoAction, removePortfolioPhotoAction, requestVerificationAction, saveProfessionalAction } from "@/server/actions";
import { ImagePicker } from "./image-picker";

const labels: Partial<Record<keyof Values, string>> = {
  headline: "Especialidade", bio: "Apresentação", experienceYears: "Anos de experiência", categoryIds: "Categorias",
  neighborhoodIds: "Bairros atendidos", prices: "Preços", days: "Dias de atendimento", hours: "Horário",
};
const models: Record<BillingModel, string> = { diaria: "Por diária", hora: "Por hora", servico: "Por serviço" };
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

function Block({ title, children }: { title: string; children: ReactNode }) {
  return <section className="card p-5 md:p-7"><h2 className="mb-5 text-lg font-bold">{title}</h2><div className="space-y-5">{children}</div></section>;
}

function Group({ id, legend, hint, error, children }: { id: string; legend: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <fieldset id={id} tabIndex={-1}>
      <legend className="text-sm font-semibold">{legend}</legend>
      {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      <div className="mt-2.5">{children}</div>
      <FieldError id={id} error={error} />
    </fieldset>
  );
}

export function ProfessionalForm({ initial, categories, neighborhoods, cityName, next }: {
  initial: MyProfessional | null; categories: Category[]; neighborhoods: Neighborhood[]; cityName: string; next?: string;
}) {
  const router = useRouter();
  const summary = useRef<HTMLDivElement>(null);
  const action = useAction();
  const [submitted, setSubmitted] = useState(false);
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState<Values>(() => initial ? {
    headline: initial.headline, bio: initial.bio, experienceYears: String(initial.experienceYears),
    availability: initial.availability, days: initial.days, hours: initial.hours, published: initial.published,
    categoryIds: initial.categoryIds.filter((id) => categories.some((c) => c.id === id)),
    wholeCity: initial.wholeCity, neighborhoodIds: initial.neighborhoodIds,
    prices: initial.prices.map((p) => ({ ...p, amount: (p.amount / 100).toFixed(2).replace(".", ",") })),
  } : {
    headline: "", bio: "", experienceYears: "", availability: "disponivel", days: [1, 2, 3, 4, 5], hours: "",
    published: true, categoryIds: [], wholeCity: false, neighborhoodIds: [],
    prices: [{ label: "", amount: "", model: "diaria" }],
  });

  const result = submitted ? validateProfessional(form) : null;
  const errors: FieldErrors<Values> = result && !result.ok ? result.errors : {};
  const update = (patch: Partial<Values>) => { setSaved(false); setForm((f) => ({ ...f, ...patch })); };
  const setPrice = (i: number, patch: Partial<Values["prices"][number]>) =>
    update({ prices: form.prices.map((p, k) => (k === i ? { ...p, ...patch } : p)) });
  const regions = [...new Set(neighborhoods.map((n) => n.region))].sort();

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    const r = validateProfessional(form);
    if (!r.ok) {
      requestAnimationFrame(() => { summary.current?.focus(); summary.current?.scrollIntoView({ block: "center" }); });
      return;
    }
    const ok = await action.run(() => unwrap(saveProfessionalAction(r.data)), { inline: true, success: "Perfil profissional salvo." });
    if (!ok) return;
    setSaved(true);
    if (next) router.replace(next);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <ErrorSummary ref={summary} errors={errors} labels={labels as Record<string, string>} />

      <Block title="Sobre você">
        <div className="grid gap-5 sm:grid-cols-[1fr_12rem]">
          <Field id="headline" label="Especialidade" error={errors.headline}>
            <Input {...fieldA11y("headline", errors.headline)} maxLength={80} placeholder="Ex.: Eletricista residencial" value={form.headline} onChange={(e) => update({ headline: e.target.value })} />
          </Field>
          <Field id="experienceYears" label="Anos de experiência" error={errors.experienceYears}>
            <Input {...fieldA11y("experienceYears", errors.experienceYears)} inputMode="numeric" maxLength={2} value={form.experienceYears} onChange={(e) => update({ experienceYears: e.target.value })} />
          </Field>
        </div>
        <Field id="bio" label="Apresentação" error={errors.bio} hint="Conte sua experiência e como trabalha. Não inclua telefone.">
          <Textarea {...fieldA11y("bio", errors.bio, true)} maxLength={1500} value={form.bio} onChange={(e) => update({ bio: e.target.value })} />
        </Field>
        <Group id="categoryIds" legend="Categorias" hint={`Escolha até ${MAX_CATEGORIES}.`} error={errors.categoryIds}>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => {
              const on = form.categoryIds.includes(c.id);
              return (
                <button key={c.id} type="button" aria-pressed={on} className={chipClass(on)} onClick={() => update({ categoryIds: toggle(form.categoryIds, c.id) })}>
                  <CategoryIcon icon={c.icon} className="size-4" />{c.name}
                </button>
              );
            })}
          </div>
        </Group>
      </Block>

      <Block title="Onde você atende">
        <Group id="neighborhoodIds" legend="Bairros atendidos" error={errors.neighborhoodIds}>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold">
            <input type="checkbox" className="size-5 accent-brand-600" checked={form.wholeCity} onChange={(e) => update({ wholeCity: e.target.checked })} />
            Atendo toda a cidade de {cityName}
          </label>
          {!form.wholeCity && (
            <div className="mt-3 space-y-4">
              {regions.map((r) => (
                <div key={r}>
                  <p className="mb-2 text-xs font-semibold text-muted">{r}</p>
                  <div className="flex flex-wrap gap-2">
                    {neighborhoods.filter((n) => n.region === r).map((n) => {
                      const on = form.neighborhoodIds.includes(n.id);
                      return <button key={n.id} type="button" aria-pressed={on} className={chipClass(on)} onClick={() => update({ neighborhoodIds: toggle(form.neighborhoodIds, n.id) })}>{n.name}</button>;
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Group>
      </Block>

      <Block title="Preços de referência">
        <Group id="prices" legend="Quanto você costuma cobrar" hint="O primeiro preço aparece nos resultados de busca." error={errors.prices}>
          <ul className="space-y-3">
            {form.prices.map((p, i) => (
              <li key={i} className="grid grid-cols-2 gap-2 rounded-2xl bg-canvas p-3 sm:grid-cols-[1fr_9rem_9rem_auto] sm:bg-transparent sm:p-0">
                <Input className="col-span-2 sm:col-span-1" aria-label={`Descrição do preço ${i + 1}`} placeholder="Ex.: Diária de serviço" maxLength={60} value={p.label} onChange={(e) => setPrice(i, { label: e.target.value })} />
                <MoneyInput aria-label={`Valor do preço ${i + 1}`} placeholder="200" value={p.amount} onChange={(e) => setPrice(i, { amount: e.target.value })} />
                <Select aria-label={`Cobrança do preço ${i + 1}`} value={p.model} onChange={(e) => setPrice(i, { model: e.target.value as BillingModel })}>
                  {Object.entries(models).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Select>
                <button type="button" className={iconButtonClass} aria-label={`Remover preço ${i + 1}`} disabled={form.prices.length === 1}
                  onClick={() => update({ prices: form.prices.filter((_, k) => k !== i) })}>
                  <Trash2 className={`size-4 ${form.prices.length === 1 ? "opacity-30" : ""}`} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          {form.prices.length < MAX_PRICES && (
            <Button variant="ghost" className="mt-2" onClick={() => update({ prices: [...form.prices, { label: "", amount: "", model: "servico" }] })}>
              <Plus className="size-4" aria-hidden />Adicionar preço
            </Button>
          )}
        </Group>
      </Block>

      <Block title="Disponibilidade">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="availability" label="Situação da agenda">
            <Select {...fieldA11y("availability")} value={form.availability} onChange={(e) => update({ availability: e.target.value as AvailabilityStatus })}>
              {Object.entries(availabilityLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <Field id="hours" label="Horário" optional error={errors.hours}>
            <Input {...fieldA11y("hours", errors.hours)} maxLength={60} placeholder="Ex.: 8h às 18h" value={form.hours} onChange={(e) => update({ hours: e.target.value })} />
          </Field>
        </div>
        <Group id="days" legend="Dias de atendimento" error={errors.days}>
          <div className="flex flex-wrap gap-2">
            {weekDays.map((d, i) => (
              <button key={d} type="button" aria-pressed={form.days.includes(i + 1)} className={chipClass(form.days.includes(i + 1))} onClick={() => update({ days: toggle(form.days, i + 1) })}>{d}</button>
            ))}
          </div>
        </Group>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold">
          <input type="checkbox" className="size-5 accent-brand-600" checked={form.published} onChange={(e) => update({ published: e.target.checked })} />
          Mostrar meu perfil nas buscas
        </label>
      </Block>

      {action.error && <Notice tone="danger">{action.error}</Notice>}
      {saved && <Notice>Perfil salvo. Agora você pode adicionar fotos ao portfólio e enviar propostas.</Notice>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={action.busy}>{action.busy ? "Salvando…" : initial ? "Salvar perfil" : "Criar perfil"}</Button>
        {initial && <ButtonLink size="lg" variant="secondary" href={`/profissionais/${initial.id}`}>Ver perfil público</ButtonLink>}
        {saved && <ButtonLink size="lg" variant="soft" href="/oportunidades">Ver oportunidades</ButtonLink>}
      </div>
    </form>
  );
}

export function PortfolioManager({ pro }: { pro: MyProfessional }) {
  const action = useAction();
  return (
    <div className="mt-5 space-y-5">
      <Block title="Portfólio">
        <p className="text-sm text-muted">Até {MAX_PORTFOLIO} fotos de trabalhos realizados.</p>
        {pro.portfolio.length > 0 && (
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {pro.portfolio.map((p, i) => (
              <li key={p.id} className="relative aspect-square overflow-hidden rounded-2xl bg-line">
                <Photo src={p.url} alt={`Foto ${i + 1} do portfólio`} sizes="200px" />
                <button type="button" aria-label={`Remover foto ${i + 1}`} disabled={action.busy}
                  onClick={() => action.run(() => unwrap(removePortfolioPhotoAction(p.id)), { success: "Foto removida." })}
                  className="absolute top-1 right-1 grid size-9 place-items-center rounded-full bg-ink/75 text-white hover:bg-ink">
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        <ImagePicker bucket="portfolio" label="Adicionar fotos" limit={MAX_PORTFOLIO - pro.portfolio.length}
          success="Portfólio atualizado." onUploaded={(path) => unwrap(addPortfolioPhotoAction(path))} />
      </Block>

      <Block title="Verificação de identidade">
        {pro.verification === "verificado" ? <Badge tone="brand">Identidade verificada</Badge>
          : pro.verification === "em_analise" ? <Badge tone="warning">Documento em análise</Badge>
          : (
            <>
              {pro.verificationRejected && <Notice tone="warning">Não foi possível aprovar o documento anterior. Envie outro.</Notice>}
              <p className="text-sm text-muted">Envie uma foto ou PDF de um documento com foto. O arquivo fica privado e só a equipe de verificação tem acesso.</p>
              <ImagePicker bucket="identity-documents" label="Enviar documento" maxSide={1600}
                success="Documento enviado para análise." onUploaded={(path) => unwrap(requestVerificationAction(path))} />
            </>
          )}
      </Block>
    </div>
  );
}
