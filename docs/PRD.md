# PRD: Marketplace de Serviços

Documento de requisitos do produto. Versão 1.0, dezembro de 2026.
"Marketplace de Serviços" é um nome provisório. Os detalhes técnicos estão em [ARCHITECTURE.md](./ARCHITECTURE.md).

## Estratégia mobile: o app como produto principal

> Esta seção registra a decisão de lançar o produto como aplicativo móvel. Onde houver divergência com as seções numeradas abaixo, vale o que está aqui. Isso inclui a exclusão de aplicativos nativos na seção 1, a linha "Dispositivo principal" da seção 2 e as etapas da seção 9.

### Canais e ordem de lançamento

| Canal | Papel | Quando |
| --- | --- | --- |
| App Android | Produto principal, com todas as funções de clientes e profissionais | Primeiro lançamento, na Google Play Store |
| App iOS | Mesmo código e mesmas funções do Android | Depois que o Android estiver validado |
| Site público | Vitrine com profissionais e categorias, páginas indexáveis (SEO) e links compartilháveis que levam ao app. Também hospeda a política de privacidade, os termos e a página de exclusão de conta | Junto com o lançamento |
| Painel administrativo | Moderação, verificação, denúncias e gestão, somente na web | Antes do teste fechado |

App e site usam o mesmo backend (Supabase) e as mesmas contas. O protótipo web atual continua funcionando com todas as telas até a adaptação para vitrine.

### Requisitos adicionais do app

- RF28. Navegação inferior nativa, respeito ao botão voltar do Android, às áreas seguras da tela e ao teclado.
- RF29. Notificações push para nova proposta, proposta aceita ou recusada e mudança de status, complementando os e-mails do RF22. A permissão é pedida em contexto, por exemplo depois da primeira publicação ou proposta, e o usuário pode desativar cada tipo de aviso.
- RF30. Links compartilhados de perfis e oportunidades abrem no app quando ele está instalado e no site nos demais casos.
- RF31. Exclusão de conta dentro do app e por uma página pública no site.
- RF32. Aceite dos termos de uso antes de publicar qualquer conteúdo, denúncia de conteúdo e de usuários dentro do app e bloqueio de usuários.
- RF33. Cidade, país, idioma e moeda vêm da configuração do mercado atendido. O lançamento é em Goiânia, com expansão prevista para outras cidades do Brasil e, depois, outros países.

### Requisitos da Google Play Store

Conferidos na documentação oficial do Google em 30 de dezembro de 2026.

| Tema | Exigência | O que o projeto precisa fazer |
| --- | --- | --- |
| [Conta de desenvolvedor](https://support.google.com/googleplay/android-developer/answer/6112435) | Ter 18 anos ou mais, pagar taxa única de US$ 25 e verificar a identidade. Conta pessoal exige também confirmar acesso a um aparelho Android pelo app Play Console | Escolher entre conta pessoal e [conta de organização](https://support.google.com/googleplay/android-developer/answer/13628312), que pede número D-U-N-S (gratuito). Na conta pessoal, o Google exibe nome legal, país e e-mail, e o endereço completo se houver monetização |
| [Teste fechado](https://support.google.com/googleplay/android-developer/answer/14151465) | Contas pessoais criadas após 13/11/2023 precisam de pelo menos 12 testadores inscritos continuamente por 14 dias antes de pedir acesso à produção. A análise costuma levar até 7 dias | Recrutar mais de 12 testadores entre clientes e profissionais do piloto e registrar o retorno recebido |
| [Segurança dos dados](https://support.google.com/googleplay/android-developer/answer/10787469) | Formulário obrigatório desde o teste fechado, declarando dados coletados, compartilhados e práticas de segurança, inclusive de bibliotecas de terceiros | Declarar nome, e-mail, telefone, endereço, localização aproximada, fotos, conteúdo do usuário, documentos de verificação e identificadores de push |
| [Exclusão de conta](https://support.google.com/googleplay/android-developer/answer/13327111) | Caminho dentro do app e link web para pedir a exclusão da conta e dos dados associados. Retenções legítimas devem ser informadas | Implementar o RF31 e informar o link no formulário de segurança dos dados |
| [Política de privacidade](https://support.google.com/googleplay/android-developer/answer/10144311) | Link na ficha da loja e dentro do app, em URL pública, sem bloqueio geográfico e fora de PDF | Publicar a política no site e ligá-la nas configurações do app |
| [Conteúdo gerado por usuários](https://support.google.com/googleplay/android-developer/answer/9876937) | Aceite dos termos antes de publicar, regras sobre conteúdo proibido, moderação contínua e sistema no app para denunciar e bloquear conteúdo e usuários | Implementar RF25, RF26 e RF32 antes do teste fechado |
| [Fotos](https://support.google.com/googleplay/android-developer/answer/14115180) | Acesso amplo à galeria só quando o seletor do sistema não basta | Manter o seletor de fotos do sistema, já usado no protótipo |
| [Nível de API](https://support.google.com/googleplay/android-developer/answer/11926878) | Desde 31/08/2026, apps novos devem ter como alvo o Android 16 (API 36) ou superior | Manter o Expo SDK atualizado; o SDK 58 já mira a API 36 |

Também são necessários classificação indicativa, definição de público-alvo, ficha da loja com ícone e capturas e credenciais de teste para a equipe de revisão do Google.

**Monetização futura:** pela [política de pagamentos](https://support.google.com/googleplay/android-developer/answer/9858738), serviços físicos não usam o faturamento do Google Play. Já assinaturas, créditos e recursos digitais vendidos dentro do app tendem a exigi-lo. Reavaliar o enquadramento e as taxas antes de cobrar.

### Custos do app

Valores oficiais consultados em 30 de dezembro de 2026, em dólar e sem impostos. Somam-se aos custos de backend e hospedagem da arquitetura.

| Item | Custo |
| --- | --- |
| [Google Play Console](https://support.google.com/googleplay/android-developer/answer/6112435) | US$ 25, pagamento único |
| [Expo Services](https://expo.dev/pricing) (antigo EAS), plano Free | US$ 0: até 15 builds Android e 15 iOS por mês, fila de baixa prioridade, envio às lojas e atualizações para 1.000 usuários ativos/mês |
| Expo Services, plano Starter (opcional) | US$ 19/mês mais uso adicional, com US$ 45 de crédito de build e 3.000 usuários ativos/mês em atualizações |
| [Notificações push pelo Expo](https://docs.expo.dev/push-notifications/faq/) | Sem custo |
| [Apple Developer Program](https://developer.apple.com/programs/whats-included/) (futuro) | US$ 99 por ano, ou o valor em moeda local |

O custo obrigatório para chegar à Play Store é de US$ 25. O plano gratuito do Expo atende o desenvolvimento e o piloto.

### Etapas revisadas

| Etapa | Conteúdo |
| --- | --- |
| 1. Protótipos | Protótipo web e protótipo do app em React Native e Expo, com dados fictícios |
| 2. Backend compartilhado | Supabase Auth, Postgres/PostGIS, Storage e regras de acesso, em desenvolvimento junto ao site |
| 3. App conectado | Login, perfil profissional, publicação, propostas, contratação e avaliações no app, usando o mesmo Supabase |
| 4. Confiança e conformidade | Push, denúncias, bloqueio, exclusão de conta, verificação, painel administrativo, mapa de produção e páginas legais |
| 5. Teste fechado | Conta na Play Store, ficha da loja, formulários e teste com pelo menos 12 pessoas por 14 dias |
| 6. Lançamento Android | Acesso à produção e piloto em Goiânia, com o site como vitrine |
| 7. iOS | Conta Apple, testes no TestFlight e envio à App Store |
| 8. Expansão | Outras cidades do Brasil e, depois, outros países |

### Riscos do lançamento mobile

- O identificador do pacote Android (`android.package`) não pode mudar depois da publicação. Defini-lo junto com o nome da marca.
- O teste fechado atrasa se testadores desistirem. Convidar uma margem extra.
- Versões antigas do app continuam instaladas, então o backend precisa manter compatibilidade e permitir exigir atualização.
- Instalar um app é uma barreira maior que abrir um site. A vitrine web e a navegação sem login reduzem esse atrito.

## 1. Visão

Conectar moradores de Goiânia - GO que precisam de serviços residenciais a profissionais autônomos que procuram trabalho perto de onde estão. A plataforma reúne oportunidades no mapa, perfis com portfólio, propostas comparáveis e avaliações ligadas a serviços realmente concluídos.

### Problema

- Quem contrata depende de indicações e grupos de mensagens, tem dificuldade para comparar preços e não sabe em quem confiar.
- Quem trabalha depende do boca a boca, gasta tempo com deslocamentos longos e não tem onde mostrar seu histórico.

### Objetivos da primeira versão

1. Permitir que um cliente publique um serviço em poucos minutos pelo celular.
2. Permitir que um profissional encontre serviços próximos e envie propostas.
3. Gerar confiança com avaliações verificadas e proteção dos dados pessoais.

### Fora do escopo da v1

Pagamentos, cobranças, assinaturas, chat em tempo real, aplicativos nativos e outras cidades.

## 2. Público e contexto

| Item | Definição |
| --- | --- |
| Região inicial | Goiânia - GO |
| Idioma e moeda | Português do Brasil e real (R$) |
| Categorias | Pedreiros, jardineiros, eletricistas, encanadores, vidraceiros, pintores, gesseiros, serralheiros, montadores de móveis e outros serviços residenciais |
| Dispositivo principal | Celular, com versão completa para computador |

### Papéis

Uma mesma conta pode contratar e trabalhar.

| Papel | O que pode fazer |
| --- | --- |
| Visitante | Buscar e ver profissionais, avaliações e oportunidades abertas |
| Cliente | Publicar oportunidades, comparar e aceitar propostas, acompanhar a contratação e avaliar |
| Profissional | Manter perfil, enviar e acompanhar propostas, receber avaliações |
| Moderador | Analisar denúncias, verificações e conteúdo |
| Administrador | Tudo do moderador, mais gestão de usuários, categorias e estatísticas |

## 3. Fluxos principais

### 3.1 Quero contratar

```mermaid
flowchart TD
  A[Início] --> B[Quero contratar]
  B --> C{Tem conta?}
  C -- Não --> D[Criar conta]
  C -- Sim --> E[Publicar oportunidade]
  D --> E
  E --> F[Receber propostas]
  F --> G[Comparar propostas]
  G --> H[Ver perfil e avaliações]
  H --> G
  G --> I[Aceitar proposta]
  I --> J[Liberar endereço e contato ao contratado]
  J --> K[Acompanhar status]
  K --> L[Concluir serviço]
  L --> M[Avaliar profissional]
```

### 3.2 Quero trabalhar

```mermaid
flowchart TD
  A[Início] --> B[Quero trabalhar]
  B --> C[Ver oportunidades no mapa ou na lista]
  C --> D[Filtrar por categoria, distância, orçamento e data]
  D --> E[Abrir oportunidade]
  E --> F{Tem perfil profissional?}
  F -- Não --> G[Criar conta e perfil]
  F -- Sim --> H[Enviar proposta]
  G --> H
  H --> I[Acompanhar propostas enviadas]
  I --> J{Proposta aceita?}
  J -- Não --> C
  J -- Sim --> K[Receber endereço e contato]
  K --> L[Executar serviço]
  L --> M[Receber avaliação]
```

### 3.3 Busca direta

O visitante busca um serviço ou escolhe uma categoria, filtra profissionais, abre um perfil e consulta portfólio, preços e avaliações. A partir do perfil, publica uma oportunidade na mesma categoria.

### 3.4 Denúncia e moderação

```mermaid
flowchart LR
  A[Usuário denuncia] --> B[Fila de moderação]
  B --> C[Moderador analisa]
  C --> D[Arquivar]
  C --> E[Ocultar conteúdo]
  C --> F[Suspender conta]
  D --> G[Registro de auditoria]
  E --> G
  F --> G
```

### 3.5 Estados

```mermaid
stateDiagram-v2
  [*] --> Aberta
  Aberta --> Contratada: proposta aceita
  Aberta --> Cancelada
  Aberta --> Expirada
  Contratada --> EmAndamento
  Contratada --> Cancelada
  EmAndamento --> Concluida
  Concluida --> [*]
```

Proposta: `enviada` → `aceita`, `recusada` ou `retirada`.

## 4. Requisitos funcionais

### Conta
- RF01. Cadastro e login por e-mail ou conta Google, com recuperação de acesso.
- RF02. A mesma conta pode atuar como cliente e como profissional.
- RF03. O usuário pode editar seus dados, exportá-los e excluir a conta.

### Oportunidades
- RF04. Publicar com categoria, título, descrição, até 5 fotos, bairro, localização aproximada, data desejada de início, prazo estimado, orçamento mínimo e máximo ou "Preciso de orçamento" e quantidade de profissionais.
- RF05. O endereço completo é opcional na publicação e obrigatório antes de confirmar a contratação.
- RF06. O dono pode editar a oportunidade enquanto não houver contratação e cancelá-la.
- RF07. Oportunidades sem movimentação expiram automaticamente.

### Mapa e lista
- RF08. Mapa interativo de Goiânia com zoom, arraste e marcadores diferenciados por cor e ícone da categoria.
- RF09. Filtros por categoria, distância a partir de um bairro de referência, faixa de orçamento e data de início.
- RF10. Tocar em um marcador mostra um resumo com acesso à página completa.
- RF11. Alternância entre mapa e lista mantendo os filtros.
- RF12. Publicamente aparecem apenas bairro, região e uma área aproximada.

### Perfil profissional
- RF13. Perfil com foto, nome, descrição, categorias, anos de experiência, bairros atendidos, preços de referência, modelo de cobrança (diária, hora ou serviço), portfólio, disponibilidade, serviços concluídos e status de verificação.
- RF14. Busca de profissionais por texto, categoria, bairro, disponibilidade e verificação, com ordenação.
- RF15. Verificação de identidade por análise manual de documento na v1.

### Propostas e contratação
- RF16. Proposta com preço estimado, prazo de execução, data disponível, descrição e mensagem ao cliente.
- RF17. Uma proposta ativa por profissional em cada oportunidade. Ninguém envia proposta para a própria oportunidade.
- RF18. O profissional acompanha e pode retirar propostas pendentes.
- RF19. O cliente compara propostas por preço, avaliação e data e acessa o perfil de cada profissional.
- RF20. Ao aceitar, cria-se uma contratação. Quando as vagas se esgotam, as demais propostas são recusadas.
- RF21. As partes acompanham o status. O cliente confirma a conclusão.
- RF22. Avisos por e-mail sobre nova proposta, proposta aceita e mudança de status.

### Avaliações
- RF23. Nota de 1 a 5 estrelas com comentário.
- RF24. Só o cliente de uma contratação concluída pode avaliar, uma vez por contratação.

### Confiança e administração
- RF25. Qualquer usuário autenticado pode denunciar perfil, oportunidade, proposta ou avaliação.
- RF26. Painel protegido com usuários, profissionais, oportunidades, categorias, denúncias, avaliações, moderação e estatísticas básicas.
- RF27. Toda ação administrativa fica registrada.

## 5. Requisitos não funcionais

- **Mobile first:** telas pensadas a partir de 360 px, alvos de toque próximos de 44 px.
- **Acessibilidade:** contraste AA, navegação por teclado, rótulos em formulários, informação que não depende só de cor.
- **Desempenho:** páginas públicas indexáveis e leves; imagens comprimidas.
- **Privacidade e LGPD:** coleta mínima, separação entre dados públicos e privados, remoção de metadados de localização das fotos.
- **Segurança:** validação e autorização no servidor em toda operação.
- **Marca:** nome, textos institucionais e cores centralizados para facilitar a troca.

### Visibilidade dos dados

| Dado | Público | Parte contratada | Dono | Administração |
| --- | --- | --- | --- | --- |
| Perfil profissional e avaliações | Sim | Sim | Sim | Sim |
| Bairro e área aproximada | Sim | Sim | Sim | Sim |
| Propostas recebidas | Não (só a contagem) | Só a própria | Sim | Sim |
| Endereço completo e telefone | Não | Após a contratação | Sim | Quando necessário |
| Documentos de verificação | Não | Não | Sim | Só na análise |

## 6. Design

A direção visual segue a referência de aplicativo de serviços com acento azul: fundo cinza-azulado claro, cartões brancos arredondados, sombras suaves, botões e filtros em formato de pílula, cabeçalho de perfil com foto grande e miniaturas, linha de estatísticas, abas e navegação inferior flutuante no celular. No computador, a navegação vai para o topo e o conteúdo se organiza em colunas.

A página inicial traz busca, os caminhos "Quero contratar" e "Quero trabalhar", categorias populares, profissionais em destaque, mapa de oportunidades próximas e oportunidades recentes.

## 7. Modelo de negócio

A v1 é gratuita para clientes e profissionais. Possibilidades futuras, já previstas na arquitetura:

- Assinatura Premium para profissionais.
- Créditos para enviar propostas.
- Destaques patrocinados, sempre identificados como publicidade.
- Comissão sobre pagamentos feitos dentro da plataforma.

**Regra permanente:** avaliações, reputação básica e a consulta de profissionais nunca ficam atrás de pagamento.

## 8. Métricas de sucesso

As metas abaixo são hipóteses iniciais para o piloto e devem ser revistas com dados reais.

| Métrica | Meta inicial |
| --- | --- |
| Oportunidades com ao menos uma proposta em 24 h | 70% |
| Mediana de propostas por oportunidade | 3 |
| Oportunidades que viram contratação | 25% |
| Contratações concluídas que recebem avaliação | 50% |
| Conclusão do formulário de publicação | 60% |

## 9. Entregas

| Etapa | Conteúdo |
| --- | --- |
| 1. Protótipo (esta entrega) | Início, mapa e lista, detalhe da oportunidade com propostas simuladas, busca, perfil e publicação, com dados fictícios |
| 2. Base real | Banco de dados, autenticação, perfis, publicação e upload de fotos |
| 3. Contratação | Propostas, aceite, status, avaliações e e-mails |
| 4. Confiança | Denúncias, verificação, moderação e painel administrativo |
| 5. Piloto | Lançamento controlado em alguns bairros de Goiânia |

### Simplificações do protótipo

- Não há login: o visitante age como um único usuário de demonstração que contrata e trabalha.
- "Quero trabalhar" leva direto às oportunidades, pois o cadastro de perfil fica para a etapa 2.
- "Pedir orçamento" no perfil abre a publicação com a categoria preenchida.
- Cada oportunidade aceita uma única proposta, mesmo quando pede mais profissionais.
- O envio de avaliações e as denúncias não foram implementados.

## 10. Riscos e questões em aberto

- **Partida a frio:** recrutar profissionais antes de atrair clientes e começar por poucas regiões.
- **Negociação fora da plataforma:** aceitável na v1 gratuita; a reputação verificada é o incentivo para concluir por aqui.
- **Nome definitivo** e domínio.
- **Contato após o aceite:** definir se o telefone é compartilhado automaticamente ou com confirmação de cada parte.
- **Vários profissionais:** decidir se cada vaga gera uma contratação independente (proposta atual) ou se um líder responde pela equipe.
- **Avaliação do cliente** pelo profissional: avaliar depois do piloto.
