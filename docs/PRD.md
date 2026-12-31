# PRD: Marketplace de Serviços

Documento de requisitos do produto. Versão 1.0, dezembro de 2026.
"Marketplace de Serviços" é um nome provisório. Os detalhes técnicos estão em [ARCHITECTURE.md](./ARCHITECTURE.md).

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
| Moderador | Analisar denúncias, verificações e conteúdo (na Fase 2, acumulado pelo administrador) |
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

Cada vaga preenchida gera uma contratação independente.

```mermaid
stateDiagram-v2
  [*] --> accepted: proposta aceita
  accepted --> in_progress: qualquer parte inicia
  in_progress --> completed: cliente conclui
  accepted --> cancelled: qualquer parte cancela
  in_progress --> cancelled: qualquer parte cancela
```

O estado da oportunidade é derivado das contratações:

```mermaid
stateDiagram-v2
  [*] --> open
  open --> filled: todas as vagas preenchidas
  open --> in_progress: vagas preenchidas e serviço iniciado
  filled --> in_progress
  filled --> open: contratação cancelada
  in_progress --> open: contratação cancelada
  in_progress --> completed: todas concluídas
  open --> cancelled: dono encerra
  open --> completed: dono encerra com serviço concluído
```

Proposta: `pending` → `accepted`, `rejected` ou `withdrawn`. Uma proposta pendente pode ser editada, e uma retirada pode ser reenviada. Uma proposta recusada é definitiva.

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
- RF17. Uma proposta por profissional em cada oportunidade. Ninguém envia proposta para a própria oportunidade.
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
| Endereço completo e telefone | Não | Durante a contratação ativa | Sim | Só pelo painel do banco |
| Documentos de verificação | Não | Não | Sim | Sim, por link temporário |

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
| 1. Protótipo (concluída) | Início, mapa e lista, detalhe da oportunidade com propostas simuladas, busca, perfil e publicação, com dados fictícios |
| 2. Backend real (concluída) | Banco, autenticação, perfis, publicação, fotos, busca por raio, propostas, contratação, avaliações e moderação básica |
| 3. Próxima etapa recomendada | Conectar o app móvel ao mesmo backend e criar notificações |
| 4. Confiança e conformidade | Termos, LGPD, exclusão de conta, retenção de documentos, painel administrativo completo e segurança de produção |
| 5. Piloto | Lançamento controlado em alguns bairros de Goiânia |

### Situação dos requisitos na Fase 2

| Situação | Requisitos |
| --- | --- |
| Atendidos | RF02, RF04, RF05, RF08 a RF21, RF23, RF24, RF27 |
| Parciais | RF01 (sem login Google), RF03 (só edição), RF06 (edição sem troca de fotos), RF25 (sem denúncia direta de usuário na interface), RF26 (só denúncias, verificações e estatísticas) |
| Pendentes | RF07 (expiração automática), RF22 (avisos por e-mail) |

### Regras definidas na Fase 2

- O visitante que tenta publicar ou enviar proposta passa pelo login e volta à tela de origem.
- O perfil profissional aceita até 5 categorias, 6 preços e 12 fotos, e pode atender bairros escolhidos ou a cidade inteira. Só perfis publicados enviam propostas.
- O endereço completo é pedido no aceite, se não foi informado antes.
- O aceite confere se o preço visto pelo cliente continua o mesmo.
- Cancelar uma contratação devolve a vaga. Propostas recusadas automaticamente não voltam.
- O autor pode editar a própria avaliação.
- Textos públicos não aceitam telefone nem e-mail.
- Limites por 24 horas: 10 oportunidades, 30 propostas e 10 denúncias por usuário.
- A administração tem um único papel, concedido somente no banco.
- O protótipo continua disponível como modo demonstração, separado dos dados reais.

### Simplificações do modo demonstração

- Não há login: o visitante age como um único usuário de demonstração que contrata e trabalha.
- "Quero trabalhar" leva direto às oportunidades.
- "Pedir orçamento" no perfil abre a publicação com a categoria preenchida.
- Cada oportunidade aceita uma única proposta, mesmo quando pede mais profissionais.
- O envio de avaliações e as denúncias existem só no modo real.

## 10. Riscos e questões em aberto

- **Partida a frio:** recrutar profissionais antes de atrair clientes e começar por poucas regiões.
- **Negociação fora da plataforma:** aceitável na v1 gratuita; a reputação verificada é o incentivo para concluir por aqui.
- **Nome definitivo** e domínio.
- **Contato após o aceite:** na Fase 2, o telefone cadastrado (opcional) é compartilhado automaticamente durante a contratação ativa.
- **Vários profissionais:** na Fase 2, cada vaga gera uma contratação independente.
- **Avaliação do cliente** pelo profissional: avaliar depois do piloto.
