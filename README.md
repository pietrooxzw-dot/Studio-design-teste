# Studio Design

Editor gráfico no navegador para criar logotipos, posts, banners e outras peças, com ferramentas vetoriais, camadas e exportação PNG, JPEG, SVG e PDF.

## Executar localmente

Requer Node.js 20 ou superior. Não há dependências externas do editor ou do backend local.

```bash
npm start
```

Abra `http://127.0.0.1:8787/`. O módulo de IA inicia em modo simulado; veja o [guia do Studio Intelligence](studio-design/intelligence/README.md) para configurar um provedor real.

## Seus projetos: salvar, recuperar e guardar

Tudo fica **somente no navegador e no aparelho** em que você usa o editor. Não há contas nem sincronização em nuvem.

- **Salvar** grava o projeto em "Meus projetos". É o que vale como seu trabalho.
- **Salvamento automático** guarda cópias de segurança enquanto você edita (a cada poucos segundos, só quando algo muda). Uma versão nova é criada a cada 2 minutos de edição, até 10 por projeto e 30 projetos. Antes de um Salvar que substitui conteúdo, a versão anterior também é guardada.
- **Recuperação**: se a aba fechar com trabalho não salvo, o editor pergunta antes de restaurar. Se o projeto salvo mudou depois da cópia, ela abre como cópia, sem substituir nada.
- **Versões automáticas** (Configurações, Meus projetos ou menu Arquivo) sempre abrem como cópia.
- **Backup em arquivo**: exporte um projeto ou todos, com as imagens. Restaurar valida o arquivo inteiro, adiciona como projetos novos e não substitui os atuais.

Limites: limpar os dados do site, usar aba anônima ou trocar de aparelho apaga ou esconde tudo, inclusive as cópias automáticas. Guarde backups em arquivo. Fotos de modelos que vêm de um link externo só são guardadas no projeto se puderem ser baixadas na hora de salvar.

## Offline e instalação

Em um endereço `https://` (ou `127.0.0.1`), depois do primeiro acesso completo o editor abre sem internet e pode ser instalado como aplicativo pelo menu do navegador ("Instalar app" ou "Adicionar à tela inicial"). Quando há versão nova aparece um aviso; a troca só acontece quando você toca em **Atualizar**. A Studio Intelligence sempre precisa de internet. O modo offline não vale para o `index.html` aberto direto do disco.

## Studio Intelligence

Usa o Gemini (conversa e composição vetorial) e, quando ligado no servidor, o FLUX.1 schnell (imagem). Antes de disponibilizar a outras pessoas, leia [privacidade e termos](docs/PRIVACIDADE-E-TERMOS.md): há restrições de idade, de tipo de uso e de região.

Na Vercel, a chave do Gemini e as variáveis da imagem ficam **somente no servidor**; o nome delas e o passo a passo estão no [guia da IA](studio-design/intelligence/README.md). Use projetos sem faturamento ativado para ficar dentro das cotas gratuitas.

Peça uma criação na conversa ou selecione **Logo** (1024 × 1024), **Banner** (1920 × 640), **Post** (1080 × 1080) ou **Story** (1080 × 1920). A arte aparece no chat, com download em SVG e PNG. Em **Abrir no editor** você escolhe: novo projeto, nova prancheta ou substituir a prancheta atual. O conteúdo da sua prancheta não é enviado à IA.

## Desenvolvimento e publicação

```bash
npm ci --ignore-scripts
npm run check
npm run build
npm test
```

O build gera `dist/` com os arquivos públicos. Os testes de navegador ficam em [tests/e2e-simulado](tests/e2e-simulado/LEIA-ME.md). Veja o [guia de deploy](docs/DEPLOY.md) e o [de Preview](docs/PREVIEW-VERCEL.md).
