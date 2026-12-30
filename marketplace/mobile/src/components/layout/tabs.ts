import type { TabPath } from "@/lib/navigation";

export const tabs = [
  { name: "index", href: "/", label: "Início", md: "home", sf: "house", sfOn: "house.fill" },
  { name: "oportunidades", href: "/oportunidades", label: "Oportunidades", md: "map", sf: "map", sfOn: "map.fill" },
  { name: "profissionais", href: "/profissionais", label: "Profissionais", md: "group", sf: "person.2", sfOn: "person.2.fill" },
  { name: "publicar", href: "/publicar", label: "Publicar", md: "add_circle", sf: "plus.circle", sfOn: "plus.circle.fill" },
] as const satisfies readonly { name: string; href: TabPath; label: string; md: string; sf: string; sfOn: string }[];
