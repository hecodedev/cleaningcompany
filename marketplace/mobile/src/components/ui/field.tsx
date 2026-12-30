import { useState, type ReactNode } from "react";
import { Keyboard, Platform, ScrollView, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from "react-native";
import { normalize } from "@/domain/filters";
import { currencySymbol, formatLongDate } from "@/domain/format";
import type { IsoDate } from "@/domain/types";
import { MONTHS, monthGrid, monthIndex, monthOf, shiftMonth, WEEKDAYS } from "@/lib/calendar";
import { center, colors, font, row, wrap } from "@/theme";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, Search, type LucideIcon } from "./icons";
import { Anchor, useFormScroll } from "./keyboard";
import { IconButton, Muted, T, Tap } from "./primitives";
import { Sheet } from "./sheet";

const box = (error?: boolean, focused?: boolean): ViewStyle => ({
  ...row,
  minHeight: 50,
  borderRadius: 16,
  borderWidth: 1,
  borderColor: error ? colors.danger : focused ? colors.brand500 : colors.line,
  backgroundColor: colors.white,
  paddingHorizontal: 16,
  gap: 10,
});

export const inputText: TextStyle = {
  ...font("regular", 16),
  flex: 1,
  minWidth: 0,
  paddingVertical: 12,
  ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null),
};

export function FieldError({ error }: { error?: string }) {
  if (!error) return null;
  return (
    <View aria-live="polite" style={{ flexDirection: "row", gap: 6, marginTop: 6 }}>
      <CircleAlert size={16} color={colors.danger} style={{ marginTop: 2 }} />
      <T size={14} weight="medium" color={colors.danger} style={{ flexShrink: 1 }}>{error}</T>
    </View>
  );
}

export function Field({ id, label, hint, error, optional, children, style }: { id?: string; label: string; hint?: string; error?: string; optional?: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Anchor id={id} style={style}>
      <T size={14} weight="semibold" style={{ marginBottom: 6 }}>
        {label}
        {optional && <Muted> (opcional)</Muted>}
      </T>
      {children}
      {hint && !error && <Muted style={{ marginTop: 6 }}>{hint}</Muted>}
      <FieldError error={error} />
    </Anchor>
  );
}

interface InputProps extends Omit<TextInputProps, "style" | "onChange"> {
  label: string;
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  icon?: LucideIcon;
  prefix?: string;
  lines?: number;
}

export function Input({ label, value, onChange, invalid, icon: Icon, prefix, lines, ...props }: InputProps) {
  const [focused, setFocused] = useState(false);
  const scroll = useFormScroll();
  return (
    <View style={box(invalid, focused)}>
      {Icon && <Icon size={16} color={colors.muted} />}
      {prefix && <T size={16} weight="semibold" color={colors.muted}>{prefix}</T>}
      <TextInput
        aria-label={label}
        value={value}
        onChangeText={onChange}
        placeholderTextColor={colors.placeholder}
        selectionColor={colors.brand500}
        cursorColor={colors.brand600}
        multiline={!!lines}
        numberOfLines={lines}
        textAlignVertical={lines ? "top" : "center"}
        onFocus={() => {
          setFocused(true);
          scroll?.revealFocused();
        }}
        onBlur={() => setFocused(false)}
        style={[inputText, lines ? { minHeight: lines * 22 + 24, maxHeight: 260 } : null]}
        {...props}
      />
    </View>
  );
}

export const MoneyInput = (props: InputProps) => <Input prefix={currencySymbol()} keyboardType="decimal-pad" autoComplete="off" {...props} />;

export interface Option { value: string; label: string; group?: string }

/** Abre o seletor em uma folha ou, dentro de outra folha, expandido no próprio formulário. */
function Picker({ inline, open, onClose, title, children }: { inline?: boolean; open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!inline) return <Sheet open={open} onClose={onClose} title={title}>{children}</Sheet>;
  if (!open) return null;
  return (
    <View style={{ marginTop: 8, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 8, backgroundColor: colors.white }}>
      <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ maxHeight: 400 }}>{children}</ScrollView>
    </View>
  );
}

interface SelectProps {
  label: string;
  value: string;
  options: readonly Option[];
  onChange: (v: string) => void;
  placeholder?: string;
  invalid?: boolean;
  compact?: boolean;
  inline?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Select({ label, value, options, onChange, placeholder = "Selecione", invalid, compact, inline, style }: SelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const current = options.find((o) => o.value === value);
  const searchable = options.length > 12;
  const q = normalize(query);
  const shown = q ? options.filter((o) => normalize(`${o.label} ${o.group ?? ""}`).includes(q)) : options;
  const close = () => {
    setOpen(false);
    setQuery("");
  };

  return (
    <View style={style}>
      <Tap
        aria-label={`${label}: ${current?.label ?? placeholder}`}
        aria-expanded={open}
        onPress={() => {
          Keyboard.dismiss();
          if (open) close();
          else setOpen(true);
        }}
        style={[box(invalid, open && inline), { justifyContent: "space-between" }, compact && { minHeight: 44, borderRadius: 999, paddingHorizontal: 14, gap: 6 }]}
      >
        <T size={compact ? 14 : 16} weight={compact ? "semibold" : "regular"} color={current ? colors.ink : colors.placeholder} numberOfLines={1} style={{ flexShrink: 1 }}>
          {current?.label ?? placeholder}
        </T>
        <ChevronDown size={16} color={colors.muted} />
      </Tap>
      <Picker inline={inline} open={open} onClose={close} title={label}>
        {searchable && (
          <View style={{ marginBottom: 12 }}>
            <Input label={`Filtrar ${label.toLowerCase()}`} icon={Search} placeholder="Filtrar opções" value={query} onChange={setQuery} autoCorrect={false} />
          </View>
        )}
        <View style={searchable && !inline ? { minHeight: 360 } : undefined}>
          {shown.map((o, i) => {
            const selected = o.value === value;
            return (
              <View key={o.value}>
                {o.group && o.group !== shown[i - 1]?.group && (
                  <T size={12} weight="bold" color={colors.muted} style={{ marginTop: i ? 14 : 0, marginBottom: 4, paddingHorizontal: 12 }}>{o.group.toUpperCase()}</T>
                )}
                <Tap
                  role="radio"
                  aria-checked={selected}
                  aria-label={o.label}
                  onPress={() => {
                    onChange(o.value);
                    close();
                  }}
                  style={[row, { justifyContent: "space-between", minHeight: 48, paddingHorizontal: 12, borderRadius: 14, backgroundColor: selected ? colors.brand50 : "transparent" }]}
                >
                  <T weight={selected ? "bold" : "medium"} color={selected ? colors.brand700 : colors.ink} style={{ flexShrink: 1 }}>{o.label}</T>
                  {selected && <Check size={18} color={colors.brand600} />}
                </Tap>
              </View>
            );
          })}
          {!shown.length && <Muted align="center" style={{ marginVertical: 24 }}>Nenhuma opção encontrada.</Muted>}
        </View>
      </Picker>
    </View>
  );
}

export function DateField({ label, value, onChange, min, max, invalid, inline }: { label: string; value: string; onChange: (v: IsoDate) => void; min: IsoDate; max: IsoDate; invalid?: boolean; inline?: boolean }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => monthOf(value || min));
  const index = monthIndex(month);

  return (
    <View>
      <Tap
        aria-label={`${label}: ${value ? formatLongDate(value) : "selecione a data"}`}
        aria-expanded={open}
        onPress={() => {
          Keyboard.dismiss();
          setMonth(monthOf(value || min));
          setOpen(!open);
        }}
        style={[box(invalid, open && inline), { justifyContent: "space-between" }]}
      >
        <T size={16} color={value ? colors.ink : colors.placeholder} style={{ flexShrink: 1 }}>{value ? formatLongDate(value) : "Selecione a data"}</T>
        <CalendarDays size={18} color={colors.muted} />
      </Tap>
      <Picker inline={inline} open={open} onClose={() => setOpen(false)} title={label}>
        <View style={[row, { justifyContent: "space-between", marginBottom: 8 }]}>
          <IconButton plain icon={ChevronLeft} label="Mês anterior" disabled={index <= monthIndex(monthOf(min))} onPress={() => setMonth(shiftMonth(month, -1))} />
          <T weight="bold" aria-live="polite">{MONTHS[month.month]} de {month.year}</T>
          <IconButton plain icon={ChevronRight} label="Próximo mês" disabled={index >= monthIndex(monthOf(max))} onPress={() => setMonth(shiftMonth(month, 1))} />
        </View>
        <View style={row} aria-hidden>
          {WEEKDAYS.map((d, i) => <Muted key={i} size={12} weight="bold" align="center" style={{ flex: 1, paddingVertical: 4 }}>{d}</Muted>)}
        </View>
        {monthGrid(month).map((week, w) => (
          <View key={w} style={row}>
            {week.map((d, i) => {
              if (!d) return <View key={i} style={{ flex: 1 }} />;
              const off = d < min || d > max;
              const on = d === value;
              return (
                <View key={d} style={[center, { flex: 1, paddingVertical: 1 }]}>
                  <Tap
                    disabled={off}
                    aria-label={formatLongDate(d)}
                    aria-selected={on}
                    testID={`dia-${d}`}
                    onPress={() => {
                      onChange(d);
                      setOpen(false);
                    }}
                    style={[center, { width: "100%", maxWidth: 44, aspectRatio: 1, borderRadius: 22, backgroundColor: on ? colors.brand600 : "transparent", borderWidth: d === min && !on ? 1 : 0, borderColor: colors.brand500 }]}
                  >
                    <T size={14} weight={on ? "bold" : "medium"} color={on ? colors.white : colors.ink}>{Number(d.slice(8))}</T>
                  </Tap>
                </View>
              );
            })}
          </View>
        ))}
      </Picker>
    </View>
  );
}

export function ErrorSummary({ errors, labels }: { errors: Record<string, string | undefined>; labels: Record<string, string> }) {
  const scroll = useFormScroll();
  const items = Object.keys(labels).filter((k) => errors[k]);
  if (!items.length) return null;
  return (
    <View role="alert" style={{ borderRadius: 16, borderWidth: 1, borderColor: "#fecaca", backgroundColor: colors.dangerSoft, padding: 16, gap: 4 }}>
      <View style={[row, { gap: 8, marginBottom: 4 }]}>
        <CircleAlert size={20} color={colors.danger} />
        <T weight="bold" color={colors.danger} style={{ flexShrink: 1 }}>
          {items.length === 1 ? "Revise 1 campo para continuar" : `Revise ${items.length} campos para continuar`}
        </T>
      </View>
      {items.map((k) => (
        <Tap key={k} onPress={() => scroll?.scrollToId(k)} aria-label={`Ir para ${labels[k]}: ${errors[k]}`} style={{ paddingVertical: 6 }}>
          <T size={14} color={colors.danger} style={{ textDecorationLine: "underline" }}>• {labels[k]}: {errors[k]}</T>
        </Tap>
      ))}
    </View>
  );
}

export const ChipGroup = ({ children }: { children: ReactNode }) => <View style={[wrap, { gap: 8 }]}>{children}</View>;
