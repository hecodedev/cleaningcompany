import { useRef, useState, type ReactNode } from "react";
import { Keyboard, View } from "react-native";
import { CategoryIcon } from "@/components/category";
import { PageHeader, screenPadding, TabScreen } from "@/components/layout/screen";
import { MapView } from "@/components/map/map-view";
import { errorMessage, useActivity, useCatalog, useExplore, useToast } from "@/components/providers";
import { PhotoUpload } from "@/components/publish/photo-upload";
import { DateField, ErrorSummary, Field, FieldError, Input, MoneyInput, Select } from "@/components/ui/field";
import { Lock, Minus, Plus, ShieldCheck } from "@/components/ui/icons";
import { Anchor, FormScroll, type FormScrollHandle } from "@/components/ui/keyboard";
import { Button, Card, IconButton, IconText, KeyValue, Muted, T, Tap } from "@/components/ui/primitives";
import { addDays, currentLocale, formatBudget, formatDate, parseMoney, plural, todayIso } from "@/domain/format";
import { approximate, distanceKm } from "@/domain/geo";
import type { Coordinates } from "@/domain/types";
import { durationOptions, validateOpportunity, type FieldErrors, type OpportunityForm } from "@/domain/validation";
import { openOpportunity } from "@/lib/navigation";
import { center, colors, divider, row, wrap } from "@/theme";

const labels: Record<string, string> = {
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
const durations = durationOptions.map((d) => ({ value: d, label: d }));

const emptyForm = (categoryId = ""): OpportunityForm => ({
  categoryId, title: "", description: "", photos: [], neighborhoodId: "", approx: null,
  fullAddress: "", startDate: "", duration: "", needsQuote: false, budgetMin: "", budgetMax: "", professionalsNeeded: 1,
});

export default function PublishRoute() {
  const [round, setRound] = useState(0);
  return <TabScreen><PublishForm key={round} onPublished={() => setRound((r) => r + 1)} /></TabScreen>;
}

function Section({ step, title, children }: { step: number; title: string; children: ReactNode }) {
  return (
    <Card style={{ gap: 20, padding: 18 }}>
      <View style={[row, { gap: 12 }]}>
        <View aria-hidden style={[center, { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.brand50 }]}>
          <T size={14} weight="bold" color={colors.brand700}>{step}</T>
        </View>
        <T heading size={18} weight="bold" style={{ flexShrink: 1 }}>{title}</T>
      </View>
      {children}
    </Card>
  );
}

function PublishForm({ onPublished }: { onPublished: () => void }) {
  const { categories, categoryById, neighborhoods } = useCatalog();
  const { publishPreset, setPublishPreset } = useExplore();
  const { run } = useActivity();
  const notify = useToast();
  const scroll = useRef<FormScrollHandle>(null);
  const [today] = useState(() => todayIso());
  const [form, setForm] = useState(() => emptyForm());
  const [appliedPreset, setAppliedPreset] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pickError, setPickError] = useState<string>();

  // "Pedir orçamento" no perfil preenche a categoria sem apagar o rascunho.
  if (publishPreset.categoryId && publishPreset.n !== appliedPreset) {
    setAppliedPreset(publishPreset.n);
    setForm((prev) => ({ ...prev, categoryId: publishPreset.categoryId }));
  }

  const check = submitted ? validateOpportunity(form, today) : null;
  const errors: FieldErrors<OpportunityForm> = check && !check.ok ? check.errors : {};
  const update = (patch: Partial<OpportunityForm>) => setForm((prev) => ({ ...prev, ...patch }));

  type TextKey = "title" | "description" | "fullAddress" | "startDate" | "duration" | "budgetMin" | "budgetMax";
  const bind = (key: TextKey, label: string) => ({ label, value: form[key], invalid: !!errors[key], onChange: (v: string) => update({ [key]: v }) });

  const neighborhood = neighborhoods.find((n) => n.id === form.neighborhoodId);
  const category = categoryById.get(form.categoryId);
  const areaOptions = [...neighborhoods]
    .sort((a, b) => a.region.localeCompare(b.region, currentLocale()) || a.name.localeCompare(b.name, currentLocale()))
    .map((n) => ({ value: n.id, label: n.name, group: n.region }));

  function pick(point: Coordinates) {
    if (!neighborhood) return;
    if (distanceKm(point, neighborhood.center) > MAX_PICK_KM) {
      setPickError(`Escolha um ponto dentro de ${neighborhood.name} ou troque o bairro.`);
      return;
    }
    setPickError(undefined);
    update({ approx: approximate(point) });
  }

  async function submit() {
    Keyboard.dismiss();
    setSubmitted(true);
    const result = validateOpportunity(form, today);
    if (!result.ok || !neighborhood) return scroll.current?.scrollToTop();
    setSaving(true);
    try {
      const created = await run((r) => r.publishOpportunity(result.data, neighborhood));
      notify("Serviço publicado na demonstração.");
      setPublishPreset((p) => ({ ...p, categoryId: "" }));
      openOpportunity(created.id);
      onPublished();
    } catch (err) {
      notify(errorMessage(err), "error");
      setSaving(false);
    }
  }

  const min = parseMoney(form.budgetMin);
  const max = parseMoney(form.budgetMax);
  const budgetPreview = form.needsQuote ? "A combinar" : min && max && max >= min ? formatBudget({ type: "faixa", min, max }) : "–";
  const stepper = { bg: colors.brand50, color: colors.brand700 };

  return (
    <FormScroll ref={scroll} style={{ flex: 1 }} contentStyle={[screenPadding, { gap: 20, paddingTop: 16, paddingHorizontal: 16 }]}>
      <View style={{ paddingHorizontal: 4 }}>
        <PageHeader title="Publicar serviço" description="Descreva o que você precisa e receba propostas de profissionais da região." />
      </View>
      <ErrorSummary errors={errors} labels={labels} />

      <Section step={1} title="O que você precisa?">
        <Anchor id="categoryId">
          <T size={14} weight="semibold" style={{ marginBottom: 10 }}>Categoria</T>
          <View role="radiogroup" aria-label="Categoria" style={[wrap, { justifyContent: "space-between", rowGap: 8 }]}>
            {categories.map((c) => {
              const on = form.categoryId === c.id;
              return (
                <Tap key={c.id} role="radio" aria-checked={on} aria-label={c.name} onPress={() => update({ categoryId: c.id })} style={[row, { width: "48.7%", gap: 8, minHeight: 52, borderRadius: 16, borderWidth: on ? 1.5 : 1, borderColor: on ? colors.brand600 : colors.line, backgroundColor: on ? colors.brand50 : colors.white, paddingHorizontal: 10, paddingVertical: 8 }]}>
                  <CategoryIcon icon={c.icon} color={on ? colors.brand700 : c.color} />
                  <T size={13} weight="semibold" color={on ? colors.brand700 : colors.ink} style={{ flexShrink: 1, lineHeight: 17 }}>{c.name}</T>
                </Tap>
              );
            })}
          </View>
          <FieldError error={errors.categoryId} />
        </Anchor>
        <Field id="title" label="Título do serviço" error={errors.title}>
          <Input maxLength={80} placeholder="Ex.: Pintura da sala e do corredor" {...bind("title", "Título do serviço")} />
        </Field>
        <Field id="description" label="Descrição" error={errors.description} hint={`Conte o que precisa ser feito, medidas e materiais. ${form.description.trim().length}/1000`}>
          <Input lines={5} maxLength={1000} placeholder="Ex.: Preciso pintar duas paredes da sala, de cerca de 12 m² cada. Já comprei a tinta." {...bind("description", "Descrição")} />
        </Field>
        <PhotoUpload photos={form.photos} onChange={(photos) => update({ photos })} onBusy={setUploading} />
      </Section>

      <Section step={2} title="Onde será o serviço?">
        <Field id="neighborhoodId" label="Bairro" error={errors.neighborhoodId}>
          <Select
            label="Bairro"
            placeholder="Selecione o bairro"
            value={form.neighborhoodId}
            invalid={!!errors.neighborhoodId}
            options={areaOptions}
            onChange={(id) => {
              const n = neighborhoods.find((x) => x.id === id);
              setPickError(undefined);
              update({ neighborhoodId: id, approx: n ? approximate(n.center) : null });
            }}
          />
        </Field>
        {neighborhood && (
          <Anchor id="approx">
            <T size={14} weight="semibold">Localização aproximada</T>
            <Muted style={{ marginTop: 2, marginBottom: 12 }}>Toque no mapa para ajustar a área. O público vê apenas esta região aproximada.</Muted>
            <MapView style={{ height: 264, borderRadius: 16 }} label="Escolher localização aproximada" center={neighborhood.center} zoom={14} area={form.approx} onPick={pick} draggable={false} />
            <FieldError error={pickError ?? errors.approx} />
          </Anchor>
        )}
        <Field id="fullAddress" label="Endereço completo" optional error={errors.fullAddress} hint="Fica privado e só é mostrado ao profissional depois da contratação.">
          <Input icon={Lock} maxLength={160} autoComplete="street-address" placeholder="Rua, número e complemento" {...bind("fullAddress", "Endereço completo")} />
        </Field>
      </Section>

      <Section step={3} title="Quando e quanto?">
        <Field id="startDate" label="Data desejada para início" error={errors.startDate}>
          <DateField min={today} max={addDays(today, 365)} {...bind("startDate", "Data desejada para início")} />
        </Field>
        <Field id="duration" label="Prazo estimado" error={errors.duration}>
          <Select options={durations} {...bind("duration", "Prazo estimado")} />
        </Field>

        <Anchor id="professionalsNeeded" style={[wrap, { alignItems: "center", justifyContent: "space-between", gap: 12 }]}>
          <T size={14} weight="semibold">Profissionais necessários</T>
          <View style={[row, { gap: 8 }]}>
            <IconButton {...stepper} icon={Minus} label="Diminuir quantidade" disabled={form.professionalsNeeded <= 1} onPress={() => update({ professionalsNeeded: form.professionalsNeeded - 1 })} />
            <T size={18} weight="bold" align="center" aria-live="polite" testID="people" style={{ width: 32 }}>{form.professionalsNeeded}</T>
            <IconButton {...stepper} icon={Plus} label="Aumentar quantidade" disabled={form.professionalsNeeded >= 10} onPress={() => update({ professionalsNeeded: form.professionalsNeeded + 1 })} />
          </View>
        </Anchor>

        <View style={[divider, { paddingTop: 20, gap: 10 }]}>
          <T size={14} weight="semibold">Orçamento</T>
          <View role="radiogroup" aria-label="Orçamento" style={{ gap: 8 }}>
            {[
              { quote: false, title: "Informar uma faixa", text: "Tenho uma ideia de valor" },
              { quote: true, title: "Preciso de orçamento", text: "Os profissionais sugerem o valor" },
            ].map((o) => {
              const on = form.needsQuote === o.quote;
              return (
                <Tap key={o.title} role="radio" aria-checked={on} aria-label={o.title} onPress={() => update({ needsQuote: o.quote })} style={[row, { gap: 12, borderRadius: 16, borderWidth: 1, padding: 16, borderColor: on ? colors.brand600 : colors.line, backgroundColor: on ? colors.brand50 : colors.white }]}>
                  <View style={[center, { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: on ? colors.brand600 : colors.placeholder }]}>
                    {on && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brand600 }} />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <T size={14} weight="semibold">{o.title}</T>
                    <Muted>{o.text}</Muted>
                  </View>
                </Tap>
              );
            })}
          </View>
          {!form.needsQuote && (
            <View style={{ flexDirection: "row", gap: 12, marginTop: 6 }}>
              <Field id="budgetMin" label="Valor mínimo" error={errors.budgetMin} style={{ flex: 1 }}><MoneyInput placeholder="300" {...bind("budgetMin", "Valor mínimo")} /></Field>
              <Field id="budgetMax" label="Valor máximo" error={errors.budgetMax} style={{ flex: 1 }}><MoneyInput placeholder="600" {...bind("budgetMax", "Valor máximo")} /></Field>
            </View>
          )}
        </View>
      </Section>

      <Card style={{ gap: 10 }}>
        <T heading size={16} weight="bold">Resumo</T>
        <T weight={form.title.trim() ? "semibold" : "regular"} color={form.title.trim() ? colors.ink : colors.muted} style={{ marginBottom: 4 }}>{form.title.trim() || "Título do serviço"}</T>
        <KeyValue label="Categoria" value={category?.name ?? "–"} />
        <KeyValue label="Bairro" value={neighborhood?.name ?? "–"} />
        <KeyValue label="Início" value={form.startDate ? formatDate(form.startDate) : "–"} />
        <KeyValue label="Prazo" value={form.duration || "–"} />
        <KeyValue label="Equipe" value={plural(form.professionalsNeeded, "profissional", "profissionais")} />
        <View style={[divider, { paddingTop: 12 }]}><KeyValue strong label="Orçamento" value={budgetPreview} color={colors.brand700} /></View>
        <Button size="lg" style={{ marginTop: 10 }} disabled={saving || uploading} onPress={submit}>{saving ? "Publicando…" : "Publicar serviço"}</Button>
        <IconText icon={ShieldCheck} style={{ marginTop: 4, alignItems: "flex-start" }}>Demonstração: o anúncio fica salvo apenas neste aparelho e não é enviado a profissionais reais.</IconText>
      </Card>
    </FormScroll>
  );
}
