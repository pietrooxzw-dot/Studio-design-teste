'use strict';
// Servidor HTTP da Studio Intelligence (somente módulos nativos do Node). API em /api/v1.
const crypto = require('node:crypto');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { ApiError } = require('./errors');
const security = require('./security');
const { createStore } = require('./store');
const { createRegistry } = require('./providers');
const { createDesignReply, validateKind } = require('./design-service');
const { FORMATS } = require('./design-art');
const { CAPABILITIES } = require('./modules/future');

const VERSION = '0.1.0';
// Apenas estes arquivos do app são servidos (nunca .env, data/ ou o código do backend).
const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/script.js': ['script.js', 'text/javascript; charset=utf-8'],
  '/studio-intelligence.css': ['studio-intelligence.css', 'text/css; charset=utf-8'],
  '/studio-intelligence.js': ['studio-intelligence.js', 'text/javascript; charset=utf-8'],
  '/studio-backup.js': ['studio-backup.js', 'text/javascript; charset=utf-8'],
  '/reliability.js': ['reliability.js', 'text/javascript; charset=utf-8'],
  '/studio-fonts.js': ['studio-fonts.js', 'text/javascript; charset=utf-8'],
  '/studio-outlines.js': ['studio-outlines.js', 'text/javascript; charset=utf-8'],
  '/vendor/opentype.min.js': ['vendor/opentype.min.js', 'text/javascript; charset=utf-8'],
  '/pwa.js': ['pwa.js', 'text/javascript; charset=utf-8'],
  '/sw.js': ['sw.js', 'text/javascript; charset=utf-8'],
  '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json; charset=utf-8'],
  '/icons/icon-192.png': ['icons/icon-192.png', 'image/png'],
  '/icons/icon-512.png': ['icons/icon-512.png', 'image/png'],
  '/icons/icon-maskable-512.png': ['icons/icon-maskable-512.png', 'image/png'],
  '/icons/apple-touch-icon.png': ['icons/apple-touch-icon.png', 'image/png']
};

// Sem build, a versão do cache offline é calculada na hora: arquivo mudou, cache novo.
function serviceWorker(root) {
  const hash = crypto.createHash('sha256');
  for (const [name] of Object.values(STATIC)) {
    const file = path.join(root, name);
    if (fs.existsSync(file)) hash.update(name).update(fs.readFileSync(file));
  }
  return fs.readFileSync(path.join(root, 'sw.js'), 'utf8').replace('__BUILD_ID__', hash.digest('hex').slice(0, 12));
}

function createApp(cfg) {
  const store = createStore(cfg.dataDir);
  const registry = createRegistry(cfg);
  const allowMinute = security.createRateLimiter(cfg.rateLimitPerMinute);

  function activeSettings() {
    const saved = store.getSettings();
    const id = registry.has(saved.provider) ? saved.provider : (registry.has(cfg.defaultProvider) ? cfg.defaultProvider : 'mock');
    return { provider: id };
  }
  function providerView(p) {
    const d = p.describe();
    return { id: p.id, label: p.label, kind: p.kind, freeNote: p.freeNote, configured: d.configured, needsKey: d.needsKey, model: d.model, problem: d.problem || '' };
  }

  function send(res, status, obj, extra) {
    const body = JSON.stringify(obj);
    res.writeHead(status, Object.assign({
      'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
      'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
      'content-security-policy': "default-src 'none'"
    }, extra || {}));
    res.end(body);
  }
  function readBody(req) {
    return new Promise(function (resolve, reject) {
      const type = String(req.headers['content-type'] || '');
      if (!/^application\/json/i.test(type)) return reject(new ApiError(415, 'bad_content_type', 'Envie JSON (content-type: application/json).'));
      let size = 0; const chunks = [];
      req.on('data', function (c) {
        size += c.length;
        if (size > cfg.maxBodyBytes) { reject(new ApiError(413, 'too_large', 'Requisição grande demais.')); req.destroy(); return; }
        chunks.push(c);
      });
      req.on('end', function () {
        try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); }
        catch (e) { reject(new ApiError(400, 'bad_json', 'JSON inválido.')); }
      });
      req.on('error', function () { reject(new ApiError(400, 'bad_request', 'Requisição inválida.')); });
    });
  }

  const routes = {
    'GET /api/v1/health': async function () { return { status: 200, body: { ok: true, service: 'studio-intelligence', version: VERSION } }; },

    'GET /api/v1/status': async function () {
      const cur = registry.get(activeSettings().provider);
      return { status: 200, body: {
        version: VERSION,
        designOnly: true, artifactFormats: cur.kind === 'simulated' ? {} : FORMATS,
        active: providerView(cur),
        simulated: cur.kind === 'simulated',
        providers: registry.list().map(providerView),
        capabilities: CAPABILITIES.map(function (capability) {
          return capability.requiresRealProvider && cur.kind === 'simulated' ? Object.assign({}, capability, { available: false, stage: 'requer IA real' }) : capability;
        }),
        limits: { dailyRequestLimit: cfg.dailyRequestLimit, remoteRequestsToday: store.getUsageToday(), rateLimitPerMinute: cfg.rateLimitPerMinute, maxMessageChars: cfg.maxMessageChars }
      } };
    },

    'PUT /api/v1/settings': async function (req) {
      const b = await readBody(req);
      if (typeof b.provider !== 'string' || !registry.has(b.provider)) throw new ApiError(400, 'bad_provider', 'Provedor desconhecido.');
      store.saveSettings({ provider: b.provider });
      return { status: 200, body: { active: providerView(registry.get(b.provider)) } };
    },

    'POST /api/v1/provider/test': async function () {
      const p = registry.get(activeSettings().provider);
      try {
        const r = await p.check();
        return { status: 200, body: { provider: p.id, ok: r.ok, detail: r.detail } };
      } catch (e) {
        if (e instanceof ApiError) return { status: 200, body: { provider: p.id, ok: false, detail: e.message } };
        throw e;
      }
    },

    'POST /api/v1/chat': async function (req) {
      const b = await readBody(req);
      if (typeof b.message !== 'string' || !b.message.trim()) throw new ApiError(400, 'empty_message', 'Escreva uma mensagem.');
      if (b.message.length > cfg.maxMessageChars) throw new ApiError(400, 'message_too_long', 'Mensagem longa demais (máximo ' + cfg.maxMessageChars + ' caracteres).');
      validateKind(b.kind);
      let convId = null;
      if (b.conversationId != null) {
        if (!store.isValidId(b.conversationId) || !store.getConversation(b.conversationId)) throw new ApiError(404, 'conversation_not_found', 'Conversa não encontrada.');
        convId = b.conversationId;
      }
      if (!allowMinute()) throw new ApiError(429, 'rate_limited_local', 'Muitas mensagens em pouco tempo. Aguarde um minuto.');
      const p = registry.get(activeSettings().provider);
      const remote = typeof p.remote === 'function' ? p.remote() : p.kind === 'remote';
      if (remote && store.getUsageToday() >= cfg.dailyRequestLimit) {
        throw new ApiError(429, 'daily_limit', 'Limite diário local atingido (' + cfg.dailyRequestLimit + ' chamadas) para proteger sua cota gratuita. Ele reinicia amanhã ou pode ser ajustado em SI_DAILY_REQUEST_LIMIT.');
      }
      const prior = convId ? store.getConversation(convId).messages : [];
      const context = prior.slice(-cfg.contextMessages).map(function (m) { return { role: m.role, content: m.content }; });
      context.push({ role: 'user', content: b.message.trim() });
      const out = await createDesignReply({ provider: p, messages: context, kind: b.kind, researcher: cfg.research ? undefined : null, beforeCall: function (optional) {
        if (!remote) return;
        // A análise de referências é opcional: nunca consome a última chamada, reservada para a criação.
        if (store.getUsageToday() >= cfg.dailyRequestLimit - (optional ? 1 : 0)) throw new ApiError(429, 'daily_limit', 'Limite diário local atingido. Aguarde a renovação da cota.');
        store.addRemoteUse();
      } });
      const conv = store.appendMessages(convId, [
        { role: 'user', content: b.message.trim() },
        { role: 'assistant', content: out.content + (out.artifact ? '\n[Arte ' + out.artifact.kind + ': ' + out.artifact.title + ']' : ''), provider: p.id, model: out.model, simulated: p.kind === 'simulated' }
      ]);
      return { status: 200, body: { conversationId: conv.id, reply: { role: 'assistant', content: out.content, provider: p.id, model: out.model, simulated: p.kind === 'simulated' }, artifact: out.artifact, notice: out.notice } };
    },

    'GET /api/v1/conversations': async function () { return { status: 200, body: { conversations: store.listConversations() } }; }
  };

  async function handle(req, res) {
    const url = new URL(req.url, 'http://localhost');
    if (!security.isHostAllowed(req.headers.host, cfg)) return send(res, 403, { error: { code: 'bad_host', message: 'Host não permitido.' } });

    // Arquivos do app (modo "serve o Studio Design")
    if (req.method === 'GET' && cfg.serveApp && STATIC[url.pathname]) {
      const f = path.join(cfg.appRoot, STATIC[url.pathname][0]);
      if (!fs.existsSync(f)) return send(res, 404, { error: { code: 'not_found', message: 'Arquivo não encontrado.' } });
      res.writeHead(200, { 'content-type': STATIC[url.pathname][1], 'x-content-type-options': 'nosniff', 'cache-control': 'no-cache' });
      return res.end(url.pathname === '/sw.js' ? serviceWorker(cfg.appRoot) : fs.readFileSync(f));
    }
    if (!url.pathname.startsWith('/api/v1/')) return send(res, 404, { error: { code: 'not_found', message: 'Rota não encontrada.' } });

    const origin = req.headers.origin;
    if (!security.isOriginAllowed(origin, cfg)) return send(res, 403, { error: { code: 'bad_origin', message: 'Origem não permitida.' } });
    const cors = origin ? { 'access-control-allow-origin': origin, vary: 'Origin' } : {};
    if (req.method === 'OPTIONS') {
      res.writeHead(204, Object.assign({ 'access-control-allow-methods': 'GET,POST,PUT,DELETE', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '600' }, cors));
      return res.end();
    }
    let handler = routes[req.method + ' ' + url.pathname];
    let param = null;
    const m = url.pathname.match(/^\/api\/v1\/conversations\/([^/]+)$/);
    if (!handler && m) {
      param = m[1];
      if (req.method === 'GET') handler = async function () {
        if (!store.isValidId(param)) throw new ApiError(400, 'bad_id', 'Identificador inválido.');
        const c = store.getConversation(param);
        if (!c) throw new ApiError(404, 'conversation_not_found', 'Conversa não encontrada.');
        return { status: 200, body: c };
      };
      if (req.method === 'DELETE') handler = async function () {
        if (!store.isValidId(param)) throw new ApiError(400, 'bad_id', 'Identificador inválido.');
        if (!store.deleteConversation(param)) throw new ApiError(404, 'conversation_not_found', 'Conversa não encontrada.');
        return { status: 200, body: { deleted: true } };
      };
    }
    if (!handler) return send(res, 404, { error: { code: 'not_found', message: 'Rota não encontrada.' } }, cors);
    try {
      const out = await handler(req);
      return send(res, out.status, out.body, cors);
    } catch (e) {
      if (e instanceof ApiError) return send(res, e.status, { error: { code: e.code, message: e.message } }, cors);
      console.error('[studio-intelligence] erro interno:', security.redact(e && e.message));
      return send(res, 500, { error: { code: 'internal', message: 'Erro interno do servidor.' } }, cors);
    }
  }

  const server = http.createServer(function (req, res) { handle(req, res).catch(function () { try { send(res, 500, { error: { code: 'internal', message: 'Erro interno.' } }); } catch (e) { /* conexão encerrada */ } }); });
  return { server, store, registry };
}

module.exports = { createApp, VERSION };
