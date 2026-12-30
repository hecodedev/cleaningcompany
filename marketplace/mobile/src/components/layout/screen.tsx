import { useIsFocused } from "expo-router";
import { useState, type ReactNode } from "react";
import { ScrollView, useWindowDimensions, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Rect } from "react-native-svg";
import { brand } from "@/config/brand";
import { goBack, type TabPath } from "@/lib/navigation";
import { colors, GUTTER, row } from "@/theme";
import { ChevronLeft, FlaskConical } from "../ui/icons";
import { KeyboardAvoider } from "../ui/keyboard";
import { IconButton, Muted, T } from "../ui/primitives";
import { TabInset } from "./tab-inset";

/** Faixa fixa que identifica a demonstração e cobre a área da barra de status. */
export function DemoBanner() {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[row, { justifyContent: "center", gap: 6, backgroundColor: colors.brand900, paddingTop: top + 5, paddingBottom: 5, paddingHorizontal: 16 }]}>
      <FlaskConical size={13} color={colors.white} />
      <T size={12} weight="medium" color={colors.white} align="center" style={{ flexShrink: 1 }}>
        <T size={12} weight="bold" color={colors.white}>Demonstração:</T> todos os dados são fictícios.
      </T>
    </View>
  );
}

/** Moldura de uma tela de aba. As abas nativas montam tudo de uma vez, então o conteúdo espera o primeiro acesso. */
export function TabScreen({ children }: { children: ReactNode }) {
  const focused = useIsFocused();
  const [seen, setSeen] = useState(focused);
  if (focused && !seen) setSeen(true);
  return (
    <View collapsable={false} style={{ flex: 1, backgroundColor: colors.canvas }}>
      <DemoBanner />
      <TabInset>
        <KeyboardAvoider style={{ flex: 1 }}>{seen || focused ? children : null}</KeyboardAvoider>
      </TabInset>
    </View>
  );
}

export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Rect width={40} height={40} rx={12} fill={colors.brand600} />
      <Path d="M20 8c-5.5 0-10 4.3-10 9.8C10 25 20 33 20 33s10-8 10-15.2C30 12.3 25.5 8 20 8Z" fill="white" />
      <Path d="m15.5 18 3.2 3.2 5.8-6" fill="none" stroke={colors.brand600} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function Logo() {
  return (
    <View style={[row, { gap: 8, flexShrink: 1 }]}>
      <LogoMark size={32} />
      <T size={14} weight="extrabold" numberOfLines={1} style={{ flexShrink: 1 }}>{brand.name}</T>
    </View>
  );
}

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  const { width } = useWindowDimensions();
  const narrow = !!action && width < 385;
  return (
    <View style={[row, { justifyContent: "space-between", gap: narrow ? 8 : 12 }]}>
      <View style={{ flex: 1 }}>
        <T heading size={narrow ? 20 : 24} weight="extrabold" numberOfLines={action ? 1 : undefined} adjustsFontSizeToFit={!!action}>{title}</T>
        {description && <Muted style={{ marginTop: 4 }}>{description}</Muted>}
      </View>
      {action}
    </View>
  );
}

export function BackButton({ fallback }: { fallback?: TabPath }) {
  return <IconButton icon={ChevronLeft} label="Voltar" onPress={() => goBack(fallback)} />;
}

/** Tela empilhada sobre as abas, com botão voltar. */
export function DetailScreen({ title, fallback, children, bare }: { title?: string; fallback?: TabPath; children: ReactNode; bare?: boolean }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <DemoBanner />
      {!bare && (
        <View style={[row, { gap: 12, paddingHorizontal: GUTTER, paddingVertical: 10 }]}>
          <BackButton fallback={fallback} />
          {title && <T size={14} weight="semibold" color={colors.muted} style={{ flexShrink: 1 }}>{title}</T>}
        </View>
      )}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={bare ? { paddingBottom: bottom + 32 } : { paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: bottom + 32, gap: 20 }}>
        {children}
      </ScrollView>
    </View>
  );
}

export const screenPadding: ViewStyle = { paddingHorizontal: GUTTER, paddingTop: 20, paddingBottom: 32 };
