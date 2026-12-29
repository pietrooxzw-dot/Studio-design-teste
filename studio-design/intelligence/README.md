# Studio Intelligence — Gemini online e backend local

Backend **independente** da IA do Studio Design. Fica numa pasta própria e **não mistura código de IA com o editor**.
Sem dependências externas (Node.js ≥ 20). No modo local, sem configuração, roda no modo **simulado**. Na Vercel, usa o Gemini e fica indisponível até configurar a chave.

## Gemini na Vercel

1. Crie uma chave no [Google AI Studio](https://aistudio.google.com/api-keys), em um projeto sem faturamento ativado.
2. Cadastre `GEMINI_API_KEY` como variável protegida em **Production** e **Preview** na Vercel. O padrão é `gemini-3.5-flash-lite`.
3. Depois do deploy, abra **Studio Intelligence**, use **Atualizar** e **Testar provedor**, e envie uma mensagem.

A função `api/intelligence.js` atende saúde, status, teste de conexão e chat em `/api/v1`. O contexto da conversa online fica na sessão do navegador; recarregar a página limpa esse contexto. A chave não é enviada ao navegador e não entra no build estático. O histórico persistente em arquivos é exclusivo do servidor local.

O Gemini usa a API nativa `generateContent` com [saídas estruturadas em JSON Schema](https://aistudio.google.com/docs/structured-output). O teste de conexão consulta os metadados do modelo sem gerar texto. O modelo é definido pelo servidor, com opção `GEMINI_MODEL`. Não há fallback automático para outro modelo.

## Design como único escopo e criação de artes

O servidor executa `design-service.js` em ambos os ambientes: bloqueia tentativas explícitas de mudar instruções, classifica semanticamente o pedido e só então gera uma resposta ou arte. Pedidos alheios a design recebem `403 design_only`; se o classificador falhar ou retornar dados inválidos, o chat permanece bloqueado. Selecionar um formato não dispensa esse guardrail. O modo simulado usa regras locais conservadoras, sempre identificado como simulado, e não gera artes.

`POST /api/v1/chat` aceita `message` e, opcionalmente, `kind: auto | logo | banner | post | story`. O classificador pode detectar uma criação automaticamente. O retorno inclui `reply` e, quando há criação, `artifact: { kind, title, width, height, mimeType, svg }`.

| Formato | Tamanho |
| --- | --- |
| Logo | 1024 × 1024 |
| Banner | 1920 × 640 |
| Post | 1080 × 1080 |
| Story | 1080 × 1920 |

O Gemini produz uma cena JSON de até 60 primitivas. `design-art.js` valida e monta um SVG independente, sem scripts, eventos, HTML, fontes externas ou imagens remotas. O chat exibe uma prévia e oferece download em SVG e PNG; a conversão PNG usa canvas no navegador. Logos podem ter fundo transparente. A criação não modifica a prancheta. É geração de composição vetorial, sem fotografia e sem API adicional de imagens.

Uma solicitação aceita usa duas chamadas ao modelo: classificação (até 256 tokens), seguida de orientação (até 1500 tokens) ou criação (até 6000 tokens). O contador diário local registra cada chamada remota, incluindo a classificação. As funções online têm até 60 segundos, com timeout de até 25 segundos por chamada. Ollama e APIs compatíveis precisam seguir o contrato JSON; respostas fora desse contrato são recusadas.

O plano gratuito tem cotas do Google e pode usar o conteúdo para melhorar produtos. O limitador da função é por instância, sem contador global persistente. Veja [preços e condições](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite).

Para usar o mesmo provedor localmente, configure `SI_PROVIDER=gemini`, `GEMINI_API_KEY` e, opcionalmente, `GEMINI_MODEL` no `.env` abaixo.

## O que existe nesta etapa
- API local em `/api/v1`: saúde, status, troca de provedor, teste do provedor, conversa, histórico (backend).
- Provedores plugáveis: **simulado**, **Gemini nativo**, **Ollama (modelo local)** e **API compatível com OpenAI** (Groq, Gemini, OpenRouter, LM Studio…).
- Proteções: só aceita conexões do próprio computador, CORS restrito, limites de taxa e de uso diário, chaves só no servidor.
- Guardrail exclusivo de design no servidor, saídas estruturadas e geração vetorial com download em SVG/PNG.
- Página **Studio Intelligence** no menu do Studio Design (arquivos `studio-intelligence.js/.css`, fora do `script.js` do editor).

## O que NÃO existe ainda (não finja que existe)
Análise visual da prancheta, fotografia gerada, Studio Tips, RAG e edição automática do projeto pela IA. As ideias de design e as artes vetoriais em SVG/PNG já estão disponíveis com um provedor real.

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
2. No `.env`: `SI_PROVIDER=gemini`, `GEMINI_API_KEY=<sua chave>` e, opcionalmente, `GEMINI_MODEL=<modelo com suporte a saída estruturada e cota gratuita>`.
3. Reinicie e use **Testar provedor**. Confira os limites atuais no site (eles mudam).

## Onde fica a chave
Somente em `intelligence/.env` (arquivo local). O navegador nunca recebe a chave: `/api/v1/status` informa apenas "configurada: sim/não".

## Estrutura
```
intelligence/
  server/  index.js · app.js · cloud.js (rotas) · config.js · security.js · store.js · prompts.js · errors.js
           design-service.js (guardrail e criação) · design-art.js (schema e renderer SVG)
           providers/ (mock · gemini · ollama · openai-compatible · http · index)   modules/future.js
  tests/   api · security · providers (servidores FALSOS locais, rotulados [simulado])
  docs/    ARQUITETURA.md · MODELOS.md · SEGURANCA.md
  data/    (local, ignorado pelo Git) settings · history · usage
  .env.example · .gitignore · package.json
```

## Biblioteca de conhecimento e pesquisa de referências (teste)

- `server/knowledge/` + `server/knowledge.js`: o pedido é classificado por palavras-chave (categoria, segmento, direção) e no máximo 10 princípios entram no planejamento da arte.
- `server/research.js`: só quando o pedido cita referências, inspiração, exemplos ou um estilo nomeado. Usa a API do Wikimedia Commons (licenças abertas), envia até 3 miniaturas ao Gemini em memória e usa apenas princípios gerais. Falhou, a criação continua. `SI_RESEARCH=off` desliga.
- O Grounding com Google Search não é usado: não está no plano gratuito para os modelos atuais e os termos restringem analisar os resultados.

## Imagens com FLUX.1 schnell (desligado por padrão)

- Modelo `@cf/black-forest-labs/flux-1-schnell` no Cloudflare Workers AI, pesos sob Apache-2.0.
- Variáveis no servidor: `SI_IMAGES=on`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` (sensível) e, opcional, `SI_IMAGE_DAILY_LIMIT`.
- Gratuito: 10.000 neurons por dia no plano Workers Free; acima disso a chamada falha. Em conta Workers Paid o excedente é cobrado: não use.
- O Gemini decide quando pedir a imagem; uma por peça, atrás de textos e formas editáveis. Falha não interrompe a criação. Sem fallback para outro serviço.
- Limites locais (4/min, 50/dia) valem por instância do servidor.
