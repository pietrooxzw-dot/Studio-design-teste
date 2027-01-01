# opentype.js 2.0.2: alterações locais

`opentype.min.js` é a cópia do pacote npm `opentype.js@2.0.2` (MIT, ver `opentype.LICENSE.txt`) com duas
trocas na **leitura** de variações de fontes (tabela `gvar`):

1. uma variação que declara os próprios pontos com contagem zero vale para todos os pontos (antes usava
   a lista compartilhada e lia os deltas errados);
2. em letras compostas, a quantidade de deltas é a de peças, não a de pontos.

A **aplicação** das variações também falhava (letras como `#`, `@` e as acentuadas saíam deformadas) e é
substituída pelo Studio em `studio-outlines.js` (`fixVariation`). Conferido contra o
`fontTools.varLib.instancer` em 14 fontes variáveis (latim, U+0021 a U+024F): diferença máxima de 1 unidade
da fonte. Ao atualizar a biblioteca, repetir essa comparação.
