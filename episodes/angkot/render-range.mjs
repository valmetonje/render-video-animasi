// Render rentang frame episode "Sopir Angkot Antar Anak Sekolah"
// (65 detik, 30 fps, 1.950 frame, 720x1280, ss=1,25, gaya pesawat 3D)
// untuk GitHub Actions 5 komputer paralel + audit lokal ringan.
//
// Pakai (dari folder episodes/angkot, sesudah npm install +
// npx playwright install --with-deps chromium di runner):
//   node render-range.mjs --range=0,390        frame 0..389
//   START_FRAME=390 END_FRAME=780 node render-range.mjs
//   node render-range.mjs --probe              collision/oklusi/pantulan saja
//   node render-range.mjs --stills             still audit kunci + sheet
// END_FRAME eksklusif. Output: out/frames/frame-%05d.jpg (720x1280),
// bisa diganti env OUT_DIR. Deterministik t=frame/30.
// Caption kata + envelope mulut dibangun dari lines.json +
// suara/words-line*.json (timing final terukur), dikirim ke episode
// lewat __setSync; mulut hanya bergerak pada pembicara di jendelanya.
// Chromium: env CHROMIUM_PATH bila ada (lokal:
// /opt/hatch/bin/hatch-chromium-sandbox), selain itu Chromium
// bawaan Playwright (hasil `playwright install chromium`).
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FPS = 30, DUR = 65, W = 720, H = 1280, TOTAL = FPS * DUR;
const SS = 1.25;
const HTML = path.join(HERE, 'app/dist/angkot.html');
const STILL_TIMES = [2.5, 7.5, 12.5, 17.5, 22.5, 27.5, 32.5, 37.5, 42.5, 47.5, 52.5, 57.5, 62.5]; // tengah 13 adegan

const args = process.argv.slice(2);
const PROBE = args.includes('--probe');
const STILLS = args.includes('--stills');
const NO_BUILD = args.includes('--no-build');
const rangeArg = args.find((a) => a.startsWith('--range='));

function parseRange() {
  if (rangeArg) {
    const [a, b] = rangeArg.slice('--range='.length).split(',').map(Number);
    return [a, b];
  }
  const a = parseInt(process.env.START_FRAME || '0', 10);
  const b = parseInt(process.env.END_FRAME || String(TOTAL), 10);
  return [a, b];
}

/* ---------- sinkron caption + mulut dari lines.json + words ---------- */
function buildSync() {
  const linesPath = path.join(HERE, 'lines.json');
  if (!fs.existsSync(linesPath)) {
    console.log('PERINGATAN: lines.json tidak ada; caption bawaan episode dipakai');
    return { captions: [], mouthTracks: [] };
  }
  const lines = JSON.parse(fs.readFileSync(linesPath, 'utf8'));
  const captions = [];
  const mouthTracks = [];
  lines.forEach((line, i) => {
    const label = line.speaker === 'cewek' ? 'CEWEK' : 'COWOK';
    let words = [];
    const wordsPath = path.join(HERE, 'suara', `words-line${i + 1}.json`);
    if (fs.existsSync(wordsPath)) {
      const parsed = JSON.parse(fs.readFileSync(wordsPath, 'utf8'));
      words = (Array.isArray(parsed) ? parsed[0]?.words : parsed.words) || [];
    }
    const norm = (x) => x.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
    if (words.length && norm(words.map((w) => w.text).join(' ')) !== norm(line.text)) {
      console.log(`PERINGATAN: words-line${i + 1}.json belum cocok teks lines.json (suara lama?); caption baris ${i + 1} merata`);
      words = [];
    }
    if (words.length) {
      for (let w = 0; w < words.length; w += 2) {
        const chunk = words.slice(w, w + 2);
        captions.push({
          t0: line.start + chunk[0].offset,
          t1: line.start + chunk[chunk.length - 1].offset + chunk[chunk.length - 1].duration,
          text: chunk.map((c) => c.text).join(' '),
          label,
          words: chunk.map((c) => ({
            text: c.text,
            start: line.start + c.offset,
            end: line.start + c.offset + c.duration,
          })),
        });
      }
      // Envelope mulut per frame dari timing kata asli: terbuka saat
      // kata diucapkan, menutup di jeda antar-kata/kalimat.
      const envLen = Math.ceil((line.end - line.start) * FPS) + 2;
      const env = new Array(envLen).fill(0);
      for (const word of words) {
        const f0 = Math.floor(word.offset * FPS);
        const f1 = Math.ceil((word.offset + word.duration) * FPS);
        for (let f = f0; f < f1 && f < envLen; f++) {
          const u = (f - f0) / Math.max(1, f1 - f0);
          env[f] = Math.max(env[f], 0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, u)));
        }
      }
      mouthTracks.push({ speaker: line.speaker, t0: line.start, env });
    } else {
      console.log(`PERINGATAN: words-line${i + 1}.json kosong; caption baris ${i + 1} merata`);
      const ws = line.text.split(' ');
      const per = (line.end - line.start) / ws.length;
      const timed = ws.map((text, wi) => ({
        text, start: line.start + wi * per, end: line.start + (wi + 1) * per,
      }));
      for (let w = 0; w < timed.length; w += 2) {
        const chunk = timed.slice(w, w + 2);
        captions.push({
          t0: chunk[0].start, t1: chunk[chunk.length - 1].end,
          text: chunk.map((c) => c.text).join(' '), label, words: chunk,
        });
      }
    }
    console.log(`baris ${i + 1} ${label}: ${line.start.toFixed(3)}-${line.end.toFixed(3)}s "${line.text}"`);
  });
  return { captions, mouthTracks };
}

function ensureBuild() {
  if (NO_BUILD && fs.existsSync(HTML)) return;
  if (!fs.existsSync(HTML) || args.includes('--build')) {
    console.log('build episode (vite singlefile)...');
    execSync('npx vite build --config app/vite.config.ts', { cwd: HERE, stdio: 'inherit' });
  }
}

async function openPage() {
  ensureBuild();
  const episodeHtml = fs.readFileSync(HTML, 'utf8');
  const localChromium = '/opt/hatch/bin/hatch-chromium-sandbox';
  const executablePath = process.env.CHROMIUM_PATH
    || (fs.existsSync(localChromium) ? localChromium : undefined);
  const browser = await chromium.launch({
    executablePath,
    args: ['--headless=new', '--no-sandbox', '--disable-gpu-sandbox', '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader', '--hide-scrollbars', '--mute-audio'],
  });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
  await page.goto(`about:blank?episode=angkot&ss=${SS}`);
  await page.setContent(episodeHtml, { waitUntil: 'load', timeout: 300000 });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 300000 });
  return { browser, page };
}

async function probeReports(page) {
  const dur = await page.evaluate(() => window.__duration);
  if (dur !== DUR) console.log(`PERINGATAN: __duration=${dur}, kontrak ${DUR}`);
  const bounce = await page.evaluate(() => window.__bounceReport());
  const collisionRaw = await page.evaluate(() => window.__collisionSweep());
  const occ = await page.evaluate(() => window.__occlusionReport());
  const door = await page.evaluate(() => window.__doorSafetySweep());
  const outDir = path.join(HERE, 'out/reports');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'bounce-angkot-report.json'), JSON.stringify(bounce, null, 1));
  fs.writeFileSync(path.join(outDir, 'collision-angkot-report.json'), JSON.stringify({
    framesChecked: collisionRaw.frames,
    violations: collisionRaw.violations,
    minClearanceM: +collisionRaw.minClearance.toFixed(3),
    worst: collisionRaw.worst,
    method: collisionRaw.method,
    byLabel: collisionRaw.byLabel,
  }, null, 1));
  fs.writeFileSync(path.join(outDir, 'occlusion-angkot-report.json'), JSON.stringify(occ, null, 1));
  console.log(`bounce: ${bounce.events.length} peristiwa pantulan (${bounce.note || ''})`);
  for (const e of bounce.events) {
    console.log(`  ${e.tSec}s f${e.frame} ${e.pair.join(' vs ')} ${e.normalSpeedBefore} -> ${e.normalSpeedAfter} m/dtk`);
  }
  console.log(`collision: ${collisionRaw.frames} frame, violations=${collisionRaw.violations}, ` +
    `minClearance=${collisionRaw.minClearance.toFixed(3)}m worst=${collisionRaw.worst}`);
  if (collisionRaw.violations > 0) {
    const bad = Object.entries(collisionRaw.byLabel).filter(([, v]) => v.violations > 0)
      .sort((a, b) => a[1].minClearance - b[1].minClearance);
    for (const [k, v] of bad.slice(0, 15)) {
      console.log(`*** VIOL ${k}: ${v.violations} frame, minClearance ${v.minClearance.toFixed(3)} ***`);
    }
  }
  fs.writeFileSync(path.join(outDir, 'door-safety-angkot-report.json'), JSON.stringify(door, null, 1));
  console.log(`doorSafety: ${door.frames} frame, pintu terbuka sambil jalan=${door.doorOpenMoving}, penumpang belum duduk sambil jalan=${door.boardingMoving}, violations=${door.violations}`);
  console.log(`occlusion: allPass=${occ.allPass} shot digeser=${JSON.stringify(occ.shotsAdjusted)}`);
  for (const s of occ.perShot) {
    console.log(`  seg${s.seg} ${s.t0}-${s.t1} ${s.name}: wajah/aksi maks ` +
      `${s.maxRequiredOccludedPercent}% terhalang, pass=${s.pass}` +
      (s.adjustment?.changed ? ` [digeser az ${s.adjustment.originalAzimuthDeg}->${s.adjustment.azimuthDeg}]` : ''));
    if (!s.pass) console.log('*** TERHALANG:', JSON.stringify(s.detail.filter((d) => !d.pass)), '***');
  }
  return { bounce, collisionRaw, occ, door };
}

export async function renderRange({ start, end, outDir, fps = FPS }) {
  if (fps !== FPS) throw new Error(`fps harus ${FPS}, dapat ${fps}`);
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > TOTAL || start >= end) {
    throw new Error(`range tidak valid: ${start},${end} (frame 0..${TOTAL}, end eksklusif)`);
  }
  const framesDir = path.resolve(outDir || process.env.OUT_DIR || path.join(HERE, 'out/frames'));
  fs.mkdirSync(framesDir, { recursive: true });
  const { captions, mouthTracks } = buildSync();
  const t0 = Date.now();
  const { browser, page } = await openPage();
  try {
    await page.evaluate(([caps, tracks]) => window.__setSync(caps, tracks), [captions, mouthTracks]);
    const BATCH = 12;
    for (let f = start; f < end; f += BATCH) {
      const count = Math.min(BATCH, end - f);
      const urls = await page.evaluate(([sf, c]) => window.__renderBatch(sf, c), [f, count]);
      if (!Array.isArray(urls) || urls.length !== count) {
        throw new Error(`__renderBatch(${f},${count}) mengembalikan ${urls?.length} frame`);
      }
      urls.forEach((u, i) => fs.writeFileSync(
        path.join(framesDir, `frame-${String(f + i).padStart(5, '0')}.jpg`),
        Buffer.from(u.split(',')[1], 'base64')));
      if ((f - start) % 120 === 0 || f + count === end) {
        console.log(`range ${start}-${end}: ${f + count}/${end} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
      }
    }
  } finally {
    await browser.close();
  }
  console.log(`range ${start}-${end} selesai: ${end - start} frame di ${framesDir} ` +
    `dalam ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}

async function renderStills() {
  const { captions, mouthTracks } = buildSync();
  const dir = path.join(HERE, 'out/stills');
  fs.mkdirSync(dir, { recursive: true });
  const times = process.env.STILL_TIMES
    ? process.env.STILL_TIMES.split(',').map(Number) : STILL_TIMES;
  const { browser, page } = await openPage();
  const files = [];
  try {
    await page.evaluate(([caps, tracks]) => window.__setSync(caps, tracks), [captions, mouthTracks]);
    for (const t of times) {
      const f = Math.min(TOTAL - 1, Math.round(t * FPS));
      const urls = await page.evaluate(([sf, c]) => window.__renderBatch(sf, c), [f, 1]);
      const name = `t${t.toFixed(2).replace('.', '_')}-f${String(f).padStart(5, '0')}.jpg`;
      fs.writeFileSync(path.join(dir, name), Buffer.from(urls[0].split(',')[1], 'base64'));
      files.push(name);
      console.log('still', t, 'frame', f);
    }
  } finally {
    await browser.close();
  }
  const sheet = path.join(HERE, 'out/angkot-stills-sheet.jpg');
  const py = `
from PIL import Image, ImageDraw
files=${JSON.stringify(files)}
ims=[]
for fn in files:
    im=Image.open(${JSON.stringify(dir)}+'/'+fn).resize((300,533))
    d=ImageDraw.Draw(im); d.rectangle([0,0,200,22],fill='black'); d.text((4,4),fn,fill='white')
    ims.append(im)
cols=5; rows=(len(ims)+cols-1)//cols
canvas=Image.new('RGB',(cols*300,rows*533),'white')
for i,im in enumerate(ims): canvas.paste(im,((i%cols)*300,(i//cols)*533))
canvas.save(${JSON.stringify(sheet)},quality=88)
print('sheet', ${JSON.stringify(sheet)}, canvas.size, len(ims), 'still')
`;
  try {
    execSync('python3 -', { input: py, stdio: ['pipe', 'inherit', 'inherit'] });
  } catch {
    console.log(`sheet gagal dibuat (PIL tidak ada?); stills ada di ${dir}`);
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  if (PROBE) {
    const { browser, page } = await openPage();
    try { await probeReports(page); } finally { await browser.close(); }
  } else if (STILLS) {
    await renderStills();
  } else {
    const [start, end] = parseRange();
    await renderRange({ start, end, outDir: process.env.OUT_DIR, fps: FPS });
  }
}
