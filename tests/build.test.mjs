import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { buildStatic } from '../scripts/build.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const expectedFiles = [
  'index.html', 'script.js', 'studio-intelligence.css', 'studio-intelligence.js', 'style.css',
];

async function workspace(t) {
  const directory = await mkdtemp(join(tmpdir(), 'studio-design-build-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

test('o site contém os assets do editor e preserva seu conteúdo', async (t) => {
  const outputDir = join(await workspace(t), 'dist');
  await buildStatic({ outputDir });
  assert.deepEqual((await readdir(outputDir)).sort(), expectedFiles);
  for (const file of expectedFiles) {
    assert.deepEqual(
      await readFile(join(outputDir, file)),
      await readFile(join(root, 'studio-design', file)),
    );
  }
  const html = await readFile(join(outputDir, 'index.html'), 'utf8');
  for (const [, asset] of html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="([^"]+)"/gi)) {
    if (!/^(?:[a-z]+:|\/\/|#)/i.test(asset)) {
      await readFile(join(outputDir, asset));
    }
  }
});

test('o build exclui backend, credenciais, dados e arquivos antigos', async (t) => {
  const directory = await workspace(t);
  const sourceDir = join(directory, 'source');
  const outputDir = join(directory, 'dist');
  await mkdir(join(sourceDir, 'intelligence', 'data'), { recursive: true });
  await mkdir(outputDir);
  for (const file of expectedFiles) await writeFile(join(sourceDir, file), 'public asset');
  await writeFile(join(sourceDir, 'intelligence', '.env'), 'EXAMPLE_SECRET=private');
  await writeFile(join(sourceDir, 'intelligence', 'data', 'history.json'), '{}');
  await writeFile(join(sourceDir, 'server.js'), 'private server');
  await writeFile(join(sourceDir, 'archive.zip'), 'private archive');
  await writeFile(join(outputDir, 'old-secret.txt'), 'stale output');

  await buildStatic({ sourceDir, outputDir });
  assert.deepEqual((await readdir(outputDir)).sort(), expectedFiles);
});

test('um asset ausente impede publicar um pacote incompleto', async (t) => {
  const directory = await workspace(t);
  const sourceDir = join(directory, 'source');
  const outputDir = join(directory, 'dist');
  await mkdir(sourceDir);
  await mkdir(outputDir);
  await writeFile(join(outputDir, 'previous.html'), 'previous build');

  await assert.rejects(buildStatic({ sourceDir, outputDir }), { code: 'ENOENT' });
  assert.equal(await readFile(join(outputDir, 'previous.html'), 'utf8'), 'previous build');
});
