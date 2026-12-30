import { addDays } from "@/domain/format";
import type {
  AvailabilityStatus,
  BillingModel,
  IsoDate,
  ProfessionalProfile,
  Review,
  VerificationStatus,
} from "@/domain/types";

/** Perfis fictícios usados apenas na demonstração. */

type Seed = {
  id: string;
  name: string;
  headline: string;
  photo: string;
  cats: string[];
  areas: string[];
  years: number;
  jobs: number;
  bio: string;
  prices: [string, number, BillingModel][];
  portfolio: [string, string][];
  reviews: [string, Review["rating"], string, string][];
  availability?: AvailabilityStatus;
  verification?: VerificationStatus;
  featured?: boolean;
  days?: string[];
  hours?: string;
};

const WEEK = ["Seg", "Ter", "Qua", "Qui", "Sex"];
const SOUTH = ["setor-bueno", "setor-marista", "setor-oeste", "jardim-america", "setor-sul"];
const CENTER = ["setor-central", "setor-aeroporto", "setor-oeste", "setor-campinas", "setor-coimbra"];
const EAST = ["jardim-goias", "alto-da-gloria", "setor-universitario", "vila-nova", "setor-pedro-ludovico"];
const NORTH = ["setor-jao", "setor-santa-genoveva", "jardim-guanabara", "setor-urias-magalhaes", "vila-nova"];
const WEST = ["setor-sudoeste", "cidade-jardim", "jardim-atlantico", "faicalville", "parque-amazonia", "jardim-america"];

const seeds: Seed[] = [
  {
    id: "rafael-mendes", name: "Rafael Mendes", headline: "Eletricista residencial", photo: "pro-eletricista",
    cats: ["eletricistas"], areas: [...SOUTH, "setor-central"], years: 12, jobs: 186, featured: true,
    bio: "Trabalho com instalações elétricas em casas e apartamentos de Goiânia. Faço troca de quadro de distribuição, revisão de fiação, instalação de chuveiros, ar-condicionado e iluminação em LED. Tenho curso NR-10 e entrego o serviço testado e identificado.",
    prices: [["Visita técnica", 80, "servico"], ["Troca de chuveiro", 120, "servico"], ["Hora técnica", 90, "hora"], ["Diária de instalação", 380, "diaria"]],
    portfolio: [["quadro", "Quadro de distribuição reorganizado"], ["sala-led", "Iluminação em LED na sala"], ["cozinha-led", "Fitas de LED na cozinha"], ["teste-eletrico", "Teste de circuitos"], ["sala-spots", "Spots embutidos no teto"], ["fiacao", "Passagem de fiação nova"]],
    reviews: [
      ["Camila R.", 5, "Troca do quadro de disjuntores", "Chegou no horário, explicou cada etapa e deixou todos os circuitos identificados. Recomendo."],
      ["Marcos T.", 5, "Instalação de iluminação em LED", "Serviço caprichado e limpo. O valor final foi exatamente o combinado na proposta."],
      ["Juliana P.", 4, "Instalação de ponto para ar-condicionado", "Resolveu rápido. Só atrasou um pouco na primeira visita, mas avisou antes."],
      ["Eduardo S.", 5, "Revisão elétrica do apartamento", "Encontrou um curto que outros dois eletricistas não tinham achado."],
    ],
    days: [...WEEK, "Sáb"], hours: "8h às 18h",
  },
  {
    id: "luciana-ferreira", name: "Luciana Ferreira", headline: "Jardineira e paisagista", photo: "pro-jardineira",
    cats: ["jardineiros"], areas: [...SOUTH, "jardim-goias", "alto-da-gloria"], years: 9, jobs: 124, featured: true,
    bio: "Cuido de jardins residenciais, varandas e áreas comuns. Faço poda, plantio de grama, adubação e projetos simples de paisagismo com espécies que se adaptam bem ao clima de Goiânia.",
    prices: [["Manutenção de jardim", 220, "diaria"], ["Poda de arbustos", 150, "servico"], ["Montagem de canteiro", 450, "servico"]],
    portfolio: [["jardim", "Jardim residencial revitalizado"], ["canteiro", "Canteiro florido com caminho de pedras"], ["gramado", "Gramado recém-implantado"], ["poda", "Poda de cerca viva"]],
    reviews: [
      ["Patrícia L.", 5, "Revitalização do jardim", "Meu quintal ficou outro. Ela sugeriu plantas que aguentam bem o período de seca."],
      ["Roberto A.", 5, "Manutenção mensal do jardim", "Pontual e muito cuidadosa. Sempre deixa tudo varrido."],
      ["Helena C.", 5, "Poda de cerca viva", "Trabalho impecável. Já contratei de novo."],
    ],
    hours: "7h às 16h",
  },
  {
    id: "antonio-batista", name: "Antônio Batista", headline: "Pedreiro e mestre de obras", photo: "pro-pedreiro",
    cats: ["pedreiros"], areas: [...CENTER, ...WEST.slice(0, 3)], years: 28, jobs: 240, featured: true,
    bio: "São quase três décadas em obras residenciais. Construo muros, faço reboco, contrapiso, assentamento de porcelanato e reformas completas de banheiro e cozinha. Trabalho com ajudante quando a obra pede.",
    prices: [["Diária de pedreiro", 280, "diaria"], ["Diária com ajudante", 430, "diaria"], ["Assentamento de piso (até 10 m²)", 700, "servico"]],
    portfolio: [["alvenaria", "Levantamento de parede em alvenaria"], ["porcelanato", "Assentamento de porcelanato"], ["calcamento", "Calçada em piso intertravado"], ["escada-pedra", "Escada externa em pedra"], ["concreto", "Concretagem de laje"]],
    reviews: [
      ["Sérgio M.", 5, "Construção de muro", "Muro alinhado e entregue dois dias antes do prazo."],
      ["Fernanda G.", 5, "Reforma de banheiro", "Acabamento muito bom. Explicou tudo o que precisava comprar."],
      ["Luiz H.", 4, "Troca de piso da garagem", "Bom serviço. A obra durou um dia a mais por causa da chuva."],
    ],
    days: [...WEEK, "Sáb"], hours: "7h às 17h",
  },
  {
    id: "diego-nogueira", name: "Diego Nogueira", headline: "Encanador hidráulico", photo: "pro-encanador",
    cats: ["encanadores", "outros"], areas: [...EAST, "setor-sul", "setor-central"], years: 10, jobs: 158, featured: true,
    bio: "Atendo vazamentos, entupimentos, troca de registros, instalação de louças e metais e limpeza de caixa d'água. Uso equipamento para localizar vazamentos sem quebrar a parede inteira.",
    prices: [["Desentupimento de pia", 130, "servico"], ["Troca de torneira", 90, "servico"], ["Caça-vazamento", 250, "servico"], ["Hora técnica", 85, "hora"]],
    portfolio: [["sifao", "Reparo de sifão"], ["pia", "Instalação de torneira gourmet"], ["banheiro", "Hidráulica completa de banheiro"], ["vaso", "Instalação de vaso sanitário"]],
    reviews: [
      ["Beatriz F.", 5, "Conserto de vazamento", "Veio no mesmo dia e resolveu sem quebrar nada."],
      ["André V.", 4, "Troca de registros", "Serviço bem feito e preço justo."],
      ["Cláudia N.", 5, "Instalação de louças do banheiro", "Muito profissional. Deixou o banheiro limpo."],
    ],
    days: [...WEEK, "Sáb"], hours: "7h às 19h",
  },
  {
    id: "mariana-costa", name: "Mariana Costa", headline: "Pintora residencial", photo: "pro-pintora",
    cats: ["pintores"], areas: [...SOUTH, "setor-sudoeste"], years: 7, jobs: 92, featured: true,
    bio: "Pintura interna e externa com preparação cuidadosa da superfície. Protejo móveis e piso, corrijo trincas, aplico massa corrida e ajudo na escolha das cores.",
    prices: [["Diária de pintura", 260, "diaria"], ["Pintura de um quarto", 650, "servico"], ["Parede de destaque", 280, "servico"]],
    portfolio: [["sala-verde", "Sala com parede verde"], ["parede-verde", "Parede de destaque"], ["rolo", "Aplicação de segunda demão"], ["quarto", "Pintura de quarto"], ["tinta", "Preparação de materiais"]],
    reviews: [
      ["Larissa D.", 5, "Pintura da sala", "Acabamento perfeito nos cantos. Protegeu todos os móveis."],
      ["Gustavo E.", 5, "Pintura de dois quartos", "Organizada e rápida. Superou minhas expectativas."],
      ["Renata B.", 4, "Pintura de fachada", "Ficou ótimo. Só precisei pedir um pequeno retoque, feito no dia seguinte."],
    ],
    availability: "agenda_parcial",
  },
  {
    id: "thiago-almeida", name: "Thiago Almeida", headline: "Vidraceiro", photo: "pro-vidraceiro",
    cats: ["vidraceiros"], areas: [...SOUTH, "jardim-goias"], years: 8, jobs: 77,
    bio: "Instalo box de banheiro, espelhos, portas de vidro temperado e envidraçamento de sacada. Faço a medição no local e acompanho a fabricação.",
    prices: [["Instalação de box", 350, "servico"], ["Instalação de espelho", 150, "servico"], ["Manutenção de porta de vidro", 180, "servico"]],
    portfolio: [["box-vidro", "Box de vidro temperado"], ["sacada", "Envidraçamento de sacada"], ["chuveiro", "Box em banheiro reformado"]],
    reviews: [
      ["Vanessa O.", 5, "Instalação de box", "Mediu certinho e instalou em menos de duas horas."],
      ["Paulo J.", 4, "Troca de roldanas da porta de vidro", "A porta voltou a correr leve."],
    ],
  },
  {
    id: "edson-pereira", name: "Edson Pereira", headline: "Gesseiro", photo: "pro-gesseiro",
    cats: ["gesseiros", "pintores"], areas: [...NORTH, "setor-aeroporto"], years: 15, jobs: 110,
    bio: "Forro de gesso e drywall, sancas, molduras e paredes divisórias. Trabalho com equipe pequena e entrego a superfície pronta para pintura.",
    prices: [["Diária de gesseiro", 270, "diaria"], ["Reparo em forro", 200, "servico"], ["Sanca em um cômodo", 1200, "servico"]],
    portfolio: [["sanca", "Sanca com iluminação embutida"], ["gesso", "Acabamento em parede de gesso"], ["massa", "Aplicação de massa"], ["sala-spots", "Forro rebaixado"]],
    reviews: [
      ["Simone K.", 5, "Sanca na sala", "A sanca ficou linda e no prazo."],
      ["Fábio R.", 4, "Forro de gesso na cozinha", "Bom trabalho, cumpriu o combinado."],
      ["Aline M.", 5, "Parede de drywall", "Dividiu o escritório sem muita sujeira."],
    ],
  },
  {
    id: "valdir-souza", name: "Valdir Souza", headline: "Serralheiro", photo: "pro-serralheiro",
    cats: ["serralheiros"], areas: [...CENTER, ...WEST.slice(0, 2)], years: 20, jobs: 135,
    bio: "Fabrico e conserto portões, grades, corrimãos e coberturas metálicas. Faço solda no local e aplico fundo anticorrosivo em todas as peças.",
    prices: [["Solda e pequenos reparos", 150, "servico"], ["Diária de serralheria", 320, "diaria"], ["Corrimão sob medida", 900, "servico"]],
    portfolio: [["portao", "Portão deslizante"], ["corrimao", "Corrimão de escada"], ["solda", "Solda em estrutura metálica"]],
    reviews: [
      ["Jorge L.", 5, "Conserto de portão", "Portão firme de novo. Preço honesto."],
      ["Mônica S.", 4, "Instalação de grades", "Grades bem feitas. Atrasou alguns dias na entrega."],
      ["Ricardo P.", 5, "Corrimão da escada", "Ficou seguro e bonito."],
    ],
    availability: "indisponivel",
  },
  {
    id: "bruno-carvalho", name: "Bruno Carvalho", headline: "Montador de móveis", photo: "pro-montador",
    cats: ["montadores", "outros"], areas: [...SOUTH, ...EAST.slice(0, 3)], years: 5, jobs: 203, featured: true,
    bio: "Monto e desmonto guarda-roupas, cozinhas, painéis de TV, camas e móveis de escritório. Levo todas as ferramentas e recolho as embalagens.",
    prices: [["Montagem de guarda-roupa", 220, "servico"], ["Montagem de painel de TV", 140, "servico"], ["Hora de montagem", 70, "hora"]],
    portfolio: [["guarda-roupa", "Guarda-roupa de portas de correr"], ["painel-tv", "Painel de TV com rack"], ["cozinha", "Armários de cozinha"], ["furadeira", "Ferramentas de montagem"]],
    reviews: [
      ["Isabela T.", 5, "Montagem de guarda-roupa", "Montou um guarda-roupa de seis portas em uma tarde."],
      ["Caio W.", 5, "Montagem de cozinha", "Tudo nivelado e bem fixado."],
      ["Débora A.", 4, "Desmontagem para mudança", "Rápido e cuidadoso com as peças."],
    ],
    days: [...WEEK, "Sáb", "Dom"], hours: "8h às 19h",
  },
  {
    id: "sandra-oliveira", name: "Sandra Oliveira", headline: "Reparos residenciais", photo: "pro-reparos",
    cats: ["outros", "montadores"], areas: [...WEST, "setor-bueno"], years: 6, jobs: 64,
    bio: "Pequenos reparos do dia a dia: instalação de cortinas, prateleiras, suportes de TV, troca de chuveiro, varal de teto e ajustes em portas.",
    prices: [["Hora de reparos", 75, "hora"], ["Instalação de suporte de TV", 120, "servico"], ["Instalação de varão de cortina", 80, "servico"]],
    portfolio: [["painel-tv", "Instalação de TV na parede"], ["martelo", "Pequenos reparos"], ["parafusadeira", "Fixação de prateleiras"]],
    reviews: [
      ["Tânia R.", 5, "Instalação de cortinas", "Muito atenciosa e caprichosa."],
      ["Hugo C.", 4, "Ajuste de portas", "Resolveu as três portas que estavam raspando."],
    ],
    verification: "em_analise",
  },
  {
    id: "osvaldo-lima", name: "Osvaldo Lima", headline: "Pintor predial e residencial", photo: "pro-pintor",
    cats: ["pintores"], areas: [...NORTH, ...EAST.slice(2)], years: 25, jobs: 170,
    bio: "Pintura de casas, muros e fachadas. Também aplico textura, grafiato e impermeabilização. Orçamento detalhado com a quantidade de material.",
    prices: [["Diária de pintura", 240, "diaria"], ["Textura em muro", 500, "servico"]],
    portfolio: [["pintura-parede", "Pintura de parede interna"], ["tinta", "Seleção de cores"], ["rolo", "Pintura com rolo"]],
    reviews: [
      ["Neide F.", 5, "Pintura da casa", "Profissional experiente, deixou a casa nova."],
      ["Wagner D.", 4, "Textura no muro", "Bom acabamento."],
      ["Célia G.", 3, "Pintura de portão", "O resultado ficou bom, mas demorou mais que o previsto."],
    ],
  },
  {
    id: "wesley-santos", name: "Wesley Santos", headline: "Pedreiro", photo: "pro-pedreiro2",
    cats: ["pedreiros"], areas: [...WEST, "setor-campinas"], years: 6, jobs: 0,
    bio: "Pedreiro com experiência em alvenaria, reboco, contrapiso e pequenas reformas. Acabei de chegar à plataforma e atendo a região sudoeste de Goiânia.",
    prices: [["Diária de pedreiro", 230, "diaria"]],
    portfolio: [], reviews: [], verification: "nao_verificado",
  },
];

export const img = (name: string) => `/demo/${name}.webp`;

export function buildProfessionals(today: IsoDate): ProfessionalProfile[] {
  return seeds.map((s) => {
    const prices = s.prices.map(([label, reais, model]) => ({ label, amount: reais * 100, model }));
    const reviews: Review[] = s.reviews.map(([authorName, rating, jobTitle, comment], i) => ({
      id: `${s.id}-r${i + 1}`,
      hiringId: `${s.id}-h${i + 1}`,
      authorName, rating, jobTitle, comment,
      date: addDays(today, -(6 + i * 17)),
    }));
    const status = s.availability ?? "disponivel";
    return {
      id: s.id,
      name: s.name,
      headline: s.headline,
      photo: img(s.photo),
      categoryIds: s.cats,
      neighborhoodIds: s.areas,
      experienceYears: s.years,
      completedJobs: s.jobs,
      rating: reviews.length ? reviews.reduce((t, r) => t + r.rating, 0) / reviews.length : null,
      reviewCount: reviews.length,
      referencePrice: prices[0],
      availability: status,
      verification: s.verification ?? "verificado",
      featured: s.featured ?? false,
      bio: s.bio,
      prices,
      portfolio: s.portfolio.map(([file, alt]) => ({ url: img(file), alt })),
      reviews,
      schedule: { status, days: s.days ?? WEEK, hours: s.hours ?? "8h às 17h" },
    };
  });
}
