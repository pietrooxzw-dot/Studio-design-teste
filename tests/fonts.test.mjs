import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const F = require('../studio-design/studio-fonts.js');
const load = async (name) => { const b = await readFile(new URL('fixtures/fonts/' + name, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };

test('lê família, estilo, peso e formato de TTF, OTF e WOFF', async () => {
  const get = async (f) => { const r = await F.parseFont(await load(f), f); return [r.family, r.style, r.weight, r.italic, r.format]; };
  assert.deepEqual(await get('bloco-regular.ttf'), ['Bloco Teste', 'Regular', '400', false, 'ttf']);
  assert.deepEqual(await get('bloco-bold.ttf'), ['Bloco Teste', 'Bold', '700', false, 'ttf']);
  assert.deepEqual(await get('bloco-cff.otf'), ['Bloco CFF', 'Regular', '400', false, 'otf']);
  assert.deepEqual(await get('bloco.woff'), ['Bloco Woff-2', 'Italic', '400', true, 'woff']);
});

test('não deixa uma fonte importada tomar o nome de uma fonte do editor', async () => {
  assert.equal((await F.parseFont(await load('arial-falsa.ttf'), 'a.ttf')).family, 'Arial Importada');
  assert.equal(F.safeFamily('x"\'><script>{}', 'a.ttf'), 'x script');
  assert.equal(F.safeFamily('', '2024 minha.ttf'), 'F2024 minha');
});

test('recusa arquivos inválidos, cortados, grandes demais, WOFF2 e coleções', async () => {
  const good = await load('bloco-regular.ttf');
  const header = (text) => { const b = new Uint8Array(64); b.set([...text].map((c) => c.charCodeAt(0))); return b.buffer; };
  await assert.rejects(F.parseFont(new ArrayBuffer(0), 'a'), /vazio/);
  await assert.rejects(F.parseFont(header('não é fonte'), 'a'), /não é uma fonte/);
  await assert.rejects(F.parseFont(header('wOF2'), 'a'), /WOFF2/);
  await assert.rejects(F.parseFont(header('ttcf'), 'a'), /TTC/);
  await assert.rejects(F.parseFont(good.slice(0, 200), 'a'), /corrompido|incompleto/);
  await assert.rejects(F.parseFont(new ArrayBuffer(F.MAX_BYTES + 1), 'a'), /5 MB/);
  const woff = new Uint8Array((await load('bloco.woff')).slice(0));
  const view = new DataView(woff.buffer);
  for (let i = 0; i < view.getUint16(12); i++) {
    const at = 44 + i * 20;
    if (String.fromCharCode(...woff.subarray(at, at + 4)) === 'name') woff.fill(7, view.getUint32(at + 4), view.getUint32(at + 4) + view.getUint32(at + 8));
  }
  await assert.rejects(F.parseFont(woff.buffer, 'a.woff'));
});
