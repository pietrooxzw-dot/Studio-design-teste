# Arquitetura — Studio Intelligence (30.1)

```
 Navegador (Studio Design)                    Computador do usuário
 ┌───────────────────────────┐   HTTP JSON    ┌──────────────────────────────┐
 │ editor (script.js)        │   127.0.0.1    │ intelligence/server (Node)    │
 │ studio-intelligence.js/css│ ─────────────▶ │  app.js  → rotas /api/v1      │
 │  (só página + chat teste) │ ◀───────────── │  security.js (host/origin/    │
 └───────────────────────────┘                │             taxa/redação)     │
                                              │  providers/  ──▶ mock         │
 O editor NÃO fala com a IA.                  │               ──▶ Ollama local │
 Nenhuma chave passa pelo navegador.          │               ──▶ API compat.  │
                                              │  store.js (data/*.json)       │
                                              └──────────────────────────────┘
```
## Decisões
- **Backend separado, sem dependências**: `node:http` + `fetch` nativo. Nada a instalar, nada pago, superfície pequena.
- **Provedor intercambiável**: contrato único `{id,label,kind,describe,chat,check}`. Trocar de modelo/provedor = trocar uma variável ou o seletor da página. Para adicionar um (ex.: Anthropic) basta um arquivo em `providers/` e uma linha em `providers/index.js`.
- **Padrão simulado**: nada real é chamado sem a pessoa configurar e escolher.
- **Frontend isolado**: a página só chama `/api/v1`; todo texto vindo da API entra por `textContent` (sem HTML injetado).
> Desatualizado em parte: a geração de imagem (FLUX) e a abertura da arte no editor já existem.
- **Preparado, não implementado**: `modules/future.js` declara o estado real de RAG, visão, geração de imagem e integração com o editor (todos `available:false`). Pontos de extensão previstos: rota `/api/v1/analyze` (visão), `modules/rag` (índice local), e um adaptador do editor que exporte a prancheta (PNG/SVG) para o backend.

## API v1
| Método e rota | Função |
|---|---|
| GET `/health` | backend vivo |
| GET `/status` | provedor ativo, provedores, capacidades, limites (sem chaves) |
| PUT `/settings` `{provider}` | troca o provedor (persiste em `data/`) |
| POST `/provider/test` | teste real de conexão do provedor ativo |
| POST `/chat` `{message, conversationId?}` | conversa; grava histórico |
| GET `/conversations` · GET/DELETE `/conversations/:id` | histórico local (interface virá na 30.2) |

Erros: `{error:{code,message}}` com mensagens em português, sem detalhes internos nem chaves.
