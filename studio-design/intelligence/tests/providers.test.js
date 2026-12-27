'use strict';
// ATENÇÃO: estes testes usam servidores FALSOS locais que imitam o formato das APIs (SIMULADOS).
// Eles verificam o nosso código de integração; não provam o funcionamento com um provedor real.
const test = require('node:test');
const assert = require('node:assert/strict');
const { start, api, fakeProvider } = require('./helpers');

test('[simulado] openai-compatible: envia Bearer, system prompt e lê a resposta', async function () {
  const KEY = 'chave-falsa-de-teste-123456';
  const fp = await fakeProvider(function (req, res, seen) {
    res.writeHead(200, { 'content-type': 'application/json' });
    const content = seen.body && seen.body.messages[0].content.includes('classificador de escopo') ? { scope: 'design', action: 'answer' } : { inScope: true, message: 'Sugestão de cores do falso' };
    res.end(JSON.stringify(req.url.endsWith('/models') ? { data: [] } : { model: 'fake-1', choices: [{ message: { content: JSON.stringify(content) } }], usage: { total_tokens: 5 } }));
  });
  const s = await start({ SI_PROVIDER: 'openai-compatible', SI_OPENAI_BASE_URL: fp.url + '/v1', SI_OPENAI_API_KEY: KEY, SI_OPENAI_MODEL: 'fake-1' });
  try {
    const r = await api(s, 'POST', '/api/v1/chat', { message: 'Oi' });
    assert.equal(r.status, 200); assert.equal(r.json.reply.content, 'Sugestão de cores do falso'); assert.equal(r.json.reply.simulated, false);
    const call = fp.seen[1];
    assert.equal(call.url, '/v1/chat/completions'); assert.equal(call.auth, 'Bearer ' + KEY);
    assert.equal(call.body.messages[0].role, 'system'); assert.match(call.body.messages[0].content, /Studio Intelligence/);
    assert.equal(call.body.messages[1].content, 'Oi');
    const t = await api(s, 'POST', '/api/v1/provider/test');
    assert.equal(t.json.ok, true);
    assert.ok(!JSON.stringify(t.json).includes(KEY));
  } finally { await s.close(); await fp.close(); }
});

test('[simulado] openai-compatible: erros 401, 429, 402 e 500 viram mensagens seguras sem a chave', async function () {
  const KEY = 'chave-falsa-de-teste-123456';
  for (const [code, expected, httpStatus] of [[401, 'auth', 502], [429, 'rate_limited', 429], [402, 'payment_required', 502], [500, 'upstream', 502]]) {
    const fp = await fakeProvider(function (req, res) { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: 'falhou com ' + KEY } })); });
    const s = await start({ SI_PROVIDER: 'openai-compatible', SI_OPENAI_BASE_URL: fp.url + '/v1', SI_OPENAI_API_KEY: KEY, SI_OPENAI_MODEL: 'm' });
    try {
      const r = await api(s, 'POST', '/api/v1/chat', { message: 'oi' });
      assert.equal(r.status, httpStatus, String(code)); assert.equal(r.json.error.code, expected);
      assert.ok(!JSON.stringify(r.json).includes(KEY), 'vazou a chave no ' + code);
      assert.ok(!r.json.error.message.includes(KEY));
    } finally { await s.close(); await fp.close(); }
  }
});

test('diagnóstico upstream expõe motivo sanitizado sem chave nem dados pessoais', async function () {
  const { mapStatus } = require('../server/providers/http');
  const KEY = 'AIza0123456789abcdefghijklmnopqrstuvwxyzABCDE';
  const error = mapStatus(400, { error: { message: 'Invalid JSON: ' + KEY + ' for user test@example.com' } }, { label: 'Gemini', secrets: [KEY] });
  assert.equal(error.code, 'upstream');
  assert.match(error.message, /HTTP 400/);
  assert.match(error.message, /Invalid JSON/);
  assert.ok(!error.message.includes(KEY));
  assert.ok(!error.message.includes('test@example.com'));
});

test('openai-compatible: remoto sem HTTPS ou sem chave é recusado antes de qualquer rede', async function () {
  let s = await start({ SI_PROVIDER: 'openai-compatible', SI_OPENAI_BASE_URL: 'http://api.exemplo.com/v1', SI_OPENAI_API_KEY: 'abcdef123456', SI_OPENAI_MODEL: 'm' });
  try { const r = await api(s, 'POST', '/api/v1/chat', { message: 'oi' }); assert.equal(r.status, 503); assert.match(r.json.error.message, /HTTPS/); } finally { await s.close(); }
  s = await start({ SI_PROVIDER: 'openai-compatible', SI_OPENAI_BASE_URL: 'https://api.exemplo.com/v1', SI_OPENAI_MODEL: 'm' });
  try { const r = await api(s, 'POST', '/api/v1/chat', { message: 'oi' }); assert.equal(r.status, 503); assert.match(r.json.error.message, /Chave/); } finally { await s.close(); }
  s = await start({ SI_PROVIDER: 'openai-compatible' });
  try { assert.equal((await api(s, 'POST', '/api/v1/chat', { message: 'oi' })).status, 503); } finally { await s.close(); }
});

test('limite diário protege provedor remoto (não conta o simulado)', async function () {
  // https://localhost:9 é tratado como REMOTO (só http em loopback é local) e a conexão falha na hora, sem sair da máquina.
  const s = await start({ SI_PROVIDER: 'openai-compatible', SI_OPENAI_BASE_URL: 'https://localhost:9/v1', SI_OPENAI_API_KEY: 'abcdef123456', SI_OPENAI_MODEL: 'm', SI_DAILY_REQUEST_LIMIT: '2' });
  try {
    assert.equal((await api(s, 'POST', '/api/v1/chat', { message: 'a' })).status, 502);
    assert.equal((await api(s, 'POST', '/api/v1/chat', { message: 'b' })).status, 502);
    const r = await api(s, 'POST', '/api/v1/chat', { message: 'c' });
    assert.equal(r.status, 429); assert.equal(r.json.error.code, 'daily_limit');
    assert.equal((await api(s, 'GET', '/api/v1/status')).json.limits.remoteRequestsToday, 2);
  } finally { await s.close(); }
  const m = await start({ SI_DAILY_REQUEST_LIMIT: '1' });
  try { for (let i = 0; i < 3; i++) assert.equal((await api(m, 'POST', '/api/v1/chat', { message: 'Que cores usar?' })).status, 200); } finally { await m.close(); }
});

test('[simulado] ollama: usa /api/chat e /api/tags', async function () {
  const fp = await fakeProvider(function (req, res, seen) {
    res.writeHead(200, { 'content-type': 'application/json' });
    const content = seen.body && seen.body.messages[0].content.includes('classificador de escopo') ? { scope: 'design', action: 'answer' } : { inScope: true, message: 'Sugestão de cores local falsa' };
    res.end(JSON.stringify(req.url === '/api/tags' ? { models: [{ name: 'gemma3:4b' }] } : { model: 'gemma3:4b', message: { role: 'assistant', content: JSON.stringify(content) } }));
  });
  const s = await start({ SI_PROVIDER: 'ollama', SI_OLLAMA_URL: fp.url });
  try {
    const r = await api(s, 'POST', '/api/v1/chat', { message: 'oi' });
    assert.equal(r.json.reply.content, 'Sugestão de cores local falsa');
    assert.equal(fp.seen[0].url, '/api/chat'); assert.equal(fp.seen[0].body.stream, false);
    assert.equal((await api(s, 'POST', '/api/v1/provider/test')).json.ok, true);
  } finally { await s.close(); await fp.close(); }
});

test('ollama desligado: erro amigável, não trava', async function () {
  const s = await start({ SI_PROVIDER: 'ollama', SI_OLLAMA_URL: 'http://127.0.0.1:9' });
  try {
    const r = await api(s, 'POST', '/api/v1/chat', { message: 'oi' });
    assert.equal(r.status, 502); assert.equal(r.json.error.code, 'unreachable');
    const t = await api(s, 'POST', '/api/v1/provider/test'); assert.equal(t.json.ok, false);
  } finally { await s.close(); }
});

test('[simulado] timeout do provedor', async function () {
  const fp = await fakeProvider(function () { /* nunca responde */ });
  const s = await start({ SI_PROVIDER: 'ollama', SI_OLLAMA_URL: fp.url, SI_REQUEST_TIMEOUT_MS: '1000' });
  try {
    const r = await api(s, 'POST', '/api/v1/chat', { message: 'oi' });
    assert.equal(r.status, 504); assert.equal(r.json.error.code, 'timeout');
  } finally { await s.close(); fp.srv.closeAllConnections(); await fp.close(); }
});
