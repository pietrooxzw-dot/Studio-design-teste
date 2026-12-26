# Studio Design

[![CI e deploy na Vercel](https://github.com/pietrooxzw-dot/Studio-design-teste/actions/workflows/ci-cd.yml/badge.svg?branch=main)](https://github.com/pietrooxzw-dot/Studio-design-teste/actions/workflows/ci-cd.yml)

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

O build gera `dist/` com os arquivos públicos do editor. A versão online mantém os projetos no navegador; o backend de IA permanece local.
