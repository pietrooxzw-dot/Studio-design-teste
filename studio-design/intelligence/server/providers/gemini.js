'use strict';
const { requestJson } = require('./http');
const { ApiError } = require('../errors');

const API_ROOT = 'https://generativelanguage.googleapis.com/v1beta/models/';

function schemaRejected(error) {
  if (!error || error.code !== 'upstream') return false;
  if (error.httpStatus === 500) return true;
  return error.httpStatus === 400 && /schema|constraint|states|nesting|depth|generationconfig|invalid argument/i.test(String(error.message));
}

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
      // maxOutputTokens do Gemini inclui os tokens de raciocínio; por isso os limites são folgados (ver design-service.js).
      function body(strict) {
        const generationConfig = { maxOutputTokens: request.maxOutputTokens || 1024 };
        let system = request.system;
        if (request.responseSchema) {
          generationConfig.responseMimeType = 'application/json';
          if (strict) generationConfig.responseJsonSchema = request.responseSchema;
          else system += '\nResponda SOMENTE com JSON válido neste formato (sem texto fora do JSON): ' + JSON.stringify(request.responseSchema);
        }
        return JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: request.messages.map(function (message) {
            const images = (message.images || []).map(function (image) { return { inlineData: { mimeType: image.mimeType, data: image.data } }; });
            return { role: message.role === 'assistant' ? 'model' : 'user', parts: [{ text: message.content }].concat(images) };
          }),
          generationConfig
        });
      }
      function call(strict) { return requestJson(modelUrl() + ':generateContent', { method: 'POST', headers: headers(), body: body(strict) }, context()); }
      let response, fallback = false;
      try { response = await call(true); }
      catch (error) {
        // O Google rejeita schemas considerados complexos (muitas propriedades opcionais, listas longas) com HTTP 400/500.
        // Repete UMA vez sem o schema estrito; o JSON continua sendo validado campo a campo pelo servidor. Nada é escondido: o usuário é avisado.
        if (!request.responseSchema || !schemaRejected(error)) throw error;
        console.warn('[studio-intelligence] Gemini recusou o schema estrito; repetindo em modo JSON simples:', error.message);
        fallback = true;
        response = await call(false);
      }
      const candidate = response && response.candidates && response.candidates[0];
      if ((response && response.promptFeedback && response.promptFeedback.blockReason) || (candidate && candidate.finishReason === 'SAFETY')) {
        throw new ApiError(422, 'blocked', 'O Gemini não pôde responder a essa mensagem. Tente reformular.');
      }
      const parts = candidate && candidate.content && candidate.content.parts;
      const content = Array.isArray(parts) ? parts.filter(function (part) {
        return part.thought !== true && typeof part.text === 'string';
      }).map(function (part) { return part.text; }).join('').trim() : '';
      const truncated = candidate && candidate.finishReason === 'MAX_TOKENS';
      if (truncated && (request.responseSchema || !content)) {
        throw new ApiError(502, 'output_truncated', 'O Gemini parou antes de terminar a resposta (limite de tokens, que inclui o raciocínio do modelo). Tente um pedido mais simples.');
      }
      if (!content) throw new ApiError(502, 'bad_response', 'O Gemini retornou uma resposta vazia. Tente uma pergunta mais curta.');
      return { content, model: response.modelVersion || settings.model, usage: response.usageMetadata || null, fallback };
    },
    async check() {
      if (problem()) return { ok: false, detail: problem() };
      await requestJson(modelUrl(), { method: 'GET', headers: headers() }, context());
      return { ok: true, detail: 'Gemini conectado: chave aceita e modelo disponível.' };
    }
  };
}

module.exports = { create, schemaRejected };
