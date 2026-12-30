import { TabList, Tabs, TabSlot, TabTrigger, type TabTriggerSlotProps } from "expo-router/ui";
import type { ComponentProps } from "react";
import { Pressable, View } from "react-native";
import { center, colors } from "@/theme";
import { House, Map, Plus, Users, type LucideIcon } from "../ui/icons";
import { T } from "../ui/primitives";
import { tabs } from "./tabs";

const icons: Record<(typeof tabs)[number]["name"], LucideIcon> = { index: House, oportunidades: Map, profissionais: Users, publicar: Plus };

type Props = Omit<TabTriggerSlotProps, "ref"> & Pick<ComponentProps<typeof Pressable>, "ref"> & { icon: LucideIcon; label: string };

function TabButton({ isFocused, icon: Icon, label, children: _children, ...props }: Props) {
  const color = isFocused ? colors.brand700 : colors.muted;
  return (
    <Pressable {...props} role="tab" aria-selected={!!isFocused} aria-label={label} style={[center, { flex: 1, gap: 4, paddingVertical: 10 }]}>
      <View style={[center, { width: 60, height: 32, borderRadius: 16, backgroundColor: isFocused ? colors.brand100 : "transparent" }]}>
        <Icon size={21} color={color} strokeWidth={isFocused ? 2.4 : 2} />
      </View>
      <T size={11} weight={isFocused ? "bold" : "semibold"} color={color} numberOfLines={1}>{label}</T>
    </Pressable>
  );
}

/** Versão web da barra inferior, usada só para pré-visualizar o app no navegador. */
export default function AppTabs() {
  return (
    <Tabs style={{ flex: 1 }}>
      <TabSlot style={{ flex: 1 }} />
      <TabList role="tablist" style={{ flexDirection: "row", backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.line }}>
        {tabs.map((t) => (
          <TabTrigger key={t.name} name={t.name} href={t.href} asChild>
            <TabButton icon={icons[t.name]} label={t.label} />
          </TabTrigger>
        ))}
      </TabList>
    </Tabs>
  );
}
