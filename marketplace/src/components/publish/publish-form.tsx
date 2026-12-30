"use client";

import { Check, Lock, Minus, Plus, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { CategoryIcon } from "@/components/category-icon";
import { MapView } from "@/components/map/map-view";
import { errorMessage, useActivity, useSession, useToast } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { ErrorSummary, Field, FieldError, fieldA11y, Input, MoneyInput, Select, Textarea } from "@/components/ui/field";
import { addDays, formatBudget, formatDate, parseMoney, plural, todayIso } from "@/domain/format";
import { approximate, distanceKm } from "@/domain/geo";
import { Notice } from "@/components/ui/primitives";
import { toPayload, unwrap } from "@/data/client";
import type { Category, Coordinates, Neighborhood, Opportunity } from "@/domain/types";
import { updateOpportunityAction } from "@/server/actions";
import { durationOptions, validateOpportunity, type FieldErrors, type OpportunityForm } from "@/domain/validation";
import { PhotoUpload } from "./photo-upload";

const labels: Partial<Record<keyof OpportunityForm, string>> = {
  categoryId: "Categoria",
  title: "Título",
  description: "Descrição",
  photos: "Fotos",
  neighborhoodId: "Bairro",
  approx: "Localização aproximada",
  fullAddress: "Endereço completo",
  startDate: "Data de início",
  duration: "Prazo estimado",
  professionalsNeeded: "Profissionais necessários",
  budgetMin: "Valor mínimo",
  budgetMax: "Valor máximo",
};

const MAX_PICK_KM = 3;

function Section({ step, title, children }: { step: number; title: string; children: ReactNode }) {
  return (
    <section className="card p-5 md:p-7">
      <h2 className="mb-5 flex items-center gap-3 text-lg font-bold">
        <span className="grid size-8 place-items-center rounded-full bg-brand-50 text-sm text-brand-700" aria-hidden>{step}</span>
        {title}
      </h2>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

const moneyText = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

interface Props {
  categories: Category[]; neighborhoods: Neighborhood[]; initialCategory: string; today: string;
  editing?: { opportunity: Opportunity; fullAddress: string };
}

export function PublishForm({ categories, neighborhoods, initialCategory, today: serverToday, editing }: Props) {
  const router = useRouter();
  const { live } = useSession();
  const [failure, setFailure] = useState<string>();
  const [addressError, setAddressError] = useState<string>();
  const { run } = useActivity();
  const notify = useToast();
  const summary = useRef<HTMLDivElement>(null);
  const e0 = editing?.opportunity;
  const [form, setForm] = useState<OpportunityForm>(e0 ? {
    categoryId: e0.categoryId, title: e0.title, description: e0.description, photos: [], neighborhoodId: e0.location.neighborhoodId,
    approx: e0.location.approx, fullAddress: editing.fullAddress, startDate: e0.startDate, duration: e0.duration,
    needsQuote: e0.budget.type === "orcamento", budgetMin: e0.budget.type === "faixa" ? moneyText(e0.budget.min) : "",
    budgetMax: e0.budget.type === "faixa" ? moneyText(e0.budget.max) : "", professionalsNeeded: e0.professionalsNeeded,
  } : {
    categoryId: initialCategory, title: "", description: "", photos: [], neighborhoodId: "", approx: null,
    fullAddress: "", startDate: "", duration: "", needsQuote: false, budgetMin: "", budgetMax: "", professionalsNeeded: 1,
  });
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pickError, setPickError] = useState<string>();

  // Depois da primeira tentativa de envio, os erros acompanham o que é digitado.
  const check = submitted ? validateOpportunity(form, todayIso()) : null;
  const errors: FieldErrors<OpportunityForm> = { ...(check && !check.ok ? check.errors : {}), ...(addressError ? { fullAddress: addressError } : {}) };
  const update = (patch: Partial<OpportunityForm>) => setForm((prev) => ({ ...prev, ...patch }));

  type TextKey = "title" | "description" | "fullAddress" | "startDate" | "duration" | "budgetMin" | "budgetMax";
  const bind = (key: TextKey, hint = false) => ({
    ...fieldA11y(key, errors[key], hint),
    value: form[key],
    onChange: (e: { target: { value: string } }) => update({ [key]: e.target.value }),
  });

  const neighborhood = neighborhoods.find((n) => n.id === form.neighborhoodId);
  const category = categories.find((c) => c.id === form.categoryId);
  const regions = [...new Set(neighborhoods.map((n) => n.region))].sort();

  function pick(point: Coordinates) {
    if (!neighborhood) return;
    if (distanceKm(point, neighborhood.center) > MAX_PICK_KM) {
      setPickError(`Escolha um ponto dentro de ${neighborhood.name} ou troque o bairro.`);
      return;
    }
    setPickError(undefined);
    update({ approx: approximate(point) });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    const result = validateOpportunity(form, todayIso());
    const addr = form.fullAddress.trim();
    const shortAddress = live && addr.length > 0 && addr.length < 5;
    setAddressError(shortAddress ? "Informe o endereço completo ou deixe em branco." : undefined);
    if (!result.ok || !neighborhood || shortAddress) {
      requestAnimationFrame(() => {
        summary.current?.focus();
        summary.current?.scrollIntoView({ block: "center" });
      });
      return;
    }
    setSaving(true);
    setFailure(undefined);
    try {
      if (e0) {
        await unwrap(updateOpportunityAction(e0.id, toPayload(result.data)));
        notify("Anúncio atualizado.");
        router.replace(`/oportunidades/${e0.id}`);
        return;
      }
      const created = await run((r) => r.publishOpportunity(result.data, neighborhood));
      notify(live ? "Serviço publicado." : "Serviço publicado na demonstração.");
      router.replace(`/oportunidades/${created.id}`);
    } catch (err) {
      if (live) setFailure(errorMessage(err));
      else notify(errorMessage(err), "error");
      setSaving(false);
    }
  }

  const min = parseMoney(form.budgetMin);
  const max = parseMoney(form.budgetMax);
  const budgetPreview = form.needsQuote
    ? "A combinar"
    : min && max && max >= min ? formatBudget({ type: "faixa", min, max }) : "–";

  const stepBtn = "grid size-11 place-items-center rounded-full bg-brand-50 text-brand-700 transition hover:bg-brand-100 disabled:opacity-40 disabled:cursor-default";

  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_22rem] lg:gap-8">
      <div className="min-w-0 space-y-5">
        <ErrorSummary ref={summary} errors={errors} labels={labels as Record<string, string>} />

        <Section step={1} title="O que você precisa?">
          <fieldset>
            <legend className="mb-2.5 text-sm font-semibold">Categoria</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
              {categories.map((c, i) => {
                const checked = form.categoryId === c.id;
                return (
                  <label key={c.id} className={`relative flex min-h-12 cursor-pointer items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-sm font-semibold transition has-focus-visible:ring-4 has-focus-visible:ring-brand-200 xl:flex-col xl:justify-center xl:py-3.5 xl:text-center ${checked ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line hover:border-brand-200"}`}>
                    <input
                      type="radio" name="categoryId" value={c.id} checked={checked}
                      id={i === 0 ? "categoryId" : undefined}
                      aria-describedby={errors.categoryId ? "categoryId-error" : undefined}
                      onChange={() => update({ categoryId: c.id })}
                      className="sr-only"
                    />
                    <span style={{ color: checked ? undefined : c.color }}><CategoryIcon icon={c.icon} /></span>
                    <span className="leading-tight">{c.name}</span>
                    {checked && <Check className="absolute top-1.5 right-1.5 hidden size-4 xl:block" aria-hidden />}
                  </label>
                );
              })}
            </div>
            <FieldError id="categoryId" error={errors.categoryId} />
          </fieldset>
          <Field id="title" label="Título do serviço" error={errors.title}>
            <Input maxLength={80} placeholder="Ex.: Pintura da sala e do corredor" {...bind("title")} />
          </Field>
          <Field id="description" label="Descrição" error={errors.description} hint={`Conte o que precisa ser feito, medidas e materiais. ${form.description.trim().length}/1000`}>
            <Textarea rows={5} maxLength={1000} placeholder="Ex.: Preciso pintar duas paredes da sala, de cerca de 12 m² cada. Já comprei a tinta." {...bind("description", true)} />
          </Field>
          {e0
            ? e0.photos.length > 0 && <p className="text-sm text-muted">{e0.photos.length === 1 ? "A foto enviada será mantida." : `As ${e0.photos.length} fotos enviadas serão mantidas.`}</p>
            : <PhotoUpload photos={form.photos} onChange={(photos) => update({ photos })} />}
        </Section>

        <Section step={2} title="Onde será o serviço?">
          <Field id="neighborhoodId" label="Bairro" error={errors.neighborhoodId}>
            <Select
              {...fieldA11y("neighborhoodId", errors.neighborhoodId)}
              value={form.neighborhoodId}
              onChange={(e) => {
                const n = neighborhoods.find((x) => x.id === e.target.value);
                setPickError(undefined);
                update({ neighborhoodId: e.target.value, approx: n ? approximate(n.center) : null });
              }}
            >
              <option value="">Selecione o bairro</option>
              {regions.map((r) => (
                <optgroup key={r} label={r}>
                  {neighborhoods.filter((n) => n.region === r).map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
                </optgroup>
              ))}
            </Select>
          </Field>
          {neighborhood && (
            <div id="approx" tabIndex={-1}>
              <p className="text-sm font-semibold">Localização aproximada</p>
              <p className="mt-0.5 mb-3 text-sm text-muted">Toque no mapa para ajustar a área. O público vê apenas esta região aproximada.</p>
              <MapView className="h-64 rounded-2xl sm:h-72" label="Escolher localização aproximada" center={neighborhood.center} zoom={14} area={form.approx} onPick={pick} />
              <div aria-live="polite"><FieldError id="approx" error={pickError ?? errors.approx} /></div>
            </div>
          )}
          <Field id="fullAddress" label="Endereço completo" optional error={errors.fullAddress} hint="Fica privado e só é mostrado ao profissional depois da contratação.">
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <Input className="pl-11!" maxLength={160} autoComplete="street-address" placeholder="Rua, número e complemento" {...bind("fullAddress", true)} />
            </div>
          </Field>
        </Section>

        <Section step={3} title="Quando e quanto?">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="startDate" label="Data desejada para início" error={errors.startDate}>
              <Input type="date" min={serverToday} max={addDays(serverToday, 365)} {...bind("startDate")} />
            </Field>
            <Field id="duration" label="Prazo estimado" error={errors.duration}>
              <Select {...bind("duration")}>
                <option value="">Selecione</option>
                {durationOptions.map((d) => <option key={d}>{d}</option>)}
              </Select>
            </Field>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p id="people-label" className="text-sm font-semibold">Profissionais necessários</p>
            <div role="group" aria-labelledby="people-label" id="professionalsNeeded" tabIndex={-1} className="flex items-center gap-2">
              <button type="button" className={stepBtn} aria-label="Diminuir quantidade" disabled={form.professionalsNeeded <= 1} onClick={() => update({ professionalsNeeded: form.professionalsNeeded - 1 })}><Minus className="size-4" aria-hidden /></button>
              <output aria-live="polite" className="w-8 text-center text-lg font-bold">{form.professionalsNeeded}</output>
              <button type="button" className={stepBtn} aria-label="Aumentar quantidade" disabled={form.professionalsNeeded >= 10} onClick={() => update({ professionalsNeeded: form.professionalsNeeded + 1 })}><Plus className="size-4" aria-hidden /></button>
            </div>
          </div>

          <fieldset className="border-t border-line pt-5">
            <legend className="sr-only">Orçamento</legend>
            <p className="mb-2.5 text-sm font-semibold" aria-hidden>Orçamento</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                { quote: false, title: "Informar uma faixa", text: "Tenho uma ideia de valor" },
                { quote: true, title: "Preciso de orçamento", text: "Os profissionais sugerem o valor" },
              ].map((o) => (
                <label key={o.title} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition has-focus-visible:ring-4 has-focus-visible:ring-brand-200 ${form.needsQuote === o.quote ? "border-brand-600 bg-brand-50" : "border-line hover:border-brand-200"}`}>
                  <input type="radio" name="budgetType" className="mt-1 size-4 accent-brand-600" checked={form.needsQuote === o.quote} onChange={() => update({ needsQuote: o.quote })} />
                  <span>
                    <span className="block text-sm font-semibold">{o.title}</span>
                    <span className="block text-sm text-muted">{o.text}</span>
                  </span>
                </label>
              ))}
            </div>
            {!form.needsQuote && (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-5">
                <Field id="budgetMin" label="Valor mínimo" error={errors.budgetMin}><MoneyInput placeholder="300" {...bind("budgetMin")} /></Field>
                <Field id="budgetMax" label="Valor máximo" error={errors.budgetMax}><MoneyInput placeholder="600" {...bind("budgetMax")} /></Field>
              </div>
            )}
          </fieldset>
        </Section>
      </div>

      <aside className="card p-5 md:p-6 lg:sticky lg:top-24">
        <h2 className="font-bold">Resumo</h2>
        <p className="mt-3 font-semibold break-words">{form.title.trim() || <span className="font-normal text-muted">Título do serviço</span>}</p>
        <dl className="mt-4 space-y-2.5 text-sm">
          {[
            ["Categoria", category?.name ?? "–"],
            ["Bairro", neighborhood?.name ?? "–"],
            ["Início", /^\d{4}-\d{2}-\d{2}$/.test(form.startDate) ? formatDate(form.startDate) : "–"],
            ["Prazo", form.duration || "–"],
            ["Equipe", plural(form.professionalsNeeded, "profissional", "profissionais")],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>
          ))}
          <div className="flex justify-between gap-4 border-t border-line pt-3"><dt className="font-semibold">Orçamento</dt><dd className="text-right font-extrabold text-brand-700">{budgetPreview}</dd></div>
        </dl>
        {failure && <div className="mt-5"><Notice tone="danger">{failure}</Notice></div>}
        <Button type="submit" size="lg" block className="mt-5" disabled={saving}>
          {e0 ? (saving ? "Salvando…" : "Salvar alterações") : saving ? "Publicando…" : "Publicar serviço"}
        </Button>
        <p className="mt-4 flex gap-2 text-xs leading-relaxed text-muted">
          <ShieldCheck className="size-4 shrink-0 text-success" aria-hidden />
          {live
            ? "O anúncio fica público. Seu endereço completo só é mostrado a quem você contratar."
            : "Demonstração: o anúncio fica salvo apenas neste navegador e não é enviado a profissionais reais."}
        </p>
      </aside>
    </form>
  );
}
