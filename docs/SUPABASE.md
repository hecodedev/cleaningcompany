# Configuração do Supabase

Guia para ligar o Marketplace de Serviços a um projeto Supabase. A estrutura do banco e a API estão em [ARCHITECTURE.md](./ARCHITECTURE.md).

Os comandos rodam na pasta do projeto, onde ficam `package.json` e `supabase/`, e funcionam no PowerShell e no Prompt de Comando do Windows. Docker não é necessário. Os nomes dos menus do painel do Supabase podem mudar com o tempo.

## 1. Criar o projeto

1. Entre em https://supabase.com/dashboard e crie um projeto no plano **Free**.
2. Escolha a região **South America (São Paulo)**.
3. Guarde a senha do banco em um gerenciador de senhas. Prefira letras e números, pois símbolos precisam ser codificados na URL de conexão.
4. Use um projeto novo e vazio. As migrations revogam permissões padrão do esquema `public`.

## 2. Preencher as variáveis

```text
npm install
npm run env:init
```

Abra o arquivo `.env.local` em um editor. Ele é ignorado pelo Git. Não envie esses valores por chat ou e-mail.

| Variável | Onde obter | Uso |
| --- | --- | --- |
| `APP_MODE` | `live` ou `demo` | Força o modo. Vazio escolhe automaticamente |
| `SUPABASE_URL` | Project Settings > Data API, ou botão **Connect** | Endereço do projeto |
| `SUPABASE_PUBLISHABLE_KEY` | Project Settings > API Keys | Chave publicável (`sb_publishable_...`) ou a antiga `anon` |
| `SITE_URL` | `http://localhost:3001` no desenvolvimento | Endereço usado nos links de e-mail |
| `DATABASE_URL` | **Connect** > Session pooler | Só para `npm run db:migrate` |
| `DATABASE_CA_FILE` | Database > Settings > SSL Configuration | Opcional. Certificado para verificar a conexão |
| `TEST_DATABASE_URL` | Banco local | Só para `npm run test:db` |
| `TEST_SUPABASE_URL`, `TEST_SUPABASE_PUBLISHABLE_KEY`, `TEST_SUPABASE_SECRET_KEY` | Supabase local | Só para `npm run test:integration` |
| `TEST_MAIL_URL` | `http://127.0.0.1:54324` | Opcional nos testes de integração |
| `NEXT_PUBLIC_MAP_TILE_URL`, `NEXT_PUBLIC_MAP_ATTRIBUTION` | Provedor de mapas | Opcional. Lidas durante o build |

O site não precisa da chave secreta (`sb_secret_...` ou `service_role`) e se recusa a iniciar se ela for colocada no lugar da publicável. Nenhuma variável do Supabase vai para o navegador.

## 3. Aplicar as migrations

No painel, clique em **Connect** e copie a string do **Session pooler** (porta 5432). Ela funciona em redes IPv4, comuns em conexões domésticas. Substitua `[YOUR-PASSWORD]` pela senha e grave em `DATABASE_URL`.

Para verificar o certificado, baixe o arquivo `.crt` em Database > Settings e informe o caminho, por exemplo `DATABASE_CA_FILE=C:/Users/voce/Downloads/prod-ca-2021.crt`.

```text
npm run db:migrate
```

O comando aplica só o que falta, cada arquivo em uma transação, e registra as versões na mesma tabela usada pela Supabase CLI. Depois, você pode apagar `DATABASE_URL` de `.env.local`.

| Arquivo em `supabase/migrations/` | Conteúdo |
| --- | --- |
| `20261230000100_foundation.sql` | PostGIS, `unaccent`, esquema `private` e funções utilitárias |
| `20261230000200_schema.sql` | 24 tabelas, restrições, índices e RLS ativado |
| `20261230000300_rules.sql` | Funções de autorização e gatilhos de regras |
| `20261230000400_rls.sql` | Privilégios e políticas RLS |
| `20261230000500_write_rpc.sql` | Funções de escrita |
| `20261230000600_read_rpc.sql` | Funções de consulta e permissões de execução |
| `20261230000700_storage.sql` | Buckets e políticas de arquivos |
| `20261230000800_reference_data.sql` | Real, Brasil, Goiás, Goiânia, 24 bairros e 10 categorias |

Confira no painel se as tabelas aparecem em Table Editor e os quatro buckets em Storage. O banco começa sem usuários, anúncios ou avaliações.

**Alternativa com a Supabase CLI:** `npx supabase login`, `npx supabase link --project-ref SEU_ID` e `npx supabase db push`. Não rode `supabase config push` sem revisar, pois `supabase/config.toml` foi feito para o ambiente local e desliga a confirmação de e-mail.

**Para alterar o banco**, crie um novo arquivo com versão maior, como `20270115000100_descricao.sql`. Não edite migrations já aplicadas. Toda tabela nova precisa de RLS e concessões explícitas, e toda função nova precisa de `revoke all ... from public` e do `grant execute` adequado.

## 4. Configurar a autenticação

1. **Authentication > URL Configuration:** em Site URL, use o mesmo valor de `SITE_URL`. Em Redirect URLs, adicione `http://localhost:3001/**` e, depois, o domínio de produção com `/**`.
2. **Authentication > Sign In / Providers > Email:** mantenha o login por e-mail ativo e defina tamanho mínimo de senha 8.
3. **Confirmação de e-mail.** O serviço de e-mail embutido do Supabase só entrega para membros da equipe do projeto e envia cerca de 2 mensagens por hora. Há dois caminhos:
   - Só para testes locais com contas fictícias, desligue **Confirm email**. A recuperação de senha continua limitada.
   - Para outras pessoas se cadastrarem, configure um SMTP próprio (passo 4).
4. **Authentication > Emails > SMTP Settings:** ative o SMTP personalizado com os dados de um provedor, como o Resend, que exige um domínio verificado. Depois ajuste o limite em Authentication > Rate Limits.
5. **Authentication > Emails > Templates:** cole o conteúdo de `supabase/templates/confirmation.html` em "Confirm signup" e de `recovery.html` em "Reset password". Esses links funcionam em qualquer navegador. Em projetos gratuitos criados desde 3 de junho de 2026, os modelos só podem ser editados com SMTP próprio.

Sem os modelos personalizados, o site usa o fluxo padrão (PKCE), em que o link precisa ser aberto no mesmo navegador em que o cadastro ou a recuperação foi pedido.

## 5. Executar

```text
npm run dev
```

Abra http://localhost:3001 e crie uma conta. Para testar o fluxo completo, crie uma segunda conta em uma janela anônima, cadastre o perfil profissional e envie uma proposta.

## 6. Conceder acesso de administrador

Não existe forma de virar administrador pelo site ou pela API. Crie a conta normalmente e rode no **SQL Editor** do painel:

```sql
insert into public.admin_users (profile_id)
select id from auth.users where email = 'pessoa@exemplo.com';
```

O botão "Administração" aparece em `/conta`. Para revogar:

```sql
delete from public.admin_users
where profile_id = (select id from auth.users where email = 'pessoa@exemplo.com');
```

## 7. Manutenção pelo SQL Editor

```sql
-- Nova categoria. Ícones conhecidos: pedreiro, jardineiro, eletricista, encanador,
-- vidraceiro, pintor, gesseiro, serralheiro, montador, outros.
insert into public.categories (slug, name, short_name, icon, color, sort_order, keywords)
values ('chaveiros', 'Chaveiros', 'Chaveiro', 'outros', '#0F766E', 95, array['chave', 'fechadura']);

-- Desativar uma categoria (anúncios antigos continuam visíveis).
update public.categories set is_active = false where slug = 'chaveiros';

-- Novo bairro (latitude, longitude).
insert into public.neighborhoods (city_id, slug, name, region, center)
select id, 'setor-negrao-de-lima', 'Setor Negrão de Lima', 'Região Leste', private.make_point(-16.665, -49.215)
from public.cities where slug = 'goiania-go';

-- Nova cidade.
insert into public.cities (state_id, currency_id, slug, name, locale, timezone, center)
select s.id, c.default_currency_id, 'aparecida-de-goiania-go', 'Aparecida de Goiânia',
       'pt-BR', 'America/Sao_Paulo', private.make_point(-16.8198, -49.2469)
from public.states s join public.countries c on c.id = s.country_id
where c.iso_code = 'BR' and s.code = 'GO';

-- Destacar um profissional na página inicial.
update public.professional_profiles set is_featured = true where id = 'UUID';

-- Reativar uma conta suspensa.
update public.profiles set status = 'active' where id = 'UUID';
```

O site mostra a cidade marcada com `is_default`. A API já aceita outras cidades por `p_city_id`, mas ainda não há seletor de cidade na interface. Para outro país, cadastre antes a moeda, o país e o estado. O site ainda assume moeda com duas casas decimais e textos em português.

## 8. Testes com banco

`npm test` não usa banco. As suítes abaixo gravam dados e recusam endereços remotos, a menos que `ALLOW_REMOTE_TESTS=1` seja definido. Use isso apenas em um projeto descartável.

### PostgreSQL com PostGIS instalado no computador

1. No Windows, instale o PostgreSQL 16 ou 17 pelo instalador da EDB e, no Stack Builder, adicione o PostGIS.
2. Em `.env.local`: `TEST_DATABASE_URL=postgresql://postgres:SUA_SENHA@localhost:5432/postgres`
3. Rode `npm run test:db`.

A suíte cria um banco temporário, simula o mínimo de `auth` e `storage` com `supabase/testing/supabase-shim.sql`, aplica as migrations e apaga o banco no fim. O usuário precisa ser superusuário. Os papéis `anon`, `authenticated` e `service_role` permanecem no servidor.

### Supabase local (opcional, exige Docker)

Com Docker Desktop aberto:

```text
npx supabase start
npx supabase status
```

A CLI aplica as migrations sozinha. Copie os valores mostrados para `.env.local`:

```text
TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres
TEST_SUPABASE_URL=http://127.0.0.1:54321
TEST_SUPABASE_PUBLISHABLE_KEY=<chave publicável local>
TEST_SUPABASE_SECRET_KEY=<chave secreta local>
TEST_MAIL_URL=http://127.0.0.1:54324
```

```text
npm run test:db
npm run test:integration
npx supabase stop
```

Os mesmos endereço e chave publicável servem em `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` para usar o site localmente. Os e-mails aparecem em http://127.0.0.1:54324.

## 9. Limites e custos

Valores públicos consultados em 30 de dezembro de 2026, em dólar e sem impostos. Nada no projeto contrata ou faz upgrade de serviços.

| Recurso | [Supabase Free](https://supabase.com/pricing) | Supabase Pro |
| --- | --- | --- |
| Preço | US$ 0 | A partir de US$ 25/mês |
| Projetos | 2 ativos | 1 incluso, extras a partir de US$ 10/mês |
| Pausa por inatividade | Após 1 semana | Não pausa |
| Banco | 500 MB | 8 GB por projeto |
| Usuários ativos por mês | 50.000 | 100.000 |
| Arquivos | 1 GB | 100 GB |
| Tráfego de saída | 5 GB + 5 GB em cache | 250 GB + 250 GB em cache |
| Backup automático | Não | Diário, guardado por 7 dias |
| Tamanho máximo por arquivo | 50 MB | 500 GB |

Outros limites relevantes:

- **E-mail embutido do Supabase:** só para a equipe do projeto, cerca de 2 mensagens por hora, sem garantia de entrega ([documentação](https://supabase.com/docs/guides/auth/auth-smtp)).
- **[Resend](https://resend.com/pricing):** grátis até 3.000 e-mails por mês e 100 por dia; US$ 20/mês para 50.000.
- **Limites do Auth por IP** ([documentação](https://supabase.com/docs/guides/auth/rate-limits)): 30 cadastros e 30 recuperações a cada 5 minutos; 150 logins e renovações de sessão a cada 5 minutos. Como o site chama o Auth pelo servidor, todos os visitantes dividem o limite do IP do servidor.
- **Imagens:** o site reduz as fotos antes do envio. Com cerca de 150 KB por foto, 1 GB comporta alguns milhares de imagens. A transformação de imagens do Supabase não está no plano gratuito e não é usada.
- **Mapa:** os blocos públicos do OpenStreetMap servem para uso leve e podem ser bloqueados sem aviso ([política de uso](https://operations.osmfoundation.org/policies/tiles/)).
- **Hospedagem:** o plano Hobby da Vercel é para uso não comercial; o Pro custa US$ 20/mês.

Estimativa: US$ 0 no desenvolvimento e cerca de US$ 45/mês em produção (Supabase Pro e Vercel Pro), mais o domínio. O detalhamento está na seção 4 de [ARCHITECTURE.md](./ARCHITECTURE.md).

## 10. Antes de operar em produção

Infraestrutura:

- [ ] Projeto Supabase separado para produção, com `APP_MODE=live` e `SITE_URL` em https.
- [ ] SMTP próprio com domínio verificado (SPF, DKIM, DMARC), confirmação de e-mail ligada e modelos personalizados.
- [ ] Backup. O plano gratuito não faz backup automático, e os backups do banco não incluem os arquivos do Storage. Use o Supabase Pro ou exportações periódicas, e copie os arquivos à parte.
- [ ] Hospedagem que permita uso comercial, em região próxima a São Paulo.
- [ ] Provedor de mapas adequado ao volume.
- [ ] Revisar os limites do Auth. Para contar por visitante, o Supabase oferece o cabeçalho `Sb-Forwarded-For`, que exige uma chave secreta no servidor. O app móvel, chamando o Auth direto, não tem esse problema.
- [ ] Monitoramento de erros e alertas de consumo.
- [ ] Liberar a indexação por buscadores em `src/app/layout.tsx` quando for a hora.

Segurança e produto ainda pendentes:

- [ ] Termos de uso, política de privacidade e registro do aceite (a coluna `terms_accepted_at` existe, mas não é preenchida).
- [ ] Exportação de dados e exclusão ou anonimização de conta. Hoje as chaves estrangeiras impedem apagar contas com histórico.
- [ ] Prazo de retenção e exclusão dos documentos de identidade.
- [ ] Autenticação em dois fatores para administradores.
- [ ] Cabeçalhos CSP, HSTS e proteção contra incorporação em frames.
- [ ] Limpeza de arquivos enviados e nunca usados.
- [ ] Notificações de novas propostas e mudanças de status.
- [ ] Revisar e ampliar a lista de bairros.

## 11. Problemas comuns

| Sintoma | Causa provável |
| --- | --- |
| "Configuração incompleta" | Variável ausente, URL sem https ou chave secreta no lugar da publicável |
| "Não foi possível carregar esta página" | Migrations não aplicadas ou projeto pausado. Veja o log do servidor |
| Falha de conexão em `db:migrate` | Use o Session pooler e confira a senha. Codifique símbolos (`@` vira `%40`) |
| "O envio de e-mails para este endereço ainda não foi configurado" | Falta SMTP próprio |
| "Este link expirou ou já foi usado" | Link reutilizado, aberto em outro navegador sem os modelos personalizados, ou Redirect URL ausente |
| Upload recusado | Origem diferente de `SITE_URL`, sessão expirada ou cota de arquivos atingida |
