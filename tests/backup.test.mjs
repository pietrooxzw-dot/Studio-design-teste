import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const B = createRequire(import.meta.url)('../studio-design/studio-backup.js');
const file = (shape, extra = {}) => JSON.stringify({ format: B.FORMAT, version: 1, images: {}, projects: [{ name: 'p', state: { shapes: [shape], ...extra } }] });

test('aceita os valores que o próprio editor grava', () => {
  const maskSource = JSON.stringify({ type: 'circle', name: '<Fundo> "A"', width: '10px', gradient: JSON.stringify({ type: 'linear', stops: [{ c: '#fff', o: 0 }] }) });
  B.parseBackup(file({ type: 'text', text: '<b>"oi"</b>', fontFamily: '"Times New Roman", serif', maskSource, shadow: '{"x":1}' }, { font: '"Arial"', logoText: '<x>' }));
});

test('recusa texto que abriria marcação no SVG exportado', () => {
  for (const shape of [
    { type: 'text', fontWeight: '["\\" onload=\'x\' a=\\"]"]' },
    { type: 'text', fontWeight: '["\\" onload=\'x\' a=\\""]' },
    { type: 'rectangle', color: 'red" onload="x' },
    { type: 'rectangle', gradient: JSON.stringify({ stops: [{ c: '"><script>' }] }) },
    { type: 'rectangle', gradient: 'a"b' },
    { type: 'image', src: 'javascript:alert(1)' },
  ]) assert.throws(() => B.parseBackup(file(shape)), /projeto 1/, JSON.stringify(shape));
});

test('a limpeza mantém as versões mais novas e nunca a pendente', () => {
  const snaps = [1, 2, 3].map((vid) => ({ vid, docKey: 'a', updatedAt: vid, pending: false }))
    .concat({ vid: 4, docKey: 'b', updatedAt: 0, pending: true });
  assert.deepEqual(B.versionsToPrune(snaps, 2, 1), [1]);
});
