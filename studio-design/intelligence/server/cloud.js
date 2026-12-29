'use strict';
// API stateless para Vercel: a chave fica no servidor e o contexto vem da sessão do navegador.
const { loadConfig } = require('./config');
const { ApiError } = require('./errors');
const { createRateLimiter } = require('./security');
const gemini = require('./providers/gemini');
const { createImageGenerator } = require('./providers/flux');
const { createDesignReply, validateKind } = require('./design-service');
const { FORMATS } = require('./design-art');
const { CAPABILITIES } = require('./modules/future');

function createCloudHandler(options) {
  options = options || {};
  const cfg = loadConfig(options.env || process.env);
  const provider = options.provider || gemini.create(cfg, { timeoutMs: Math.min(cfg.requestTimeoutMs, 25000) });
  const allowRequest = createRateLimiter(Math.min(cfg.rateLimitPerMinute, 10), options.now);

  const images = options.images || createImageGenerator(cfg.images);

  function send(res, status, body) {
    res.writeHead(status, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer'
    });
    res.end(JSON.stringify(body));
  }

  function publicProvider() {
    const info = provider.describe();
    return { id: provider.id, label: provider.label, kind: provider.kind, freeNote: provider.freeNote,
      configured: info.configured, needsKey: true, model: info.model, problem: info.problem };
  }

  function routeOf(req) {
    const url = new URL(req.url, 'https://studio.invalid');
    // A rewrite da Vercel preserva o caminho em um parâmetro explícito.
    const rewritten = req.query && req.query.route !== undefined ? req.query.route : url.searchParams.get('route');
    const route = rewritten !== null && rewritten !== undefined ? rewritten : url.pathname.replace(/^\/api\/v1\//, '');
    if (typeof route !== 'string' || !/^[a-z]+(?:\/[a-z]+)?$/.test(route)) return '';
    return route;
  }

  function sameOrigin(req) {
    if (req.headers['sec-fetch-site'] === 'cross-site') return false;
    if (!req.headers.origin) return true;
    try {
      const origin = new URL(req.headers.origin);
      const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(origin.hostname);
      return origin.host === req.headers.host && (origin.protocol === 'https:' || (local && origin.protocol === 'http:'));
    } catch (_) { return false; }
  }

  async function readBody(req) {
    if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
      throw new ApiError(415, 'bad_content_type', 'Envie uma mensagem no formato JSON.');
    }
    if (req.body !== undefined) {
      const text = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : (typeof req.body === 'string' ? req.body : JSON.stringify(req.body));
      if (Buffer.byteLength(text || '') > cfg.maxBodyBytes) throw new ApiError(413, 'too_large', 'Mensagem grande demais.');
      try { return JSON.parse(text); } catch (_) { throw new ApiError(400, 'bad_json', 'Mensagem inválida.'); }
    }
    return new Promise(function (resolve, reject) {
      let size = 0, oversized = false;
      const chunks = [];
      req.on('data', function (chunk) {
        size += chunk.length;
        if (size > cfg.maxBodyBytes) { oversized = true; chunks.length = 0; }
        if (!oversized) chunks.push(chunk);
      });
      req.on('end', function () {
        if (oversized) return reject(new ApiError(413, 'too_large', 'Mensagem grande demais.'));
        try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
        catch (_) { reject(new ApiError(400, 'bad_json', 'Mensagem inválida.')); }
      });
      req.on('error', function () { reject(new ApiError(400, 'bad_request', 'Requisição inválida.')); });
    });
  }

  function messagesFor(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.message !== 'string' || !body.message.trim()) {
      throw new ApiError(400, 'empty_message', 'Escreva uma mensagem.');
    }
    if (body.message.length > cfg.maxMessageChars) throw new ApiError(400, 'message_too_long', 'A mensagem deve ter até 4000 caracteres.');
    const history = body.messages === undefined ? [] : body.messages;
    if (!Array.isArray(history) || history.length > cfg.contextMessages || history.length % 2 !== 0) {
      throw new ApiError(400, 'bad_context', 'O contexto da conversa é inválido. Inicie uma nova conversa.');
    }
    const messages = history.map(function (message, index) {
      if (!message || message.role !== (index % 2 ? 'assistant' : 'user') || typeof message.content !== 'string' || !message.content.trim() || message.content.length > cfg.maxMessageChars) {
        throw new ApiError(400, 'bad_context', 'O contexto da conversa é inválido. Inicie uma nova conversa.');
      }
      return { role: message.role, content: message.content.trim() };
    });
    while (messages.reduce(function (sum, message) { return sum + message.content.length; }, 0) > 12000) messages.splice(0, 2);
    messages.push({ role: 'user', content: body.message.trim() });
    return messages;
  }

  async function handle(req, res) {
    const route = routeOf(req);
    if (!sameOrigin(req)) throw new ApiError(403, 'bad_origin', 'Origem não permitida.');
    if (req.method === 'GET' && route === 'health') {
      return send(res, 200, { ok: true, service: 'studio-intelligence', version: '0.2.0', mode: 'cloud' });
    }
    if (req.method === 'GET' && route === 'status') {
      const active = publicProvider();
      return send(res, 200, {
        version: '0.2.0', mode: 'cloud', contextMode: 'client', canChangeProvider: false,
        designOnly: true, artifactFormats: FORMATS, imageGeneration: images.enabled,
        active, simulated: false, providers: [active],
        capabilities: CAPABILITIES.map(function (item) {
          return item.id === 'history' ? { id: 'history', label: 'Contexto durante esta conversa', available: true, stage: 'Gemini' } : item;
        }),
        limits: { dailyRequestLimit: null, remoteRequestsToday: null, rateLimitPerMinute: Math.min(cfg.rateLimitPerMinute, 10), maxMessageChars: cfg.maxMessageChars }
      });
    }
    if (req.method !== 'POST' || (route !== 'chat' && route !== 'provider/test')) {
      throw new ApiError(404, 'not_found', 'Rota não encontrada.');
    }
    const body = await readBody(req);
    const messages = route === 'chat' ? messagesFor(body) : null;
    if (route === 'chat') validateKind(body.kind);
    if (!provider.describe().configured) throw new ApiError(503, 'not_configured', 'O assistente está em configuração. Tente novamente mais tarde.');
    if (!allowRequest()) throw new ApiError(429, 'rate_limited_local', 'Muitas mensagens em pouco tempo. Aguarde um minuto.');
    if (route === 'provider/test') {
      const checked = await provider.check();
      return send(res, 200, { provider: provider.id, ok: checked.ok, detail: checked.detail });
    }
    const answer = await createDesignReply({ provider, messages, kind: body.kind, researcher: cfg.research ? options.researcher : null, images });
    return send(res, 200, { reply: { role: 'assistant', content: answer.content, provider: provider.id, model: answer.model, simulated: false }, artifact: answer.artifact, notice: answer.notice });
  }

  function codeText(diagnostic) {
    const parts = ['HTTP ' + diagnostic.httpStatus, diagnostic.providerStatus, diagnostic.reason].filter(Boolean);
    return ' (' + parts.join(', ') + ')';
  }

  function routeLabel(req) {
    try { return routeOf(req) || 'desconhecida'; } catch (_) { return 'desconhecida'; }
  }

  return function handler(req, res) {
    return handle(req, res).catch(function (error) {
      const known = error instanceof ApiError;
      const diagnostic = known ? error.diagnostic : undefined;
      // Log somente no servidor (Vercel > Logs): status HTTP e mensagem original do provedor, sem a chave.
      if (diagnostic) console.warn('[studio-intelligence] Gemini recusou a chamada:', JSON.stringify(Object.assign({ route: routeLabel(req) }, diagnostic)));
      // Padrão seguro: a mensagem interna do erro nunca vai para a tela nesses dois casos.
      const messages = {
        auth: 'A conexão com o Gemini está indisponível. Tente novamente mais tarde.',
        not_found: 'Modelo ou rota não encontrado. Tente novamente mais tarde.'
      };
      if (diagnostic) {
        messages.auth = 'O Google recusou a chamada ao Gemini' + codeText(diagnostic) + '. A chave ou o projeto dela não tem permissão para esta operação. Detalhes nos logs do servidor.';
        messages.not_found = 'O modelo do Gemini não foi encontrado' + codeText(diagnostic) + '. Confira a variável GEMINI_MODEL. Detalhes nos logs do servidor.';
      }
      if (known && error.code === 'upstream') console.warn('[studio-intelligence] Gemini upstream:', error.message);
      send(res, known ? error.status : 500, { error: { code: known ? error.code : 'internal', message: known ? (messages[error.code] || error.message) : 'Não foi possível concluir a mensagem.' } });
    });
  };
}

module.exports = { createCloudHandler };
