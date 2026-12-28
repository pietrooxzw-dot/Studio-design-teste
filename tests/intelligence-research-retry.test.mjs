// Nova tentativa quando a busca do Wikimedia está ocupada. SIMULADO (sem rede).
import assert from 'node:assert/strict';
import test from 'node:test';
import research from '../studio-design/intelligence/server/research.js';

const json = value => new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } });
const busy = () => json({ error: { code: 'cirrussearch-too-busy-error', info: 'x' } });
const hit = () => json({ query: { pages: [{ index: 1, title: 'File:A.png', imageinfo: [{ thumburl: 'https://upload.wikimedia.org/a.png', descriptionurl: 'https://commons.wikimedia.org/wiki/File:A.png', extmetadata: { LicenseShortName: { value: 'CC0' } } }] }] } });
const image = () => new Response(Buffer.from('89504e470d0a1a0a0000', 'hex'));
const analyze = async () => ({ content: JSON.stringify({ references: [{ index: 1, useful: true, composition: 'Eixo central.' }] }) });
const planned = { queries: ['art deco pizza poster', 'art deco poster'], explicit: true };

async function run(searches, limits = {}) {
  const queries = [], logs = [], { warn } = console;
  const fetch = async url => {
    const u = new URL(String(url));
    if (u.hostname === 'upload.wikimedia.org') return image();
    queries.push(u.searchParams.get('gsrsearch').replace(' filetype:bitmap|drawing', ''));
    return (searches[queries.length - 1] || busy)();
  };
  console.warn = (...a) => logs.push(a.join(' '));
  try {
    const result = await research.createResearcher({ fetch, limits: { retryWaitMs: 20, ...limits } })(planned, 'pedido', analyze, () => false);
    return { result, queries, logs: logs.join('\n') };
  } finally { console.warn = warn; }
}

test('ocupado e depois ok: uma nova tentativa com a consulta simplificada', async () => {
  const r = await run([busy, hit]);
  assert.equal(r.result.status, 'ok');
  assert.deepEqual(r.queries, ['art deco pizza poster', 'art deco poster']);
  assert.match(r.logs, /nova tentativa: busca respondeu \(1 resultados\)/);
});

test('ocupado duas vezes: para em duas chamadas e devolve indisponível', async () => {
  const r = await run([busy, busy]);
  assert.equal(r.result.status, 'unavailable');
  assert.equal(r.queries.length, 2);
  assert.match(r.logs, /nova tentativa: falhou \(api:cirrussearch-too-busy-error\)/);
});

test('nova tentativa sem resultados não repete a mesma consulta', async () => {
  const r = await run([busy, () => json({})]);
  assert.equal(r.result.status, 'none');
  assert.equal(r.queries.length, 2);
});

test('sem tempo dentro do limite total: não tenta de novo', async () => {
  const r = await run([busy, hit], { totalMs: 500, retryWaitMs: 600 });
  assert.equal(r.result.status, 'unavailable');
  assert.equal(r.queries.length, 1);
  assert.match(r.logs, /não feita \(sem tempo\)/);
});

test('o limite total continua sendo de 14 segundos e outros erros não repetem', async () => {
  assert.equal(research.LIMITS.totalMs, 14000);
  const r = await run([() => json({ error: { code: 'ratelimited' } }), hit]);
  assert.equal(r.result.status, 'unavailable');
  assert.equal(r.queries.length, 1);
});
