# Etapa 2 — Precisão: análise e plano (31/12/2026)

## Estado atual
| Item | Hoje | Trabalho |
|---|---|---|
| V1 fontes | Só fontes do computador (lista fixa) | Importar, guardar em IndexedDB, incluir no backup |
| E1 booleanas | Máscara de pixels + vetorização (aproximado) | Geometria vetorial (Paper.js) |
| E2 texto em curvas | Existe, por rastreamento de pixels | Contornos reais (opentype.js). Fontes do sistema não entregam o arquivo |
| P1 PDF | Uma imagem JPEG por página | Vetorial (jsPDF + svg2pdf.js) |
| P2/E8 medidas | Só px | mm/cm com DPI de exportação separado |
| E7 formas | Sem parâmetros | Controles numéricos |
| E3 imagens | Limite de 4 MB | Medir memória antes de mudar |
| C8 código | script.js com ~13,6 mil linhas | Recursos novos em arquivos próprios; sem reescrita ampla |

## Bibliotecas candidatas (registro npm; tamanho é do pacote descompactado, não do que o app carregará)
- paper 0.17.1 — MIT — 9,4 MB
- opentype.js 2.0.2 — MIT — 3,7 MB
- jspdf 4.2.1 — MIT — 30 MB (depende de fflate, fast-png, @babel/runtime)
- svg2pdf.js 2.10.0 — MIT — 2,7 MB
Todas serão locais (funcionam offline); o tamanho real carregado é medido antes de incluir.

## Ordem
1. Atualização do app instalado  2. V1  3. E2 (depende de V1)  4. E1  5. P2/E8  6. P1 (depende de V1 e E2)  7. E7  8. E3  9. C8

## Riscos
- Projetos antigos: campos novos sempre opcionais; validador de backup precisa aceitá-los.
- Booleanas: caminhos abertos, furos e formas giradas.
- PDF: gradientes, sombras, filtros e máscaras podem não ter equivalente vetorial.
- Offline: cada arquivo novo precisa entrar em `sw.js` e `scripts/build.mjs`.
- Fontes: a licença é de quem importa; o arquivo fica no aparelho e no backup.

## Atualização contínua do PWA
- Origem estável (instalar só aqui): https://studio-design-30-2-teste-git-deploy-30-2-teste-studio-b1ae.vercel.app
  Cada push na branch publica nessa mesma origem. Os endereços com código aleatório são fixos e nunca atualizam.
- O app verifica ao abrir, ao voltar para a janela, ao reconectar, a cada 30 min e por Ajuda/menu › Verificar atualizações.
- Nada troca sozinho: "Atualizar agora" guarda uma cópia e recarrega.
- Dados ficam na origem (IndexedDB/localStorage); atualizar não os apaga. Mudar de origem exige backup e restauração.
- O Preview tem a proteção de login da Vercel: se a sessão vencer, o app pede para entrar de novo.
- Renomear a branch ou o projeto muda o endereço.
- Produção: não alterada. Uma origem de produção é decisão futura, com autorização.

## V1 — Fontes importadas (feito em 31/12/2026)
- TTF, OTF e WOFF até 5 MB, no máximo 40 arquivos. WOFF2 e TTC são recusados.
- Sem biblioteca: `FontFace` do navegador valida e desenha; `studio-fonts.js` lê só nome, peso e estilo. opentype.js (MIT) fica para o E2.
- Guardadas no IndexedDB `studio-design-fonts`, separado dos projetos; atualizar o app não apaga.
- Vão no backup dos projetos que as usam. SVG exportado leva a fonte embutida (atenção à licença).
- Não há texto/sincronização em servidor: os arquivos não saem do aparelho.
- Limites: Studio Intelligence não usa fontes importadas.

## E2 — Texto em curvas (entregue, aguardando avaliação manual)

- `studio-outlines.js` lê o arquivo da fonte com opentype.js 2.0.2 (MIT, copiado em `vendor/`, ~180 KB, carregado só no primeiro uso, disponível offline) e cria um caminho editável por letra, agrupados. Nenhum pixel é rastreado.
- As posições das letras vêm do próprio navegador (mesmo `<text>` da exportação), preservando alinhamento, espaçamento, rotação, espelhamento e texto em caminho/área.
- A biblioteca tinha dois erros com fontes variáveis, corrigidos (ver `vendor/opentype.PATCH.md`).
- Limites: fontes do sistema só no Chrome/Edge de computador (com permissão); no celular é preciso importar o arquivo. WOFF2 não é aceito. Negrito artificial vira contorno. Emoji e escritas complexas não são suportados. Texto com degradê, sombra, esmaecimento ou máscara vira um único caminho. Texto em caminho não recebe sublinhado/tachado. Até 600 letras por vez. O PDF do Studio continua sendo imagem (P1).
