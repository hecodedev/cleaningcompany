import { createElement, useEffect, useRef, type ReactNode } from "react";
import { ScrollView, View, type ScrollViewInstance } from "react-native";
import type { Category, CategoryIcon as IconName } from "@/domain/types";
import { center, GUTTER, row, tint } from "@/theme";
import { AppWindow, Armchair, BrickWall, Droplets, Flame, Layers, PaintRoller, Sprout, Wrench, Zap, type LucideIcon } from "./ui/icons";
import { Chip, T } from "./ui/primitives";

export const categoryIcons: Record<IconName, LucideIcon> = {
  pedreiro: BrickWall,
  jardineiro: Sprout,
  eletricista: Zap,
  encanador: Droplets,
  vidraceiro: AppWindow,
  pintor: PaintRoller,
  gesseiro: Layers,
  serralheiro: Flame,
  montador: Armchair,
  outros: Wrench,
};
export const iconFor = (icon: IconName) => categoryIcons[icon] ?? Wrench;

export function CategoryIcon({ icon, color, size = 20 }: { icon: IconName; color: string; size?: number }) {
  return createElement(iconFor(icon), { size, color });
}

export function CategoryTile({ category, size = 48 }: { category: Category; size?: number }) {
  return (
    <View style={[center, { width: size, height: size, borderRadius: 16, backgroundColor: tint(category.color) }]}>
      <CategoryIcon icon={category.icon} color={category.color} size={Math.round(size / 2)} />
    </View>
  );
}

export function CategoryTag({ category }: { category: Category }) {
  return (
    <View style={[row, { gap: 6 }]}>
      <CategoryIcon icon={category.icon} color={category.color} size={14} />
      <T size={12} weight="bold" color={category.color}>{category.shortName}</T>
    </View>
  );
}

/** Faixa horizontal que vai de borda a borda da tela. */
export function HScroll({ children, gap = 8, pad = 4 }: { children: ReactNode; gap?: number; pad?: number }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -GUTTER, marginVertical: -pad, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingVertical: pad, gap }}>
      {children}
    </ScrollView>
  );
}

export function CategoryChips({ categories, value, onChange }: { categories: Category[]; value: string; onChange: (id: string) => void }) {
  const ref = useRef<ScrollViewInstance>(null);
  const offsets = useRef<Record<string, number>>({});
  const reveal = (id: string) => {
    const x = id ? offsets.current[id] : 0;
    if (x !== undefined) ref.current?.scrollTo({ x: Math.max(0, x - GUTTER * 3), animated: true });
  };
  useEffect(() => reveal(value), [value]);

  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" aria-label="Filtrar por categoria" style={{ marginHorizontal: -GUTTER, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingVertical: 2, gap: 8 }}>
      <Chip label="Todas" active={!value} onPress={() => onChange("")} />
      {categories.map((c) => (
        <View key={c.id} onLayout={(e) => {
          const first = offsets.current[c.id] === undefined;
          offsets.current[c.id] = e.nativeEvent.layout.x;
          if (first && value === c.id) reveal(c.id);
        }}>
          <Chip label={c.shortName} active={value === c.id} icon={iconFor(c.icon)} iconColor={c.color} onPress={() => onChange(value === c.id ? "" : c.id)} />
        </View>
      ))}
    </ScrollView>
  );
}
