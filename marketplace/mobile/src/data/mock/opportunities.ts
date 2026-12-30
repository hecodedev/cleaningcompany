import { addDays } from "@/domain/format";
import { approximate } from "@/domain/geo";
import type { IsoDate, Opportunity, PrivateOpportunityData, ProfessionalProfile, Proposal } from "@/domain/types";
import { neighborhoods } from "./catalog";
import { img } from "./professionals";

/** Oportunidades fictícias. As datas são relativas ao dia atual. */

type Seed = {
  id: string;
  cat: string;
  title: string;
  description: string;
  area: string;
  photos: string[];
  start: number;
  duration: string;
  budget?: [number, number];
  people?: number;
  client: string;
  posted: number;
  proposals: number;
  mine?: boolean;
};

const seeds: Seed[] = [
  { id: "pintura-apartamento", cat: "pintores", title: "Pintura completa de apartamento de 2 quartos", area: "setor-bueno", photos: ["rolo", "quarto"], start: 5, duration: "Até 1 semana", budget: [1800, 2600], client: "Você", posted: 2, proposals: 3, mine: true,
    description: "Apartamento de 68 m² vazio, com dois quartos, sala, cozinha e banheiro. Preciso pintar paredes e tetos na cor branco gelo, corrigir alguns furos e uma pequena trinca na sala. A tinta e a massa ficam por minha conta." },
  { id: "troca-quadro-energia", cat: "eletricistas", title: "Troca do quadro de energia e disjuntores", area: "setor-marista", photos: ["quadro", "fiacao"], start: 2, duration: "1 dia", budget: [600, 900], client: "Renata M.", posted: 0, proposals: 4,
    description: "O quadro de distribuição da casa é antigo e os disjuntores desarmam com frequência. Quero substituir o quadro, instalar DR e separar os circuitos do chuveiro e do ar-condicionado." },
  { id: "vazamento-cozinha", cat: "encanadores", title: "Conserto de vazamento embaixo da pia", area: "setor-central", photos: ["sifao"], start: 1, duration: "Algumas horas", budget: [120, 250], client: "Carlos E.", posted: 0, proposals: 2,
    description: "Está pingando água embaixo da pia da cozinha sempre que abro a torneira. O armário já está úmido. Preciso de alguém que avalie e troque o sifão ou a conexão, se necessário." },
  { id: "manutencao-jardim", cat: "jardineiros", title: "Corte de grama e poda do jardim", area: "jardim-goias", photos: ["gramado", "poda"], start: 4, duration: "1 dia", budget: [200, 350], client: "Lúcia F.", posted: 1, proposals: 3,
    description: "Jardim de aproximadamente 120 m² com grama alta e cerca viva precisando de poda. Gostaria que o profissional levasse as ferramentas e recolhesse os resíduos." },
  { id: "muro-divisa", cat: "pedreiros", title: "Construção de muro de divisa com 15 metros", area: "parque-amazonia", photos: ["alvenaria", "concreto"], start: 10, duration: "2 a 4 semanas", budget: [5500, 8000], people: 2, client: "Geraldo P.", posted: 1, proposals: 5,
    description: "Preciso levantar um muro de 15 metros de comprimento por 2,5 de altura, com fundação, pilares e reboco dos dois lados. O material já está comprado e o terreno é plano." },
  { id: "montagem-guarda-roupa", cat: "montadores", title: "Montagem de guarda-roupa de 6 portas", area: "setor-oeste", photos: ["guarda-roupa"], start: 3, duration: "Algumas horas", budget: [180, 300], client: "Amanda S.", posted: 1, proposals: 6,
    description: "Guarda-roupa novo, ainda nas caixas, com seis portas e quatro gavetas. O prédio tem elevador e as caixas já estão no quarto." },
  { id: "box-banheiro", cat: "vidraceiros", title: "Instalação de box de vidro no banheiro", area: "setor-aeroporto", photos: ["box-vidro"], start: 8, duration: "1 dia", client: "Felipe A.", posted: 2, proposals: 1,
    description: "Quero instalar um box de vidro temperado incolor em um vão de 1,20 m. Gostaria de receber orçamento com material e instalação incluídos." },
  { id: "sanca-sala", cat: "gesseiros", title: "Sanca de gesso com iluminação na sala", area: "jardim-novo-mundo", photos: ["sanca"], start: 12, duration: "Até 1 semana", budget: [1500, 2400], client: "Priscila N.", posted: 3, proposals: 2,
    description: "Sala de estar de 20 m². Procuro gesseiro para fazer sanca aberta em todo o perímetro, preparada para receber fita de LED." },
  { id: "conserto-portao", cat: "serralheiros", title: "Conserto e reforço de portão de garagem", area: "setor-campinas", photos: ["portao", "solda"], start: 6, duration: "2 a 3 dias", budget: [500, 900], client: "Márcio R.", posted: 3, proposals: 1,
    description: "O portão basculante da garagem está com a parte de baixo enferrujada e uma solda rompida. Preciso trocar a chapa inferior e reforçar a estrutura." },
  { id: "porcelanato-sala", cat: "pedreiros", title: "Assentamento de porcelanato em 40 m²", area: "jardim-america", photos: ["porcelanato"], start: 14, duration: "Até 1 semana", budget: [2400, 3200], people: 2, client: "Daniela C.", posted: 4, proposals: 4,
    description: "Assentamento de porcelanato 80x80 na sala e no corredor, incluindo rodapé. O contrapiso já está nivelado e o material está no local." },
  { id: "iluminacao-led", cat: "eletricistas", title: "Instalação de spots e fitas de LED", area: "alto-da-gloria", photos: ["sala-led", "cozinha-led"], start: 9, duration: "2 a 3 dias", budget: [700, 1100], client: "Otávio B.", posted: 4, proposals: 3,
    description: "Instalar 16 spots embutidos no forro de gesso e 8 metros de fita de LED na sanca e sob os armários da cozinha. Já comprei as luminárias." },
  { id: "paisagismo-quintal", cat: "jardineiros", title: "Projeto e plantio de jardim no quintal", area: "jardim-atlantico", photos: ["jardim", "canteiro"], start: 20, duration: "2 a 4 semanas", budget: [3000, 4500], people: 2, client: "Sílvia T.", posted: 5, proposals: 2,
    description: "Quintal de 60 m² hoje só com terra. Quero grama, canteiros com plantas de baixa manutenção e um caminho de pedras até a área gourmet." },
  { id: "suporte-tv-cortinas", cat: "outros", title: "Instalar suporte de TV e varões de cortina", area: "setor-universitario", photos: ["painel-tv"], start: 2, duration: "Algumas horas", budget: [150, 250], client: "Igor L.", posted: 5, proposals: 5,
    description: "Fixar um suporte articulado para TV de 55 polegadas e instalar três varões de cortina. As paredes são de alvenaria." },
  { id: "hidraulica-banheiro", cat: "encanadores", title: "Revisão hidráulica de dois banheiros", area: "setor-sudoeste", photos: ["banheiro", "vazamento"], start: 18, duration: "2 a 3 dias", client: "Kátia V.", posted: 6, proposals: 0,
    description: "Casa antiga com pouca pressão nos chuveiros e registros pingando. Preciso de uma avaliação completa e orçamento para os reparos nos dois banheiros." },
  { id: "envidracamento-sacada", cat: "vidraceiros", title: "Envidraçamento de sacada de 5 metros", area: "setor-pedro-ludovico", photos: ["sacada"], start: 35, duration: "2 a 4 semanas", budget: [6000, 9000], people: 2, client: "Rodrigo H.", posted: 7, proposals: 3,
    description: "Fechamento de sacada com sistema de vidro retrátil, seguindo o padrão aprovado pelo condomínio. Vão de 5 metros por 1,6 de altura." },
  { id: "textura-fachada", cat: "pintores", title: "Textura e pintura do muro da frente", area: "vila-nova", photos: ["pintura-parede"], start: 25, duration: "2 a 3 dias", budget: [800, 1300], client: "Elaine D.", posted: 8, proposals: 1,
    description: "Muro de 12 metros com pintura descascando. É preciso raspar, tratar a umidade na base, aplicar textura e pintar." },
  { id: "forro-drywall", cat: "gesseiros", title: "Reparo em forro de gesso após infiltração", area: "setor-santa-genoveva", photos: [], start: 40, duration: "1 dia", client: "Murilo G.", posted: 9, proposals: 0,
    description: "Uma parte do forro do corredor, cerca de 2 m², cedeu depois de uma infiltração que já foi resolvida. Preciso refazer o trecho e dar acabamento." },
  { id: "cozinha-modulada", cat: "montadores", title: "Montagem de cozinha modulada", area: "faicalville", photos: ["cozinha"], start: 11, duration: "1 dia", budget: [400, 650], client: "Tatiane O.", posted: 10, proposals: 2,
    description: "Cozinha modulada com cinco peças: dois balcões, dois armários aéreos e uma torre quente. Preciso que seja montada e fixada na parede." },
];

export function buildOpportunities(today: IsoDate): Opportunity[] {
  return seeds.map((s, i) => {
    const area = neighborhoods.find((n) => n.id === s.area)!;
    // Pequeno deslocamento determinístico para espalhar os marcadores.
    const offset = ((i % 5) - 2) * 0.0022;
    return {
      id: s.id,
      categoryId: s.cat,
      title: s.title,
      description: s.description,
      photos: s.photos.map((p, k) => ({ url: img(p), alt: `${s.title} – foto ${k + 1}` })),
      location: {
        neighborhoodId: area.id,
        neighborhood: area.name,
        region: area.region,
        approx: approximate({ lat: area.center.lat + offset, lng: area.center.lng - offset }),
      },
      startDate: addDays(today, s.start),
      duration: s.duration,
      budget: s.budget ? { type: "faixa", min: s.budget[0] * 100, max: s.budget[1] * 100 } : { type: "orcamento" },
      professionalsNeeded: s.people ?? 1,
      clientName: s.client,
      publishedAt: addDays(today, -s.posted),
      proposalCount: s.proposals,
      status: "aberta",
      isMine: s.mine ?? false,
    };
  });
}

/** Endereços fictícios guardados fora do objeto público. */
export const privateData: PrivateOpportunityData[] = [
  { opportunityId: "pintura-apartamento", fullAddress: "Rua Exemplo, 100, apto 101 (endereço fictício)" },
];

export function buildProposals(today: IsoDate, pros: ProfessionalProfile[]): Proposal[] {
  const make = (proId: string, reais: number, duration: string, start: number, description: string, message: string): Proposal => {
    const p = pros.find((x) => x.id === proId)!;
    return {
      id: `prop-${proId}`,
      opportunityId: "pintura-apartamento",
      professional: { id: p.id, name: p.name, photo: p.photo, rating: p.rating, reviewCount: p.reviewCount, completedJobs: p.completedJobs, verified: p.verification === "verificado" },
      price: reais * 100, duration, availableDate: addDays(today, start), description, message,
      status: "enviada", isMine: false,
    };
  };
  return [
    make("mariana-costa", 2400, "Até 1 semana", 5, "Lixamento, correção de furos e da trinca, duas demãos em paredes e tetos, proteção do piso e limpeza final.", "Posso visitar o apartamento antes para confirmar as medidas."),
    make("osvaldo-lima", 1900, "Até 1 semana", 7, "Correção de furos e duas demãos de tinta acrílica em todos os cômodos.", "Tenho bastante experiência com apartamentos desse tamanho."),
    make("edson-pereira", 2200, "2 a 3 dias", 6, "Tratamento da trinca com tela, emassamento pontual e pintura completa com ajudante.", ""),
  ];
}
