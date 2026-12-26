'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { create } = require('../server/providers/gemini');
const { loadConfig } = require('../server/config');
const { start, api } = require('./helpers');

const KEY = 'test-gemini-key-not-a-real-credential';
function provider(timeoutMs) { return create(loadConfig({ GEMINI_API_KEY: KEY }), { timeoutMs: timeoutMs || 1000 }); }
function json(body, status) { return new Response(JSON.stringify(body), { status: status || 200, headers: { 'content-type': 'application/json' } }); }

test('Gemini envia a chave só no cabeçalho e converte o histórico para generateContent', async function (t) {
  const seen = [];
  t.mock.method(global, 'fetch', async function (url, options) {
    seen.push({ url, options });
    return json({ candidates: [{ content: { parts: [{ thought: true, text: 'pensamento privado' }, { text: 'Use duas cores.' }] } }], modelVersion: 'gemini-3.5-flash-lite', usageMetadata: { totalTokenCount: 30 } });
  });
  const result = await provider().chat({ system: 'Ajude com design.', messages: [{ role: 'user', content: 'Quais cores?' }, { role: 'assistant', content: 'Qual estilo?' }, { role: 'user', content: 'Minimalista.' }] });
  assert.equal(result.content, 'Use duas cores.');
  assert.equal(seen.length, 1);
  assert.equal(seen[0].options.headers['x-goog-api-key'], KEY);
  assert.ok(!seen[0].url.includes(KEY));
  assert.equal(seen[0].url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
  const body = JSON.parse(seen[0].options.body);
  assert.deepEqual(body.systemInstruction.parts, [{ text: 'Ajude com design.' }]);
  assert.deepEqual(body.contents.map(function (item) { return item.role; }), ['user', 'model', 'user']);
  assert.equal(body.generationConfig.maxOutputTokens, 1024);
});

test('Gemini sem chave fica indisponível e não faz chamadas externas nem fallback', async function (t) {
  const fetch = t.mock.method(global, 'fetch', function () { throw new Error('Não deveria chamar a rede'); });
  const p = create(loadConfig({}), { timeoutMs: 1000 });
  assert.equal(p.describe().configured, false);
  await assert.rejects(p.chat({ messages: [] }), function (error) { return error.code === 'not_configured'; });
  assert.equal((await p.check()).ok, false);
  assert.equal(fetch.mock.callCount(), 0);
});

test('Gemini aplica JSON Schema e orçamento de saída fornecidos pelo serviço de design', async function (t) {
  const seen = [];
  t.mock.method(global, 'fetch', async function (_, options) { seen.push(JSON.parse(options.body)); return json({ candidates: [{ content: { parts: [{ text: '{"scope":"design","action":"answer"}' }] } }] }); });
  const schema = { type: 'object', properties: { scope: { type: 'string' } }, required: ['scope'] };
  await provider().chat({ system: 'Classifique o escopo.', messages: [{ role: 'user', content: 'Qual paleta?' }], responseSchema: schema, maxOutputTokens: 256 });
  assert.deepEqual(seen[0].generationConfig, { maxOutputTokens: 256, responseMimeType: 'application/json', responseJsonSchema: schema });
});

test('teste de conexão do Gemini consulta o modelo sem gerar conteúdo', async function (t) {
  const calls = [];
  t.mock.method(global, 'fetch', async function (url, options) { calls.push({ url, options }); return json({ name: 'models/gemini-3.5-flash-lite' }); });
  assert.equal((await provider().check()).ok, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.method, 'GET');
  assert.ok(!calls[0].url.includes('generateContent'));
});

test('Gemini trata quota, autenticação e falhas sem expor a chave ou repetir chamadas', async function (t) {
  for (const [status, code] of [[401, 'auth'], [403, 'auth'], [404, 'not_found'], [429, 'rate_limited'], [500, 'upstream']]) {
    const fetch = t.mock.method(global, 'fetch', async function () { return json({ error: { message: 'Erro com a chave ' + KEY } }, status); });
    await assert.rejects(provider().chat({ system: 'Design', messages: [{ role: 'user', content: 'oi' }] }), function (error) {
      assert.equal(error.code, code);
      assert.ok(!error.message.includes(KEY));
      return true;
    });
    assert.equal(fetch.mock.callCount(), 1);
    fetch.mock.restore();
  }
});

test('Gemini diferencia bloqueio de segurança, resposta vazia e timeout', async function (t) {
  const fetch = t.mock.method(global, 'fetch', async function () { return json({ promptFeedback: { blockReason: 'SAFETY' } }); });
  await assert.rejects(provider().chat({ system: '', messages: [] }), function (error) { return error.code === 'blocked' && error.status === 422; });
  fetch.mock.restore();
  const empty = t.mock.method(global, 'fetch', async function () { return json({ candidates: [] }); });
  await assert.rejects(provider().chat({ system: '', messages: [] }), function (error) { return error.code === 'bad_response'; });
  empty.mock.restore();
  t.mock.method(global, 'fetch', function (_, options) {
    return new Promise(function (_, reject) { options.signal.addEventListener('abort', function () { reject(new DOMException('Timeout', 'AbortError')); }); });
  });
  await assert.rejects(provider(5).chat({ system: '', messages: [] }), function (error) { return error.code === 'timeout' && error.status === 504; });
});

test('API local também usa o Gemini nativo e preserva histórico e limites existentes', async function (t) {
  const network = global.fetch;
  t.mock.method(global, 'fetch', async function (url, options) {
    if (String(url).startsWith('https://generativelanguage.googleapis.com/')) {
      const request = JSON.parse(options.body);
      const result = request.generationConfig.responseJsonSchema.properties.scope ? { scope: 'design', action: 'answer' } : { inScope: true, message: 'Sugestão de cores do Gemini.' };
      return json({ candidates: [{ content: { parts: [{ text: JSON.stringify(result) }] } }] });
    }
    return network(url, options);
  });
  const server = await start({ SI_PROVIDER: 'gemini', GEMINI_API_KEY: KEY });
  t.after(function () { return server.close(); });
  const response = await api(server, 'POST', '/api/v1/chat', { message: 'Sugira uma cor.' });
  assert.equal(response.status, 200);
  assert.equal(response.json.reply.provider, 'gemini');
  assert.equal(response.json.reply.simulated, false);
  const status = (await api(server, 'GET', '/api/v1/status')).json;
  assert.equal(status.limits.remoteRequestsToday, 2);
  assert.ok(!JSON.stringify(status).includes(KEY));
  assert.equal((await api(server, 'GET', '/api/v1/conversations/' + response.json.conversationId)).json.messages.length, 2);
});
