'use strict';
// Ponto de entrada: node server/index.js
const path = require('node:path');
const { loadConfig, loadEnvFile, ROOT } = require('./config');
const { createApp } = require('./app');

loadEnvFile(path.join(ROOT, '.env'));
const cfg = loadConfig();
const { server } = createApp(cfg);
server.listen(cfg.port, cfg.host, function () {
  const addr = server.address();
  console.log('Studio Intelligence ativa em http://' + cfg.host + ':' + addr.port + '/');
  console.log('Provedor padrão: ' + cfg.defaultProvider + (cfg.defaultProvider === 'mock' ? ' (SIMULADO, sem custo)' : ''));
  if (cfg.host !== '127.0.0.1' && cfg.host !== 'localhost') console.warn('ATENÇÃO: o servidor não está restrito ao computador local (SI_HOST=' + cfg.host + ').');
});
