# Deploy na Vercel

O deploy publica o editor como site estático. O build copia somente o HTML, os dois CSS e os dois JavaScript para `dist/`. O backend de IA, os dados locais e os arquivos ZIP ficam fora da publicação.

## Configuração inicial

1. Na Vercel, crie ou vincule um projeto a este repositório. Use a raiz do repositório como **Root Directory** e **Other** como framework. O `vercel.json` define o build e a saída `dist/`.
2. Com Node.js 24, autentique e vincule o projeto localmente:

   ```bash
   npm install --global vercel@69.1.0
   vercel login
   vercel link
   ```

3. Em `.vercel/project.json`, consulte `orgId` e `projectId`.
4. Crie um token na [Vercel](https://vercel.com/account/tokens), de preferência limitado a este projeto.
5. No GitHub, cadastre os três **Repository secrets** em **Settings → Secrets and variables → Actions**:

   | Secret | Valor |
   | --- | --- |
   | `VERCEL_TOKEN` | Token de acesso da Vercel |
   | `VERCEL_ORG_ID` | `orgId` do projeto vinculado |
   | `VERCEL_PROJECT_ID` | `projectId` do projeto vinculado |

   Você também pode cadastrá-los interativamente com `gh secret set NOME_DO_SECRET --repo pietrooxzw-dot/Studio-design-teste`. Os valores não devem entrar no Git.

6. Habilite GitHub Actions no repositório. Depois do merge deste PR em `main`, o workflow valida o projeto e realiza o primeiro deploy de produção. Também é possível executar **CI e deploy na Vercel → Run workflow**, selecionando `main`.

O ambiente `production` aparece no GitHub Actions. Se houver secrets próprios nesse ambiente, eles prevalecem sobre os secrets do repositório.

## Fluxo automático

- PRs para `main`: validação de sintaxe, build estático e testes do build e da API local.
- PRs, inclusive de forks: validação sem acesso às credenciais de deploy.
- Push ou merge em `main`: após a validação, deploy de produção.
- Execução manual na branch `main`: repete a validação e o deploy de produção.

A URL fica no resumo da execução e no ambiente `production` do GitHub. A publicação ocorre somente a partir de `main`; o PR não publica alterações antes do merge.

O `vercel.json` desativa o deploy automático da integração Git da Vercel. Assim, o GitHub Actions controla a publicação e só faz deploy depois dos testes. Não é necessário manter dois fluxos de deploy.

## Studio Intelligence

A IA atual usa um servidor que aceita conexões locais e persiste histórico em arquivos. Esse servidor continua disponível com `npm start`, em `http://127.0.0.1:8787/`, conforme o [guia da IA](../studio-design/intelligence/README.md).

A hospedagem estática da Vercel publica o editor; o chat permanece indisponível nessa versão online. Hospedar a IA exige uma adaptação separada de autenticação, persistência e acesso aos provedores. Variáveis de IA configuradas na Vercel não ativam o backend local automaticamente.

Os projetos do editor são salvos no navegador e ficam associados à origem do site. Projetos da versão local não são transferidos automaticamente para o domínio da Vercel.

## Validação local

```bash
npm ci --ignore-scripts
npm run check
npm run build
npm test
```

Para visualizar a saída estática, sirva `dist/` com um servidor HTTP. Para usar a IA local, use `npm start`.

Referências: [configuração de projetos](https://vercel.com/docs/project-configuration/vercel-json) e [deploy com pipelines externos](https://vercel.com/docs/git/external-pipelines).
