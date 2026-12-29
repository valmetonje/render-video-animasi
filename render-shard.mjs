// Render satu rentang frame untuk satu jalur GitHub Actions.
// 5 komputer berjalan paralel di 5 runner GitHub, masing-masing
// mengerjakan TOTAL_FRAMES/5 frame, lalu job gabung menyatukan MP4.
import { mkdirSync } from 'node:fs';

const episode = process.env.EPISODE || 'lomba';
const total = parseInt(process.env.TOTAL_FRAMES || '2100', 10);
const shard = parseInt(process.env.SHARD || '0', 10);
const shards = parseInt(process.env.SHARDS || "5", 10);

const perShard = Math.ceil(total / shards);
const start = shard * perShard;
const end = Math.min(total, start + perShard);

mkdirSync('out/frames', { recursive: true });
console.log(`Episode ${episode}: jalur ${shard}/${shards} frame ${start}-${end - 1} dari ${total}`);

// Render frame memakai renderer episode yang sama dengan render lokal
// (Canvas2D @napi-rs/canvas di Node, deterministik 1/30 detik).
// Renderer diimpor dari proyek episode agar grafik/karakter/latar
// persis skill 2d_super_animation.
const { renderRange } = await import(`./episodes/${episode}/render-range.mjs`);
await renderRange({ start, end, outDir: 'out/frames', fps: 30 });
console.log(`Jalur ${shard} selesai: ${end - start} frame`);
