# Arquitetura: Marketplace de Serviços

Versão 1.0, dezembro de 2026. Requisitos em [PRD.md](./PRD.md).

## Arquitetura do aplicativo móvel

> Esta seção descreve a arquitetura com o app como produto principal. Onde houver divergência com as seções numeradas abaixo, vale o que está aqui, em especial quanto ao monólito único (seção 2), ao bloqueio de acesso direto às tabelas (seção 6) e à API `/api/v1` citada na seção 8. Os nomes finais de tabelas e funções seguem as migrações do backend Supabase.

### Visão geral

```mermaid
flowchart TD
  APP[App Android e iOS - React Native + Expo] --> SB
  WEB[Site Next.js - vitrine pública e painel admin] --> SB
  WEB -. links compartilhados .-> APP
  subgraph SB[Supabase compartilhado]
    AU[Auth]
    API[API de dados com RLS e RPCs]
    DB[(Postgres + PostGIS)]
    ST[Storage]
    FN[Edge Functions]
    API --> DB
  end
  DB --> FN
  FN --> PUSH[Expo Push Service]
  PUSH --> FCM[FCM no Android / APNs no iOS]
  FCM --> APP
```

O app concentra as funções de clientes e profissionais. O site Next.js serve páginas públicas indexáveis, links compartilháveis, páginas legais e o painel administrativo. Os dois acessam o mesmo projeto Supabase.

### O protótipo do app

O código fica em `marketplace/mobile/`, com dependências próprias. O `tsconfig.json` e o ESLint do Next ignoram essa pasta. Instruções de uso em [`marketplace/mobile/README.md`](../marketplace/mobile/README.md).

```text
marketplace/mobile/
├── app.json, app.config.js   configuração nativa; o nome vem de ../src/config/brand.ts
├── eas.json                  perfis de build: APK interno e AAB de produção
├── assets/                   ícones e imagens de demonstração
├── src/
│   ├── app/                  rotas do Expo Router, com os mesmos caminhos do site
│   ├── components/           interface, layout, mapa e componentes de cada fluxo
│   ├── config/               marca e mercado inicial
│   ├── data/                 contratos e implementação fictícia
│   ├── domain/               tipos, regras, filtros, validação e formatação
│   ├── lib/                  navegação, botão voltar, calendário e fotos
│   ├── services/             escolha da fonte de dados, armazenamento e seletor de fotos
│   └── theme/                cores, fontes e espaçamentos
└── tests/
```

| Pacote | Uso | Licença |
| --- | --- | --- |
| expo 58, expo-router, react-native 0.88 | Base do app e navegação | MIT |
| expo-image, expo-image-picker, expo-image-manipulator, expo-file-system | Imagens, seleção de fotos e armazenamento local | MIT |
| react-native-svg, lucide-react-native | Ícones | MIT / ISC |
| @expo-google-fonts/plus-jakarta-sans | Fonte | MIT / OFL |
| zod 4, vitest 5 | Validação e testes | MIT |

- **Código reaproveitado.** `domain/`, `data/`, testes e imagens são cópias do protótipo web. A cópia mantém o app independente enquanto o backend é integrado ao Next.js. Quando o esquema do banco estabilizar, vale extrair tipos gerados e validações para um pacote compartilhado simples.
- **Camada de dados substituível.** As telas usam `CatalogRepository` e `ActivityRepository`. A implementação é escolhida em `src/services/index.ts`.
- **Persistência local.** As ações da demonstração ficam em arquivo no aparelho, evitando o limite de tamanho do AsyncStorage com fotos.
- **Navegação.** Abas nativas (`NativeTabs`) no Android e no iOS. A versão web do Expo usa abas próprias e serve só para pré-visualização. O voltar do Android fecha folhas e o resumo do mapa antes de sair da tela.
- **Teclado e áreas seguras.** A faixa de demonstração cobre a barra de status, e os formulários reservam espaço medindo a sobreposição real do teclado.
- **Fotos.** Seletor do sistema, sem permissão ampla de galeria, câmera ou microfone. As imagens são reduzidas e recodificadas em JPEG, o que descarta metadados.
- **Mercados.** `Market` reúne cidade, estado, país, idioma, moeda, fuso e área do mapa, e chega por `getMarket()`. Goiânia aparece só na configuração inicial e nos dados fictícios. Para outros países ainda faltam tradução dos textos, faixas de orçamento e limites por moeda, leitura de valores em outros formatos e regras locais de telefone.

### Backend compartilhado com o Supabase

A API compartilhada é a do próprio Supabase. O app usa `@supabase/supabase-js` com a URL do projeto e a chave pública (publishable/anon). A chave `service_role` ou secreta nunca entra no app, porque qualquer valor `EXPO_PUBLIC_*` pode ser extraído do pacote.

| Necessidade | Mecanismo |
| --- | --- |
| Contas | Supabase Auth, as mesmas contas do site. Sessão persistida no aparelho, de preferência cifrada com chave no `expo-secure-store`, e renovação pausada em segundo plano. Links de confirmação e recuperação voltam ao app por deep link |
| Leitura e escrita simples | API de dados do Supabase protegida por RLS em todas as tabelas |
| Regras transacionais | RPCs no Postgres para publicar, enviar e aceitar propostas, mudar status, avaliar, denunciar e buscar por raio com PostGIS |
| Fotos | Upload direto ao Supabase Storage, em pastas por usuário, com políticas de acesso e limites de tipo e tamanho. Documentos ficam em bucket privado |
| Operações privilegiadas | Edge Functions para excluir conta, enviar push e outras tarefas que exigem segredo |

Regras que precisam valer para os dois clientes ficam no banco (restrições, RLS, gatilhos e RPCs). Regras implementadas apenas em Server Actions do Next.js não protegem o app. A validação Zod no app serve para dar retorno imediato.

Para conectar o app: criar `src/services/supabase/` implementando os contratos, adicionar as telas de login e perfil, passar filtros e paginação para as consultas, enviar fotos como arquivo e manter a implementação fictícia como modo de demonstração.

Como versões antigas do app continuam em uso, mudanças em tabelas, views e RPCs devem ser aditivas. Mudanças incompatíveis ganham uma nova função, e uma configuração remota de versão mínima permite pedir atualização.

### Links compartilhados

As rotas do app repetem as do site (`/profissionais/[id]`, `/oportunidades/[id]`). Com o domínio definitivo, Android App Links (`/.well-known/assetlinks.json`) e, depois, Universal Links no iOS abrem esses endereços direto no app. Sem o app, o site mostra a página e um convite para instalar.

### Notificações push

1. O app pede permissão em contexto (obrigatória a partir do Android 13), cria canais por tipo de aviso e obtém o token com `expo-notifications`.
2. O token é gravado em uma tabela de dispositivos (`user_id`, `token`, `platform`, `last_seen_at`) protegida por RLS e removido no logout.
3. Eventos de negócio gravam uma linha em `notifications` na mesma transação.
4. Uma Edge Function, acionada por webhook ou fila, envia ao [Expo Push Service](https://docs.expo.dev/push-notifications/faq/), confere os recibos e apaga tokens inválidos.
5. O toque na notificação abre a rota correspondente. O texto não inclui endereço, telefone nem outros dados sensíveis.

O serviço é gratuito, aceita 600 envios por segundo por projeto e entrega pelo menos uma vez, então o envio deve evitar duplicatas. No Android é preciso um projeto Firebase com credenciais FCM V1; no iOS, uma chave APNs. Push exige um build de desenvolvimento, pois não funciona no Expo Go.

### Mapa

O protótipo usa um mapa de blocos feito com componentes do React Native e imagens do OpenStreetMap. Ele funciona no Expo Go, em builds Android e iOS e na web, sem chave. Envia um User-Agent próprio, guarda blocos em cache e mostra a atribuição. A [política do OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/) permite bloquear uso intenso sem aviso, por isso essa solução fica restrita ao protótipo.

As telas dependem só do contrato `MapViewProps`. Para trocar, cria-se um adaptador em `src/components/map/providers/` e registra-se em `map-view.tsx`.

| Opção para produção | Custo | O que exige |
| --- | --- | --- |
| MapLibre React Native + [OpenFreeMap](https://openfreemap.org/) (recomendada) | Gratuito, sem chave, uso comercial permitido, sem SLA | Build de desenvolvimento, pois não roda no Expo Go. Mesma escolha prevista para o site |
| Google Maps com `react-native-maps` ou `expo-maps` | [Maps SDK móvel](https://developers.google.com/maps/billing-and-pricing/pricing) com uso ilimitado sem custo; geocodificação e busca de lugares são cobradas | Projeto no Google Cloud com faturamento ativo e chave restrita ao pacote e ao SHA-1 do app |
| Provedor de blocos raster (ex.: MapTiler) | Plano pago para uso comercial | Apenas trocar `EXPO_PUBLIC_MAP_TILE_URL` e a atribuição |

Em produção, buscar oportunidades pela área visível e agrupar marcadores.

### Builds e distribuição

`eas.json` define `preview` (APK para instalação direta) e `production` (AAB com incremento automático de versão). O envio padrão vai para a faixa de teste interno. As pastas nativas são geradas no build e não entram no git. O identificador `br.com.marketplaceservicos.app` é provisório e deve ser definido antes do primeiro envio à loja. A [verificação de desenvolvedores Android](https://developer.android.com/developer-verification) começou no Brasil em setembro de 2026 pelas lojas participantes e será ampliada em 2027, o que pode afetar a distribuição de APKs fora da loja.

### Custos adicionais

Valores oficiais de 30 de dezembro de 2026, somados à tabela da seção 4.

| Item | Desenvolvimento e piloto | Crescimento |
| --- | --- | --- |
| [Google Play](https://support.google.com/googleplay/android-developer/answer/6112435) | US$ 25 uma vez | – |
| [Expo Services](https://expo.dev/pricing) | US$ 0 (Free: 15 builds Android/mês, 1.000 usuários/mês em atualizações) | US$ 19/mês + uso (Starter) ou US$ 199/mês + uso (Production) |
| Push (Expo e FCM) | US$ 0 | US$ 0 |
| Mapa | US$ 0 | US$ 0–30/mês |
| [Apple Developer Program](https://developer.apple.com/programs/whats-included/) | – | US$ 99/ano quando o iOS for lançado |

### Conformidade técnica com as lojas

- Exclusão de conta por Edge Function que apaga ou anonimiza dados, arquivos e tokens, acionada pelo app e por uma página do site.
- Tabelas para aceite versionado dos termos, denúncias e bloqueios entre usuários, com o bloqueio aplicado nas consultas.
- Inventário de dados e de SDKs para preencher o formulário de segurança dos dados.
- Permissões mínimas no manifesto. Localização do aparelho só se vier a ser necessária, pedida em contexto.
- Para o iOS: conta Apple, testes em aparelho real, rótulos de privacidade e, se houver login social, uma opção de login equivalente aceita pela Apple.

### Etapas técnicas

1. Concluir o backend Supabase e estabilizar o contrato de tabelas e RPCs.
2. Implementar os repositórios Supabase e a autenticação no app.
3. Criar o build de desenvolvimento com push e o mapa de produção.
4. Implementar exclusão de conta, denúncias, bloqueio e o painel administrativo.
5. Publicar o AAB no teste interno e depois no teste fechado.
6. Lançar no Android, ativar App Links e monitoramento de erros.
7. Preparar e lançar o iOS.

## 1. Análise do repositório

O repositório `cleaningcompany` contém um site institucional de uma empresa de limpeza em Sydney, sem relação com este produto.

| Aspecto | Situação encontrada |
| --- | --- |
| Aplicação principal | Next.js 15.5 (App Router), React 19.1, TypeScript 5.9 |
| Estilo e animação | Tailwind CSS 4, CSS próprio, GSAP 3, lucide-react |
| Páginas | `/`, `/privacy`, `/terms` |
| Outros arquivos | Versão estática em HTML, CSS e JS na raiz e cópia antiga em `_legacy/` |
| Backend, banco, autenticação | Inexistentes |
| Testes, lint e CI | Inexistentes |
| Observações | Dois arquivos de configuração do Next (`next.config.mjs` e `next.config.ts`) e `tsconfig.tsbuildinfo` versionado |

**Decisão:** manter o site existente intacto e criar o marketplace como projeto independente em `marketplace/`, com dependências próprias e porta 3001. A única alteração fora dessa pasta e de `docs/` foi incluir `marketplace` no `exclude` do `tsconfig.json` da raiz, para que o build do site antigo não tente compilar o novo código. Antes de produção, o ideal é mover `marketplace/` e `docs/` para um repositório próprio.

## 2. Visão geral

Monólito modular em Next.js: uma única aplicação e um único deploy, com camadas separadas.

```mermaid
flowchart TD
  UI[Componentes React] --> P[Páginas - Server Components]
  UI --> A[Server Actions e Route Handlers]
  P --> S[Serviços de domínio: regras e permissões]
  A --> S
  S --> R[Repositórios]
  R --> DB[(PostgreSQL + PostGIS)]
  S --> ST[Armazenamento de imagens]
  S --> AU[Autenticação]
  S --> N[Notificações por e-mail]
```

| Camada | Responsabilidade | Pode depender de |
| --- | --- | --- |
| `app/` e `components/` | Rotas, interface e interação | contratos de dados e domínio |
| `server/` (futuro) | Casos de uso, autorização, transações | domínio e repositórios |
| `domain/` | Tipos, validação, filtros e formatação, sem dependência de framework | nada externo além do Zod |
| `data/` | Contratos e implementações de acesso a dados | domínio e banco |

Módulos de negócio previstos: identidade, catálogo, profissionais, oportunidades, propostas, contratações, avaliações, moderação e, no futuro, monetização.

## 3. O protótipo atual

```text
marketplace/
├── public/demo/            imagens ilustrativas
├── src/
│   ├── app/                rotas: /, /oportunidades, /oportunidades/[id],
│   │                       /profissionais, /profissionais/[id], /publicar
│   ├── components/
│   │   ├── ui/             botões, campos, diálogo, galeria, estados vazios
│   │   ├── layout/         cabeçalho, navegação inferior, logo
│   │   ├── map/            contrato do mapa e provedor Leaflet
│   │   ├── home/  opportunities/  professionals/  publish/
│   │   └── providers.tsx   estado das ações do usuário e avisos
│   ├── config/             marca e mapa
│   ├── data/               contratos e implementação fictícia
│   └── domain/             tipos, regras, validação e formatação
└── tests/                  testes unitários
```

### Dependências

| Pacote | Uso | Licença |
| --- | --- | --- |
| next 16, react 19 | Framework e interface | MIT |
| typescript 5, tailwindcss 4 | Tipagem e estilos | Apache 2.0 / MIT |
| leaflet 1.9 | Mapa interativo | BSD-2 |
| zod 4 | Validação | MIT |
| lucide-react | Ícones | ISC |
| @fontsource-variable/plus-jakarta-sans | Fonte servida localmente | OFL |
| eslint 9, vitest 5 | Qualidade e testes | MIT |

### Decisões do protótipo

- **Acesso a dados por contrato.** `CatalogRepository` atende leituras no servidor e `ActivityRepository` atende as ações do usuário (`src/data/contracts.ts`). As implementações são escolhidas em `src/data/index.ts` e `src/data/client.ts`.
- **Persistência local.** As ações ficam no `localStorage`, isoladas por navegador.
- **Dados privados separados.** O endereço completo vive em `PrivateOpportunityData` e nunca entra no objeto público.
- **Filtros na URL**, preservados ao voltar de uma página de detalhe.
- **Valores em centavos** e datas no fuso `America/Sao_Paulo`.
- **Mapa substituível.** As telas usam apenas `MapView`. O servidor de blocos muda por variável de ambiente; a biblioteca muda com um novo adaptador em `components/map/providers/`.
- **Marca centralizada** em `src/config/brand.ts` e nas variáveis de `src/app/globals.css`.
- Cache Components do Next 16 ficou desligado para manter o modelo de renderização simples.

### Como ligar o backend real

1. Criar `src/data/postgres/` implementando `CatalogRepository`.
2. Criar `src/server/` com os casos de uso e expor Server Actions.
3. Implementar `ActivityRepository` no cliente chamando essas ações, ou substituir o provedor por leituras no servidor.
4. Mover filtros e paginação para o banco, acrescentando parâmetros aos métodos de listagem.
5. Trocar as imagens em base64 por upload direto ao armazenamento.

## 4. Infraestrutura recomendada

Critérios: baixo custo inicial, pouca manutenção e saída fácil de cada fornecedor.

| Camada | Escolha | Motivo |
| --- | --- | --- |
| Aplicação | Next.js + TypeScript | Um só projeto para site público indexável e área logada |
| Banco | PostgreSQL + PostGIS no Supabase (região São Paulo) | Relacional, geográfico, com backup gerenciado no plano pago |
| Acesso a dados | Drizzle ORM com migrações SQL | Leve, próximo do SQL, portável |
| Autenticação | Supabase Auth | Incluso, sem custo extra no início |
| Imagens | Supabase Storage | Um fornecedor a menos; migrar para R2 se o volume crescer |
| Hospedagem | Vercel | Menor esforço operacional com Next.js |
| Mapa | MapLibre GL + OpenFreeMap | Gratuito, uso comercial permitido, pode ser auto-hospedado |
| E-mail | Resend | Faixa gratuita suficiente para o piloto |

### Alternativas avaliadas

| Camada | Opção | Gratuito | Pago | Avaliação |
| --- | --- | --- | --- | --- |
| Banco | Supabase | 500 MB, pausa após 1 semana sem uso, sem backup automático | US$ 25/mês | Escolhido pela integração |
| Banco | Neon | 1 GB e 100 CU-h por projeto | Por uso (US$ 0,106/CU-h) | Boa alternativa econômica |
| Banco | Postgres em VPS | n/a | Cerca de US$ 5–12/mês | Mais barato, porém exige cuidar de backup e atualizações |
| Auth | Supabase Auth | 50 mil usuários ativos/mês | 100 mil inclusos no Pro | Escolhido |
| Auth | Better Auth | Código aberto | Só infraestrutura | Sem dependência de fornecedor, mais trabalho |
| Auth | Clerk | 50 mil usuários retidos/mês | US$ 20–25/mês | Custo adicional desnecessário |
| Imagens | Supabase Storage | 1 GB | 100 GB no Pro | Escolhido no início |
| Imagens | Cloudflare R2 | 10 GB, saída grátis | US$ 0,0185/GB-mês | Melhor para escala |
| Hospedagem | Vercel | Hobby só para uso não comercial | US$ 20/mês | Escolhido |
| Hospedagem | Cloudflare Workers | 100 mil req./dia, 10 ms de CPU | A partir de US$ 5/mês | Mais barato, exige adaptador |
| Mapa | OpenFreeMap | Sem limite declarado, sem SLA | Sob consulta | Escolhido para a v1 |
| Mapa | Blocos OSM padrão | Uso leve, sem garantia | n/a | Só no protótipo |
| Mapa | MapTiler | Não comercial | US$ 30/mês | Opção se precisar de suporte |
| Mapa | Google Maps | 10 mil carregamentos/mês | US$ 7 por mil | Caro para o caso; exige faturamento ativo |

Nenhuma API paga é obrigatória. Os dois custos fixos recomendados para produção se justificam assim: o Supabase Pro oferece backup diário e não pausa o projeto, o que importa quando há dados reais de usuários; a Vercel Pro é exigida para uso comercial. Para geocodificação, a v1 usa uma tabela própria de bairros e o ponto marcado no mapa, dispensando serviço pago.

### Custos mensais estimados

Preços públicos consultados em dezembro de 2026, em dólar e sem impostos.

| Item | Desenvolvimento | Lançamento enxuto | Lançamento recomendado | Crescimento (~20 mil usuários/mês) |
| --- | --- | --- | --- | --- |
| Hospedagem | 0 | 5 (Cloudflare) | 20 (Vercel Pro) | 20–40 |
| Banco, auth e imagens | 0 (Supabase Free) | 0–25 | 25 (Supabase Pro) | 25–60 |
| Mapa | 0 | 0 | 0 | 0–30 |
| E-mail | 0 | 0 | 0 | 20 |
| **Total (US$/mês)** | **0** | **5–30** | **45** | **65–150** |

Somar o domínio `.com.br`, R$ 40 por ano no Registro.br. Login por SMS e verificação automática de identidade têm custo por uso e ficaram de fora da v1. A coluna de crescimento é uma estimativa de ordem de grandeza.

Para conter gastos: comprimir imagens para WebP antes do envio, gerar miniaturas no upload, guardar em cache as páginas públicas e configurar alertas de consumo.

## 5. Modelo de dados inicial

Convenções: chaves `uuid`, `created_at` e `updated_at` em todas as tabelas, dinheiro em `integer` (centavos). Tabelas marcadas com 🔒 guardam dados privados.

```mermaid
erDiagram
  users ||--o| user_private : tem
  users ||--o{ user_roles : possui
  users ||--o| professional_profiles : mantem
  professional_profiles ||--o{ professional_categories : atua
  categories ||--o{ professional_categories : agrupa
  professional_profiles ||--o{ professional_areas : atende
  neighborhoods ||--o{ professional_areas : recebe
  professional_profiles ||--o{ professional_prices : informa
  users ||--o{ opportunities : publica
  categories ||--o{ opportunities : classifica
  neighborhoods ||--o{ opportunities : localiza
  opportunities ||--|| opportunity_private : protege
  opportunities ||--o{ proposals : recebe
  professional_profiles ||--o{ proposals : envia
  proposals ||--o| hirings : gera
  hirings ||--o| reviews : origina
  hirings ||--o{ hiring_events : registra
  users ||--o{ media : envia
  users ||--o{ reports : abre
```

### Identidade e catálogo

| Tabela | Campos principais |
| --- | --- |
| `users` | id, display_name, avatar_media_id, status (`ativo`, `suspenso`, `excluido`) |
| `user_private` 🔒 | user_id (PK), full_name, email, phone, phone_verified_at, terms_accepted_at |
| `user_roles` | user_id, role (`cliente`, `profissional`, `moderador`, `admin`); PK composta |
| `cities` | id, name, state, ibge_code, center |
| `neighborhoods` | id, city_id, name, region, slug, center `geography(Point)` |
| `categories` | id, slug, name, icon, color, keywords[], is_popular, is_active, sort_order |

### Profissionais

| Tabela | Campos principais |
| --- | --- |
| `professional_profiles` | id, user_id (único), slug, headline, bio, experience_years, availability_status, availability (jsonb), verification_status, rating_avg, review_count, completed_jobs, is_published |
| `professional_categories` | professional_id, category_id |
| `professional_areas` | professional_id, neighborhood_id |
| `professional_prices` | id, professional_id, label, amount_cents, billing_model (`diaria`, `hora`, `servico`) |
| `portfolio_items` | id, professional_id, media_id, caption, sort_order |
| `verification_requests` 🔒 | id, professional_id, document_media_id, status, reviewed_by, reviewed_at, reason |

### Oportunidades e contratação

| Tabela | Campos principais |
| --- | --- |
| `opportunities` | id, client_id, category_id, neighborhood_id, title, description, approx_location `geography(Point)`, start_date, duration, budget_type, budget_min_cents, budget_max_cents, professionals_needed, status, proposal_count, expires_at |
| `opportunity_private` 🔒 | opportunity_id (PK), street, number, complement, postal_code, exact_location, access_notes |
| `opportunity_photos` | opportunity_id, media_id, sort_order |
| `proposals` | id, opportunity_id, professional_id, price_cents, duration, available_date, description, message, status |
| `hirings` | id, opportunity_id, proposal_id (único), client_id, professional_id, agreed_price_cents, status, started_at, completed_at, cancelled_at |
| `hiring_events` | id, hiring_id, actor_id, from_status, to_status, note |
| `reviews` | id, hiring_id (único), author_id, professional_id, rating, comment, status |

### Suporte e moderação

| Tabela | Campos principais |
| --- | --- |
| `media` | id, owner_id, storage_key, visibility (`publica`, `privada`), mime_type, size_bytes, width, height, status |
| `reports` | id, reporter_id, target_type, target_id, reason, details, status, resolved_by, resolution |
| `moderation_actions` | id, moderator_id, report_id, target_type, target_id, action, reason |
| `audit_logs` 🔒 | id, actor_id, action, entity_type, entity_id, metadata, ip_hash |
| `notifications` | id, user_id, type, payload, read_at, sent_at |

### Regras garantidas no banco

- `reviews.rating BETWEEN 1 AND 5` e `UNIQUE (hiring_id)`. Um gatilho confirma que a contratação está concluída e que o autor é o cliente dela.
- Orçamento: faixa exige `budget_min_cents > 0` e `budget_max_cents >= budget_min_cents`; "a combinar" exige ambos nulos.
- Índice único parcial em `proposals (opportunity_id, professional_id)` para propostas ativas.
- O aceite ocorre em uma transação com bloqueio da oportunidade, impedindo contratar além das vagas.
- `rating_avg`, `review_count` e `completed_jobs` são recalculados na mesma transação que altera a origem.
- Índices: GiST em `approx_location`; `(status, category_id, start_date)`; GIN para busca textual sem acentos (`unaccent`, `pg_trgm`).

## 6. Segurança e privacidade

- **Rotas protegidas:** o `proxy` do Next redireciona visitantes sem sessão, mas a autorização real acontece em cada caso de uso no servidor.
- **Autorização por recurso:** toda leitura privada ou escrita confere dono, participação ou papel. Funções como `canViewAddress(user, opportunity)` ficam centralizadas e testadas.
- **Defesa em profundidade:** Row Level Security ativo e acesso direto do navegador às tabelas bloqueado. A chave de serviço existe só no servidor.
- **Validação:** esquemas Zod no servidor, limites de tamanho e lista explícita de campos aceitos e devolvidos.
- **Localização:** `approx_location` é calculada uma vez no servidor, encaixando o ponto em uma grade de cerca de 500 m, e reutilizada. Sortear um novo desvio a cada consulta permitiria descobrir o ponto pela média. Distâncias públicas usam só o ponto aproximado.
- **Contato e endereço:** liberados apenas às partes de uma contratação ativa, com registro de acesso. Textos públicos passam por filtro de telefone e e-mail.
- **Documentos:** bucket privado, links assinados de curta duração e exclusão do arquivo após o prazo de retenção, mantendo só o resultado.
- **Uploads:** checagem do tipo real, limite de tamanho, recodificação e remoção de EXIF.
- **Abuso:** limite de tentativas em login, publicações, propostas e denúncias; captcha no cadastro se necessário.
- **Administração:** papel concedido manualmente, autenticação em dois fatores e auditoria.
- **Aplicação web:** cookies `httpOnly` e `secure`, cabeçalhos CSP e HSTS, segredos em variáveis de ambiente.
- **LGPD:** política de privacidade, registro de consentimento, exportação e exclusão ou anonimização da conta.

### Matriz de permissões

| Ação | Visitante | Cliente dono | Profissional | Moderador | Admin |
| --- | --- | --- | --- | --- | --- |
| Ver perfis, avaliações e oportunidades abertas | ✓ | ✓ | ✓ | ✓ | ✓ |
| Editar oportunidade | | ✓ | | | ✓ |
| Enviar proposta | | | ✓ | | |
| Ver e aceitar propostas recebidas | | ✓ | | | |
| Ver endereço completo | | ✓ | se contratado | | auditado |
| Avaliar | | ✓ após concluir | | | |
| Moderar conteúdo | | | | ✓ | ✓ |
| Gerir categorias e papéis | | | | | ✓ |

## 7. Preparação para monetização

Nada de cobrança entra na v1. Para não reescrever o sistema depois:

- Um módulo `entitlements` responde perguntas como `can(user, "enviar_proposta")`. Na v1 ele sempre permite.
- A ordenação de resultados fica em um único ponto, onde destaques patrocinados poderão entrar identificados.
- `hirings.agreed_price_cents` já registra o valor combinado, base para comissões futuras.

Tabelas futuras, criadas só quando necessárias: `plans`, `subscriptions`, `credit_ledger` (livro-razão imutável), `promotions`, `payments` e `payment_events` (webhooks idempotentes).

Consultas públicas de profissionais, avaliações e reputação não chamam `entitlements`. Um teste automatizado deve garantir que continuem acessíveis a visitantes.

## 8. Evolução

- Paginação por cursor e busca por área visível do mapa, com agrupamento de marcadores.
- Tarefas assíncronas (e-mails, expiração) por fila em tabela no próprio Postgres antes de adotar um serviço dedicado.
- `cities` já permite expandir para Aparecida de Goiânia e outras cidades.
- Route Handlers versionados (`/api/v1`) sobre os mesmos serviços, caso surja um aplicativo móvel.
- CI com lint, checagem de tipos, testes e build; testes de integração para permissões; monitoramento de erros.
