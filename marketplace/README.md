# Marketplace de Serviços

Marketplace que conecta clientes a profissionais autônomos, começando por Goiânia - GO. O nome é provisório. O site usa Next.js 16 e um backend Supabase (Auth, PostgreSQL com PostGIS e Storage).

Documentação na pasta `docs/`: `PRD.md` (requisitos), `ARCHITECTURE.md` (arquitetura, tabelas, segurança e API) e `SUPABASE.md` (configuração passo a passo, limites e produção).

## Como executar

Requer Node.js 22.12 ou superior. Os comandos funcionam no PowerShell e no Prompt de Comando do Windows, no macOS e no Linux. Rode-os na pasta onde está este `README.md` e o `package.json`. Docker não é necessário.

```text
npm install
npm run dev
```

Abra http://localhost:3001. Sem configuração, o site abre em modo demonstração.

### Modo real com Supabase

Siga `docs/SUPABASE.md`. Em resumo:

```text
npm run env:init
```

Preencha `.env.local` com `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e `DATABASE_URL`. Depois:

```text
npm run db:migrate
npm run dev
```

Nunca coloque a chave secreta (`service_role` ou `sb_secret_...`) em `SUPABASE_PUBLISHABLE_KEY` nem envie `.env.local` para o Git. O site não usa chave secreta.

## Modos de operação

| `APP_MODE` | Credenciais do Supabase | Resultado |
| --- | --- | --- |
| vazio | ausentes | Demonstração |
| vazio | presentes | Real |
| `demo` | quaisquer | Demonstração; o Supabase não é acessado |
| `live` | presentes | Real |
| `live` | ausentes | Tela "Configuração incompleta" |
| qualquer | incompletas ou inválidas (exceto `demo`) | Tela "Configuração incompleta" |

Na demonstração, uma faixa avisa que os dados são fictícios, as ações ficam só no navegador e as telas de conta ficam indisponíveis. No modo real, uma falha do Supabase mostra uma tela de erro e nunca exibe dados fictícios. Em produção, defina `APP_MODE=live`.

As variáveis são lidas quando o servidor inicia, então o mesmo build serve para os dois modos.

## Comandos

| Comando | Função |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run dev:demo` | Servidor de desenvolvimento sempre em demonstração |
| `npm run build` | Build de produção (não exige credenciais) |
| `npm start` | Serve o build de produção |
| `npm run lint` | Verificação de lint |
| `npm run typecheck` | Checagem de tipos |
| `npm run env:init` | Cria `.env.local` a partir de `.env.example` |
| `npm run db:migrate` | Aplica as migrations pendentes em `DATABASE_URL` |
| `npm test` | Testes unitários, sem banco |
| `npm run test:db` | Testes de regras, RLS e concorrência (exige PostgreSQL com PostGIS) |
| `npm run test:integration` | Testes de Auth, API e Storage (exige uma stack Supabase) |

## Testes

`npm test` roda em qualquer máquina. Cobre o modo de operação, a autenticação com um cliente simulado, validações, arquivos e a correspondência entre o código e as migrations.

Os outros dois comandos gravam e apagam dados e, por padrão, só aceitam endereços locais:

- `npm run test:db` precisa de `TEST_DATABASE_URL`. Com um PostgreSQL comum, cria e apaga um banco temporário. Com o banco de um Supabase local, use um banco que já tenha as migrations.
- `npm run test:integration` precisa de `TEST_SUPABASE_URL`, `TEST_SUPABASE_PUBLISHABLE_KEY` e `TEST_SUPABASE_SECRET_KEY`. `TEST_MAIL_URL` é opcional.

Veja a seção "Testes com banco" em `docs/SUPABASE.md`.

## Organização

| Pasta | Conteúdo |
| --- | --- |
| `supabase/migrations/` | Tabelas, regras, políticas RLS, funções RPC e buckets |
| `supabase/templates/` | Modelos de e-mail de confirmação e recuperação |
| `scripts/` | Scripts Node para ambiente, migrations e testes |
| `src/app/` | Rotas |
| `src/components/` | Interface; `account/` e `live/` reúnem as telas do modo real |
| `src/config/` | Marca, mapa e escolha do modo |
| `src/domain/` | Tipos, validação Zod, erros e formatação |
| `src/data/` | Implementações de demonstração (`mock/`) e Supabase (`supabase/`) |
| `src/server/` | Sessão e Server Actions |
| `tests/` | Testes unitários, de banco e de integração |

## Personalização

- **Marca:** edite `src/config/brand.ts`, as cores em `src/app/globals.css` e o ícone em `src/components/layout/logo.tsx` e `src/app/icon.svg`.
- **Cidades, bairros e categorias:** no modo real vêm do banco. Veja `docs/SUPABASE.md`.
- **Mapa:** defina `NEXT_PUBLIC_MAP_TILE_URL` e `NEXT_PUBLIC_MAP_ATTRIBUTION` antes do build para usar outro servidor de blocos.
- **Reiniciar a demonstração:** apague os dados do site no navegador (chave `marketplace-servicos:atividade:v1`).
