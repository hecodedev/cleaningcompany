import type { ReactNode } from "react";
import { SafeAreaView } from "react-native-screens/experimental";

/** No iOS a barra de abas flutua sobre o conteúdo. */
export function TabInset({ children }: { children: ReactNode }) {
  return <SafeAreaView edges={{ bottom: true }} style={{ flex: 1 }}>{children}</SafeAreaView>;
}
