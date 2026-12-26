'use strict';
// Registro de provedores. Para adicionar um novo provedor (ex.: Anthropic) basta criar um módulo
// com a mesma interface (id, label, kind, describe, chat, check) e registrá-lo aqui. Nada mais muda.
const mock = require('./mock');
const ollama = require('./ollama');
const openai = require('./openai-compatible');
const gemini = require('./gemini');

function createRegistry(cfg) {
  const runtime = { timeoutMs: cfg.requestTimeoutMs };
  const all = [mock.create(cfg, runtime), gemini.create(cfg, runtime), ollama.create(cfg, runtime), openai.create(cfg, runtime)];
  const byId = {};
  all.forEach(function (p) { byId[p.id] = p; });
  return {
    list() { return all; },
    get(id) { return byId[id] || null; },
    has(id) { return Object.prototype.hasOwnProperty.call(byId, id); }
  };
}
module.exports = { createRegistry };
