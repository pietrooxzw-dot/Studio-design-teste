'use strict';
// Ollama: modelos abertos rodando NO PRÓPRIO COMPUTADOR. Gratuito, offline e sem chave.
const { requestJson } = require('./http');
const { ApiError } = require('../errors');

function create(cfg, runtime) {
  const base = cfg.ollama.baseUrl.replace(/\/+$/, '');
  const ctx = function () { return { timeoutMs: runtime.timeoutMs, label: 'Ollama', secrets: [] }; };
  return {
    id: 'ollama',
    label: 'Ollama (modelo local)',
    kind: 'local',
    freeNote: 'Gratuito e offline. Exige instalar o Ollama e baixar um modelo; o desempenho depende do seu computador.',
    describe() { return { configured: true, model: cfg.ollama.model, needsKey: false }; },
    async chat(req) {
      const body = await requestJson(base + '/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ model: req.model || cfg.ollama.model, stream: false, messages: [{ role: 'system', content: req.system }].concat(req.messages) })
      }, ctx());
      const content = body && body.message && body.message.content;
      if (typeof content !== 'string') throw new ApiError(502, 'bad_response', 'Resposta inesperada do Ollama.');
      return { content: content, model: body.model || cfg.ollama.model, usage: null };
    },
    async check() {
      const body = await requestJson(base + '/api/tags', { method: 'GET' }, ctx());
      const names = ((body && body.models) || []).map(function (m) { return m.name; });
      const has = names.some(function (n) { return n === cfg.ollama.model || n.split(':')[0] === cfg.ollama.model.split(':')[0] && cfg.ollama.model.indexOf(':') === -1; });
      return { ok: has, detail: has ? 'Ollama ativo e modelo encontrado.' : 'Ollama ativo, mas o modelo "' + cfg.ollama.model + '" não foi baixado. Rode: ollama pull ' + cfg.ollama.model };
    }
  };
}
module.exports = { create };
