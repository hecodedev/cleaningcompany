# Marketplace de Serviços: app móvel

Protótipo do aplicativo em React Native, Expo (SDK 58), TypeScript e Expo Router. Prioriza o Android e mantém compatibilidade com iOS. Todos os dados são fictícios.

## Abrir no celular Android (a partir do Windows)

Você precisa de um computador com Windows, um celular Android e os dois na mesma rede Wi-Fi. Não é preciso criar conta nem instalar o Android Studio.

1. **Instale o Node.js** no computador, na versão LTS, em [nodejs.org](https://nodejs.org). O mínimo é 22.13. Para conferir, abra o PowerShell e rode `node -v`.
2. **Instale o Expo Go** no celular pela [Google Play Store](https://play.google.com/store/apps/details?id=host.exp.exponent).
3. **Entre na pasta do app** pelo PowerShell. Se você clonou o repositório:

   ```powershell
   cd caminho\do\repositorio\marketplace\mobile
   ```

   Se a pasta `mobile` foi copiada para dentro do projeto web, use esse caminho, por exemplo `cd "$HOME\Desktop\FREELA\mobile"`.
4. **Instale as dependências** (só na primeira vez ou quando mudarem):

   ```powershell
   npm install
   ```

5. **Inicie o servidor:**

   ```powershell
   npx expo start
   ```

6. Se o Firewall do Windows pedir permissão, **permita o acesso em redes privadas**.
7. No Expo Go, toque em **Scan QR code** e aponte para o QR code exibido no terminal.

Deixe o terminal aberto enquanto usa o app. Alterações no código aparecem no celular na hora. Para encerrar, pressione `Ctrl + C` no terminal.

### Se algo der errado

| Problema | Solução |
| --- | --- |
| O app não conecta ou fica carregando | Confirme que os dois aparelhos estão no mesmo Wi-Fi e que a rede do Windows está como **Privada**. Se continuar, rode `npx expo start --tunnel` e aceite instalar o pacote pedido |
| "A execução de scripts foi desabilitada neste sistema" | Use `npm.cmd` e `npx.cmd` no lugar de `npm` e `npx` |
| `npm` não é reconhecido | Feche e reabra o PowerShell depois de instalar o Node.js |
| O Expo Go diz que o projeto é incompatível | Atualize o Expo Go. O projeto usa o SDK 58 |
| Tela desatualizada ou erro estranho | Rode `npx expo start --clear` |
| O fundo do mapa não aparece | O mapa precisa de internet. Os marcadores funcionam mesmo sem o fundo |

Para ver no navegador do computador, rode `npm run web`. Essa versão serve só para pré-visualização.

No iPhone, o Expo Go exige entrar com a mesma conta Expo no computador (`npx expo login`) e no app.

## Gerar um APK

Um APK instala o app no celular e funciona sem o computador ligado. O caminho mais simples no Windows é o Expo Build (antigo EAS Build), que compila na nuvem.

1. Crie uma conta gratuita em [expo.dev](https://expo.dev/signup). O plano gratuito inclui 15 builds Android por mês.
2. Na pasta do app, entre na conta e gere o APK:

   ```powershell
   npx eas-cli@latest login
   npx eas-cli@latest build --platform android --profile preview
   ```

3. Aceite criar o projeto no Expo e gerar a chave de assinatura (keystore) quando perguntado. O identificador do projeto é gravado em `app.json`.
4. Ao terminar, abra no celular o link ou QR code mostrado, baixe o APK e instale. O Android vai pedir autorização para instalar apps dessa fonte.

O perfil `production` gera um AAB para a Play Store:

```powershell
npx eas-cli@latest build --platform android --profile production
```

Antes do primeiro envio à loja, troque `android.package` e `ios.bundleIdentifier` em `app.json` pelo identificador definitivo. Ele não pode mudar depois da publicação.

**Sem conta Expo:** com Android Studio, JDK e Android SDK instalados, rode `npx expo prebuild --platform android` e depois, dentro da pasta `android`, `.\gradlew assembleRelease`. O arquivo sai em `android\app\build\outputs\apk\release\` assinado com a chave de depuração, adequada só para testes. Esse caminho é mais trabalhoso no Windows, e `eas build --local` não tem suporte oficial nesse sistema.

## Personalizar

- **Nome:** edite `name` em `src/config/brand.ts`, na pasta do site (um nível acima). O mesmo nome vale para o site, para as telas do app e para o ícone instalado. Reinicie o Expo depois. Se a pasta do app estiver isolada, vale o nome reserva em `app.config.js`.
- **Cores e fontes:** `src/theme/index.ts`.
- **Ícones:** `assets/`.
- **Cidade, moeda e fuso:** `src/config/market.ts`. As telas recebem esses dados por `getMarket()`.
- **Mapa:** copie `.env.example` para `.env.local` para trocar o servidor de blocos. Para outra biblioteca, crie um adaptador em `src/components/map/providers/` e registre-o em `src/components/map/map-view.tsx`.

## Estrutura

```text
src/app/          telas e rotas (abas e detalhes)
src/components/   interface, layout, mapa e componentes dos fluxos
src/config/       marca e mercado
src/domain/       tipos, regras, filtros e validação
src/data/         contratos e dados fictícios
src/services/     fonte de dados, armazenamento local e fotos
src/lib/          utilitários de navegação, calendário e fotos
src/theme/        tema visual
tests/            testes
```

`src/domain`, `src/data`, `assets/demo` e parte dos testes foram copiados do protótipo web, para que o app funcione de forma independente. Os créditos das imagens estão em `assets/demo-creditos.md`.

Para ligar o backend real, implemente `CatalogRepository` e `ActivityRepository` (`src/data/contracts.ts`) com o Supabase e troque as instâncias em `src/services/index.ts`.

## O que é demonstração

Profissionais, oportunidades, propostas e avaliações são fictícios. Não há login, servidor, pagamento nem notificações. O que você publica fica salvo só no aparelho. Para apagar, limpe os dados do app nas configurações do Android.

## Verificações

```powershell
npm run typecheck
npm run lint
npm test
npm run export:android
```
