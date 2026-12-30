import { NativeTabs } from "expo-router/native-tabs";
import { Platform } from "react-native";
import { colors } from "@/theme";
import { tabs } from "./tabs";

/** Barra inferior nativa: Material no Android e UITabBar no iOS. */
export default function AppTabs() {
  return (
    <NativeTabs
      backBehavior="history"
      backgroundColor={colors.white}
      tintColor={colors.brand600}
      indicatorColor={colors.brand100}
      rippleColor={colors.brand100}
      iconColor={{ default: colors.muted, selected: colors.brand700 }}
      labelStyle={{ default: { color: colors.muted, fontSize: 11 }, selected: { color: colors.brand700, fontSize: 11 } }}
      labelVisibilityMode="labeled"
      disableTransparentOnScrollEdge
    >
      {tabs.map((t) => (
        <NativeTabs.Trigger key={t.name} name={t.name} contentStyle={{ backgroundColor: colors.canvas }} disableAutomaticContentInsets={Platform.OS === "ios"}>
          <NativeTabs.Trigger.Label>{t.label}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon md={t.md} sf={{ default: t.sf, selected: t.sfOn }} />
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
