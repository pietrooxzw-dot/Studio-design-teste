# E2E SIMULADO (Chromium)
Sobe o handler cloud REAL + provedor Gemini REAL do projeto, mas o **Google é falso** (fetch interceptado no servidor).
NÃO prova que o Gemini real funciona. Uso (requer Playwright): `node server.cjs &` (porta 8791) e depois `node t.js`, `t2.js`, `t3.js`, `t4.js`, `t5.js`, `t7.js`, `t8.js`, `t12.js`. `t6.js` sobe o próprio servidor com o build.

- **Com IA simulada** (Google e Cloudflare falsos): t, t2, t3, t8.
- **Editor real no Chromium, sem IA**: t5 (salvamento, recuperação, backup), t6 (offline e atualização), t7 (celular **emulado**, não é aparelho físico).
- **Cliques reais nas ferramentas** (sem IA): t9 (formas, biblioteca, destaque único, renomear; online e offline; sobe o próprio servidor com o build).
- **Atualização contínua** (sem IA): t10 (publica versões novas na mesma origem; sobe o próprio servidor).
- **Fontes importadas** (sem IA): t11 (TTF/OTF/WOFF, offline, backup, remoção, celular emulado; fontes de teste próprias em `tests/fixtures/fonts`).
- **Texto em curvas** (sem IA): t12 (fontes do sistema e importadas, fidelidade visual, nós, desfazer, exportação, reabrir).
