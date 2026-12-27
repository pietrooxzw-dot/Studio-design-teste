// [SIMULADO] Estes testes usam o provedor Gemini REAL do projeto (providers/gemini.js), mas com o fetch
// substituído por respostas FALSAS no formato da API do Google. Validam o NOSSO código; NÃO provam que o Gemini real responde.
import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import cloud from '../studio-design/intelligence/server/cloud.js';
import art from '../studio-design/intelligence/server/design-art.js';

const SAMPLE = JSON.parse(readFileSync(new URL('./fixtures/sample-art.json', import.meta.url), 'utf8'));
const KEY = 'AIza' + 'x'.repeat(35);

function geminiReply(value, finishReason = 'STOP') {
  return { candidates: [{ content: { parts: [{ thought: true, text: 'raciocínio interno' }, { text: typeof value === 'string' ? value : JSON.stringify(value) }] }, finishReason }], modelVersion: 'gemini-3.5-flash-lite' };
}
function googleError(status, message) { return { status, body: { error: { code: status, message, status: 'INVALID_ARGUMENT' } } }; }

// script: lista de respostas na ordem das chamadas ao Google. Cada item: objeto (200) ou {status, body}.
async function withGemini(t, script) {
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    if (!String(url).startsWith('https://generativelanguage.googleapis.com/')) return realFetch(url, opts);
    const body = opts.body ? JSON.parse(opts.body) : null;
    calls.push({ url: String(url), headers: opts.headers, body });
    const next = script[calls.length - 1];
    assert.ok(next, 'chamada inesperada ao Gemini #' + calls.length);
    const status = next.status || 200, payload = next.status ? next.body : next;
    return new Response(JSON.stringify(payload), { status, headers: { 'content-type': 'application/json' } });
  };
  t.after(() => { globalThis.fetch = realFetch; });
  const logs = [];
  const warn = console.warn; console.warn = (...a) => logs.push(a.join(' ')); t.after(() => { console.warn = warn; });
  const handler = cloud.createCloudHandler({ env: { GEMINI_API_KEY: KEY, GEMINI_MODEL: 'gemini-3.5-flash-lite' } });
  const server = http.createServer(handler);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  t.after(() => new Promise(r => server.close(r)));
  const base = 'http://127.0.0.1:' + server.address().port;
  async function chat(body) {
    const res = await realFetch(base + '/api/intelligence?route=chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return { status: res.status, body: await res.json() };
  }
  return { calls, chat, logs };
}
const GUARD_ART = { scope: 'design', action: 'logo' };

test('[simulado] caminho feliz: classificador + arte -> SVG válido; 1ª tentativa usa schema estrito e a chave só vai no cabeçalho', async t => {
  const g = await withGemini(t, [geminiReply(GUARD_ART), geminiReply(SAMPLE)]);
  const r = await g.chat({ message: 'Crie um logo para a marca Aurora', kind: 'auto' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.artifact.kind, 'logo');
  assert.match(r.body.artifact.svg, /^<svg /);
  assert.equal(r.body.notice, undefined);
  assert.equal(g.calls.length, 2);
  g.calls.forEach(c => { assert.equal(c.headers['x-goog-api-key'], KEY); assert.ok(!c.url.includes(KEY)); assert.ok(c.body.generationConfig.responseJsonSchema); });
  assert.ok(!JSON.stringify(r.body).includes(KEY));
});

test('[simulado] orçamento de tokens folgado (o limite do Gemini inclui o raciocínio)', async t => {
  const g = await withGemini(t, [geminiReply(GUARD_ART), geminiReply(SAMPLE)]);
  await g.chat({ message: 'Crie um logo para a marca Aurora' });
  assert.equal(g.calls[0].body.generationConfig.maxOutputTokens, 1024);
  assert.equal(g.calls[1].body.generationConfig.maxOutputTokens, 16000);
});

test('[simulado] MAX_TOKENS com schema vira erro claro (output_truncated), não "resposta vazia" nem sucesso falso', async t => {
  const truncated = { candidates: [{ content: { role: 'model' }, finishReason: 'MAX_TOKENS' }] };
  const g = await withGemini(t, [geminiReply(GUARD_ART), truncated]);
  const r = await g.chat({ message: 'Crie um logo para a marca Aurora' });
  assert.equal(r.status, 502); assert.equal(r.body.error.code, 'output_truncated');
  assert.match(r.body.error.message, /limite de tokens/);
  assert.equal(r.body.artifact, undefined);
});

test('[simulado] Google recusa o schema (HTTP 400 de complexidade): repete UMA vez sem schema estrito, valida o JSON e AVISA o usuário', async t => {
  const g = await withGemini(t, [geminiReply(GUARD_ART), googleError(400, 'The specified schema produces a constraint that has too many states for serving.'), geminiReply(SAMPLE)]);
  const r = await g.chat({ message: 'Crie um logo para a marca Aurora' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(r.body.artifact && r.body.artifact.svg);
  assert.match(r.body.notice, /modo JSON simples/);
  assert.equal(g.calls.length, 3);
  assert.ok(g.calls[1].body.generationConfig.responseJsonSchema, 'tentativa 1 com schema');
  assert.equal(g.calls[2].body.generationConfig.responseJsonSchema, undefined, 'tentativa 2 sem schema');
  assert.equal(g.calls[2].body.generationConfig.responseMimeType, 'application/json');
  assert.match(g.calls[2].body.systemInstruction.parts[0].text, /Responda SOMENTE com JSON válido/);
  assert.ok(g.logs.some(l => /recusou o schema estrito/.test(l)), 'o fallback é registrado no log');
});

test('[simulado] plano B não mascara falha: se a 2ª tentativa também falha, o erro real aparece', async t => {
  const g = await withGemini(t, [geminiReply(GUARD_ART), googleError(500, 'Internal error encountered.'), googleError(500, 'Internal error encountered.')]);
  const r = await g.chat({ message: 'Crie um logo para a marca Aurora' });
  assert.equal(r.status, 502); assert.equal(r.body.error.code, 'upstream');
  assert.match(r.body.error.message, /HTTP 500/);
  assert.equal(r.body.artifact, undefined);
});

test('[simulado] erro 400 que NÃO é de schema (ex.: chave inválida) não dispara plano B e mostra o motivo sem vazar a chave', async t => {
  const g = await withGemini(t, [googleError(400, 'API key not valid. Please pass a valid API key. (' + KEY + ')')]);
  const r = await g.chat({ message: 'Crie um logo para a marca Aurora' });
  assert.equal(r.status, 502); assert.equal(r.body.error.code, 'upstream');
  assert.equal(g.calls.length, 1, 'sem repetição');
  assert.ok(!JSON.stringify(r.body).includes(KEY));
});

test('[simulado] 429 (cota) é mostrado como cota e não repete', async t => {
  const g = await withGemini(t, [{ status: 429, body: { error: { message: 'quota' } } }]);
  const r = await g.chat({ message: 'Crie um logo para a marca Aurora' });
  assert.equal(r.status, 429); assert.equal(r.body.error.code, 'rate_limited'); assert.equal(g.calls.length, 1);
});

test('[simulado] JSON do modelo inválido para o desenho é recusado pela validação (nada de SVG inseguro)', async t => {
  const bad = { ...SAMPLE, elements: [{ type: 'rect', x: 0, y: 0, width: 10, height: 10, fill: 'url(javascript:alert(1))' }] };
  const g = await withGemini(t, [geminiReply(GUARD_ART), geminiReply(bad)]);
  const r = await g.chat({ message: 'Crie um logo para a marca Aurora' });
  assert.equal(r.status, 502); assert.equal(r.body.error.code, 'invalid_design');
});

test('renderArt gera SVG com todas as primitivas do exemplo (usado também nos testes de navegador)', () => {
  const out = art.renderArt(SAMPLE, 'logo');
  for (const tag of ['<circle', '<ellipse', '<rect', '<polygon', '<path', '<line', '<text']) assert.ok(out.svg.includes(tag), tag);
  assert.equal(out.width, 1024);
});
