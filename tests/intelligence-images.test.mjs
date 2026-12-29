// FLUX (Workers AI) e conversa. Tudo SIMULADO: Google e Cloudflare são falsos; não prova os serviços reais.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import flux from '../studio-design/intelligence/server/providers/flux.js';
import service from '../studio-design/intelligence/server/design-service.js';
import config from '../studio-design/intelligence/server/config.js';
import prompts from '../studio-design/intelligence/server/prompts.js';

const SAMPLE = JSON.parse(readFileSync(new URL('./fixtures/sample-art.json', import.meta.url), 'utf8'));
const TOKEN = 'token-secreto-de-teste';
const ON = { enabled: true, accountId: 'a'.repeat(32), apiToken: TOKEN };
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]).toString('base64');
const ok = () => new Response(JSON.stringify({ success: true, result: { image: JPEG } }), { headers: { 'content-type': 'application/json' } });

async function quiet(fn) {
  const logs = [], { info, warn } = console;
  console.info = console.warn = (...a) => logs.push(a.join(' '));
  try { return { value: await fn(), logs: logs.join('\n') }; } finally { console.info = info; console.warn = warn; }
}
function provider(design, action = 'post', seen = []) {
  return { id: 'gemini', kind: 'remote', chat: async r => {
    seen.push(r);
    const guard = r.system.startsWith('Você é um classificador');
    return { content: JSON.stringify(guard ? { scope: 'design', action } : design), model: 'm' };
  } };
}
const ask = (design, images, action, seen) => quiet(() => service.createDesignReply({ provider: provider(design, action, seen), messages: [{ role: 'user', content: 'Crie um post para pizzaria' }], researcher: null, images }));
const withImage = () => ({ ...structuredClone(SAMPLE), imagePrompt: 'wood fired pizza, art deco poster illustration', imageBox: '0,0,1080,700' });

test('FLUX fica desligado sem autorização ou chaves, sem chamada de rede', async () => {
  assert.equal(config.loadConfig({ CLOUDFLARE_ACCOUNT_ID: ON.accountId, CLOUDFLARE_API_TOKEN: TOKEN }).images.enabled, false);
  for (const settings of [{ ...ON, enabled: false }, { ...ON, apiToken: '' }, { ...ON, accountId: '../x' }]) {
    const g = flux.createImageGenerator(settings, { fetch: async () => assert.fail('não deveria chamar') });
    assert.equal(g.enabled, false);
    assert.equal((await g.generate('x')).reason, 'desligado');
  }
});

test('chamada ao modelo certo, chave só no cabeçalho, limite local e erros sem segredo', async () => {
  const calls = [];
  const g = flux.createImageGenerator(ON, { fetch: async (url, o) => { calls.push({ url, o }); return ok(); }, limits: { perMinute: 1 } });
  const out = await g.generate('p'.repeat(5000));
  assert.ok(out.dataUrl.startsWith('data:image/jpeg;base64,'));
  assert.ok(calls[0].url.endsWith('/ai/run/@cf/black-forest-labs/flux-1-schnell') && !calls[0].url.includes(TOKEN));
  const body = JSON.parse(calls[0].o.body);
  assert.ok(body.prompt.length <= 2048 && body.prompt.includes('No text') && body.steps === 4 && !calls[0].o.body.includes(TOKEN));
  assert.equal((await g.generate('x')).reason, 'limite_local');
  for (const [fetch, reason] of [[async () => new Response('{}', { status: 429 }), 'HTTP 429'], [async () => new Response('{"result":{"image":"PGh0bWw+"}}'), 'formato_invalido'], [async () => { throw new Error(TOKEN); }, 'rede_ou_resposta']]) {
    const r = await flux.createImageGenerator(ON, { fetch }).generate('x');
    assert.deepEqual([r.ok, r.reason], [false, reason]);
  }
});

test('Gemini pede a imagem e a arte volta com imagem separada e elementos vetoriais', async () => {
  const seen = [];
  const images = flux.createImageGenerator(ON, { fetch: async () => ok() });
  const { value, logs } = await ask(withImage(), images, 'post', seen);
  assert.deepEqual([value.artifact.images[0].width, value.artifact.images[0].height], [1080, 700]);
  assert.ok(!value.artifact.svg.includes('<image'));
  assert.match(value.content, /FLUX\.1 schnell/);
  assert.ok(seen[1].system.includes('imagePrompt') && seen[1].responseSchema.properties.imagePrompt);
  assert.ok(!logs.includes(TOKEN) && !logs.includes('wood fired'));
});

test('falha na imagem não derruba a arte; desligado mantém o pedido como antes', async () => {
  const failing = flux.createImageGenerator(ON, { fetch: async () => new Response('{}', { status: 500 }) });
  const a = await ask(withImage(), failing);
  assert.ok(a.value.artifact.svg && !a.value.artifact.images);
  assert.match(a.value.content, /Não consegui gerar a imagem/);
  const seen = [];
  const b = await ask(structuredClone(SAMPLE), flux.createImageGenerator({ ...ON, enabled: false }), 'post', seen);
  assert.ok(b.value.artifact.svg && !b.value.artifact.images);
  assert.ok(!seen[1].system.includes('imagePrompt') && !seen[1].responseSchema.properties.imagePrompt);
});

test('arte recusada pelo validador não gasta cota de imagem', async () => {
  const images = { enabled: true, generate: async () => assert.fail('não deveria gerar') };
  await assert.rejects(ask({ ...withImage(), background: 'red' }, images), e => e.code === 'invalid_design');
});

test('conversa usa o prompt de diretor de arte e não chama o FLUX', async () => {
  const seen = [];
  const images = { enabled: true, generate: async () => assert.fail('não deveria gerar') };
  const { value } = await ask({ inScope: true, message: 'Eu iria de art déco.' }, images, 'answer', seen);
  assert.equal(value.artifact, undefined);
  assert.ok(seen[1].system.startsWith(prompts.CHAT_PROMPT));
});
