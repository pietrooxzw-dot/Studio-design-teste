# Studio Intelligence — backend (Etapa 30.1: fundação)

Backend **independente** da IA do Studio Design. Fica numa pasta própria e **não mistura código de IA com o editor**.
Sem dependências externas (só Node.js ≥ 20; testado no Node 22). **Custo zero por padrão**: sem nenhuma configuração, roda no modo **simulado** (sem chave, sem internet, sem modelo).

## O que existe nesta etapa
- API local em `/api/v1`: saúde, status, troca de provedor, teste do provedor, conversa, histórico (backend).
- Provedores plugáveis: **simulado**, **Ollama (modelo local)** e **API compatível com OpenAI** (Groq, Gemini, OpenRouter, LM Studio…).
- Proteções: só aceita conexões do próprio computador, CORS restrito, limites de taxa e de uso diário, chaves só no servidor.
- Página **Studio Intelligence** no menu do Studio Design (arquivos `studio-intelligence.js/.css`, fora do `script.js` do editor).

## O que NÃO existe ainda (não finja que existe)
Análise de design, criação de ideias, geração de imagens, Studio Tips, RAG, análise visual da prancheta e edição do projeto pela IA. A tela mostra esses itens como "Planejado", sem botões.

## Como rodar (3 comandos)
```bash
cd intelligence
cp .env.example .env        # opcional: sem isso, roda simulado
node server/index.js
```
Abra **http://127.0.0.1:8787/** (o servidor entrega o próprio Studio Design) → menu **Studio Intelligence**.
> Abrindo o `index.html` direto do disco (`file://`) o editor funciona normalmente, mas a IA não conecta: por segurança o backend recusa a origem `file://`.

Testes: `cd intelligence && npm test` (ou `node --test tests/*.test.js`).

## Como ativar IA real (gratuita)
Veja `docs/MODELOS.md` (comparação e escolha) e siga **uma** das opções. **Nunca** coloque chaves em `index.html`, `script.js` ou em arquivos versionados: só no `.env` (ignorado pelo Git).

**Opção A — Ollama (recomendada: gratuito de verdade, offline, privado)**
1. Instale o Ollama (ollama.com) e rode `ollama pull gemma3:4b`.
2. No `.env`: `SI_PROVIDER=ollama` (modelo em `SI_OLLAMA_MODEL`).
3. Reinicie o servidor → na página, **Testar provedor**.

**Opção B — nuvem com plano gratuito (ex.: Gemini via Google AI Studio)**
1. Crie uma chave **sem ativar faturamento** no Google AI Studio.
2. No `.env`: `SI_PROVIDER=openai-compatible`, `SI_OPENAI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai`, `SI_OPENAI_API_KEY=<sua chave>`, `SI_OPENAI_MODEL=<modelo marcado como gratuito no AI Studio>`.
3. Reinicie e use **Testar provedor**. Confira os limites atuais no site (eles mudam).

## Onde fica a chave
Somente em `intelligence/.env` (arquivo local). O navegador nunca recebe a chave: `/api/v1/status` informa apenas "configurada: sim/não".

## Estrutura
```
intelligence/
  server/  index.js · app.js (rotas) · config.js · security.js · store.js · prompts.js · errors.js
           providers/ (mock · ollama · openai-compatible · http · index)   modules/future.js
  tests/   api · security · providers (servidores FALSOS locais, rotulados [simulado])
  docs/    ARQUITETURA.md · MODELOS.md · SEGURANCA.md
  data/    (local, ignorado pelo Git) settings · history · usage
  .env.example · .gitignore · package.json
```
