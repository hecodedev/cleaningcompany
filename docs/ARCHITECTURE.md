# Arquitetura: Marketplace de Serviços

Versão 1.0, dezembro de 2026. Requisitos em [PRD.md](./PRD.md).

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
