import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Estes são os arquivos públicos do editor. O backend e seus dados ficam fora do site.
export const publicFiles = Object.freeze([
  'index.html',
  'style.css',
  'script.js',
  'studio-fonts.js',
  'studio-outlines.js',
  'vendor/opentype.min.js',
  'vendor/opentype.LICENSE.txt',
  'studio-intelligence.css',
  'studio-intelligence.js',
  'studio-backup.js',
  'reliability.js',
  'pwa.js',
  'sw.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
]);

export async function buildStatic({
  sourceDir = join(root, 'studio-design'),
  outputDir = join(root, 'dist'),
} = {}) {
  // Valida todas as entradas antes de substituir a saída de um build anterior.
  for (const file of publicFiles) {
    const entry = await stat(join(sourceDir, file));
    if (!entry.isFile()) throw new Error(`Arquivo público inválido: ${file}`);
  }

  await rm(outputDir, { recursive: true, force: true });
  await mkdir(outputDir, { recursive: true });
  const hash = createHash('sha256');
  for (const file of publicFiles) {
    await mkdir(dirname(join(outputDir, file)), { recursive: true });
    await copyFile(join(sourceDir, file), join(outputDir, file));
    hash.update(file).update(await readFile(join(sourceDir, file)));
  }
  // Versão do cache offline: muda sempre que algum arquivo público mudar.
  const worker = join(outputDir, 'sw.js');
  await writeFile(worker, (await readFile(worker, 'utf8')).replace('__BUILD_ID__', hash.digest('hex').slice(0, 12)));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await buildStatic();
  console.log(`Build estático concluído: ${publicFiles.length} arquivos em dist/.`);
}
