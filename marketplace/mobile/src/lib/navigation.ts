import { router } from "expo-router";

export type TabPath = "/" | "/oportunidades" | "/profissionais" | "/publicar";

export const openOpportunity = (id: string) => router.push({ pathname: "/oportunidades/[id]", params: { id } });
export const openProfessional = (id: string) => router.push({ pathname: "/profissionais/[id]", params: { id } });

/** Vai para uma aba, fechando as telas de detalhe abertas por cima. */
export function openTab(path: TabPath) {
  if (router.canDismiss()) router.dismissTo(path);
  else router.navigate(path);
}

export function goBack(fallback: TabPath = "/") {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
