# Segurança — Studio Intelligence (30.1)
- **Chaves**: só em `intelligence/.env` (no `.gitignore`). `config.toJSON` oculta a config; `/status` mostra apenas `configured`; mensagens de erro passam por `redact`. Testes verificam ausência de chaves no HTML/JS do app e nas respostas.
- **Rede**: o servidor escuta em `127.0.0.1`. Valida `Host` (anti DNS-rebinding) e `Origin` (só `localhost`/`127.0.0.1` ou a lista `SI_ALLOWED_ORIGINS`). Origem `null` (`file://`) é recusada.
- **Arquivos servidos**: lista fechada (index.html, style.css, script.js, studio-intelligence.*). `.env`, `data/` e o código do backend retornam 404.
- **Entrada**: JSON obrigatório, corpo ≤ 64 KB, mensagem ≤ 4000 caracteres, IDs de conversa validados.
- **Custo**: provedor padrão é simulado; remoto exige HTTPS + chave; limite local de chamadas/dia (`SI_DAILY_REQUEST_LIMIT`) e por minuto. Isso **protege a cota gratuita, mas não garante** que o provedor não cobre (ex.: se você ativar faturamento lá). Confira sempre as condições do provedor.
- **Privacidade**: o histórico fica em `data/` neste computador. Em provedores de nuvem, o texto das mensagens é enviado ao provedor (planos gratuitos podem usar os dados para melhorar produtos; não envie informação sensível).
- **Limitações**: sem autenticação de usuário (uso local, uma pessoa); não revisado por terceiros; não exponha a porta na internet.
