// Bundles three.js, the scene and the artwork into one HTML file that opens straight from disk.
import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';

const out = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  write: false,
  format: 'iife',
  target: 'es2020',
  loader: { '.webp': 'dataurl' },
});

const js = out.outputFiles[0].text.replaceAll('</script', '<\\/script');
const html = await readFile('src/index.html', 'utf8');
await writeFile('fire16.html', html.replace('<!-- bundle -->', () => `<script>${js}</script>`));
console.log(`fire16.html ${(js.length / 1024 / 1024).toFixed(2)} MB`);
