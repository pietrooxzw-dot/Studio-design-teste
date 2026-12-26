'use strict';
const { requestJson } = require('./http');
const { ApiError } = require('../errors');

const API_ROOT = 'https://generativelanguage.googleapis.com/v1beta/models/';

function create(cfg, runtime) {
  const settings = cfg.gemini;
  function problem() {
    if (!settings.apiKey) return 'A conexão com o Gemini ainda não foi configurada.';
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,100}$/.test(settings.model)) return 'O modelo Gemini configurado é inválido.';
    return '';
  }
  function context() { return { timeoutMs: runtime.timeoutMs, label: 'Google Gemini', secrets: [settings.apiKey] }; }
  function headers() { return { 'content-type': 'application/json', 'x-goog-api-key': settings.apiKey }; }
  function modelUrl() { return API_ROOT + encodeURIComponent(settings.model); }
  return {
    id: 'gemini',
    label: 'Google Gemini',
    kind: 'remote',
    freeNote: 'Uso sujeito às cotas e condições do Google AI Studio.',
    remote() { return true; },
    describe() { return { configured: !problem(), model: settings.model, needsKey: true, problem: problem() }; },
    async chat(request) {
      if (problem()) throw new ApiError(503, 'not_configured', problem());
      const generationConfig = { maxOutputTokens: request.maxOutputTokens || 1024 };
      if (request.responseSchema) {
        generationConfig.responseMimeType = 'application/json';
        generationConfig.responseJsonSchema = request.responseSchema;
      }
      const response = await requestJson(modelUrl() + ':generateContent', {
        method: 'POST', headers: headers(),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: request.system }] },
          contents: request.messages.map(function (message) {
            return { role: message.role === 'assistant' ? 'model' : 'user', parts: [{ text: message.content }] };
          }),
          generationConfig
        })
      }, context());
      const candidate = response && response.candidates && response.candidates[0];
      if ((response && response.promptFeedback && response.promptFeedback.blockReason) || (candidate && candidate.finishReason === 'SAFETY')) {
        throw new ApiError(422, 'blocked', 'O Gemini não pôde responder a essa mensagem. Tente reformular.');
      }
      const parts = candidate && candidate.content && candidate.content.parts;
      const content = Array.isArray(parts) ? parts.filter(function (part) {
        return part.thought !== true && typeof part.text === 'string';
      }).map(function (part) { return part.text; }).join('').trim() : '';
      if (!content) throw new ApiError(502, 'bad_response', 'O Gemini retornou uma resposta vazia. Tente uma pergunta mais curta.');
      return { content, model: response.modelVersion || settings.model, usage: response.usageMetadata || null };
    },
    async check() {
      if (problem()) return { ok: false, detail: problem() };
      await requestJson(modelUrl(), { method: 'GET', headers: headers() }, context());
      return { ok: true, detail: 'Gemini conectado: chave aceita e modelo disponível.' };
    }
  };
}

module.exports = { create };
