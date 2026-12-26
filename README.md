# Studio Design

Editor gráfico no navegador para criar logotipos, posts, banners e outras peças, com ferramentas vetoriais, camadas e exportação PNG/SVG.

## Executar localmente

Requer Node.js 20 ou superior. Não há dependências externas do editor ou do backend local.

```bash
npm start
```

Abra `http://127.0.0.1:8787/`. O módulo de IA inicia em modo simulado; veja o [guia do Studio Intelligence](studio-design/intelligence/README.md) para configurar um provedor real.

## Publicar na Vercel

O [guia de deploy](docs/DEPLOY.md) descreve a autenticação automática do GitHub Actions com tokens temporários da Vercel e o fluxo de publicação: validação nos PRs e produção após merge em `main`.

```bash
npm ci --ignore-scripts
npm run check
npm run build
npm test
```

O build gera `dist/` com os arquivos públicos do editor. A versão online mantém os projetos no navegador e usa uma função da Vercel para conversar com o Gemini.

## Studio Intelligence com Gemini

Na Vercel, configure `GEMINI_API_KEY` em **Production** e **Preview**. O modelo padrão é `gemini-3.5-flash-lite`; a chave fica somente no servidor. Use um projeto Google AI Studio sem faturamento ativado para utilizar sua cota gratuita.

Abra **Studio Intelligence**, selecione **Atualizar** e use **Testar provedor** antes de conversar. O assistente atende exclusivamente pedidos de design, com classificação de escopo no servidor e recusa de outros assuntos e tentativas de alterar suas regras.

Peça uma criação na conversa ou selecione **Logo**, **Banner**, **Post** ou **Story**. Informe marca, textos, estilo e cores; a arte aparece no chat com **Baixar SVG** e **Baixar PNG**. Os tamanhos são, respectivamente, 1024 × 1024, 1920 × 640, 1080 × 1080 e 1080 × 1920. As composições vetoriais são geradas pelo Gemini; o servidor valida cada elemento e o navegador converte o SVG em PNG, preservando transparência.

O contexto da conversa online dura enquanto a página estiver aberta; a prancheta e as imagens do editor não são enviadas. A geração requer um provedor real e usa duas chamadas: classificação e criação. Não depende de uma API paga de geração de imagens.

Para usar o Gemini no servidor local, configure `SI_PROVIDER=gemini` e `GEMINI_API_KEY` em `studio-design/intelligence/.env`. Consulte o [guia da IA](studio-design/intelligence/README.md).
