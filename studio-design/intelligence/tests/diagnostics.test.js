// [SIMULADO] O Google é falso: valida o NOSSO log e a NOSSA mensagem para 401/403/404.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createCloudHandler } = require('../server/cloud');
const { scrub } = require('../server/security');

const KEY = 'AIza' + 'Sy7Qm2Zk9Lp4Vx8Rt3Nb6Wc1Hd5Jf0GaE_u-q';
const HOST = 'https://generativelanguage.googleapis.com/';

function assertNoKey(text) {
  for (let i = 0; i + 6 <= KEY.length; i++) assert.ok(!text.includes(KEY.slice(i, i + 6)), 'vazou pedaço da chave: posição ' + i);
  assert.ok(!text.includes(KEY.slice(-4)), 'vazou o final da chave');
}

async function run(t, path, status, body) {
  const logs = [];
  const realFetch = globalThis.fetch, realWarn = console.warn;
  globalThis.fetch = async function (url, opts) {
    if (!String(url).startsWith(HOST)) return realFetch(url, opts);
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  };
  console.warn = function () { logs.push(Array.prototype.join.call(arguments, ' ')); };
  const server = http.createServer(createCloudHandler({ env: { GEMINI_API_KEY: KEY } }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.close(); globalThis.fetch = realFetch; console.warn = realWarn; });
  const res = await realFetch('http://127.0.0.1:' + server.address().port + '/api/v1/' + path, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'Crie um logo', kind: 'logo' })
  });
  return { status: res.status, json: await res.json(), logs: logs.join('\n') };
}

for (const [status, providerStatus, code] of [[401, 'UNAUTHENTICATED', 'auth'], [403, 'PERMISSION_DENIED', 'auth'], [404, 'NOT_FOUND', 'not_found']]) {
  test('HTTP ' + status + ': log com status e mensagem original, sem a chave; tela sem a mensagem bruta', async function (t) {
    const original = 'Falha do projeto 123 com a chave ' + KEY + ' (api_key:' + KEY + ') mascarada AIzaSy7Q****u-q final ' + KEY.slice(-6);
    const r = await run(t, 'chat', status, { error: { code: status, status: providerStatus, message: original, details: [{ reason: 'API_KEY_SERVICE_BLOCKED' }] } });
    assert.equal(r.json.error.code, code);
    assert.ok(r.logs.includes('"httpStatus":' + status) && r.logs.includes('Falha do projeto 123') && r.logs.includes(providerStatus));
    assert.ok(r.json.error.message.includes('HTTP ' + status) && r.json.error.message.includes(providerStatus));
    assert.ok(!r.json.error.message.includes('Falha do projeto'));
    assertNoKey(r.logs);
    assertNoKey(JSON.stringify(r.json));
  });
}

test('"Testar provedor" também registra o diagnóstico', async function (t) {
  const r = await run(t, 'provider/test', 403, { error: { status: 'PERMISSION_DENIED', message: 'API desativada' } });
  assert.ok(r.logs.includes('"route":"provider/test"') && r.logs.includes('API desativada'));
});

test('campos inesperados do Google não vão para a tela', async function (t) {
  const r = await run(t, 'chat', 403, { error: { status: KEY, message: 'x', details: [{ reason: 'texto <b>livre</b> ' + KEY }] } });
  assertNoKey(JSON.stringify(r.json));
  assertNoKey(r.logs);
});

test('scrub apaga pedaços da chave e mantém o texto útil', function () {
  const out = scrub('API key ' + KEY.slice(0, 10) + ' rejected: PERMISSION_DENIED on generativelanguage.googleapis.com', [KEY]);
  assertNoKey(out);
  assert.ok(out.includes('PERMISSION_DENIED') && out.includes('generativelanguage.googleapis.com'));
});
