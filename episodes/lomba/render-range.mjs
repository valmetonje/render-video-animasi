// Render rentang frame [start,end) episode Lomba Paling Heboh.
// Dijalankan di GitHub Actions: 5 komputer paralel, masing-masing
// 420 frame dari total 2.100 (70 detik x 30 fps), 1080x1920.
// Deterministik: frame i selalu t=i/30, hasil sama di komputer mana pun.
import { createCanvas } from '@napi-rs/canvas';
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

// shim document.createElement('canvas') untuk cachedLayer engine
globalThis.document = {
  createElement: (tag) => {
    if (tag !== 'canvas') throw new Error('shim hanya canvas: ' + tag);
    return createCanvas(2, 2);
  },
};

let engine = null;
async function loadEngine() {
  if (engine) return engine;
  const outdir = join(here, '.node-engine');
  await build({
    entryPoints: [join(here, 'app/src/engine/renderer.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: join(outdir, 'renderer.js'),
    logLevel: 'silent',
  });
  engine = await import(pathToFileURL(join(outdir, 'renderer.js')));
  return engine;
}

export async function renderRange({ start, end, outDir, fps = 30 }) {
  const { renderFrame } = await loadEngine();
  const W = 1080;
  const H = 1920;
  mkdirSync(outDir, { recursive: true });
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const scale = W / 540;
  const t0 = Date.now();
  for (let i = start; i < end; i++) {
    renderFrame(ctx, i / fps, scale);
    const jpg = await canvas.encode('jpeg', 92);
    writeFileSync(join(outDir, `frame-${String(i).padStart(5, '0')}.jpg`), jpg);
    if ((i - start) % 120 === 0 || i === end - 1)
      console.log(`frame ${i}/${end - 1} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  }
  console.log(`rentang ${start}-${end - 1} selesai: ${end - start} frame 1080x1920 ${fps}fps`);
}
