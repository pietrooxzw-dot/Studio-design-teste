import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { buildStatic } from '../scripts/build.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const expectedFiles = [
  'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'index.html', 'manifest.webmanifest', 'pwa.js', 'reliability.js', 'script.js', 'studio-backup.js',
  'studio-fonts.js',
  'studio-outlines.js',
  'vendor/opentype.LICENSE.txt',
  'vendor/opentype.min.js',
  'studio-intelligence.css', 'studio-intelligence.js', 'style.css', 'sw.js',
].sort();
const listFiles = async (directory) => (await readdir(directory, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile())
  .map((entry) => relative(directory, join(entry.parentPath ?? entry.path, entry.name)).split(sep).join('/'))
  .sort();

async function workspace(t) {
  const directory = await mkdtemp(join(tmpdir(), 'studio-design-build-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

test('o site contém os assets do editor e preserva seu conteúdo', async (t) => {
  const outputDir = join(await workspace(t), 'dist');
  await buildStatic({ outputDir });
  assert.deepEqual(await listFiles(outputDir), expectedFiles);
  for (const file of expectedFiles.filter((name) => name !== 'sw.js')) {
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
  await mkdir(join(sourceDir, 'icons'));
  await mkdir(join(sourceDir, 'vendor'));
  for (const file of expectedFiles) await writeFile(join(sourceDir, file), 'public asset');
  await writeFile(join(sourceDir, 'intelligence', '.env'), 'EXAMPLE_SECRET=private');
  await writeFile(join(sourceDir, 'intelligence', 'data', 'history.json'), '{}');
  await writeFile(join(sourceDir, 'server.js'), 'private server');
  await writeFile(join(sourceDir, 'archive.zip'), 'private archive');
  await writeFile(join(outputDir, 'old-secret.txt'), 'stale output');

  await buildStatic({ sourceDir, outputDir });
  assert.deepEqual(await listFiles(outputDir), expectedFiles);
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

test('o cache offline lista todos os arquivos públicos e ganha versão a cada mudança', async (t) => {
  const directory = await workspace(t);
  await buildStatic({ outputDir: join(directory, 'a') });
  const worker = await readFile(join(directory, 'a', 'sw.js'), 'utf8');
  assert.match(worker, /const BUILD_ID = "[0-9a-f]{12}";/);
  const cached = JSON.parse(worker.match(/const FILES = (\[[\s\S]*?\]);/)[1]);
  assert.deepEqual(cached.filter((file) => file !== './').sort(), expectedFiles.filter((file) => file !== 'sw.js'));
  const manifest = JSON.parse(await readFile(join(directory, 'a', 'manifest.webmanifest'), 'utf8'));
  for (const icon of manifest.icons) await readFile(join(directory, 'a', icon.src));
});
