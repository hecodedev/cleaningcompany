# Marketplace de Serviços (protótipo)

Protótipo navegável de um marketplace que conecta clientes a profissionais autônomos em Goiânia - GO. Todos os dados são fictícios.

Documentação: [PRD](../docs/PRD.md) e [Arquitetura](../docs/ARCHITECTURE.md).

## Como executar

Requer Node.js 22.12 ou superior.

```bash
cd marketplace
npm install
npm run dev
```

Abra http://localhost:3001.

| Comando | Função |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm start` | Serve o build de produção |
| `npm run lint` | Verificação de lint |
| `npm run typecheck` | Checagem de tipos |
| `npm test` | Testes unitários |

## Personalização

- **Marca:** edite `src/config/brand.ts`, as cores em `src/app/globals.css` e o ícone em `src/components/layout/logo.tsx` e `src/app/icon.svg`.
- **Mapa:** copie `.env.example` para `.env.local` para usar outro servidor de blocos.
- **Dados:** as implementações ficam em `src/data/`. Troque as instâncias em `src/data/index.ts` e `src/data/client.ts`.
- **Reiniciar a demonstração:** apague os dados do site no navegador (chave `marketplace-servicos:atividade:v1`).
