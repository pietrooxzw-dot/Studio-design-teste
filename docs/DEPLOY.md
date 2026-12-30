# Deploy na Vercel

O deploy publica o editor como site estático e uma função Node.js para a Studio Intelligence. O build copia para `dist/` somente os arquivos públicos listados em `scripts/build.mjs` (páginas, estilos, scripts, manifest, ícones e o service worker, que recebe um número de versão do cache). A função `api/intelligence.js` é empacotada separadamente; dados locais, chaves e arquivos ZIP ficam fora dos arquivos públicos.

## Configuração inicial

O projeto [studio-design-teste](https://vercel.com/studio-b1ae/studio-design-teste) já foi criado no workspace Studio. As variáveis e a política de autenticação abaixo permitem sua publicação pelo GitHub Actions.

1. Na Vercel, crie ou vincule um projeto a este repositório. Use a raiz do repositório como **Root Directory** e **Other** como framework. O `vercel.json` define o build e a saída `dist/`.
2. Com Node.js 24, autentique e vincule o projeto localmente:

   ```bash
   npm install --global vercel@69.1.0
   vercel login
   vercel link
   ```

3. Em `.vercel/project.json`, consulte `orgId` e `projectId`.
4. Configure uma [política OIDC da Vercel](https://vercel.com/docs/cli/oidc) que permita ao GitHub Actions receber tokens temporários para o projeto. A política `studio-design-github-actions-production` já foi criada para este repositório.
5. No GitHub, cadastre as três **Repository variables** em **Settings → Secrets and variables → Actions → Variables**:

   | Variável | Valor |
   | --- | --- |
   | `VERCEL_ORG_ID` | `orgId` do projeto vinculado |
   | `VERCEL_PROJECT_ID` | `projectId` do projeto vinculado |
   | `VERCEL_OIDC_POLICY_ID` | ID da política OIDC (`pol_…`) |

   Esses IDs identificam os recursos. A action oficial `vercel/authenticate-cli-action` emite e exporta `VERCEL_TOKEN` durante o job de produção.

6. Habilite GitHub Actions no repositório. Depois do merge deste PR em `main`, o workflow valida o projeto e realiza o primeiro deploy de produção. Também é possível executar **CI e deploy na Vercel → Run workflow**, selecionando `main`.

O ambiente `production` aparece no GitHub Actions. Somente o job de deploy recebe a permissão `id-token: write`.

A política exige o emissor `https://token.actions.githubusercontent.com`, audience `https://github.com/pietrooxzw-dot`, repositório `pietrooxzw-dot/Studio-design-teste`, branch `refs/heads/main`, workflow `.github/workflows/ci-cd.yml` na `main` e ambiente `production`. Seu escopo cobre somente o projeto `studio-design-teste`, com as permissões derivadas dos comandos `deploy` e `env pull (production)`. O token expira em 10 minutos por padrão.

Ao renomear o repositório, a branch, o workflow ou o ambiente, atualize essas condições na política. Ao recriar o projeto ou a política, atualize as variáveis do GitHub.

## Fluxo automático

- PRs para `main`: validação de sintaxe, build estático e testes do build e da API local.
- PRs, inclusive de forks: validação sem acesso às credenciais de deploy.
- Push ou merge em `main`: após a validação, deploy de produção.
- Execução manual na branch `main`: repete a validação e o deploy de produção.

A URL fica no resumo da execução e no ambiente `production` do GitHub. A publicação ocorre somente a partir de `main`; o PR não publica alterações antes do merge. A primeira execução de produção após o merge também verifica a troca de tokens e a publicação na plataforma.

O `vercel.json` atual não desativa o deploy automático da integração Git. Confira nas configurações do projeto de produção se há integração Git ativa, para não manter dois fluxos de publicação.

## Studio Intelligence

A versão online usa o Gemini pela função `api/intelligence.js`. O `vercel.json` encaminha `/api/v1/*` para essa função. Configure `GEMINI_API_KEY` em **Production** e **Preview**, como variável protegida. O modelo padrão é `gemini-3.5-flash-lite`; `GEMINI_MODEL` permite ajustar o modelo no servidor. O cliente não pode trocar o modelo ou o provedor online.

As mensagens do chat são enviadas ao Google; a prancheta e as imagens do editor ficam no navegador. O contexto online é enviado pela sessão do navegador, com até 12 mensagens anteriores e um orçamento de 12 mil caracteres. Ele é limpo ao recarregar a página ou iniciar uma nova conversa. A função não grava histórico no disco da Vercel.

O servidor local continua disponível com `npm start`, em `http://127.0.0.1:8787/`, e mantém o histórico em arquivos, conforme o [guia da IA](../studio-design/intelligence/README.md).

Sem a chave, a interface mostra configuração pendente e o chat retorna `503`; não há resposta simulada ou fallback pago online. Erros de cota são exibidos como `429`. Cada pedido aceito usa duas chamadas: classificação de escopo (até 1024 tokens) e resposta (até 4096 tokens) ou criação vetorial (até 16000 tokens, contando o raciocínio do modelo). Cada chamada tem timeout de até 25 segundos; a função tem duração máxima de 60 segundos. O limitador de 10 pedidos por minuto funciona por instância da função; a cota compartilhada do projeto é controlada pelo Google, não por um contador global da aplicação.

Use um projeto Google AI Studio sem faturamento ativado para manter o uso dentro da cota gratuita. A disponibilidade e os limites variam por projeto e modelo. Consulte a [documentação de preços](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite).

O guardrail é aplicado no servidor local e online: tentativas explícitas de alterar instruções são recusadas antes da rede, um classificador semântico aprova somente design e respostas inválidas são bloqueadas. Pedidos fora do escopo retornam `403 design_only`. Falhas do classificador não liberam o chat. O formato escolhido pelo cliente não dispensa a verificação de escopo.

Logos, banners, posts e stories são composições vetoriais, não fotografias. O Gemini retorna uma cena JSON; `design-art.js` valida tipos, dimensões, números e cores e constrói o SVG com escape de texto e lista fechada de primitivas. SVG/HTML bruto, scripts, eventos e recursos externos não são aceitos. O navegador exibe como imagem e exporta PNG em canvas, sem dependência adicional no servidor. A prancheta só muda se o usuário escolher substituí-la ao abrir a arte. Imagens opcionais usam o FLUX.1 schnell (veja o guia da IA).

Os projetos do editor são salvos no navegador e ficam associados à origem do site. Projetos da versão local não são transferidos automaticamente para o domínio da Vercel.

## Validação local

```bash
npm ci --ignore-scripts
npm run check
npm run build
npm test
```

Para visualizar a saída estática, sirva `dist/` com um servidor HTTP. Para usar a IA local, use `npm start`.

Referências: [configuração de projetos](https://vercel.com/docs/project-configuration/vercel-json), [autenticação OIDC no CI/CD](https://vercel.com/docs/cli/oidc) e [deploy com pipelines externos](https://vercel.com/docs/git/external-pipelines).
