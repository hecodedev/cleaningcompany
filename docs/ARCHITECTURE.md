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

As regras de negócio e as permissões ficam no PostgreSQL. O site e o futuro app móvel são clientes do mesmo projeto Supabase e das mesmas contas.

```mermaid
flowchart TD
  UI[Componentes React] --> P[Páginas - Server Components]
  UI --> A[Server Actions e /api/upload]
  P --> D[src/data/supabase]
  A --> D
  D --> SB
  APP[App móvel futuro] -.-> SB
  subgraph SB[Supabase]
    AU[Auth]
    RPC[Funções RPC e RLS]
    DB[(PostgreSQL + PostGIS)]
    ST[Storage]
    RPC --> DB
  end
```

| Camada | Responsabilidade |
| --- | --- |
| `supabase/migrations/` | Regras de negócio, autorização, transações e consultas |
| `src/app/` e `src/components/` | Rotas, interface e interação |
| `src/server/` | Sessão no servidor e Server Actions que validam a entrada e chamam a API |
| `src/data/supabase/` | Chamadas às RPCs e conversão para os tipos do domínio, sem depender do Next.js |
| `src/domain/` | Tipos, validação Zod, tradução de erros e formatação |

No site, todo acesso ao Supabase passa pelo servidor Next.js, sempre com a identidade do usuário. O navegador não recebe chaves nem tokens legíveis por JavaScript.

## 3. Estrutura do projeto

```text
.env.example
scripts/                env, migrations, suítes de teste e modo demonstração
supabase/
├── migrations/         8 migrations SQL versionadas
├── templates/          e-mails de autenticação
├── testing/            simulação mínima de auth e storage para testes
└── config.toml         Supabase local (opcional)
public/demo/            imagens da demonstração
src/
├── proxy.ts            renova a sessão e desvia visitantes
├── app/                /, /oportunidades, /oportunidades/[id](/editar),
│                       /profissionais, /profissionais/[id], /publicar,
│                       /entrar, /cadastro, /recuperar-senha, /redefinir-senha,
│                       /conta, /conta/profissional, /admin,
│                       /auth/confirm, /api/upload
├── components/         ui, layout, map, home, opportunities, professionals,
│                       publish, account, live
├── config/             marca, mapa e modo de operação
├── data/               contratos, mock/ e supabase/
├── domain/             tipos, regras, validação, erros e arquivos
└── server/             cliente Supabase, sessão e Server Actions
tests/                  unitários, db/ e integration/
```

### Dependências

| Pacote | Uso | Licença |
| --- | --- | --- |
| next 16, react 19 | Framework e interface | MIT |
| typescript 5, tailwindcss 4 | Tipagem e estilos | Apache 2.0 / MIT |
| @supabase/supabase-js, @supabase/ssr | Acesso ao Supabase e sessão em cookies | MIT |
| leaflet 1.9 | Mapa interativo | BSD-2 |
| zod 4 | Validação | MIT |
| lucide-react | Ícones | ISC |
| @fontsource-variable/plus-jakarta-sans | Fonte servida localmente | OFL |
| eslint 9, vitest 5 | Qualidade e testes | MIT |
| pg | Scripts de migration e testes de banco | MIT |

### Modos real e demonstração

`src/config/mode.ts` escolhe o modo a cada requisição. `APP_MODE=demo` e `APP_MODE=live` são explícitos; vazio usa o modo real quando há credenciais. Configuração incompleta mostra uma tela de erro. `src/data/select.ts` encaminha cada leitura a uma única fonte e propaga falhas do backend real.

Na demonstração, as ações ficam no `localStorage`, as Server Actions recusam chamadas e `/api/upload` responde 404. No modo real, o `localStorage` da demonstração é ignorado.

### Decisões de implementação

- **Contratos preservados.** `CatalogRepository` ganhou uma implementação Supabase. `ActivityRepository` continua atendendo publicação e envio de proposta; as ações novas chamam Server Actions diretamente.
- **Estado no servidor.** Depois de cada escrita, `revalidatePath` atualiza as páginas. Todas as rotas são renderizadas sob demanda.
- **Estados de interface.** `loading.tsx` e `error.tsx` cobrem as páginas; `useAction` e `useSearch` cuidam de carregamento, sucesso e erro nas ações e buscas.
- **Busca no banco.** Filtros de oportunidades e de profissionais são aplicados pelas RPCs. O site carrega até 200 resultados por busca.
- **Mapa mantido.** Leaflet com blocos do OpenStreetMap, com marcadores vindos do banco.
- **Imagens** do Storage são servidas direto, sem o otimizador do Next.js.
- **Filtros na URL**, valores em centavos e marca centralizada em `src/config/brand.ts`.

## 4. Infraestrutura

Critérios: baixo custo inicial, pouca manutenção e saída fácil de cada fornecedor.

| Camada | Escolha | Motivo |
| --- | --- | --- |
| Aplicação | Next.js + TypeScript | Um só projeto para site público indexável e área logada |
| Banco | PostgreSQL + PostGIS no Supabase (região São Paulo) | Relacional, geográfico, com backup gerenciado no plano pago |
| Acesso a dados | Migrations SQL e funções RPC via API do Supabase | Regras em um só lugar, reutilizáveis pelo app móvel |
| Autenticação | Supabase Auth | Incluso, sem custo extra no início |
| Imagens | Supabase Storage | Um fornecedor a menos; migrar para R2 se o volume crescer |
| Hospedagem | Vercel | Menor esforço operacional com Next.js |
| Mapa | Leaflet + OpenStreetMap (atual); MapLibre GL + OpenFreeMap recomendado para produção | O provedor foi mantido na Fase 2 |
| E-mail | SMTP próprio, como Resend (a configurar) | Faixa gratuita suficiente para o piloto |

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
| Mapa | OpenFreeMap | Sem limite declarado, sem SLA | Sob consulta | Recomendado para produção |
| Mapa | Blocos OSM padrão | Uso leve, sem garantia | n/a | Em uso no desenvolvimento |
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

Para conter gastos, as imagens já são comprimidas antes do envio. Depois convém gerar miniaturas, guardar em cache as páginas públicas e configurar alertas de consumo. Limites detalhados em [SUPABASE.md](./SUPABASE.md).

## 5. Modelo de dados

A fonte de verdade é `supabase/migrations/`. Todas as 24 tabelas têm chave primária `uuid`, `created_at`, `updated_at` e RLS. Dinheiro é guardado em `bigint` na menor unidade da moeda (`*_minor`) junto de `currency_id`. 🔒 indica dados privados.

```mermaid
erDiagram
  countries ||--o{ states : tem
  states ||--o{ cities : tem
  currencies ||--o{ cities : define
  cities ||--o{ neighborhoods : tem
  profiles ||--|| profile_private : protege
  profiles ||--o| admin_users : administra
  profiles ||--o| professional_profiles : mantem
  professional_profiles ||--o{ professional_categories : atua
  categories ||--o{ professional_categories : agrupa
  professional_profiles ||--o{ service_areas : atende
  professional_profiles ||--o{ professional_prices : informa
  professional_profiles ||--o{ portfolio_photos : mostra
  professional_profiles ||--o{ verification_requests : pede
  profiles ||--o{ opportunities : publica
  categories ||--o{ opportunities : classifica
  neighborhoods ||--o{ opportunities : localiza
  opportunities ||--|| opportunity_private : protege
  opportunities ||--o{ opportunity_photos : ilustra
  opportunities ||--o{ proposals : recebe
  professional_profiles ||--o{ proposals : envia
  proposals ||--o| contracts : gera
  contracts ||--o{ contract_events : registra
  contracts ||--o{ reviews : origina
  profiles ||--o{ reports : abre
```

| Tabela | Conteúdo |
| --- | --- |
| `currencies`, `countries`, `states` | Moedas ISO 4217, países e divisões |
| `cities` | Cidade, moeda, idioma, fuso e centro `geography(Point)` |
| `neighborhoods` | Bairros, região e centro `geography(Point)` |
| `categories` | Nome, ícone, cor, palavras-chave e ordem |
| `profiles` | Nome, foto e status da conta (mesmo id de `auth.users`) |
| `profile_private` 🔒 | Telefone e bairro preferido. O e-mail fica só em `auth.users` |
| `admin_users` 🔒 | Administradores |
| `professional_profiles` | Especialidade, apresentação, experiência, disponibilidade, verificação e reputação |
| `professional_categories` | Categorias do profissional |
| `service_areas` | Bairros atendidos; bairro nulo significa a cidade inteira |
| `professional_prices` | Preços de referência (`daily`, `hourly`, `fixed`) |
| `portfolio_photos` | Fotos do portfólio |
| `verification_requests` 🔒 | Pedidos de verificação de identidade |
| `opportunities` | Dados públicos, orçamento, vagas, status e `approx_location` |
| `opportunity_private` 🔒 | Endereço completo e coordenada exata opcional |
| `opportunity_photos` | Até 5 fotos |
| `proposals` 🔒 | Preço, prazo, data, descrição, mensagem e status |
| `contracts` 🔒 | Uma contratação por proposta aceita |
| `contract_events` 🔒 | Histórico de status |
| `reviews` | Nota de 1 a 5 e comentário |
| `reports` 🔒 | Denúncias |
| `audit_logs` 🔒 | Ações administrativas |

### Regras garantidas no banco

- **Uma proposta** por profissional em cada oportunidade: `UNIQUE (opportunity_id, professional_id)`. Editar ou reenviar reutiliza a mesma linha.
- **Aceite transacional:** `accept_proposal` bloqueia a oportunidade com `FOR UPDATE`, confere dono, vagas, preço esperado e endereço, e cria a contratação na mesma transação. Um gatilho em `contracts` repete a checagem de vagas.
- **Coerência:** chaves estrangeiras compostas impedem que uma contratação misture proposta, oportunidade e partes diferentes.
- **Status:** gatilhos validam transições, derivam o status da oportunidade, recusam propostas restantes, gravam o histórico e atualizam reputação e contadores.
- **Avaliações:** exigem contratação concluída, autor igual ao contratante e `UNIQUE (contract_id, reviewer_id)`.
- **Orçamento:** aberto exige valores nulos; faixa exige mínimo positivo e máximo maior ou igual.
- **Localização:** um gatilho encaixa `approx_location` em uma grade fixa de 0,005° (cerca de 550 m). O ponto precisa estar a até 3,5 km do centro do bairro.
- **Busca por raio:** `ST_DWithin` sobre o índice GiST de `approx_location`, com raio de até 100 km.
- **Índices** nas chaves estrangeiras e nos filtros principais. A busca textual usa `unaccent` sem índice próprio, suficiente para o volume inicial.

### API compartilhada (RPC)

Chamada com `supabase.rpc("nome", { p_... })`. Erros de negócio chegam com código `P0001` e uma chave estável na mensagem, como `capacity_reached`, traduzida em `src/domain/errors.ts`. `src/data/supabase/api.ts` mostra o uso de cada função.

| Função | Quem | Efeito |
| --- | --- | --- |
| `get_catalog(p_city_id)` | Todos | Cidade, cidades ativas, bairros e categorias |
| `search_opportunities(p_city_id, p_lat, p_lng, p_radius_m, ...)` | Todos | Oportunidades abertas com filtros, raio e paginação |
| `get_opportunity(p_opportunity_id)` | Todos | Dados públicos, se visível |
| `search_professionals(...)`, `get_professional(p_professional_id)` | Todos | Busca e perfil público |
| `get_my_account()`, `get_my_activity()` | Usuário | Conta, anúncios, propostas e contratações |
| `get_opportunity_context(p_opportunity_id)` | Usuário | Endereço, propostas e contratações que ele pode ver |
| `save_professional_profile(p_data)` | Usuário | Cria ou atualiza perfil, categorias, áreas e preços |
| `add_portfolio_photo`, `remove_portfolio_photo`, `request_verification` | Profissional | Portfólio e verificação |
| `create_opportunity(p_data)` | Usuário | Publica com endereço privado e fotos |
| `update_opportunity`, `cancel_opportunity` | Dono | Edita ou encerra |
| `submit_proposal(...)`, `withdraw_proposal` | Profissional | Envia, edita (`p_replace`) ou retira |
| `accept_proposal(p_proposal_id, p_full_address, p_expected_price_minor)`, `reject_proposal` | Dono | Aceita e contrata, ou recusa |
| `update_contract_status(p_contract_id, p_status)` | Partes | Inicia, conclui ou cancela |
| `create_review(p_contract_id, p_rating, p_comment)` | Contratante | Avalia |
| `create_report(...)` | Usuário | Denuncia |
| `admin_overview`, `admin_resolve_report`, `admin_review_verification` | Admin | Moderação |

Os campos de `p_data` estão nos comentários de `20261230000500_write_rpc.sql`. Para o app móvel: enviar `display_name` nos metadados do cadastro, recodificar fotos antes do upload e adicionar o deep link às Redirect URLs. Depois que houver app publicado, mudanças nas RPCs devem ser aditivas.

## 6. Segurança e privacidade

### Banco

- RLS ativo em todas as tabelas. Permissões padrão são revogadas e cada acesso é concedido explicitamente.
- Não há `INSERT` nem `DELETE` direto para usuários. `UPDATE` direto só existe em colunas específicas de `profiles`, `profile_private`, `professional_profiles`, `opportunity_private` e `reviews`. O restante passa por funções `SECURITY DEFINER` com `search_path` vazio, que conferem o usuário.
- Visitantes executam apenas as cinco consultas públicas.
- `opportunities.client_id` e `reviews.reviewer_id` ficam fora da leitura direta, e o nome do contratante aparece abreviado.
- `admin_users` nega todo acesso pela API. Metadados do cadastro nunca concedem papéis.

| Dados | Leitura | Escrita |
| --- | --- | --- |
| Catálogo e localidades | Pública | Só pelo painel do banco |
| `profiles` | Dono, admin e público se for profissional publicado | Dono (nome e foto) |
| `profile_private` | Dono; telefone à outra parte via RPC durante contratação ativa | Dono |
| Perfil profissional e anexos | Pública se publicado; dono e admin | Dono |
| `verification_requests` | Dono e admin | RPC |
| `opportunities` e fotos | Pública se aberta; dono, participantes e admin | Dono via RPC |
| `opportunity_private` | Dono e profissional com contratação ativa | Dono |
| `proposals` | Autor, dono da oportunidade e admin | Autor e dono via RPC |
| `contracts`, `contract_events` | Partes e admin | Partes via RPC |
| `reviews` | Pública se visível | Autor |
| `reports` | Autor e admin | RPC |
| `audit_logs` | Admin | Funções internas |

### Arquivos

| Bucket | Acesso | Limite | Tipos | Cota por usuário |
| --- | --- | --- | --- | --- |
| `avatars` | Público por URL | 2 MB | JPG, PNG, WebP | 10 |
| `portfolio` | Público por URL | 5 MB | JPG, PNG, WebP | 30 |
| `opportunity-photos` | Público por URL | 5 MB | JPG, PNG, WebP | 200 |
| `identity-documents` | Privado: dono e admin | 5 MB | JPG, PNG, WebP, PDF | 5 |

O caminho é `<user_id>/<uuid>.<ext>`. Só o dono envia, lista e apaga; arquivos em uso não podem ser apagados e nenhum pode ser sobrescrito. O admin vê documentos por link assinado de 5 minutos. Fotos de anúncios encerrados continuam acessíveis a quem já tiver a URL.

No site, o navegador reduz e recodifica a imagem, e `/api/upload` confere origem, sessão, tamanho e o tipo real do arquivo e remove metadados das imagens públicas. Uploads diretos ao Storage, como os de um app, passam só pelas regras do bucket.

### Aplicação

- Sessão em cookies `httpOnly`, `SameSite=Lax` e `Secure` em https.
- O `proxy` desvia visitantes de `/conta`, `/publicar`, `/admin`, `/redefinir-senha` e da edição de anúncios. Cada página e cada Server Action validam o usuário no Supabase Auth.
- Entradas validadas com Zod no servidor; redirecionamentos após login aceitam só caminhos internos.
- O site não usa chave de serviço e recusa uma chave secreta configurada por engano.
- Limites diários de publicação, propostas e denúncias no banco; limites de login no Supabase Auth.

Pendências para produção estão listadas em [SUPABASE.md](./SUPABASE.md).

## 7. Preparação para monetização

Nada de cobrança entra nesta fase. Para não reescrever o sistema depois:

- O envio de propostas passa por uma única função (`submit_proposal`), onde limites ou créditos poderão ser verificados.
- A ordenação fica em `search_professionals`, onde destaques patrocinados poderão entrar identificados.
- `contracts.agreed_price_minor` registra o valor combinado, base para comissões futuras.

Tabelas futuras, criadas só quando necessárias: `plans`, `subscriptions`, `credit_ledger`, `promotions`, `payments` e `payment_events`. Consultas públicas de profissionais e avaliações devem continuar livres.

## 8. Evolução

- Conectar o app móvel às mesmas RPCs e extrair tipos e traduções de erro para um pacote compartilhado.
- Tabela `notifications` alimentada na mesma transação dos eventos, com envio por fila.
- Seletor de cidade, tradução da interface e faixas de orçamento por moeda. Hoje os rótulos de filtro e o prefixo dos campos de valor estão em reais.
- Paginação na interface, busca por área visível do mapa e agrupamento de marcadores.
- Cache das páginas públicas.
- CI com lint, checagem de tipos, testes e build, incluindo os testes de banco.
