import { copyFile, mkdir, rm, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Estes são os arquivos públicos do editor. O backend e seus dados ficam fora do site.
export const publicFiles = Object.freeze([
  'index.html',
  'style.css',
  'script.js',
  'studio-intelligence.css',
  'studio-intelligence.js',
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
  for (const file of publicFiles) {
    await copyFile(join(sourceDir, file), join(outputDir, file));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await buildStatic();
  console.log(`Build estático concluído: ${publicFiles.length} arquivos em dist/.`);
}
