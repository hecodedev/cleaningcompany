import type { Category, Neighborhood } from "@/domain/types";

export const categories: Category[] = [
  { id: "pedreiros", name: "Pedreiros", shortName: "Pedreiro", icon: "pedreiro", color: "#C2410C", popular: true, keywords: ["obra", "reforma", "muro", "reboco", "piso", "porcelanato", "alvenaria", "contrapiso"] },
  { id: "eletricistas", name: "Eletricistas", shortName: "Eletricista", icon: "eletricista", color: "#A16207", popular: true, keywords: ["elétrica", "tomada", "chuveiro", "disjuntor", "fiação", "iluminação", "luz"] },
  { id: "encanadores", name: "Encanadores", shortName: "Encanador", icon: "encanador", color: "#0369A1", popular: true, keywords: ["hidráulica", "vazamento", "torneira", "cano", "desentupir", "caixa d'água", "bombeiro"] },
  { id: "pintores", name: "Pintores", shortName: "Pintor", icon: "pintor", color: "#7C3AED", popular: true, keywords: ["pintura", "tinta", "parede", "textura", "massa corrida"] },
  { id: "jardineiros", name: "Jardineiros", shortName: "Jardineiro", icon: "jardineiro", color: "#15803D", popular: true, keywords: ["jardim", "jardinagem", "grama", "poda", "paisagismo", "plantas"] },
  { id: "montadores", name: "Montadores de móveis", shortName: "Montador", icon: "montador", color: "#9A3412", popular: true, keywords: ["montagem", "móveis", "guarda-roupa", "armário", "desmontagem"] },
  { id: "vidraceiros", name: "Vidraceiros", shortName: "Vidraceiro", icon: "vidraceiro", color: "#0F766E", popular: true, keywords: ["vidro", "box", "espelho", "sacada", "janela", "temperado"] },
  { id: "gesseiros", name: "Gesseiros", shortName: "Gesseiro", icon: "gesseiro", color: "#475569", popular: true, keywords: ["gesso", "forro", "sanca", "drywall", "teto", "moldura"] },
  { id: "serralheiros", name: "Serralheiros", shortName: "Serralheiro", icon: "serralheiro", color: "#BE123C", popular: false, keywords: ["serralheria", "portão", "grade", "solda", "corrimão", "ferro"] },
  { id: "outros", name: "Outros serviços", shortName: "Outros", icon: "outros", color: "#4338CA", popular: false, keywords: ["reparos", "marido de aluguel", "faz tudo", "instalação", "cortina", "suporte de tv"] },
];

const n = (id: string, name: string, region: string, lat: number, lng: number): Neighborhood => ({
  id, name, region, center: { lat, lng },
});

export const neighborhoods: Neighborhood[] = [
  n("setor-central", "Setor Central", "Região Central", -16.6799, -49.255),
  n("setor-aeroporto", "Setor Aeroporto", "Região Central", -16.668, -49.269),
  n("setor-oeste", "Setor Oeste", "Região Central", -16.684, -49.27),
  n("setor-sul", "Setor Sul", "Região Sul", -16.693, -49.256),
  n("setor-marista", "Setor Marista", "Região Sul", -16.699, -49.265),
  n("setor-bueno", "Setor Bueno", "Região Sul", -16.706, -49.274),
  n("jardim-america", "Jardim América", "Região Sul", -16.704, -49.292),
  n("setor-pedro-ludovico", "Setor Pedro Ludovico", "Região Sul", -16.71, -49.252),
  n("jardim-goias", "Jardim Goiás", "Região Sul", -16.704, -49.238),
  n("alto-da-gloria", "Alto da Glória", "Região Sul", -16.718, -49.236),
  n("parque-amazonia", "Parque Amazônia", "Região Sul", -16.733, -49.278),
  n("setor-campinas", "Setor Campinas", "Região Campinas", -16.668, -49.29),
  n("setor-coimbra", "Setor Coimbra", "Região Campinas", -16.684, -49.287),
  n("setor-universitario", "Setor Leste Universitário", "Região Leste", -16.676, -49.24),
  n("vila-nova", "Vila Nova", "Região Leste", -16.662, -49.244),
  n("jardim-novo-mundo", "Jardim Novo Mundo", "Região Leste", -16.672, -49.215),
  n("setor-santa-genoveva", "Setor Santa Genoveva", "Região Norte", -16.642, -49.228),
  n("setor-urias-magalhaes", "Setor Urias Magalhães", "Região Norte", -16.645, -49.272),
  n("setor-sudoeste", "Setor Sudoeste", "Região Sudoeste", -16.695, -49.305),
  n("jardim-atlantico", "Jardim Atlântico", "Região Sudoeste", -16.735, -49.305),
  n("faicalville", "Residencial Faiçalville", "Região Sudoeste", -16.735, -49.335),
  n("cidade-jardim", "Cidade Jardim", "Região Oeste", -16.685, -49.315),
  n("jardim-guanabara", "Jardim Guanabara", "Região Norte", -16.625, -49.215),
  n("setor-jao", "Setor Jaó", "Região Norte", -16.652, -49.222),
];

/** Bairro de referência do usuário de demonstração. */
export const defaultNeighborhoodId = "setor-oeste";
