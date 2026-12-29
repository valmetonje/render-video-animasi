import { Ctx, W, H, clamp, lerp, ell, fillStroke, poly, line, hash, softShadow, speckle } from './draw';
import { drawPerson, basePose, lerpAngle, type Look, type Pose } from './character';
import { house, tree, palm, electricPole } from './world';
import { walkCycle } from './anim';

/* =====================================================================
   Area pseudo-3D di Canvas2D (jujur: bukan 3D sungguhan).
   Dunia tanah koordinat (x = kanan, z = menjauh dari kamera, satuan
   meter kampung). Proyeksi perspektif sederhana + skala kedalaman +
   y-sort: karakter bisa berjalan 360 derajat, lewat di belakang dan
   di depan objek dengan oklusi benar, mengecil saat menjauh dan
   membesar saat mendekat. Sisi karakter mengikuti arah jalan.
   ===================================================================== */

export type AreaObjectKind =
  | 'rumah' | 'pohon' | 'warung' | 'pagar' | 'lampu-jalan' | 'tiang-listrik'
  | 'sumur' | 'gerobak' | 'batu' | 'semak' | 'kelapa';

export interface AreaObject {
  kind: AreaObjectKind;
  x: number;
  z: number;
  /** skala ukuran objek (1 = normal) */
  scale?: number;
  /** varian warna/bentuk deterministik */
  variant?: number;
  color?: string;
  /** pagar: panjang segmen meter */
  length?: number;
  /** pagar: posisi tengah celah gerbang (offset meter dari tengah), kosong = tanpa gerbang */
  gate?: number;
  /** pagar: lebar celah gerbang meter (default 1.1) */
  gateWidth?: number;
  /** false = dekorasi tembus pandang (default semua objek padat) */
  solid?: boolean;
  /** timpa footprint tabrakan bawaan (meter dunia) */
  footprint?: Footprint;
}

export interface AreaConfig {
  objects: AreaObject[];
  time?: 'pagi' | 'siang' | 'sore' | 'malam';
  /** horizon layar (px desain 540x960) */
  horizon?: number;
  /** jalan tanah: strip dunia dari (x0,z0) ke (x1,z1), lebar meter */
  path?: { x0: number; z0: number; x1: number; z1: number; width: number };
  realism?: number;
}

export interface AreaCamera {
  /** posisi kamera dunia; karakter di z > camZ menjauh */
  x: number;
  z: number;
  zoom?: number;
}

export interface Projected { sx: number; sy: number; s: number; depth: number }

const FOCAL = 6.5; // jarak fokus perspektif (meter)
const BASE_S = 1.62; // skala karakter pada depth 0

export function project(cfg: AreaConfig, cam: AreaCamera, x: number, z: number): Projected {
  const horizon = cfg.horizon ?? 428;
  const depth = Math.max(-3.4, z - cam.z);
  const k = FOCAL / (FOCAL + depth);
  const zoom = cam.zoom ?? 1;
  return {
    sx: W / 2 + (x - cam.x) * 92 * k * zoom,
    sy: horizon + 512 * k * zoom,
    s: BASE_S * k * zoom,
    depth,
  };
}

export interface AreaActor {
  look: Look;
  x: number;
  z: number;
  /** sudut hadap radian (0 depan, PI/2 kanan, PI belakang) */
  facing: number;
  pose?: Partial<Pose>;
  /** skala ekstra karakter */
  scale?: number;
}

/* =====================================================================
   COLLISION — DILARANG TEMBUS BENDA.
   Setiap objek padat punya footprint di tanah (meter dunia):
   rumah/warung/sumur/gerobak = kotak, pohon/tiang/batu/semak =
   lingkaran di pangkalnya, pagar = segmen garis dengan celah
   gerbang. Karakter = lingkaran radius badan. Jalur waypoint
   dihaluskan menjauhi footprint (steering) dan posisi per frame
   divalidasi: tidak pernah di dalam footprint.
   ===================================================================== */
export type Footprint =
  | { shape: 'circle'; x: number; z: number; r: number }
  | { shape: 'box'; x: number; z: number; hw: number; hd: number }
  | { shape: 'segment'; x1: number; z1: number; x2: number; z2: number; r: number };

/** Footprint bawaan per jenis objek, mengikuti ukuran gambarnya. */
export function footprintOf(o: AreaObject): Footprint[] {
  if (o.solid === false) return [];
  if (o.footprint) return [o.footprint];
  const s = o.scale ?? 1;
  switch (o.kind) {
    case 'rumah': return [{ shape: 'box', x: o.x, z: o.z, hw: 1.38 * s, hd: 0.85 * s }];
    case 'warung': return [{ shape: 'box', x: o.x, z: o.z, hw: 1.62 * s, hd: 0.62 * s }];
    case 'sumur': return [{ shape: 'box', x: o.x, z: o.z, hw: 0.85 * s, hd: 0.55 * s }];
    case 'gerobak': return [{ shape: 'box', x: o.x, z: o.z, hw: 1.25 * s, hd: 0.55 * s }];
    case 'pohon': return [{ shape: 'circle', x: o.x, z: o.z, r: 0.36 * s }];
    case 'kelapa': return [{ shape: 'circle', x: o.x, z: o.z, r: 0.36 * s }];
    case 'lampu-jalan': case 'tiang-listrik':
      return [{ shape: 'circle', x: o.x, z: o.z, r: 0.3 * s }];
    case 'batu': return [{ shape: 'circle', x: o.x, z: o.z, r: 0.62 * s }];
    case 'semak': return [{ shape: 'circle', x: o.x, z: o.z, r: 0.58 * s }];
    case 'pagar': {
      const half = (o.length ?? 3) / 2;
      const r = 0.16;
      if (o.gate === undefined) {
        return [{ shape: 'segment', x1: o.x - half, z1: o.z, x2: o.x + half, z2: o.z, r }];
      }
      const gw = (o.gateWidth ?? 1.1) / 2;
      const g0 = o.gate - gw, g1 = o.gate + gw;
      const segs: Footprint[] = [];
      if (g0 > -half) segs.push({ shape: 'segment', x1: o.x - half, z1: o.z, x2: o.x + g0, z2: o.z, r });
      if (g1 < half) segs.push({ shape: 'segment', x1: o.x + g1, z1: o.z, x2: o.x + half, z2: o.z, r });
      return segs;
    }
  }
}

export function allFootprints(objects: AreaObject[]): { obj: AreaObject; fp: Footprint }[] {
  const out: { obj: AreaObject; fp: Footprint }[] = [];
  for (const o of objects) for (const fp of footprintOf(o)) out.push({ obj: o, fp });
  return out;
}

/** Jarak bertanda dari titik ke permukaan footprint (negatif = di dalam). */
export function footprintDistance(fp: Footprint, x: number, z: number): number {
  if (fp.shape === 'circle') return Math.hypot(x - fp.x, z - fp.z) - fp.r;
  if (fp.shape === 'box') {
    const dx = Math.abs(x - fp.x) - fp.hw;
    const dz = Math.abs(z - fp.z) - fp.hd;
    if (dx <= 0 && dz <= 0) return Math.max(dx, dz); // di dalam: negatif
    return Math.hypot(Math.max(dx, 0), Math.max(dz, 0));
  }
  const vx = fp.x2 - fp.x1, vz = fp.z2 - fp.z1;
  const len2 = vx * vx + vz * vz || 1;
  const u = clamp(((x - fp.x1) * vx + (z - fp.z1) * vz) / len2);
  return Math.hypot(x - (fp.x1 + vx * u), z - (fp.z1 + vz * u)) - fp.r;
}

/** Titik permukaan terdekat + normal keluar untuk mendorong posisi keluar. */
function pushOut(fp: Footprint, x: number, z: number, radiusIn: number): [number, number] | null {
  const radius = radiusIn + 0.003; // buffer epsilon: hasil akhir selalu >= 0
  const d = footprintDistance(fp, x, z);
  if (d >= radius) return null;
  let nx = 0, nz = 0;
  if (fp.shape === 'circle') {
    const dx = x - fp.x, dz = z - fp.z, l = Math.hypot(dx, dz);
    if (l < 1e-6) { nx = 0; nz = -1; } else { nx = dx / l; nz = dz / l; }
    return [fp.x + nx * (fp.r + radius), fp.z + nz * (fp.r + radius)];
  }
  if (fp.shape === 'segment') {
    const vx = fp.x2 - fp.x1, vz = fp.z2 - fp.z1;
    const len2 = vx * vx + vz * vz || 1;
    const u = clamp(((x - fp.x1) * vx + (z - fp.z1) * vz) / len2);
    const cx = fp.x1 + vx * u, cz = fp.z1 + vz * u;
    const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz);
    if (l < 1e-6) { const vl = Math.sqrt(len2); nx = -vz / vl; nz = vx / vl; }
    else { nx = dx / l; nz = dz / l; }
    return [cx + nx * (fp.r + radius), cz + nz * (fp.r + radius)];
  }
  // kotak: keluar lewat sisi penetrasi terkecil
  const dx = x - fp.x, dz = z - fp.z;
  const px = fp.hw + radius - Math.abs(dx);
  const pz = fp.hd + radius - Math.abs(dz);
  if (px < pz) return [fp.x + Math.sign(dx || 1) * (fp.hw + radius), z];
  return [x, fp.z + Math.sign(dz || 1) * (fp.hd + radius)];
}

/**
 * Geser posisi keluar dari semua footprint + lingkaran karakter lain.
 * Iteratif supaya sudut pertemuan dua objek juga bersih.
 */
export function resolveCollisions(
  x: number, z: number, radius: number,
  objects: AreaObject[], others: { x: number; z: number; r: number }[] = [],
): [number, number] {
  const fps = allFootprints(objects);
  let px = x, pz = z;
  for (let iter = 0; iter < 8; iter++) {
    let moved = false;
    for (const { fp } of fps) {
      const out = pushOut(fp, px, pz, radius);
      if (out) { px = out[0]; pz = out[1]; moved = true; }
    }
    for (const o of others) {
      const out = pushOut({ shape: 'circle', x: o.x, z: o.z, r: o.r }, px, pz, radius);
      if (out) { px = out[0]; pz = out[1]; moved = true; }
    }
    if (!moved) break;
  }
  return [px, pz];
}

/** Celah bebas terkecil (meter) dari lingkaran karakter ke objek padat. */
export function clearance(
  x: number, z: number, radius: number, objects: AreaObject[],
  others: { x: number; z: number; r: number }[] = [],
): { min: number; kind: string } {
  let min = Infinity, kind = '-';
  for (const { obj, fp } of allFootprints(objects)) {
    const d = footprintDistance(fp, x, z) - radius;
    if (d < min) { min = d; kind = obj.kind; }
  }
  for (const o of others) {
    const d = Math.hypot(x - o.x, z - o.z) - o.r - radius;
    if (d < min) { min = d; kind = 'karakter'; }
  }
  return { min, kind };
}

const WALLS = ['#f3e2c2', '#cfe3d8', '#f6cfc0', '#dbe7f5', '#efe6cf', '#e8d3b8'];
const ROOFS = ['#b8553b', '#8c5a3b', '#5d7a8c', '#a63d2f', '#6b8c5d', '#7a4a68'];

function drawWarung(ctx: Ctx, x: number, y: number, s: number, t: number, variant = 0) {
  softShadow(ctx, x, y + 5, 105 * s, 13 * s, 0.3, 14 * s);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  // dinding belakang warung: karakter di belakang warung tertutup penuh
  ctx.beginPath(); ctx.roundRect(-84, -146, 168, 146, 4); fillStroke(ctx, '#e8d3ae', 3);
  ctx.save(); ctx.beginPath(); ctx.roundRect(-84, -146, 168, 146, 4); ctx.clip();
  speckle(ctx, -84, -146, 84, 0, 44, variant * 5 + 1, 'rgba(120,86,44,', 'rgba(255,252,240,', 0.14);
  for (let yy = -128; yy < 0; yy += 26) line(ctx, -84, yy, 84, yy, 'rgba(150,112,64,.35)', 2);
  ctx.restore();
  // rak barang di dinding belakang
  for (const ry of [-118, -92]) {
    ctx.beginPath(); ctx.roundRect(-70, ry, 140, 7, 2); fillStroke(ctx, '#8a5a30', 2);
    for (let i = 0; i < 7; i++) {
      const gx = -58 + i * 19;
      ctx.beginPath(); ctx.roundRect(gx, ry - 17, 12, 17, 2);
      fillStroke(ctx, ['#e07a3f', '#5da557', '#e8c93d', '#e86c9c', '#7fbf6a', '#d85a4a', '#4a90c4'][(i + variant) % 7], 1.8);
    }
  }
  // tiang + meja
  for (const px of [-78, 78]) { ctx.beginPath(); ctx.roundRect(px - 5, -150, 10, 150, 3); fillStroke(ctx, '#7a4a28', 3); }
  ctx.beginPath(); ctx.roundRect(-88, -72, 176, 72, 5); fillStroke(ctx, '#a9713f', 3.5);
  ctx.save(); ctx.beginPath(); ctx.rect(-88, -72, 176, 72); ctx.clip();
  speckle(ctx, -88, -72, 88, 0, 40, variant * 7 + 3, 'rgba(80,45,18,', 'rgba(255,240,210,', 0.16);
  for (let yy = -56; yy < 0; yy += 16) line(ctx, -88, yy, 88, yy, 'rgba(90,52,22,.5)', 2.5);
  ctx.restore();
  // barang di meja
  const goods = ['#e07a3f', '#5da557', '#e8c93d', '#e86c9c', '#7fbf6a'];
  for (let i = 0; i < 5; i++) {
    const gx = -64 + i * 32;
    poly(ctx, [[gx - 14, -72], [gx + 14, -72], [gx + 10, -56], [gx - 10, -56]], '#c98d43', 2.5);
    ell(ctx, gx - 6, -76, 8, 7, goods[(i + variant) % goods.length], 2);
    ell(ctx, gx + 6, -78, 8, 7, goods[(i + variant + 2) % goods.length], 2);
    ell(ctx, gx, -84, 8, 7, goods[(i + variant + 1) % goods.length], 2);
  }
  // atap terpal bergelombang
  const roofC = ['#c0392b', '#2e6fd8', '#3f9a45'][variant % 3];
  ctx.beginPath();
  ctx.moveTo(-102, -138);
  ctx.quadraticCurveTo(0, -176, 102, -138);
  for (let i = 6; i >= 0; i--) {
    const wx = -102 + i * 34;
    ctx.quadraticCurveTo(wx - 17, -126 + Math.sin(t * 3 + i) * 2, wx - 34, -138);
  }
  ctx.closePath();
  fillStroke(ctx, roofC, 3.5);
  ctx.save(); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  for (let i = 0; i < 6; i++) if (i % 2 === 0) ctx.fillRect(-102 + i * 34, -180, 17, 60);
  ctx.restore();
  // papan nama kosong + lampu gantung + peti di samping
  ctx.beginPath(); ctx.roundRect(-42, -140, 84, 22, 5); fillStroke(ctx, '#f3e2c2', 3);
  line(ctx, -28, -129, 28, -129, 'rgba(122,74,40,.55)', 4);
  line(ctx, -16, -122, 16, -122, 'rgba(122,74,40,.4)', 3);
  line(ctx, 62, -140, 62, -118, '#5a4632', 2.5);
  const lg = ctx.createRadialGradient(62, -110, 2, 62, -110, 30);
  lg.addColorStop(0, 'rgba(255,224,150,.75)'); lg.addColorStop(1, 'rgba(255,224,150,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(62, -110, 30, 0, 7); ctx.fill();
  ell(ctx, 62, -110, 8, 10, '#ffd75a', 2.5);
  poly(ctx, [[92, 0], [132, 0], [128, -34], [96, -34]], '#b07a45', 3);
  line(ctx, 94, -18, 130, -18, 'rgba(90,52,22,.55)', 3);
  ell(ctx, 106, -40, 11, 9, '#e07a3f', 2.5);
  ell(ctx, 122, -42, 11, 9, '#7fbf6a', 2.5);
  ctx.restore();
}

function drawPagar(ctx: Ctx, x: number, y: number, s: number, lenM: number, gate?: number, gateWidth = 1.1) {
  softShadow(ctx, x, y + 3, lenM * 46 * s, 7 * s, 0.22, 8 * s);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const half = lenM * 46;
  const g0 = gate === undefined ? Infinity : gate * 92 - gateWidth * 46;
  const g1 = gate === undefined ? -Infinity : gate * 92 + gateWidth * 46;
  for (let px = -half; px <= half; px += 23) {
    if (px > g0 - 8 && px < g1 + 8) continue; // celah gerbang: benar-benar kosong
    ctx.beginPath();
    ctx.moveTo(px - 6, 0); ctx.lineTo(px - 6, -52); ctx.lineTo(px, -62); ctx.lineTo(px + 6, -52); ctx.lineTo(px + 6, 0);
    ctx.closePath();
    fillStroke(ctx, px % 46 === 0 ? '#b57e49' : '#a9713f', 2.5);
    line(ctx, px - 2, -50, px - 2, -6, 'rgba(90,52,22,.4)', 1.6);
  }
  for (const ry of [-42, -18]) {
    if (gate === undefined) line(ctx, -half - 8, ry, half + 8, ry, '#8a5a30', 7);
    else {
      line(ctx, -half - 8, ry, g0 - 4, ry, '#8a5a30', 7);
      line(ctx, g1 + 4, ry, half + 8, ry, '#8a5a30', 7);
    }
  }
  if (gate !== undefined) {
    // tiang gerbang + daun gerbang terbuka miring ke dalam
    for (const gx of [g0, g1]) {
      ctx.beginPath(); ctx.roundRect(gx - 6, -74, 12, 74, 3); fillStroke(ctx, '#7a4a28', 3);
      ell(ctx, gx, -78, 8, 8, '#8a5a30', 2.5);
    }
    ctx.save();
    ctx.translate(g1, 0); ctx.scale(0.42, 1); // perspektif daun terbuka
    for (let px = -g1 + g0 + 12; px < -8; px += 23) {
      ctx.beginPath();
      ctx.moveTo(px - 6, -4); ctx.lineTo(px - 6, -50); ctx.lineTo(px, -60); ctx.lineTo(px + 6, -50); ctx.lineTo(px + 6, -4);
      ctx.closePath(); fillStroke(ctx, '#c08a52', 2.5);
    }
    line(ctx, -g1 + g0 + 4, -40, -4, -40, '#8a5a30', 6);
    line(ctx, -g1 + g0 + 4, -18, -4, -18, '#8a5a30', 6);
    ctx.restore();
  }
  ctx.restore();
}

function drawSumur(ctx: Ctx, x: number, y: number, s: number, t: number) {
  softShadow(ctx, x, y + 4, 62 * s, 10 * s, 0.3, 10 * s);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  for (const px of [-46, 46]) { ctx.beginPath(); ctx.roundRect(px - 5, -128, 10, 128, 3); fillStroke(ctx, '#7a4a28', 3); }
  poly(ctx, [[-62, -122], [0, -158], [62, -122]], '#8c5a3b', 3.5);
  line(ctx, -46, -112, 46, -112, '#6b4226', 8);
  // tali + timba bergoyang
  const sway = Math.sin(t * 1.7) * 5;
  line(ctx, sway * 0.3, -112, sway, -58, '#5a4632', 3);
  poly(ctx, [[sway - 14, -58], [sway + 14, -58], [sway + 10, -34], [sway - 10, -34]], '#5d7a8c', 3);
  ell(ctx, sway, -58, 14, 4, '#9fdcff', 2);
  // dinding sumur batu
  ctx.beginPath(); ctx.roundRect(-48, -46, 96, 46, 8); fillStroke(ctx, '#9a958c', 3.5);
  ctx.save(); ctx.beginPath(); ctx.roundRect(-48, -46, 96, 46, 8); ctx.clip();
  speckle(ctx, -48, -46, 48, 0, 46, 9, 'rgba(60,55,48,', 'rgba(255,255,250,', 0.2);
  for (let yy = -32; yy < 0; yy += 14) line(ctx, -48, yy, 48, yy, 'rgba(80,74,66,.55)', 2.5);
  ctx.restore();
  ell(ctx, 0, -46, 48, 11, '#4a4238', 3);
  ell(ctx, 0, -46, 38, 8, '#2e4a5a', 0);
  ctx.restore();
}

function drawGerobak(ctx: Ctx, x: number, y: number, s: number, variant = 0) {
  softShadow(ctx, x, y + 4, 78 * s, 11 * s, 0.3, 12 * s);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  // roda besar + kaki
  for (const wx of [-38, 38]) {
    ctx.beginPath(); ctx.arc(wx, -26, 26, 0, 7); fillStroke(ctx, '#6b4226', 3.5);
    ctx.beginPath(); ctx.arc(wx, -26, 17, 0, 7); ctx.strokeStyle = '#a9713f'; ctx.lineWidth = 4; ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI;
      line(ctx, wx - Math.cos(a) * 16, -26 - Math.sin(a) * 16, wx + Math.cos(a) * 16, -26 + Math.sin(a) * 16, '#a9713f', 3.5);
    }
    ell(ctx, wx, -26, 5, 5, '#4a2e1c', 2);
  }
  // bak gerobak + muatan
  poly(ctx, [[-72, -96], [72, -96], [60, -44], [-60, -44]], '#b07a45', 3.5);
  for (let i = -2; i <= 2; i++) line(ctx, i * 26, -94, i * 22, -46, 'rgba(90,52,22,.55)', 3);
  const load = ['#e8c93d', '#7fbf6a', '#e07a3f'];
  for (let i = 0; i < 4; i++) ell(ctx, -42 + i * 28, -102 - (i % 2) * 8, 17, 13, load[(i + variant) % 3], 3);
  // pegangan dorong
  line(ctx, 66, -80, 104, -52, '#7a4a28', 8);
  line(ctx, -66, -80, -100, -58, '#7a4a28', 8);
  ctx.restore();
}

function drawAreaObject(ctx: Ctx, cfg: AreaConfig, cam: AreaCamera, o: AreaObject, t: number) {
  const pr = project(cfg, cam, o.x, o.z);
  const s = pr.s * (o.scale ?? 1);
  const v = o.variant ?? 0;
  switch (o.kind) {
    case 'rumah': house(ctx, pr.sx, pr.sy, s * 0.92, o.color || WALLS[v % WALLS.length], ROOFS[(v * 2 + 1) % ROOFS.length], cfg.time === 'malam', v % 3 === 1); break;
    case 'pohon': tree(ctx, pr.sx, pr.sy, s * 0.95, t, v); break;
    case 'kelapa': palm(ctx, pr.sx, pr.sy, s, t, v); break;
    case 'warung': drawWarung(ctx, pr.sx, pr.sy, s, t, v); break;
    case 'pagar': drawPagar(ctx, pr.sx, pr.sy, s, o.length ?? 3, o.gate, o.gateWidth); break;
    case 'lampu-jalan': electricPole(ctx, pr.sx, pr.sy, s * 0.8, cfg.time === 'malam' || cfg.time === 'sore'); break;
    case 'tiang-listrik': electricPole(ctx, pr.sx, pr.sy, s * 0.95, false); break;
    case 'sumur': drawSumur(ctx, pr.sx, pr.sy, s, t); break;
    case 'gerobak': drawGerobak(ctx, pr.sx, pr.sy, s, v); break;
    case 'batu': {
      softShadow(ctx, pr.sx, pr.sy + 3, 42 * s, 8 * s, 0.3, 9 * s);
      ctx.save(); ctx.translate(pr.sx, pr.sy); ctx.scale(s, s);
      poly(ctx, [[-40, 0], [-34, -22], [-16, -40], [8, -46], [30, -32], [40, -10], [36, 0]], o.color || '#9a958c', 3);
      poly(ctx, [[-34, -22], [-16, -40], [8, -46], [2, -26], [-18, -18]], '#c0bab0', 2);
      poly(ctx, [[2, -26], [8, -46], [30, -32], [40, -10], [36, 0], [8, 0]], '#7e786c', 2);
      speckle(ctx, -36, -44, 36, -2, 26, v * 13 + 4, 'rgba(70,64,54,', 'rgba(255,255,248,', 0.22);
      // lumut di kaki batu
      ell(ctx, -26, -4, 16, 6, 'rgba(84,150,70,.75)', 0);
      ell(ctx, 24, -3, 13, 5, 'rgba(84,150,70,.65)', 0);
      ctx.restore();
      break;
    }
    case 'semak': {
      softShadow(ctx, pr.sx, pr.sy + 3, 44 * s, 8 * s, 0.26, 8 * s);
      const sway = Math.sin(t * 1.4 + v * 2.4) * 1.6 * s;
      ctx.save(); ctx.translate(pr.sx + sway, pr.sy); ctx.scale(s, s);
      // batang-batang semak
      ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (const bx of [-20, -7, 6, 19]) {
        ctx.beginPath(); ctx.moveTo(bx * 0.4, 0);
        ctx.quadraticCurveTo(bx * 0.8, -22, bx, -40 - Math.abs(bx)); ctx.stroke();
      }
      // tajuk berlapis meninggi (bukan gumpalan datar)
      const blobs: [number, number, number, string][] = [
        [-28, -30, 21, '#357a3a'], [27, -28, 22, '#3f9a45'], [0, -44, 29, '#4fae4d'],
        [-15, -58, 19, '#5cb85c'], [16, -56, 18, '#66c464'], [0, -70, 15, '#74cf6e'],
      ];
      for (const [bx, by, r, col] of blobs) ell(ctx, bx, by, r, r * 0.82, col, 2.5);
      ctx.save();
      ctx.beginPath(); ctx.ellipse(0, -46, 42, 38, 0, 0, 7); ctx.clip();
      speckle(ctx, -44, -86, 44, -8, 40, v * 19 + 2, 'rgba(18,60,22,', 'rgba(220,255,195,', 0.2);
      ctx.restore();
      for (let i = 0; i < 9; i++) {
        ell(ctx, -30 + hash(i * 7 + v) * 60, -26 - hash(i * 11 + v) * 48,
          3.2, 3.2, i % 2 ? '#ffb84d' : '#ff8fb8', 1);
      }
      ctx.restore();
      break;
    }
  }
}

/** Latar jauh + tanah perspektif area (sebelum objek/aktor y-sort). */
export function drawAreaGround(ctx: Ctx, cfg: AreaConfig, cam: AreaCamera, t: number) {
  const horizon = cfg.horizon ?? 428;
  const sore = cfg.time === 'sore', malam = cfg.time === 'malam', pagi = cfg.time === 'pagi';
  // langit
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 60);
  if (malam) { sky.addColorStop(0, '#16264d'); sky.addColorStop(1, '#33507e'); }
  else if (sore) { sky.addColorStop(0, '#7a6ab0'); sky.addColorStop(0.55, '#e88a5a'); sky.addColorStop(1, '#f6c47a'); }
  else if (pagi) { sky.addColorStop(0, '#8ec9e8'); sky.addColorStop(1, '#fdeecb'); }
  else { sky.addColorStop(0, '#79bfe8'); sky.addColorStop(1, '#dff2fb'); }
  ctx.fillStyle = sky;
  ctx.fillRect(-80, -80, W + 160, horizon + 140);
  // matahari/bulan + awan parallax jauh
  const sunX = W * (sore ? 0.72 : 0.2) - cam.x * 6;
  if (malam) {
    ell(ctx, sunX, 96, 30, 30, '#f4ecd2', 0);
    ell(ctx, sunX + 13, 88, 26, 26, '#22355e', 0);
    for (let i = 0; i < 60; i++) {
      const x = hash(i * 11) * (W + 120) - 60 - cam.x * 3;
      const y = hash(i * 17) * (horizon - 90);
      ctx.fillStyle = `rgba(255,250,220,${0.35 + 0.5 * Math.abs(Math.sin(t * 2 + i))})`;
      ctx.fillRect(x, y, 2.4, 2.4);
    }
  } else {
    const sg = ctx.createRadialGradient(sunX, sore ? horizon - 70 : 104, 4, sunX, sore ? horizon - 70 : 104, 120);
    sg.addColorStop(0, 'rgba(255,236,170,.95)');
    sg.addColorStop(0.25, 'rgba(255,214,120,.55)');
    sg.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sunX - 130, (sore ? horizon - 70 : 104) - 130, 260, 260);
    ell(ctx, sunX, sore ? horizon - 70 : 104, 30, 30, sore ? '#ffb84d' : '#ffdf7a', 0);
    // awan bervolume: gumpalan bertumpuk, bawah berbayang, atas terang
    for (let i = 0; i < 5; i++) {
      const cx = ((hash(i * 7) * (W + 340) + t * (5 + i * 2) - cam.x * 10) % (W + 340)) - 170;
      const cy = 62 + hash(i * 13) * 150;
      const cs = 0.75 + hash(i * 29) * 0.7;
      const puffs: [number, number, number][] = [
        [-46, 8, 30], [-18, -6, 40], [16, -10, 44], [48, 4, 32], [0, 10, 38],
      ];
      ctx.fillStyle = sore ? 'rgba(255,214,190,.95)' : 'rgba(226,238,248,.95)';
      ctx.beginPath();
      for (const [ox, oy, r] of puffs) ctx.ellipse(cx + ox * cs, cy + (oy + 7) * cs, r * cs, r * 0.52 * cs, 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = sore ? 'rgba(255,240,224,.98)' : 'rgba(255,255,255,.98)';
      ctx.beginPath();
      for (const [ox, oy, r] of puffs) ctx.ellipse(cx + ox * cs, cy + oy * cs, r * cs, r * 0.55 * cs, 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath();
      ctx.ellipse(cx - 14 * cs, cy - 16 * cs, 30 * cs, 13 * cs, -0.2, 0, 7);
      ctx.fill();
    }
  }
  // bukit jauh berlapis (2 punggungan + tekstur pohon jauh + kabut)
  const ridge = (base: number, amp: number, par: number, color: string, seed: number) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-160, horizon + 8);
    for (let i = 0; i <= 8; i++) {
      const hx = -160 + i * 110 - cam.x * par;
      const peak = horizon - base - hash(i * 3 + seed) * amp;
      ctx.quadraticCurveTo(hx + 55, peak, hx + 110, horizon - base * 0.35 - hash(i * 7 + seed) * amp * 0.4);
    }
    ctx.lineTo(W + 160, horizon + 8);
    ctx.closePath();
    ctx.fill();
  };
  ridge(64, 92, 8, malam ? '#1d3450' : sore ? '#9a84ae' : '#a9cba4', 5);
  ridge(26, 58, 16, malam ? '#28486a' : sore ? '#7d7195' : '#82b57e', 11);
  // pohon-pohon kecil di punggungan dekat
  ctx.fillStyle = malam ? 'rgba(16,34,26,.8)' : 'rgba(52,102,58,.55)';
  for (let i = 0; i < 46; i++) {
    const hx = hash(i * 13.7) * (W + 160) - 80 - cam.x * 16;
    const hy = horizon - 14 - hash(i * 7.3) * 52;
    const r = 5 + hash(i * 3.1) * 8;
    ctx.beginPath(); ctx.ellipse(hx, hy, r, r * 0.8, 0, 0, 7); ctx.fill();
    ctx.fillRect(hx - 1.2, hy, 2.4, 7);
  }
  // tanah: gradasi + garis kedalaman perspektif + tekstur dunia
  const gnd = ctx.createLinearGradient(0, horizon, 0, H);
  if (malam) { gnd.addColorStop(0, '#3d5a44'); gnd.addColorStop(1, '#24382a'); }
  else if (sore) { gnd.addColorStop(0, '#b5a05e'); gnd.addColorStop(1, '#7a6a3e'); }
  else { gnd.addColorStop(0, '#a8c686'); gnd.addColorStop(1, '#6f9a4e'); }
  ctx.fillStyle = gnd;
  ctx.fillRect(-80, horizon, W + 160, H - horizon + 80);
  // petak rumput dunia: bidang-bidang warna berselang terproyeksi
  // (bukan garis grid) — memberi rasa kedalaman tanah tanpa seam
  for (let gz = -1; gz < 12; gz++) {
    for (let gx = -6; gx < 6; gx++) {
      if ((gx + gz) % 2 !== 0) continue;
      const wx = Math.floor(cam.x / 3) * 3 + gx * 3;
      const wz = Math.floor(cam.z / 3) * 3 + gz * 3;
      const c = [
        project(cfg, cam, wx, wz), project(cfg, cam, wx + 3, wz),
        project(cfg, cam, wx + 3, wz + 3), project(cfg, cam, wx, wz + 3),
      ];
      if (c.every((q) => q.sy > H + 60 || q.sx < -160 || q.sx > W + 160)) continue;
      ctx.fillStyle = malam ? 'rgba(255,255,235,.035)' : sore ? 'rgba(255,220,150,.07)' : 'rgba(255,255,220,.08)';
      ctx.beginPath();
      ctx.moveTo(c[0].sx, c[0].sy);
      for (let i = 1; i < 4; i++) ctx.lineTo(c[i].sx, c[i].sy);
      ctx.closePath();
      ctx.fill();
    }
  }
  // bercak tanah/rumput kering deterministik di dunia
  for (let i = 0; i < 60; i++) {
    const wx = cam.x - 14 + hash(i * 17.3) * 28;
    const wz = cam.z - 1 + hash(i * 23.9) * 26;
    const q = project(cfg, cam, wx, wz);
    if (q.sy > H + 20 || q.sx < -60 || q.sx > W + 60) continue;
    ctx.fillStyle = i % 3 === 0
      ? (malam ? 'rgba(70,58,36,.25)' : 'rgba(160,128,72,.20)')
      : (malam ? 'rgba(24,52,30,.30)' : 'rgba(70,140,60,.20)');
    ctx.beginPath();
    ctx.ellipse(q.sx, q.sy, q.s * (26 + hash(i * 5) * 30), q.s * (6 + hash(i * 7) * 7), 0, 0, 7);
    ctx.fill();
  }
  // jalan tanah dunia
  if (cfg.path) {
    const pth = cfg.path;
    const dx = pth.x1 - pth.x0, dz = pth.z1 - pth.z0;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len * pth.width / 2, nz = dx / len * pth.width / 2;
    const c = [
      project(cfg, cam, pth.x0 + nx, pth.z0 + nz), project(cfg, cam, pth.x0 - nx, pth.z0 - nz),
      project(cfg, cam, pth.x1 - nx, pth.z1 - nz), project(cfg, cam, pth.x1 + nx, pth.z1 + nz),
    ];
    poly(ctx, c.map((q) => [q.sx, q.sy]), malam ? '#5a4c38' : '#c9a877', 0);
    // batu-batu pijakan + kerikil di jalan (deterministik, ikut perspektif)
    for (let i = 0; i < 90; i++) {
      const k = hash(i * 31.7);
      const off = (hash(i * 13.1) - 0.5) * 1.7;
      const q = project(cfg, cam,
        lerp(pth.x0, pth.x1, k) + nx * off, lerp(pth.z0, pth.z1, k) + nz * off);
      if (q.sy > H + 16 || q.sx < -40 || q.sx > W + 40) continue;
      const r = q.s * (3 + hash(i * 7.7) * 6);
      ctx.fillStyle = i % 4 === 0 ? 'rgba(120,104,84,.55)' : 'rgba(238,220,186,.5)';
      ctx.beginPath(); ctx.ellipse(q.sx, q.sy, r * 1.5, r * 0.62, hash(i) * 0.6 - 0.3, 0, 7); ctx.fill();
    }
    // tepi jalan: rumput menjuntai menutup seam jalan-tanah
    ctx.strokeStyle = malam ? 'rgba(70,120,70,.8)' : 'rgba(80,150,62,.85)';
    for (let i = 0; i < 70; i++) {
      const k = i / 69;
      const side = i % 2 ? 1 : -1;
      const q = project(cfg, cam,
        lerp(pth.x0, pth.x1, k) + nx * side * 1.02, lerp(pth.z0, pth.z1, k) + nz * side * 1.02);
      if (q.sy > H + 10 || q.sx < -30 || q.sx > W + 30) continue;
      const gs = q.s * 11;
      ctx.lineWidth = Math.max(1, gs * 0.15);
      ctx.beginPath();
      ctx.moveTo(q.sx, q.sy);
      ctx.quadraticCurveTo(q.sx - gs * 0.3, q.sy - gs * 0.7, q.sx - gs * 0.5, q.sy - gs);
      ctx.moveTo(q.sx, q.sy);
      ctx.quadraticCurveTo(q.sx + gs * 0.3, q.sy - gs * 0.8, q.sx + gs * 0.45, q.sy - gs * 1.1);
      ctx.stroke();
    }
    // jejak roda sepanjang jalan
    ctx.strokeStyle = malam ? 'rgba(40,32,20,.6)' : 'rgba(140,104,60,.55)';
    for (const off of [-0.32, 0.32]) {
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= 10; i++) {
        const k = i / 10;
        const q = project(cfg, cam, lerp(pth.x0, pth.x1, k) + nx * off * 2, lerp(pth.z0, pth.z1, k) + nz * off * 2);
        if (i === 0) ctx.moveTo(q.sx, q.sy); else ctx.lineTo(q.sx, q.sy);
      }
      ctx.stroke();
    }
  }
  // rumput/bunga dunia deterministik
  for (let i = 0; i < 130; i++) {
    const wx = cam.x - 13 + hash(i * 3.7) * 26;
    const wz = cam.z - 1 + hash(i * 9.1) * 24;
    const q = project(cfg, cam, wx, wz);
    if (q.sy > H + 10 || q.sx < -20 || q.sx > W + 20) continue;
    const gs = q.s * 9;
    ctx.strokeStyle = malam ? 'rgba(90,150,90,.7)' : 'rgba(66,130,52,.75)';
    ctx.lineWidth = Math.max(1, gs * 0.16);
    ctx.beginPath();
    ctx.moveTo(q.sx, q.sy);
    ctx.quadraticCurveTo(q.sx - gs * 0.3, q.sy - gs * 0.7, q.sx - gs * 0.45, q.sy - gs);
    ctx.moveTo(q.sx, q.sy);
    ctx.quadraticCurveTo(q.sx + gs * 0.25, q.sy - gs * 0.8, q.sx + gs * 0.4, q.sy - gs * 1.1);
    ctx.stroke();
    if (i % 11 === 0) ell(ctx, q.sx + gs * 0.4, q.sy - gs * 1.15, gs * 0.22, gs * 0.22, i % 22 === 0 ? '#ff9ec4' : '#ffd75a', 0);
  }
  // kabut horizon
  const fog = ctx.createLinearGradient(0, horizon - 30, 0, horizon + 110);
  fog.addColorStop(0, malam ? 'rgba(40,60,95,0)' : 'rgba(255,250,235,0)');
  fog.addColorStop(0.5, malam ? 'rgba(40,60,95,.4)' : 'rgba(255,250,235,.34)');
  fog.addColorStop(1, 'rgba(255,250,235,0)');
  ctx.fillStyle = fog;
  ctx.fillRect(-80, horizon - 30, W + 160, 140);
}

/**
 * Gambar area penuh: tanah + objek + aktor terurut kedalaman (y-sort).
 * Aktor di belakang objek tertutup objek; di depan objek menutupinya.
 */
export function drawArea(ctx: Ctx, cfg: AreaConfig, cam: AreaCamera, actors: AreaActor[], t: number) {
  drawAreaGround(ctx, cfg, cam, t);
  type Item = { z: number; draw: () => void };
  const items: Item[] = [];
  for (const o of cfg.objects) items.push({ z: o.z, draw: () => drawAreaObject(ctx, cfg, cam, o, t) });
  for (const a of actors) {
    items.push({
      z: a.z,
      draw: () => {
        const pr = project(cfg, cam, a.x, a.z);
        drawPerson(ctx, a.look, basePose({
          ...(a.pose || {}),
          x: pr.sx, y: pr.sy, s: pr.s * (a.scale ?? 1), facing: a.facing, flip: false,
        }), t);
      },
    });
  }
  items.sort((p, q) => q.z - p.z);
  for (const it of items) it.draw();
}

/* ---------- pengikut jalur 360 derajat ---------- */
export interface PathState {
  x: number; z: number; vx: number; vz: number;
  /** sudut hadap dari arah gerak (halus) */
  facing: number;
  /** fase siklus jalan dari jarak tempuh (kontak saat kelipatan PI) */
  phase: number;
  dist: number;
  speed: number;
  moving: boolean;
}

/**
 * Ikuti waypoint dunia dengan kecepatan konstan + belokan halus
 * (Catmull-Rom). facing mengikuti vektor gerak; phase dari jarak
 * tempuh sehingga kaki tidak meluncur dan kontak bisa disinkronkan.
 */
export interface PathOptions {
  /** objek padat yang dilarang ditembus jalur */
  colliders?: AreaObject[];
  /** radius badan karakter (meter, default 0.34) */
  radius?: number;
  /** jarak aman ekstra dari footprint (meter, default 0.14) */
  margin?: number;
  /** lingkaran karakter diam yang juga dilarang ditembus */
  others?: { x: number; z: number; r: number }[];
}

export class PathFollower {
  private pts: [number, number][];
  private segLen: number[] = [];
  total = 0;
  /** sampel jalur rapat hasil steering (untuk validasi tabrakan) */
  samples: [number, number][] = [];
  private opts: PathOptions = {};
  constructor(waypoints: [number, number][], opts: PathOptions = {}) {
    this.opts = opts;
    this.pts = waypoints;
    for (let i = 0; i < waypoints.length - 1; i++) {
      const l = Math.hypot(waypoints[i + 1][0] - waypoints[i][0], waypoints[i + 1][1] - waypoints[i][1]);
      this.segLen.push(l);
      this.total += l;
    }
    if (opts.colliders?.length || opts.others?.length) this.avoid(opts);
  }
  /**
   * Steering anti-tembus: sampel jalur tiap ~6cm, dorong keluar dari
   * footprint+margin, haluskan tetangga, ulangi sampai bersih, lalu
   * jadikan sampel itu jalur akhir (parameter jarak tempuh tetap).
   * Ujung awal/akhir tetap di tempatnya (harus sudah bebas).
   */
  private avoid(opts: PathOptions) {
    const radius = (opts.radius ?? 0.34) + (opts.margin ?? 0.14);
    const objects = opts.colliders ?? [];
    const others = opts.others ?? [];
    const step = 0.06;
    const n = Math.max(2, Math.ceil(this.total / step));
    let pts: [number, number][] = [];
    for (let i = 0; i <= n; i++) pts.push(this.pointAt((i / n) * this.total));
    for (let iter = 0; iter < 90; iter++) {
      let worst = 0;
      const next = pts.map((p, i) => {
        if (i === 0 || i === pts.length - 1) return p;
        // haluskan: tarik ke tengah tetangga (jalur melengkung alami)
        const mx = (pts[i - 1][0] + pts[i + 1][0]) / 2;
        const mz = (pts[i - 1][1] + pts[i + 1][1]) / 2;
        let x = p[0] + (mx - p[0]) * 0.32;
        let z = p[1] + (mz - p[1]) * 0.32;
        const c = clearance(x, z, radius, objects, others);
        worst = Math.min(worst, c.min);
        if (c.min < 0) [x, z] = resolveCollisions(x, z, radius, objects, others);
        return [x, z] as [number, number];
      });
      pts = next;
      if (iter > 12 && worst >= -0.001) break;
    }
    // pastikan 100% bersih (dorong final tanpa penghalusan)
    pts = pts.map((p, i) => (i === 0 || i === pts.length - 1)
      ? p : resolveCollisions(p[0], p[1], radius, objects, others));
    this.samples = pts;
    this.pts = pts;
    this.segLen = [];
    this.total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      this.segLen.push(l);
      this.total += l;
    }
  }
  private pointAt(dist: number): [number, number] {
    const d = clamp(dist, 0, this.total);
    let acc = 0, i = 0;
    while (i < this.segLen.length - 1 && acc + this.segLen[i] < d) { acc += this.segLen[i]; i++; }
    const seg = this.segLen[i] || 1;
    const u = clamp((d - acc) / seg);
    const p0 = this.pts[Math.max(0, i - 1)], p1 = this.pts[i];
    const p2 = this.pts[i + 1], p3 = this.pts[Math.min(this.pts.length - 1, i + 2)];
    const cr = (a: number, b: number, c: number, e: number) => {
      const u2 = u * u, u3 = u2 * u;
      return 0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - e) * u2 + (-a + 3 * b - 3 * c + e) * u3);
    };
    return [cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])];
  }
  /** dist = jarak tempuh meter; stride = panjang satu langkah meter. */
  at(dist: number, stride = 0.62, prevFacing?: number, turnK = 1): PathState {
    let [x, z] = this.pointAt(dist);
    // pengaman per frame: interpolasi kurva tidak boleh masuk footprint;
    // bila menyentuh, geser menyusuri tepi objek (tidak pernah tembus)
    if (this.opts.colliders?.length || this.opts.others?.length) {
      [x, z] = resolveCollisions(x, z, this.opts.radius ?? 0.34,
        this.opts.colliders ?? [], this.opts.others ?? []);
    }
    const [x2, z2] = this.pointAt(dist + 0.12);
    const vx = x2 - x, vz = z2 - z;
    const target = Math.atan2(vx, -vz);
    const facing = prevFacing === undefined ? target : lerpAngle(prevFacing, target, turnK);
    return {
      x, z, vx, vz, facing,
      phase: (dist / stride) * Math.PI,
      dist, speed: Math.hypot(vx, vz) / 0.12,
      moving: dist > 0.01 && dist < this.total - 0.01,
    };
  }
  /** Jarak tempuh pada waktu t dengan ease masuk/keluar antar titik waktu. */
  static distAtTime(t: number, keys: [number, number][]): number {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 0; i < keys.length - 1; i++) {
      const [t0, d0] = keys[i], [t1, d1] = keys[i + 1];
      if (t <= t1) {
        const u = clamp((t - t0) / Math.max(1e-6, t1 - t0));
        const e = u * u * (3 - 2 * u);
        // campur linear+smooth supaya kecepatan tengah stabil, ujung lembut
        return d0 + (d1 - d0) * (0.72 * u + 0.28 * e);
      }
    }
    return keys[keys.length - 1][1];
  }
}

export { walkCycle };
