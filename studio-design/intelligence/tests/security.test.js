'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { start, api } = require('./helpers');
const sec = require('../server/security');
const { parseEnv, loadConfig } = require('../server/config');

test('Host estranho é bloqueado (anti DNS-rebinding)', async function () {
  const s = await start();
  try {
    const r = await new Promise(function (resolve) {
      require('node:http').get({ host: '127.0.0.1', port: s.port, path: '/api/v1/health', headers: { Host: 'evil.example' } }, function (res) { resolve(res.statusCode); });
    });
    assert.equal(r, 403);
  } finally { await s.close(); }
});

test('Origin: localhost permitido; site externo e "null" bloqueados', async function () {
  const s = await start();
  try {
    const ok = await api(s, 'GET', '/api/v1/health', undefined, { Origin: 'http://localhost:8766' });
    assert.equal(ok.status, 200); assert.equal(ok.headers.get('access-control-allow-origin'), 'http://localhost:8766');
    assert.equal((await api(s, 'GET', '/api/v1/health', undefined, { Origin: 'https://evil.example' })).status, 403);
    assert.equal((await api(s, 'GET', '/api/v1/health', undefined, { Origin: 'null' })).status, 403);
    assert.equal((await api(s, 'GET', '/api/v1/health', undefined, { Origin: 'http://localhost.evil.com' })).status, 403);
    const pre = await fetch(s.base + '/api/v1/chat', { method: 'OPTIONS', headers: { Origin: 'http://127.0.0.1:9' } });
    assert.equal(pre.status, 204);
  } finally { await s.close(); }
});

test('só os arquivos do app em lista fechada são servidos', async function () {
  const s = await start();
  try {
    for (const p of ['/.env', '/intelligence/.env.example', '/intelligence/server/config.js', '/../package.json', '/data/settings.json']) {
      const r = await fetch(s.base + p);
      assert.notEqual(r.status, 200, p);
    }
    assert.equal((await fetch(s.base + '/')).status, 200);
    assert.equal((await fetch(s.base + '/script.js')).status, 200);
  } finally { await s.close(); }
});

test('configuração não vaza chaves (toJSON, status, redact)', async function () {
  const KEY = 'gsk_SUPERSECRETKEY1234567890abcdef';
  const cfg = loadConfig({ SI_OPENAI_API_KEY: KEY, SI_OPENAI_BASE_URL: 'https://api.example.com/v1', SI_OPENAI_MODEL: 'm' });
  assert.ok(!JSON.stringify(cfg).includes(KEY));
  const s = await start({ SI_OPENAI_API_KEY: KEY, SI_OPENAI_BASE_URL: 'https://api.example.com/v1', SI_OPENAI_MODEL: 'm' });
  try {
    const st = JSON.stringify((await api(s, 'GET', '/api/v1/status')).json);
    assert.ok(!st.includes(KEY)); assert.ok(st.includes('"configured":true'));
  } finally { await s.close(); }
  assert.ok(!sec.redact('erro com ' + KEY, [KEY]).includes(KEY));
  assert.ok(!sec.redact('Authorization: Bearer abcdefghijklmnop1234').includes('abcdefghijklmnop1234'));
});

test('.env.example sem segredos e .gitignore protege .env e data', function () {
  const root = path.resolve(__dirname, '..');
  const example = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
  const env = parseEnv(example);
  assert.equal(env.SI_OPENAI_API_KEY, '');
  assert.ok(!/(sk-|gsk_|AIza)[A-Za-z0-9_-]{10,}/.test(example));
  const ig = fs.readFileSync(path.join(root, '.gitignore'), 'utf8');
  assert.ok(/^\.env$/m.test(ig)); assert.ok(/^data\/\*$/m.test(ig));
});

test('nenhum arquivo do frontend contém chaves nem referência a variáveis de chave', function () {
  const app = path.resolve(__dirname, '..', '..');
  ['index.html', 'script.js', 'style.css', 'studio-intelligence.js', 'studio-intelligence.css'].forEach(function (f) {
    const p = path.join(app, f); if (!fs.existsSync(p)) return;
    const t = fs.readFileSync(p, 'utf8');
    assert.ok(!/SI_OPENAI_API_KEY/.test(t), f);
    assert.ok(!/(gsk_|AIza|sk-ant-|sk-or-v1)[A-Za-z0-9_-]{16,}/.test(t), f);
  });
});

test('.env é lido sem sobrescrever o ambiente', function () {
  const env = { A: 'real' };
  const p = path.join(require('node:os').tmpdir(), 'si-env-' + process.pid);
  fs.writeFileSync(p, 'A=do_arquivo\nB="com espaco" # c\n# C=x\n');
  require('../server/config').loadEnvFile(p, env); fs.unlinkSync(p);
  assert.equal(env.A, 'real'); assert.equal(env.B, 'com espaco'); assert.equal(env.C, undefined);
});
