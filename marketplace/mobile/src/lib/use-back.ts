import { useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { BackHandler, Platform } from "react-native";

/** Intercepta o botão voltar do Android enquanto `active` e a tela estiver em foco. */
export function useBackHandler(active: boolean, handler: () => void) {
  useFocusEffect(
    useCallback(() => {
      if (!active || Platform.OS !== "android") return;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        handler();
        return true;
      });
      return () => sub.remove();
    }, [active, handler]),
  );
}
