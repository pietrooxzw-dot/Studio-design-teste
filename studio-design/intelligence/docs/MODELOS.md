# Escolha do modelo — Studio Intelligence (30.1)

Pesquisa feita em 26/12/2026. **Limites de planos gratuitos mudam e as fontes divergem**: confirme no site oficial antes de depender de um número.

| Opção | Custo | Visão (imagens) | Observações verificadas |
|---|---|---|---|
| **Ollama + modelos abertos locais** (Gemma 3, Qwen-VL, Llama 3.2 Vision…) | **Zero permanente** (roda no seu PC) | Sim (modelos com visão; ~4–10 GB de VRAM/RAM conforme o modelo) | Offline e privado; qualidade e velocidade dependem do hardware. Visão exige 1–3 GB extras. |
| **Gemini API (Google AI Studio)** | Plano gratuito sem faturamento | Sim | Limites por modelo e variam entre fontes (de ~20 a ~1.500 req/dia); no plano gratuito o Google pode usar o conteúdo para melhorar produtos e desaconselha dados sensíveis. Há modelos só pagos. |
| **Groq** | Plano gratuito sem cartão | Alguns modelos | API compatível com OpenAI; limites por modelo (ex.: ~10–30 req/min); consulte a página de limites da conta. |
| **OpenRouter (`:free`)** | $0 por token nos modelos `:free` | Depende do modelo | 20 req/min e **50 req/dia** sem compra de créditos (1.000/dia após comprar créditos — não usar). A lista de modelos gratuitos muda rápido. |
| **Claude (Anthropic API)** | **Não tem plano gratuito permanente**: só crédito inicial de valor não publicado, depois pré-pago | Sim | Candidato de **maior qualidade**, mas **não habilitado** por exigir custo. Fica preparado como futuro provedor (um arquivo em `providers/`), sem integração irreversível. |

## Recomendação
1. **Principal: Ollama local** (ex.: `gemma3:4b` para texto; modelo com visão quando chegar a análise visual). É a única opção gratuita **de forma permanente** e combina com a proposta do Studio (privado, offline).
2. **Alternativa em nuvem gratuita: Gemini (AI Studio)** pelo adaptador compatível com OpenAI, para quem não tem hardware. Aceitando o ponto de privacidade acima.
3. **Claude**: reavaliar na etapa em que houver orçamento autorizado por você.

Nada disso foi contratado, assinado ou ativado, e nenhuma chave foi pedida.
Os adaptadores foram testados apenas contra **servidores falsos locais**; **nenhum provedor real foi chamado**.
