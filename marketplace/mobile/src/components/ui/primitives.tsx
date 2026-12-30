import { Image } from "expo-image";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type TextProps, type ViewStyle } from "react-native";
import { formatRating, plural } from "@/domain/format";
import { demoImages } from "@/lib/demo-images";
import { card, center, colors, fonts, row, shadows, wrap, type FontWeight } from "@/theme";
import { ChevronRight, Star, type LucideIcon } from "./icons";

/* ---------- Texto ---------- */

interface TProps extends TextProps {
  size?: number;
  weight?: FontWeight;
  color?: string;
  align?: "left" | "center" | "right";
  heading?: boolean;
}

export function T({ size = 15, weight = "regular", color = colors.ink, align, heading, style, ...props }: TProps) {
  return (
    <Text
      role={heading ? "heading" : undefined}
      {...props}
      style={[{ fontFamily: fonts[weight], fontSize: size, lineHeight: Math.round(size * (size >= 20 ? 1.25 : 1.45)), color, textAlign: align, letterSpacing: size >= 20 ? -0.4 : 0 }, style]}
    />
  );
}

export const Muted = (props: TProps) => <T size={14} color={colors.muted} {...props} />;

/** Ícone seguido de texto curto. */
export function IconText({ icon: Icon, children, size = 12, color = colors.muted, weight, lines, style }: { icon: LucideIcon; children: ReactNode; size?: number; color?: string; weight?: FontWeight; lines?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[row, { gap: 5, flexShrink: 1 }, style]}>
      <Icon size={size + 2} color={color} />
      <T size={size} color={color} weight={weight} numberOfLines={lines} style={{ flexShrink: 1 }}>{children}</T>
    </View>
  );
}

/* ---------- Toque ---------- */

type TapProps = Omit<PressableProps, "style"> & { style?: StyleProp<ViewStyle> };

export function Tap({ style, disabled, ...props }: TapProps) {
  return (
    <Pressable
      role="button"
      disabled={disabled}
      aria-disabled={disabled ?? undefined}
      {...props}
      style={({ pressed }) => [style, pressed && { opacity: 0.75, transform: [{ scale: 0.98 }] }, disabled && { opacity: 0.45 }]}
    />
  );
}

type Variant = "primary" | "secondary" | "soft" | "ghost" | "danger";
const variants: Record<Variant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: colors.brand600, fg: colors.white },
  secondary: { bg: colors.white, fg: colors.ink, border: colors.line },
  soft: { bg: colors.brand50, fg: colors.brand700 },
  ghost: { bg: "transparent", fg: colors.muted },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
};
const sizes = { sm: { h: 44, px: 14, f: 14 }, md: { h: 48, px: 18, f: 14 }, lg: { h: 54, px: 24, f: 16 } };

interface ButtonProps {
  children: string;
  onPress: () => void;
  variant?: Variant;
  size?: keyof typeof sizes;
  icon?: LucideIcon;
  iconRight?: LucideIcon;
  badge?: number;
  disabled?: boolean;
  label?: string;
  style?: StyleProp<ViewStyle>;
}

export function Button({ children, onPress, variant = "primary", size = "md", icon: Icon, iconRight: Right, badge, disabled, label, style }: ButtonProps) {
  const v = variants[variant], s = sizes[size];
  return (
    <Tap
      onPress={onPress}
      disabled={disabled}
      aria-label={label ?? (badge ? `${children}, ${badge} ativos` : children)}
      style={[row, center, { gap: 8, minHeight: s.h, paddingHorizontal: s.px, paddingVertical: 8, borderRadius: 999, backgroundColor: v.bg, borderWidth: v.border ? 1 : 0, borderColor: v.border }, variant === "primary" && { boxShadow: shadows.brand }, style]}
    >
      {Icon && <Icon size={17} color={v.fg} />}
      <T size={s.f} weight="semibold" color={v.fg} align="center" style={{ flexShrink: 1 }}>{children}</T>
      {!!badge && (
        <View style={[center, { minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.brand600 }]}>
          <T size={12} weight="bold" color={colors.white}>{badge}</T>
        </View>
      )}
      {Right && <Right size={17} color={v.fg} />}
    </Tap>
  );
}

export function IconButton({ icon: Icon, label, onPress, disabled, plain, color = colors.ink, bg = colors.white, size = 44, style }: { icon: LucideIcon; label: string; onPress: () => void; disabled?: boolean; plain?: boolean; color?: string; bg?: string; size?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <Tap onPress={onPress} disabled={disabled} aria-label={label} hitSlop={4} style={[center, { width: size, height: size, borderRadius: size / 2 }, !plain && { backgroundColor: bg, boxShadow: shadows.card }, style]}>
      <Icon size={20} color={plain && color === colors.ink ? colors.muted : color} />
    </Tap>
  );
}

export function Chip({ label, active, onPress, icon: Icon, iconColor }: { label: string; active: boolean; onPress: () => void; icon?: LucideIcon; iconColor?: string }) {
  return (
    <Tap
      onPress={onPress}
      role="checkbox"
      aria-checked={active}
      aria-label={label}
      style={[row, { gap: 6, minHeight: 42, paddingHorizontal: 15, borderRadius: 999, borderWidth: 1, borderColor: active ? colors.brand600 : colors.line, backgroundColor: active ? colors.brand600 : colors.white }]}
    >
      {Icon && <Icon size={16} color={active ? colors.white : iconColor ?? colors.muted} />}
      <T size={14} weight="semibold" color={active ? colors.white : colors.muted}>{label}</T>
    </Tap>
  );
}

export function LinkText({ children, onPress, chevron = true }: { children: string; onPress: () => void; chevron?: boolean }) {
  return (
    <Tap onPress={onPress} aria-label={children} style={[row, { minHeight: 44, gap: 2, paddingLeft: 8 }]}>
      <T size={14} weight="semibold" color={colors.brand600}>{children}</T>
      {chevron && <ChevronRight size={16} color={colors.brand600} />}
    </Tap>
  );
}

/* ---------- Conteúdo ---------- */

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[card, { padding: 20 }, style]}>{children}</View>;
}

type Tone = "neutral" | "brand" | "success" | "warning" | "danger";
const tones: Record<Tone, [string, string]> = {
  neutral: [colors.canvas, colors.muted],
  brand: [colors.brand50, colors.brand700],
  success: [colors.successSoft, colors.success],
  warning: [colors.warningSoft, colors.warning],
  danger: [colors.dangerSoft, colors.danger],
};

export function Badge({ tone = "neutral", icon: Icon, children }: { tone?: Tone; icon?: LucideIcon; children: string }) {
  const [bg, fg] = tones[tone];
  return (
    <View style={[row, { alignSelf: "flex-start", gap: 4, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: bg }]}>
      {Icon && <Icon size={14} color={fg} />}
      <T size={12} weight="semibold" color={fg}>{children}</T>
    </View>
  );
}

export function Rating({ value, count }: { value: number | null; count?: number }) {
  if (value === null) return <Muted>Sem avaliações</Muted>;
  return (
    <View accessible aria-label={`Nota ${formatRating(value)}${count !== undefined ? `, ${plural(count, "avaliação", "avaliações")}` : ""}`} style={[row, { gap: 4 }]}>
      <Star size={16} color={colors.star} fill={colors.star} />
      <T size={14} weight="bold">{formatRating(value)}</T>
      {count !== undefined && <Muted>({count})</Muted>}
    </View>
  );
}

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <View accessible role="img" aria-label={`${formatRating(value)} de 5 estrelas`} style={[row, { gap: 2 }]}>
      {[1, 2, 3, 4, 5].map((i) => {
        const c = i <= Math.round(value) ? colors.star : colors.line;
        return <Star key={i} size={size} color={c} fill={c} />;
      })}
    </View>
  );
}

export function SectionHeader({ title, onPress, linkLabel = "Ver todos" }: { title: string; onPress?: () => void; linkLabel?: string }) {
  return (
    <View style={[row, { justifyContent: "space-between", gap: 8, marginBottom: 10 }]}>
      <T heading size={18} weight="bold" style={{ flexShrink: 1 }}>{title}</T>
      {onPress && <LinkText onPress={onPress}>{linkLabel}</LinkText>}
    </View>
  );
}

export function EmptyState({ icon: Icon, title, description, action, compact }: { icon: LucideIcon; title: string; description: string; action?: ReactNode; compact?: boolean }) {
  return (
    <View style={[{ alignItems: "center" }, compact ? { paddingHorizontal: 16, paddingVertical: 22 } : [card, { paddingHorizontal: 24, paddingVertical: 40 }]]}>
      <View style={[center, { width: 56, height: 56, borderRadius: 16, backgroundColor: colors.brand50, marginBottom: 16 }]}>
        <Icon size={28} color={colors.brand600} />
      </View>
      <T heading size={16} weight="bold" align="center">{title}</T>
      <Muted align="center" style={{ marginTop: 6, lineHeight: 22 }}>{description}</Muted>
      {action && <View style={[wrap, { justifyContent: "center", gap: 8, marginTop: 20 }]}>{action}</View>}
    </View>
  );
}

export function Loading() {
  return (
    <View style={[center, { flex: 1, padding: 40, backgroundColor: colors.canvas }]} aria-label="Carregando">
      <ActivityIndicator color={colors.brand600} size="large" />
    </View>
  );
}

/** Imagem que preenche o contêiner pai. */
export function Photo({ src, alt = "", contain, top }: { src: string; alt?: string; contain?: boolean; top?: boolean }) {
  return (
    <Image
      source={demoImages[src] ?? { uri: src }}
      style={StyleSheet.absoluteFill}
      contentFit={contain ? "contain" : "cover"}
      contentPosition={top ? { top: "20%", left: "50%" } : "center"}
      transition={120}
      accessible={!!alt}
      accessibilityLabel={alt || undefined}
    />
  );
}

export function Avatar({ name, src, size = 44 }: { name: string; src?: string | null; size?: number }) {
  const initials = name.split(" ").slice(0, 2).map((p) => p[0]).join("").toUpperCase();
  return (
    <View aria-hidden style={[center, { width: size, height: size, borderRadius: size / 2, overflow: "hidden", backgroundColor: colors.brand100 }]}>
      {src ? <Photo src={src} top /> : <T size={14} weight="bold" color={colors.brand700}>{initials}</T>}
    </View>
  );
}

export function KeyValue({ label, value, strong, color }: { label: string; value: string; strong?: boolean; color?: string }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 16 }}>
      <T size={14} color={strong ? colors.ink : colors.muted} weight={strong ? "semibold" : "regular"}>{label}</T>
      <T size={14} weight={strong ? "extrabold" : "semibold"} color={color} align="right" style={{ flexShrink: 1 }}>{value}</T>
    </View>
  );
}
