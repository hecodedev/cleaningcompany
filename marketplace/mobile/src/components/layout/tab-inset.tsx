import type { ReactNode } from "react";
import { View } from "react-native";

/** No Android as abas nativas já reservam o espaço da barra inferior. */
export function TabInset({ children }: { children: ReactNode }) {
  return <View collapsable={false} style={{ flex: 1 }}>{children}</View>;
}
