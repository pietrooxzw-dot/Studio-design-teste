# Privacidade, idade e termos (Studio Intelligence)

Levantamento de 30/12/2026, a partir das páginas oficiais. Não é parecer jurídico. Condições mudam: confira antes de abrir o produto a outras pessoas. Nenhuma integração foi alterada ou removida.

## O que sai do aparelho
| Destino | O que recebe | Quando |
| --- | --- | --- |
| Google (Gemini) | Mensagens do chat e até 12 anteriores | Ao usar a IA |
| Cloudflare (FLUX.1 schnell) | Descrição da imagem escrita pelo Gemini | Quando a peça usa imagem |
| Wikimedia Commons | Termos de busca de referências | Quando o pedido cita referências ou estilo |
| Vercel | Requisições ao site e à função | Sempre que o site é acessado online |

Projetos, imagens e versões automáticas não são enviados.

## Google Gemini API ([termos](https://ai.google.dev/gemini-api/terms), vigentes desde 23/03/2026)
- Uso da API exige 18 anos ou mais. O adulto responsável deve ser o titular da conta e das chaves.
- A API não pode ser usada em aplicativo **direcionado a menores de 18 ou que provavelmente seja acessado por eles**. Ter um adulto administrando a conta não resolve este ponto, que se refere a quem usa o aplicativo.
- Os termos descrevem o serviço como voltado a uso profissional ou empresarial, não de consumo.
- No plano gratuito, o Google pode usar o conteúdo para melhorar produtos e revisores humanos podem lê-lo. Não enviar dados pessoais, sensíveis ou confidenciais.
- Para usuários no Espaço Econômico Europeu, Suíça e Reino Unido, só são permitidos os serviços pagos.

## Cloudflare Workers AI e FLUX.1 schnell
- A Cloudflare informa que [não treina modelos com o conteúdo](https://developers.cloudflare.com/workers-ai/platform/data-usage/) e que a inferência comum não retém dados.
- A política de privacidade em vigor diz que os serviços não se destinam a menores de 18; a Cloudflare [anunciou](https://blog.cloudflare.com/terms-and-privacy-policy-update/) o limite de 16 anos a partir de 15/01/2027, sujeito à lei local.
- O modelo [FLUX.1 schnell](https://huggingface.co/black-forest-labs/FLUX.1-schnell) tem licença Apache-2.0, com usos proibidos (entre eles prejudicar menores e criar imagens íntimas sem consentimento). A página do modelo na Cloudflare aponta para os [termos da Black Forest Labs](https://bfl.ai/legal/terms-of-service), que exigem 18 anos para os serviços deles; não está claro se alcançam o uso via Cloudflare.

## Outros pontos
- O plano Hobby da Vercel é para uso pessoal e não comercial.
- No Brasil, o ECA Digital ([Lei 15.211/2025](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15211.htm), em vigor desde 17/03/2026) alcança produtos de acesso provável por crianças e adolescentes. A LGPD também se aplica.

## Decisão pendente do responsável
1. **Manter como teste restrito** (recomendado por agora): IA usada só por adultos, em Preview protegido; sem divulgação pública da IA.
2. **IA desligada na versão pública**: o editor é publicado sem a IA para o público geral.
3. **Público adulto e profissional**: declarar 18+, termos e política de privacidade, verificação adequada de idade e orientação jurídica. Uma caixa "tenho 18 anos" sozinha pode não bastar.
4. **Outro provedor ou modelo local (Ollama)**: avaliar os termos; o modelo local não envia dados, mas não funciona na versão online.
