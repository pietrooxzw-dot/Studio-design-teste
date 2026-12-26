'use strict';
// Qualquer serviço com a API "chat/completions" no formato OpenAI: Groq, Gemini (modo compatível), OpenRouter, LM Studio...
// A chave vem só do .env. Regras de segurança: serviços remotos exigem HTTPS e chave; local (loopback) não exige.
const { requestJson } = require('./http');
const { ApiError } = require('../errors');

function isLoopback(url) { return /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/.test(url); }

function create(cfg, runtime) {
  const o = cfg.openai;
  function problem() {
    if (!o.baseUrl) return 'Endereço do provedor não configurado (SI_OPENAI_BASE_URL).';
    if (!/^https:\/\//.test(o.baseUrl) && !isLoopback(o.baseUrl)) return 'Provedores remotos precisam usar HTTPS.';
    if (!o.model) return 'Modelo não configurado (SI_OPENAI_MODEL).';
    if (!isLoopback(o.baseUrl) && !o.apiKey) return 'Chave não configurada (SI_OPENAI_API_KEY).';
    return '';
  }
  function headers() {
    const h = { 'content-type': 'application/json' };
    if (o.apiKey) h.authorization = 'Bearer ' + o.apiKey;
    return h;
  }
  const ctx = function () { return { timeoutMs: runtime.timeoutMs, label: 'API compatível', secrets: [o.apiKey] }; };
  return {
    id: 'openai-compatible',
    label: 'API compatível com OpenAI',
    kind: 'remote',
    freeNote: 'Use apenas planos gratuitos (ex.: Groq, Gemini, OpenRouter com modelos :free). Os limites mudam; confira no site do provedor.',
    remote() { return !isLoopback(o.baseUrl); },
    describe() {
      return { configured: problem() === '', model: o.model || '', needsKey: !isLoopback(o.baseUrl || 'https://x'), problem: problem() };
    },
    async chat(req) {
      const p = problem();
      if (p) throw new ApiError(503, 'not_configured', p);
      const body = await requestJson(o.baseUrl + '/chat/completions', {
        method: 'POST', headers: headers(),
        body: JSON.stringify({ model: req.model || o.model, messages: [{ role: 'system', content: req.system }].concat(req.messages), stream: false })
      }, ctx());
      const choice = body && body.choices && body.choices[0];
      const content = choice && choice.message && choice.message.content;
      if (typeof content !== 'string') throw new ApiError(502, 'bad_response', 'Resposta inesperada do provedor.');
      return { content: content, model: body.model || o.model, usage: body.usage || null };
    },
    async check() {
      const p = problem();
      if (p) return { ok: false, detail: p };
      await requestJson(o.baseUrl + '/models', { method: 'GET', headers: headers() }, ctx());
      return { ok: true, detail: 'Provedor respondeu e a chave foi aceita.' };
    }
  };
}
module.exports = { create };
