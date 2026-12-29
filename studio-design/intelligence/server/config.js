'use strict';
// Configuração da Studio Intelligence. Lê variáveis de ambiente e o arquivo .env (local, fora do Git).
// As chaves ficam SOMENTE na memória do processo: nunca são enviadas ao navegador nem escritas em log.
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function parseEnv(text) {
  const out = {};
  String(text || '').split(/\r?\n/).forEach(function (line) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith('#')) return;
    let v = m[2];
    const q = v.match(/^(["'])(.*?)\1(?:\s+#.*)?$/);
    if (q) v = q[2];
    else v = v.replace(/\s+#.*$/, '');
    out[m[1]] = v;
  });
  return out;
}

function loadEnvFile(file, env) {
  env = env || process.env;
  if (!fs.existsSync(file)) return false;
  const parsed = parseEnv(fs.readFileSync(file, 'utf8'));
  Object.keys(parsed).forEach(function (k) { if (env[k] === undefined) env[k] = parsed[k]; });
  return true;
}

function bool(v, d) { if (v === undefined || v === '') return d; return /^(1|true|yes|sim|on)$/i.test(String(v)); }
function int(v, d, min, max) {
  const n = parseInt(v, 10);
  if (!Number.isFinite(n)) return d;
  return Math.min(max, Math.max(min, n));
}
function list(v) { return String(v || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean); }

function loadConfig(env) {
  env = env || process.env;
  const cfg = {
    root: ROOT,
    appRoot: path.resolve(ROOT, '..'),
    host: env.SI_HOST || '127.0.0.1',
    port: int(env.SI_PORT, 8787, 0, 65535),
    serveApp: bool(env.SI_SERVE_APP, true),
    dataDir: env.SI_DATA_DIR ? path.resolve(env.SI_DATA_DIR) : path.join(ROOT, 'data'),
    allowedOrigins: list(env.SI_ALLOWED_ORIGINS),
    allowedHosts: list(env.SI_ALLOWED_HOSTS),
    maxBodyBytes: 64 * 1024,
    maxMessageChars: 4000,
    contextMessages: 12,
    requestTimeoutMs: int(env.SI_REQUEST_TIMEOUT_MS, 60000, 1000, 300000),
    rateLimitPerMinute: int(env.SI_RATE_LIMIT_PER_MINUTE, 20, 1, 600),
    dailyRequestLimit: int(env.SI_DAILY_REQUEST_LIMIT, 200, 1, 100000),
    research: bool(env.SI_RESEARCH, true),
    defaultProvider: env.SI_PROVIDER || (env.GEMINI_API_KEY ? 'gemini' : 'mock'),
    gemini: {
      apiKey: String(env.GEMINI_API_KEY || '').trim(),
      model: env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
    },
    images: {
      enabled: bool(env.SI_IMAGES, false),
      accountId: String(env.CLOUDFLARE_ACCOUNT_ID || '').trim(),
      apiToken: String(env.CLOUDFLARE_API_TOKEN || '').trim(),
      dailyLimit: int(env.SI_IMAGE_DAILY_LIMIT, 50, 1, 150)
    },
    ollama: {
      baseUrl: env.SI_OLLAMA_URL || 'http://127.0.0.1:11434',
      model: env.SI_OLLAMA_MODEL || 'gemma3:4b'
    },
    openai: {
      baseUrl: (env.SI_OPENAI_BASE_URL || '').replace(/\/+$/, ''),
      apiKey: env.SI_OPENAI_API_KEY || '',
      model: env.SI_OPENAI_MODEL || ''
    }
  };
  // Impede que a configuração (com a chave) seja serializada por acidente.
  Object.defineProperty(cfg, 'toJSON', { value: function () { return '[config oculta]'; }, enumerable: false });
  return cfg;
}

module.exports = { loadConfig, loadEnvFile, parseEnv, ROOT };
