// Ajustes de diagnóstico, prompt, princípio logo-04 e registro de erros do Wikimedia. Tudo SIMULADO (sem rede).
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import art from '../studio-design/intelligence/server/design-art.js';
import diagnostics from '../studio-design/intelligence/server/design-diagnostics.js';
import prompts from '../studio-design/intelligence/server/prompts.js';
import service from '../studio-design/intelligence/server/design-service.js';
import research from '../studio-design/intelligence/server/research.js';

const base = { inScope: true, message: 'ok', title: 't', background: '#fff' };
const SECRET = 'SEGREDO-DO-CLIENTE';
const text = { type: 'text', x: 1, y: 20, text: SECRET, fontSize: 40 };

async function captured(fn) {
  const logs = [], { warn, info } = console;
  console.warn = console.info = (...a) => logs.push(a.join(' '));
  try { await fn(); } finally { console.warn = warn; console.info = info; }
  return logs.join('\n');
}

test('o exemplo do prompt passa no validador e o prompt lista os valores permitidos', () => {
  assert.ok(art.renderArt({ ...base, elements: prompts.EXAMPLE_ELEMENTS }, 'logo').svg.startsWith('<svg'));
  for (const piece of ['letterSpacing', '100, 200', '"sans-serif", "serif" ou "monospace"', 'SEM aspas', 'rgba()']) assert.ok(prompts.ART_PROMPT.includes(piece), piece);
});

test('diagnóstico aponta regra, forma e atributo sem registrar valores', () => {
  const elements = [{ ...text, fontWeight: 'bold' }, { ...text, fontSize: '40' }, { ...text, letterSpacing: 2 }, { ...text, [SECRET]: SECRET }].map(e => JSON.stringify(e));
  const out = diagnostics.diagnoseDesign({ ...base, elements }, 'logo');
  assert.deepEqual(out.problemas.map(p => p.atributo), ['fontWeight', 'fontSize', 'letterSpacing', 'outro']);
  assert.equal(out.problemas[1].valor, 'numero_entre_aspas');
  assert.ok(!JSON.stringify(out).includes(SECRET));
  const other = diagnostics.diagnoseDesign({ ...base, background: 'red', elements: [SECRET, '{"type":"' + SECRET + '"}', '{"type":"circle","cx":1,"cy":1}'] }, 'logo');
  assert.deepEqual(other.problemas.map(p => p.regra), ['fundo', 'elemento_nao_e_json', 'forma_nao_permitida', 'atributo_obrigatorio_ausente']);
  assert.ok(!JSON.stringify(other).includes(SECRET));
  assert.equal(diagnostics.diagnoseDesign({ ...base, elements: [] }, 'logo').problemas[0].regra, 'quantidade_de_elementos');
});

test('a arte recusada continua sendo erro 502 e gera uma linha de log sem dados sensíveis', async () => {
  const design = { ...base, elements: [JSON.stringify({ ...text, fontWeight: 'bold' })] };
  const provider = { id: 'gemini', kind: 'remote', chat: async r => ({ content: JSON.stringify(r.system.startsWith('Você é um classificador') ? { scope: 'design', action: 'logo' } : design), model: 'm' }) };
  const logs = await captured(() => assert.rejects(
    service.createDesignReply({ provider, messages: [{ role: 'user', content: 'Crie um logo ' + SECRET }], researcher: null }),
    e => e.code === 'invalid_design' && e.status === 502));
  assert.match(logs, /composição recusada: .*"atributo":"fontWeight"/);
  assert.ok(!logs.includes(SECRET));
});

test('logo-04 mantém a intenção sem pedir atributos proibidos', () => {
  const file = JSON.parse(readFileSync(new URL('../studio-design/intelligence/server/knowledge/principios/logo.json', import.meta.url), 'utf8'));
  const entry = JSON.stringify(file).match(/"id":"logo-04".*?"exemplo"/)[0];
  assert.ok(!/espaçamento entre letras/i.test(entry));
  assert.match(entry, /Desenhar o nome/);
  assert.match(entry, /respiro/);
  assert.match(entry, /detalhe próprio/);
});

test('erros do Wikimedia são registrados com motivo curto, sem consulta nem briefing', async () => {
  const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });
  const hit = { query: { pages: [{ index: 1, title: 'File:A.png', imageinfo: [{ thumburl: 'https://upload.wikimedia.org/a.png', descriptionurl: 'https://commons.wikimedia.org/wiki/File:A.png', extmetadata: { LicenseShortName: { value: 'CC0' } } }] }] } };
  const cases = [
    [async () => json({ error: { code: 'ratelimited', info: SECRET } }), /etapa busca: api:ratelimited/],
    [async () => json({ error: { code: SECRET + ' x', info: SECRET } }), /etapa busca: api:sem_codigo/],
    [async () => json({}, 503), /etapa busca: HTTP 503/],
    [async () => { throw new TypeError('fetch failed', { cause: { code: 'ENOTFOUND' } }); }, /etapa busca: ENOTFOUND/],
    [async url => String(url).includes('upload.') ? json({}, 429) : json(hit), /etapa imagens: HTTP 429/]
  ];
  for (const [fetch, expected] of cases) {
    const run = research.createResearcher({ fetch });
    let result;
    const logs = await captured(async () => { result = await run({ queries: ['art deco poster'], explicit: true }, SECRET, async () => ({}), () => false); });
    assert.equal(result.status, 'unavailable');
    assert.match(logs, expected);
    assert.ok(!logs.includes(SECRET) && !logs.includes('art deco'));
  }
});
