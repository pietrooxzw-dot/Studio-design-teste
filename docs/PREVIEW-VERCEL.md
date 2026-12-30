# Preview da Vercel e GEMINI_API_KEY

## Como a chave deve ser configurada
A chave existe **somente** como variável de ambiente na Vercel — nunca no código, em commits, em logs ou no chat.

1. Vercel → o projeto → **Settings → Environment Variables**.
2. Nome: `GEMINI_API_KEY`. Valor: sua chave. Marque **Sensitive**.
3. Em *Environments*, marque **Preview** (e Production somente quando você decidir).
4. Opcional: `GEMINI_MODEL` (padrão `gemini-3.5-flash-lite`).
5. Variáveis só valem para deploys NOVOS: rode o workflow do PR de novo depois de salvar.

O backend (`studio-design/intelligence/server/config.js`) lê `GEMINI_API_KEY`; se existir, o provedor padrão passa a ser `gemini`.

## Como o Preview é gerado
O PR roda o job `preview` do workflow `ci-cd.yml`: `vercel pull --environment=preview` → `vercel build` → `vercel deploy --prebuilt` (**sem `--prod`**). A produção só é publicada pelo job `deploy`, que roda apenas em push na `main`.
O job confere apenas o *nome* `GEMINI_API_KEY` no ambiente Preview e consulta `/api/v1/status` (campo booleano `configured`), sem nunca imprimir o valor.

## Pré-requisitos que só o dono consegue conferir
- Variáveis do repositório `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `VERCEL_OIDC_POLICY_ID`.
- A política OIDC da Vercel precisa aceitar execuções de *pull_request* deste repositório (não só `main`).
- Se o projeto tiver Deployment Protection, abra o Preview logado na Vercel.

## Branch de testes
A branch `deploy/30-2-teste` está ligada ao projeto de testes `studio-design-30-2-teste`: cada push gera um Preview pela integração Git, sem passar pelo fluxo de produção.
