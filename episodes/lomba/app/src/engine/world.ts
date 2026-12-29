import { Ctx, OUT, W, H, cachedLayer, ell, fillStroke, hash, line, noise, shade, easeOut, clamp, poly, drawStar, speckle, softShadow, fillVolume } from './draw';
import { drawSickle } from './character';

export function sky(ctx: Ctx, hz: number, t: number, warm = 0) {
  const g = ctx.createLinearGradient(0, 0, 0, hz);
  if (warm > 0) {
    g.addColorStop(0, '#e9a678');
    g.addColorStop(1, '#f6d6a4');
  } else {
    g.addColorStop(0, '#5fb0e8');
    g.addColorStop(1, '#d6edf7');
  }
  ctx.fillStyle = g;
  ctx.fillRect(-200, -200, W + 400, hz + 200);
  // clouds
  ctx.fillStyle = warm > 0 ? 'rgba(255,240,225,.8)' : 'rgba(255,255,255,.92)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 190 + t * (6 + i * 2)) % (W + 300)) - 120;
    const cy = 50 + i * 42 + (i % 2) * 20;
    const s = 0.8 + (i % 3) * 0.3;
    ctx.beginPath();
    ctx.arc(cx, cy, 24 * s, 0, 7);
    ctx.arc(cx + 28 * s, cy - 10 * s, 30 * s, 0, 7);
    ctx.arc(cx + 62 * s, cy, 24 * s, 0, 7);
    ctx.arc(cx + 30 * s, cy + 8 * s, 26 * s, 0, 7);
    ctx.fill();
  }
}

export function ground(ctx: Ctx, hz: number, c1 = '#dcae6c', c2 = '#c08a4b') {
  const layer = cachedLayer(`ground-${hz}-${c1}`, W + 400, H - hz + 200, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, H - hz + 200);
    gr.addColorStop(0, c1);
    gr.addColorStop(1, c2);
    g.fillStyle = gr;
    g.fillRect(0, 0, W + 400, H - hz + 200);
    g.strokeStyle = 'rgba(110,70,30,.22)';
    g.lineWidth = 2;
    g.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const x = hash(i) * (W + 400);
      const y = hash(i + 99) * (H - hz + 200);
      const l = 6 + hash(i + 7) * 16 * (0.4 + y / 600);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + l, y + 1);
      g.stroke();
    }
  });
  ctx.drawImage(layer, -200, hz, W + 400, H - hz + 200);
}

export function hills(ctx: Ctx, hz: number) {
  ctx.fillStyle = '#7fbf6a';
  ctx.beginPath();
  ctx.moveTo(-200, hz);
  for (let x = -200; x <= W + 200; x += 40) ctx.lineTo(x, hz - 22 - Math.sin(x * 0.012) * 14 - Math.sin(x * 0.03) * 6);
  ctx.lineTo(W + 200, hz + 4);
  ctx.lineTo(-200, hz + 4);
  ctx.fill();
  ctx.fillStyle = '#5da557';
  ctx.beginPath();
  ctx.moveTo(-200, hz + 4);
  for (let x = -200; x <= W + 200; x += 30) ctx.lineTo(x, hz - 8 - Math.sin(x * 0.02 + 2) * 8);
  ctx.lineTo(W + 200, hz + 8);
  ctx.lineTo(-200, hz + 8);
  ctx.fill();
}

export function palm(ctx: Ctx, x: number, y: number, s: number, t: number, seed = 0) {
  const sway = Math.sin(t * 1.2 + seed) * 0.04;
  const topX = x + 26 * s + sway * 120 * s;
  const topY = y - 210 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x - 14 * s, y - 110 * s, topX, topY);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 19 * s;
  ctx.stroke();
  ctx.strokeStyle = '#a5733f';
  ctx.lineWidth = 12 * s;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(80,45,20,.5)';
  ctx.lineWidth = 2 * s;
  for (let i = 1; i < 10; i++) {
    const k = i / 10;
    const px = (1 - k) * (1 - k) * x + 2 * (1 - k) * k * (x - 14 * s) + k * k * topX;
    const py = (1 - k) * (1 - k) * y + 2 * (1 - k) * k * (y - 110 * s) + k * k * topY;
    line(ctx, px - 6 * s, py, px + 6 * s, py - 2 * s, 'rgba(80,45,20,.5)', 2 * s);
  }
  const angles = [-175, -150, -122, -92, -62, -34, -8, 20, 165];
  angles.forEach((deg, i) => {
    const a = (deg * Math.PI) / 180 + Math.sin(t * 1.6 + i + seed) * 0.05 + sway;
    const len = (86 + (i % 3) * 10) * s;
    ctx.save();
    ctx.translate(topX, topY);
    ctx.rotate(a);
    if (Math.cos(a) < 0) ctx.scale(1, -1);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.5, -len * 0.3, len, len * 0.2);
    ctx.quadraticCurveTo(len * 0.55, -len * 0.3 + 20 * s, 0, 6 * s);
    ctx.closePath();
    fillStroke(ctx, i % 2 ? '#3f9a45' : '#4fae4d', 3 * s);
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(len * 0.5, -len * 0.25, len * 0.9, len * 0.16);
    ctx.strokeStyle = 'rgba(30,80,30,.6)';
    ctx.lineWidth = 1.5 * s;
    ctx.stroke();
    ctx.restore();
  });
  ell(ctx, topX - 4 * s, topY + 8 * s, 6 * s, 6 * s, '#7a4a22', 2 * s);
  ell(ctx, topX + 6 * s, topY + 10 * s, 6 * s, 6 * s, '#7a4a22', 2 * s);
}

export function balai(ctx: Ctx, x: number, y: number, s: number) {
  const layer = cachedLayer('balai', 420, 340, (g) => {
    g.translate(210, 330);
    // floor
    g.beginPath();
    g.rect(-160, -26, 320, 26);
    fillStroke(g, '#9b6a3f', 3.5);
    // interior
    g.beginPath();
    g.rect(-146, -150, 292, 124);
    fillStroke(g, '#3f5953', 3);
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(-100, -140, 40, 110);
    g.fillRect(40, -140, 56, 110);
    // fence
    g.beginPath();
    g.rect(-146, -78, 292, 52);
    fillStroke(g, '#4f9b5e', 3);
    g.strokeStyle = 'rgba(20,70,40,.6)';
    g.lineWidth = 3;
    for (let i = -140; i < 146; i += 14) {
      g.beginPath();
      g.moveTo(i, -76);
      g.lineTo(i, -28);
      g.stroke();
    }
    // pillars
    for (const px of [-146, -60, 60, 134]) {
      g.beginPath();
      g.roundRect(px - 6, -156, 13, 132, 3);
      fillStroke(g, '#7a4a28', 3);
    }
    // sign beam
    g.beginPath();
    g.roundRect(-128, -200, 256, 42, 5);
    fillStroke(g, '#d4a366', 3.5);
    g.fillStyle = '#3a2216';
    g.font = '900 25px "Arial Black", Impact, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('BALAI DESA', 0, -178);
    // roof
    g.beginPath();
    g.moveTo(-190, -196);
    g.lineTo(-118, -282);
    g.lineTo(118, -282);
    g.lineTo(190, -196);
    g.closePath();
    fillStroke(g, '#b8553b', 3.5);
    g.save();
    g.clip();
    g.strokeStyle = 'rgba(80,20,10,.4)';
    g.lineWidth = 2;
    for (let yy = -276; yy < -196; yy += 9) {
      g.beginPath();
      g.moveTo(-200, yy);
      g.lineTo(200, yy);
      g.stroke();
    }
    for (let xx = -190; xx < 190; xx += 16) {
      g.beginPath();
      g.moveTo(xx, -282);
      g.lineTo(xx * 1.25, -196);
      g.stroke();
    }
    g.restore();
    g.beginPath();
    g.roundRect(-124, -292, 248, 14, 5);
    fillStroke(g, '#8c3a28', 3);
  });
  ctx.drawImage(layer, x - 210 * s, y - 330 * s, 420 * s, 340 * s);
}

export function kandang(ctx: Ctx, x: number, y: number, s: number, t: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // straw
  ctx.beginPath();
  ctx.moveTo(-90, 0);
  ctx.quadraticCurveTo(-10, -44, 90, 0);
  ctx.closePath();
  fillStroke(ctx, '#e0b84e', 3);
  for (let i = 0; i < 9; i++) line(ctx, -60 + i * 14, -6, -50 + i * 14 + (i % 2) * 8, -24 - (i % 3) * 5, '#b8892b', 2);
  // posts
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.roundRect(-110 + i * 72, -118, 16, 122, 4);
    fillStroke(ctx, '#8a5a30', 3.5);
  }
  for (const yy of [-96, -56]) {
    ctx.beginPath();
    ctx.roundRect(-114, yy, 228, 14, 5);
    fillStroke(ctx, '#a06c3a', 3.5);
  }
  // broken rope swinging
  const sw = Math.sin(t * 2.2) * 6;
  ctx.beginPath();
  ctx.moveTo(-40, -90);
  ctx.quadraticCurveTo(-30 + sw, -40, -52 + sw * 1.5, -20);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = '#d8c08c';
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.restore();
}

export function cow(ctx: Ctx, x: number, y: number, s: number, t: number, happy = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const brown = '#9a6139';
  const cream = '#f1e0c3';
  const tailSw = Math.sin(t * 3) * 0.35;
  // tail
  ctx.save();
  ctx.translate(86, -92);
  ctx.rotate(0.3 + tailSw);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(14, 30, 4, 62);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.strokeStyle = brown;
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ell(ctx, 4, 66, 8, 12, '#4a2c18', 3);
  ctx.restore();
  // legs
  for (const lx of [-58, -34, 40, 64]) {
    ctx.beginPath();
    ctx.roundRect(lx - 9, -62, 18, 62, 6);
    fillStroke(ctx, lx < 0 ? shade(brown, -0.1) : brown, 3.5);
    ctx.beginPath();
    ctx.roundRect(lx - 10, -10, 20, 11, 4);
    fillStroke(ctx, '#3b2a1e', 3);
  }
  // body
  ctx.beginPath();
  ctx.ellipse(10, -96, 88, 52, 0, 0, 7);
  fillStroke(ctx, brown, 4);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = cream;
  ctx.beginPath();
  ctx.ellipse(30, -110, 28, 22, 0.4, 0, 7);
  ctx.ellipse(-40, -78, 22, 16, 0, 0, 7);
  ctx.fill();
  ctx.restore();
  // udder
  ell(ctx, 40, -50, 14, 9, '#efb0ae', 3);
  // head
  const nod = Math.sin(t * 2.4) * 2.5;
  ctx.save();
  ctx.translate(-92, -112 + nod);
  // horns
  for (const hx of [-14, 18]) {
    ctx.beginPath();
    ctx.moveTo(hx, -26);
    ctx.quadraticCurveTo(hx + (hx < 0 ? -12 : 10), -46, hx + (hx < 0 ? -2 : 6), -52);
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 11;
    ctx.stroke();
    ctx.strokeStyle = '#f4ead0';
    ctx.lineWidth = 6;
    ctx.stroke();
  }
  ell(ctx, 26, -14, 17, 9, brown, 3.5, 0.4);
  ell(ctx, -26, -14, 17, 9, shade(brown, -0.1), 3.5, -0.4);
  ctx.beginPath();
  ctx.ellipse(0, 0, 34, 36, 0, 0, 7);
  fillStroke(ctx, brown, 4);
  // muzzle
  const chew = Math.abs(Math.sin(t * 5)) * 3 * happy;
  ctx.beginPath();
  ctx.ellipse(-4, 20 + chew * 0.4, 25, 17 + chew * 0.5, 0, 0, 7);
  fillStroke(ctx, '#f2b5a6', 3.5);
  ell(ctx, -13, 17, 3.2, 4.4, '#7a3d36', 0);
  ell(ctx, 7, 17, 3.2, 4.4, '#7a3d36', 0);
  ctx.beginPath();
  ctx.moveTo(-14, 30 + chew);
  ctx.quadraticCurveTo(-4, 36 + chew, 6, 30 + chew);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // eyes
  const bl = ((t + 0.7) % 3.6) < 0.14 ? 0.15 : 1;
  for (const ex of [-17, 14]) {
    ctx.beginPath();
    ctx.ellipse(ex, -8, 8, 9 * bl, 0, 0, 7);
    fillStroke(ctx, '#fff', 2.6);
    ell(ctx, ex + 1, -7, 4.2, 4.6 * bl, '#2a1a12', 0);
    ell(ctx, ex - 0.5, -9, 1.5, 1.5 * bl, '#fff', 0);
  }
  // happy cheek
  ctx.fillStyle = 'rgba(255,100,100,.3)';
  ctx.beginPath();
  ctx.ellipse(-26, 6, 6, 4, 0, 0, 7);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

/* ---------- perspective mat (tikar) ---------- */
export const VP = { x: 400, y: 285, F: 420 };
export function persp(X: number, z: number) {
  return { x: VP.x + (X * VP.F) / z, y: VP.y + VP.F / z, k: 1 / z };
}

export function drawMat() {
  return cachedLayer('mat', W + 400, H, (g) => {
    g.translate(200, 0);
    const pal = ['#e9b96a', '#d39f50', '#c98d43', '#f0c77f'];
    const zs: number[] = [];
    for (let z = 1.0; z < 70; z *= 1.06) zs.push(z);
    for (let k = 0; k < zs.length - 1; k++) {
      for (let i = -3; i < 8; i++) {
        const a = persp(i * 0.5, zs[k]);
        const b = persp((i + 1) * 0.5, zs[k]);
        const c = persp((i + 1) * 0.5, zs[k + 1]);
        const d = persp(i * 0.5, zs[k + 1]);
        const band = Math.floor(k / 4);
        const idx = ((i + 10) % 2) + (band % 2) * 2;
        g.fillStyle = pal[(idx + ((i + 10) % 5 === 0 ? 1 : 0)) % 4];
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
        g.lineTo(c.x, c.y);
        g.lineTo(d.x, d.y);
        g.closePath();
        g.fill();
      }
    }
    // woven stripes running into the distance
    for (const X of [-0.25, 1.25, 2.75]) {
      g.fillStyle = 'rgba(165,70,45,.5)';
      const a = persp(X, 1);
      const b = persp(X + 0.22, 1);
      const c = persp(X + 0.22, 70);
      const d = persp(X, 70);
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.lineTo(c.x, c.y);
      g.lineTo(d.x, d.y);
      g.fill();
    }
    // cross lines (depth)
    g.strokeStyle = 'rgba(120,60,30,.35)';
    g.lineWidth = 1.5;
    for (let k = 0; k < zs.length; k += 4) {
      const a = persp(-1.5, zs[k]);
      const b = persp(4, zs[k]);
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
    }
    // edges
    g.strokeStyle = '#7a4524';
    g.lineWidth = 5;
    g.lineJoin = 'round';
    for (const X of [-1.5, 4]) {
      const l1 = persp(X, 1);
      const l2 = persp(X, 70);
      g.beginPath();
      g.moveTo(l1.x, l1.y);
      g.lineTo(l2.x, l2.y);
      g.stroke();
    }
  }, 1.5);
}

export const SICKLE_Z = (j: number) => 1.25 * Math.pow(1.115, j);
export const TARGET = 9;

export function mat(ctx: Ctx) {
  const m = drawMat();
  ctx.drawImage(m, -200, 0, W + 400, H);
}

export function sickleOnMat(ctx: Ctx, j: number, appear: number, hi = 0, t = 0) {
  if (appear <= 0) return;
  const z = SICKLE_Z(j);
  const p = persp(-0.62, z);
  const L = 230 * p.k * 0.85;
  const pop = 1 + (1 - clamp(appear)) * 0.5;
  ctx.save();
  ctx.globalAlpha = clamp(appear * 2);
  ctx.translate(0, -(1 - easeOut(clamp(appear))) * 60 * p.k);
  if (hi > 0) {
    ctx.save();
    ctx.globalAlpha *= hi * (0.4 + 0.2 * Math.sin(t * 8));
    ell(ctx, p.x + L * 0.5, p.y - L * 0.1, L * 0.8, L * 0.4, '#fff7b0', 0);
    ctx.restore();
  }
  // soft shadow
  ctx.fillStyle = 'rgba(60,30,10,.3)';
  ctx.beginPath();
  ctx.ellipse(p.x + L * 0.45, p.y + L * 0.04, L * 0.55, L * 0.05, 0, 0, 7);
  ctx.fill();
  drawSickle(ctx, p.x, p.y, L * pop, -0.04, j === TARGET);
  ctx.restore();
}

/* ---------- fly ---------- */
export function drawFly(ctx: Ctx, x: number, y: number, s: number, t: number, rub = 0, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(s, s);
  const flap = Math.sin(t * 90) * 0.45;
  const wingA = rub > 0 ? 0.15 : 1;
  for (const sd of [-1, 1]) {
    ctx.save();
    ctx.translate(-2, -4);
    ctx.rotate(-0.9 * sd + flap * sd * wingA - (rub > 0 ? 0.9 * sd : 0));
    ctx.beginPath();
    ctx.ellipse(0, -11, 4.5, 11, 0, 0, 7);
    ctx.fillStyle = 'rgba(220,240,255,.7)';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(40,40,60,.7)';
    ctx.stroke();
    ctx.restore();
  }
  // legs
  ctx.strokeStyle = '#1b1b1b';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const rubMove = rub > 0 && i === 2 ? Math.sin(t * 22) * 3 : 0;
    ctx.beginPath();
    ctx.moveTo(-4 + i * 4, 4);
    ctx.lineTo(-7 + i * 5 + rubMove, 10 + (rub > 0 && i === 2 ? -4 : 0));
    ctx.lineTo(-9 + i * 5 + rubMove * 1.4, 13);
    ctx.stroke();
  }
  ell(ctx, 0, 0, 10, 6, '#2c2c30', 1.6);
  ell(ctx, 4, -1, 6, 3, '#3a5a6a', 0);
  ell(ctx, 10, -2, 5, 5.5, '#2c2c30', 1.4);
  ell(ctx, 11.5, -3.5, 3.2, 3.6, '#c4291f', 1);
  ell(ctx, 12.2, -4.3, 1, 1, '#fff', 0);
  ctx.restore();
}

export function wind(ctx: Ctx, x: number, y: number, w: number, a: number) {
  ctx.globalAlpha = a;
  ctx.strokeStyle = 'rgba(255,255,255,.9)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x + w * 0.3, y - 10, x + w * 0.6, y + 10, x + w, y);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function sparkle(ctx: Ctx, x: number, y: number, r: number, t: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t);
  ctx.fillStyle = '#fff6a8';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rr = i % 2 === 0 ? r : r * 0.3;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export { noise };

/* ================= latar per episode =================
   Preset + elemen komposisi: config episode memilih latar utama dan
   elemen tambahan, jadi tiap episode beda tanpa menggambar ulang. */

export type BackgroundPreset =
  | 'balai-desa' | 'sawah' | 'sungai' | 'pasar' | 'hutan' | 'pantai'
  | 'gunung' | 'malam-desa' | 'jalan-desa' | 'rumah-kampung' | 'jalan-depan-rumah'
  | 'dapur' | 'ruang-tamu' | 'kamar' | 'warung' | 'kelas' | 'kantor' | 'bengkel';

export type BgElement =
  | 'rumah' | 'jalan' | 'pohon' | 'warung' | 'sawah' | 'sungai'
  | 'tiang-listrik' | 'lampu-jalan' | 'pagar' | 'gunung' | 'perahu' | 'orang-orangan';

export interface BackgroundConfig {
  preset: BackgroundPreset;
  elements?: BgElement[];
  time?: 'pagi' | 'siang' | 'sore' | 'malam';
  houses?: number;
  litWindows?: boolean;
  horizon?: number;
  /** 0 = datar lama, 1 = tekstur+atmosfer+partikel penuh. Default 0.7. */
  realism?: number;
  /** partikel hidup: debu cahaya / daun jatuh / kunang-kunang / uap. Default ikut waktu. */
  particles?: boolean;
}

export const INTERIOR_PRESETS: BackgroundPreset[] = [
  'dapur', 'ruang-tamu', 'kamar', 'warung', 'kelas', 'kantor', 'bengkel',
];
export const EXTERIOR_PRESETS: BackgroundPreset[] = [
  'balai-desa', 'sawah', 'sungai', 'pasar', 'hutan', 'pantai', 'gunung',
  'malam-desa', 'jalan-desa', 'rumah-kampung', 'jalan-depan-rumah',
];

const HOUSE_WALLS = ['#f3e2c2', '#cfe3d8', '#f6cfc0', '#dbe7f5', '#efe6cf', '#e8d3b8'];
const HOUSE_ROOFS = ['#b8553b', '#8c5a3b', '#5d7a8c', '#a63d2f', '#6b8c5d', '#7a4a68'];

/** Pohon rindang (bukan kelapa) dengan daun bergoyang. */
export function tree(ctx: Ctx, x: number, y: number, s: number, t: number, seed = 0) {
  const sway = Math.sin(t * 1.3 + seed * 3) * 3 * s;
  softShadow(ctx, x, y + 4, 74 * s, 13 * s, 0.3, 16 * s);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(-9, 0);
  ctx.quadraticCurveTo(-5, -70, -14, -118);
  ctx.lineTo(10, -118);
  ctx.quadraticCurveTo(6, -60, 10, 0);
  ctx.closePath();
  fillStroke(ctx, '#7a4a28', 3.5);
  // tekstur kulit batang + akar
  ctx.strokeStyle = 'rgba(52,30,14,.5)';
  ctx.lineWidth = 2;
  for (const tx of [-5, 0, 5]) {
    ctx.beginPath();
    ctx.moveTo(tx, -4);
    ctx.quadraticCurveTo(tx + 3, -58, tx - 2, -112);
    ctx.stroke();
  }
  for (const rx of [-16, -7, 8, 17]) {
    ctx.beginPath();
    ctx.moveTo(rx * 0.4, -10);
    ctx.quadraticCurveTo(rx, -3, rx * 1.5, 1);
    ctx.strokeStyle = '#6b4226';
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  line(ctx, -4, -92, -34, -126, '#7a4a28', 9);
  line(ctx, 4, -100, 36, -132, '#7a4a28', 9);
  line(ctx, -30, -122, -52, -142, '#7a4a28', 6);
  line(ctx, 32, -128, 56, -146, '#7a4a28', 6);
  const blobs: [number, number, number][] = [[0, -158, 56], [-44, -128, 40], [46, -130, 42], [-18, -186, 40], [26, -182, 38]];
  blobs.forEach(([bx, by, r], i) => {
    ell(ctx, bx + sway * (0.5 + i * 0.12), by, r, r * 0.82, i % 2 ? '#4fae4d' : '#3f9a45', 3.5);
  });
  // gumpalan daun kecil di tepi tajuk (siluet tidak lagi lollipop mulus)
  for (let i = 0; i < 26; i++) {
    const [bx, by, r] = blobs[i % blobs.length];
    const ang = hash(i * 7.9 + seed) * Math.PI * 2;
    const rr = r * (0.78 + hash(i * 3.3) * 0.3);
    const lx = bx + Math.cos(ang) * rr + sway;
    const ly = by + Math.sin(ang) * rr * 0.8;
    const lr = 9 + hash(i * 5.1) * 10;
    ell(ctx, lx, ly, lr, lr * 0.8, i % 3 === 0 ? '#5cb85c' : i % 3 === 1 ? '#4fae4d' : '#357a3a', 2);
  }
  // buah kecil
  for (let i = 0; i < 7; i++) {
    const [bx, by, r] = blobs[i % blobs.length];
    ell(ctx, bx + (hash(i * 11 + seed) - 0.5) * r * 1.3 + sway, by + (hash(i * 13) - 0.3) * r,
      4.5, 4.5, '#ff9e4d', 1.5);
  }
  ctx.fillStyle = 'rgba(255,255,200,.25)';
  blobs.forEach(([bx, by, r]) => {
    ctx.beginPath();
    ctx.ellipse(bx - r * 0.3 + sway, by - r * 0.35, r * 0.42, r * 0.26, -0.4, 0, 7);
    ctx.fill();
  });
  // tekstur daun: bintik gelap-terang + sisi bayangan kanan bawah
  blobs.forEach(([bx, by, r], i) => {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(bx + sway * (0.5 + i * 0.12), by, r, r * 0.82, 0, 0, 7);
    ctx.clip();
    speckle(ctx, bx - r, by - r, bx + r, by + r, 26, seed * 31 + i * 7, 'rgba(18,60,22,', 'rgba(215,255,190,', 0.2);
    const g = ctx.createLinearGradient(bx - r, by - r, bx + r, by + r);
    g.addColorStop(0, 'rgba(255,255,210,0)');
    g.addColorStop(1, 'rgba(14,48,20,.34)');
    ctx.fillStyle = g;
    ctx.fillRect(bx - r, by - r, r * 2, r * 2);
    ctx.restore();
  });
  ctx.restore();
}

export function pine(ctx: Ctx, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.rect(-6, -34, 12, 34);
  fillStroke(ctx, '#6b4226', 3);
  for (let i = 0; i < 3; i++) {
    const wdt = 52 - i * 12, yy = -30 - i * 42;
    poly(ctx, [[-wdt, yy], [wdt, yy], [0, yy - 62]], i % 2 ? '#2e6b46' : '#357a50', 3.5);
  }
  ctx.restore();
}

/** Rumah kampung: tembok/kayu, atap beda warna, jendela, pagar halaman. */
export function house(
  ctx: Ctx, x: number, y: number, s: number,
  wall = '#f3e2c2', roof = '#b8553b', lit = false, wood = false
) {
  softShadow(ctx, x, y + 6, 128 * s, 16 * s, 0.32, 20 * s);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // halaman
  ctx.fillStyle = 'rgba(90,160,80,.5)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 118, 16, 0, 0, 7);
  ctx.fill();
  // badan
  ctx.beginPath();
  ctx.rect(-82, -118, 164, 118);
  fillVolume(ctx, wall, -82, 82, 2.2, 0.8);
  // fondasi batu + lis dinding + sudut kayu
  ctx.beginPath(); ctx.rect(-84, -16, 168, 16); fillStroke(ctx, '#9a8f80', 2.5);
  speckle(ctx, -84, -16, 84, 0, 30, x * 0.17, 'rgba(70,62,50,', 'rgba(255,252,240,', 0.2);
  ctx.fillStyle = 'rgba(122,74,40,.85)';
  ctx.fillRect(-84, -122, 168, 7);
  ctx.fillRect(-84, -118, 8, 102);
  ctx.fillRect(76, -118, 8, 102);
  ctx.save();
  ctx.beginPath(); ctx.rect(-82, -118, 164, 118); ctx.clip();
  speckle(ctx, -82, -118, 82, 0, 60, x * 0.13 + y, 'rgba(90,60,35,', 'rgba(255,255,255,', 0.13);
  ctx.restore();
  if (wood) {
    ctx.strokeStyle = 'rgba(110,70,35,.45)';
    ctx.lineWidth = 2;
    for (let yy = -104; yy < 0; yy += 15) line(ctx, -82, yy, 82, yy, 'rgba(110,70,35,.45)', 2);
  }
  // atap
  poly(ctx, [[-100, -112], [0, -178], [100, -112]], roof, 4);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-100, -112); ctx.lineTo(0, -178); ctx.lineTo(100, -112); ctx.closePath();
  ctx.clip();
  ctx.strokeStyle = 'rgba(60,25,10,.35)';
  ctx.lineWidth = 2;
  for (let yy = -168; yy < -108; yy += 11) line(ctx, -105, yy, 105, yy, 'rgba(60,25,10,.35)', 2);
  // genteng lengkung berselang (baris busur kecil)
  ctx.strokeStyle = 'rgba(60,25,10,.30)';
  ctx.lineWidth = 1.8;
  for (let row = 0; row < 6; row++) {
    const yy = -162 + row * 11;
    const inset = Math.abs(yy + 178) * 1.35;
    for (let xx = -96 + inset + (row % 2) * 7; xx < 96 - inset; xx += 14) {
      ctx.beginPath();
      ctx.arc(xx + 7, yy + 5, 7, Math.PI, 0);
      ctx.stroke();
    }
  }
  // genteng: garis vertikal + sisi atap gelap kanan + lumut tipis
  ctx.strokeStyle = 'rgba(60,25,10,.22)';
  for (let xx = -96; xx < 100; xx += 13) line(ctx, xx, -176 + Math.abs(xx) * 0.62, xx, -108, 'rgba(60,25,10,.22)', 1.6);
  const rg = ctx.createLinearGradient(-100, 0, 100, 0);
  rg.addColorStop(0, 'rgba(255,240,210,.20)');
  rg.addColorStop(0.5, 'rgba(0,0,0,0)');
  rg.addColorStop(1, 'rgba(30,12,6,.34)');
  ctx.fillStyle = rg;
  ctx.fillRect(-105, -182, 210, 78);
  speckle(ctx, -100, -178, 100, -108, 34, x * 0.21, 'rgba(40,70,30,', 'rgba(255,235,200,', 0.15);
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(-16, -184, 32, 10, 4);
  fillStroke(ctx, shade(roof, -0.2), 3);
  // pintu berpanel + anak tangga
  ctx.beginPath();
  ctx.roundRect(-16, -72, 34, 72, 4);
  fillStroke(ctx, '#7a4a28', 3.5);
  ctx.strokeStyle = 'rgba(52,30,14,.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-10, -66, 22, 26);
  ctx.strokeRect(-10, -34, 22, 26);
  line(ctx, 1, -72, 1, 0, 'rgba(52,30,14,.45)', 2);
  ell(ctx, 10, -36, 3.4, 3.4, '#e5b94d', 2);
  ctx.beginPath(); ctx.roundRect(-24, -7, 50, 7, 2); fillStroke(ctx, '#b8ab96', 2);
  ctx.beginPath(); ctx.roundRect(-30, -2, 62, 5, 2); fillStroke(ctx, '#a2947e', 2);
  // jendela
  for (const wx of [-58, 44]) {
    // kusen luar
    ctx.beginPath(); ctx.roundRect(wx - 4, -100, 42, 48, 5); fillStroke(ctx, '#8a5a30', 2.5);
    ctx.beginPath();
    ctx.roundRect(wx, -96, 34, 40, 4);
    if (lit) fillStroke(ctx, '#ffd75a', 3.5);
    else {
      const wg = ctx.createLinearGradient(wx, -96, wx + 34, -56);
      wg.addColorStop(0, '#dff2fb'); wg.addColorStop(0.5, '#a8d4ea'); wg.addColorStop(1, '#7fb6d4');
      ctx.fillStyle = wg; ctx.fill();
      ctx.lineWidth = 3.5; ctx.strokeStyle = '#7a4a28'; ctx.stroke();
      // tirai + pantulan diagonal
      ctx.save();
      ctx.beginPath(); ctx.roundRect(wx, -96, 34, 40, 4); ctx.clip();
      ctx.fillStyle = 'rgba(255,246,230,.9)';
      ctx.beginPath();
      ctx.moveTo(wx, -96); ctx.lineTo(wx + 11, -96);
      ctx.quadraticCurveTo(wx + 6, -76, wx, -62); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(wx + 34, -96); ctx.lineTo(wx + 23, -96);
      ctx.quadraticCurveTo(wx + 28, -76, wx + 34, -62); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.4)';
      poly(ctx, [[wx + 8, -56], [wx + 20, -96], [wx + 27, -96], [wx + 15, -56]], 'rgba(255,255,255,.4)', 0);
      ctx.restore();
    }
    if (lit) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ell(ctx, wx + 17, -76, 34, 30, '#ffe9a8', 0);
      ctx.restore();
    }
    line(ctx, wx + 17, -96, wx + 17, -56, '#7a4a28', 3);
    line(ctx, wx, -76, wx + 34, -76, '#7a4a28', 3);
    // pot bunga di jendela
    ctx.beginPath();
    ctx.roundRect(wx + 2, -58, 30, 10, 3);
    fillStroke(ctx, '#a63d2f', 2.5);
    ell(ctx, wx + 9, -60, 5, 5, '#ff6fa5', 1.8);
    ell(ctx, wx + 24, -61, 5, 5, '#ffb84d', 1.8);
  }
  // pagar halaman
  ctx.strokeStyle = '#8a5a30';
  for (let fx = -112; fx <= 112; fx += 18) {
    if (Math.abs(fx) < 22) continue;
    ctx.beginPath();
    ctx.roundRect(fx - 4, -30, 8, 32, 3);
    fillStroke(ctx, '#a06c3a', 2.5);
  }
  line(ctx, -116, -20, -24, -20, '#8a5a30', 5);
  line(ctx, 24, -20, 116, -20, '#8a5a30', 5);
  ctx.restore();
}

export function electricPole(ctx: Ctx, x: number, y: number, s: number, lit = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.roundRect(-6, -260, 12, 260, 4);
  fillStroke(ctx, '#6b5a4a', 3);
  ctx.beginPath();
  ctx.roundRect(-52, -248, 104, 10, 4);
  fillStroke(ctx, '#6b5a4a', 3);
  ctx.strokeStyle = 'rgba(30,30,40,.75)';
  ctx.lineWidth = 2.5;
  for (const wy of [-242, -228]) {
    ctx.beginPath();
    ctx.moveTo(-190, wy + 20);
    ctx.quadraticCurveTo(0, wy - 6, 190, wy + 20);
    ctx.stroke();
  }
  // lampu jalan
  line(ctx, 0, -210, 44, -222, '#4a4a55', 7);
  ell(ctx, 50, -218, 11, 8, lit ? '#ffe9a8' : '#dfe8ee', 3);
  if (lit) {
    ctx.save();
    ctx.globalAlpha = 0.4;
    ell(ctx, 50, -212, 42, 34, '#ffdf8a', 0);
    ctx.restore();
  }
  ctx.restore();
}

/** Jalan desa: aspal/tanah perspektif, marka, tepi rumput. */
export function road(ctx: Ctx, hz: number, asphalt = true) {
  const y0 = hz + 60, y1 = H + 60;
  poly(ctx, [[150, y0], [390, y0], [620, y1], [-80, y1]], asphalt ? '#5a5f6b' : '#b98a56', 0);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(150, y0); ctx.lineTo(390, y0); ctx.lineTo(620, y1); ctx.lineTo(-80, y1); ctx.closePath();
  ctx.clip();
  speckle(ctx, -80, y0, 620, y1, 260, 77, asphalt ? 'rgba(20,22,30,' : 'rgba(110,72,36,', 'rgba(255,250,235,', 0.17);
  // retak + tambalan aspal / jejak roda tanah
  ctx.strokeStyle = asphalt ? 'rgba(28,30,38,.55)' : 'rgba(120,80,40,.4)';
  ctx.lineWidth = 2.4;
  for (const off of [-52, 52]) {
    ctx.beginPath();
    ctx.moveTo(270 + off * 0.5, y0 + 8);
    ctx.quadraticCurveTo(270 + off * 1.5, (y0 + y1) / 2, 270 + off * 3.4, y1);
    ctx.stroke();
  }
  ctx.restore();
  // tepi rumput
  poly(ctx, [[118, y0], [150, y0], [-80, y1], [-140, y1]], '#6fae57', 0);
  poly(ctx, [[390, y0], [424, y0], [690, y1], [620, y1]], '#6fae57', 0);
  // marka tengah putus-putus
  ctx.fillStyle = asphalt ? '#f6e7b8' : 'rgba(255,240,200,.5)';
  for (let i = 0; i < 6; i++) {
    const k = i / 6, k2 = k + 0.055;
    const yy = y0 + (y1 - y0) * k * k, yy2 = y0 + (y1 - y0) * k2 * k2;
    const wdt = 3 + k * 13;
    poly(ctx, [[270 - wdt, yy], [270 + wdt, yy], [270 + wdt * 1.25, yy2], [270 - wdt * 1.25, yy2]], asphalt ? '#f6e7b8' : 'rgba(255,240,200,.5)', 0);
  }
  if (!asphalt) {
    ctx.strokeStyle = 'rgba(120,80,40,.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 26; i++) {
      const x = 60 + hash(i * 3) * 430, y = y0 + 30 + hash(i * 7) * (y1 - y0 - 60);
      line(ctx, x, y, x + 16 + hash(i) * 26, y + 2, 'rgba(120,80,40,.45)', 3);
    }
  }
}

function nightSky(ctx: Ctx, hz: number, t: number) {
  const g = ctx.createLinearGradient(0, 0, 0, hz + 120);
  g.addColorStop(0, '#16264d');
  g.addColorStop(1, '#33507e');
  ctx.fillStyle = g;
  ctx.fillRect(-240, -240, W + 480, hz + 360);
  for (let i = 0; i < 70; i++) {
    const x = hash(i * 11) * (W + 300) - 150;
    const y = hash(i * 17) * (hz - 40);
    const tw = 0.5 + 0.5 * Math.sin(t * 2 + i);
    ctx.fillStyle = `rgba(255,250,220,${0.35 + tw * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.4 + hash(i) * 1.8, 0, 7);
    ctx.fill();
  }
  // bulan sabit + glow
  ctx.save();
  ctx.globalAlpha = 0.35;
  ell(ctx, 428, 108, 62, 62, '#f6ecc8', 0);
  ctx.restore();
  ell(ctx, 428, 108, 34, 34, '#f9f0d0', 3);
  ell(ctx, 444, 98, 28, 28, '#1d3260', 0);
}

function warmSky(ctx: Ctx, hz: number, t: number, sore: boolean) {
  if (sore) {
    const g = ctx.createLinearGradient(0, 0, 0, hz + 80);
    g.addColorStop(0, '#7a5aa8');
    g.addColorStop(0.55, '#e8835a');
    g.addColorStop(1, '#f6c97a');
    ctx.fillStyle = g;
    ctx.fillRect(-240, -240, W + 480, hz + 320);
    ctx.save();
    ctx.globalAlpha = 0.45;
    ell(ctx, 270, hz - 26, 110, 60, '#ffd98a', 0);
    ctx.restore();
    ell(ctx, 270, hz - 20, 44, 44, '#ffb84d', 3);
  } else {
    sky(ctx, hz, t, 0);
    ctx.save();
    ctx.globalAlpha = 0.4;
    ell(ctx, 88, 92, 58, 58, '#fff3b0', 0);
    ctx.restore();
    ell(ctx, 88, 92, 30, 30, '#ffd75a', 3);
  }
}

function scarecrow(ctx: Ctx, x: number, y: number, s: number, t: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const sway = Math.sin(t * 1.6) * 0.05;
  ctx.rotate(sway);
  line(ctx, 0, 0, 0, -120, '#7a4a28', 8);
  line(ctx, -52, -92, 52, -98, '#7a4a28', 7);
  poly(ctx, [[-30, -108], [30, -108], [24, -48], [-24, -48]], '#4b82b8', 3.5);
  ell(ctx, 0, -128, 24, 24, '#e8c98a', 3.5);
  poly(ctx, [[-40, -140], [40, -140], [0, -178]], '#e7bf62', 3.5);
  ell(ctx, -8, -130, 3, 3.6, OUT, 0);
  ell(ctx, 8, -130, 3, 3.6, OUT, 0);
  ctx.beginPath();
  ctx.arc(0, -120, 9, 0.3, Math.PI - 0.3);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

function riceField(ctx: Ctx, hz: number, t: number) {
  // petak sawah perspektif hijau + air memantul
  const rows = ['#7fbf4d', '#93cc5c', '#6fae45', '#a5d86e', '#84c456'];
  for (let i = 0; i < 5; i++) {
    const yA = hz + 26 + i * i * 16 + i * 34;
    const yB = hz + 26 + (i + 1) * (i + 1) * 16 + (i + 1) * 34;
    poly(ctx, [[-240, yA], [W + 240, yA], [W + 240, yB], [-240, yB]], rows[i], 0);
    ctx.strokeStyle = 'rgba(70,110,40,.55)';
    ctx.lineWidth = 3;
    line(ctx, -240, yA, W + 240, yA, 'rgba(70,110,40,.55)', 3);
  }
  // pematang vertikal
  for (const fx of [-120, 60, 270, 480, 660]) {
    poly(ctx, [[fx, hz + 26], [fx + 14, hz + 26], [fx + (fx - 270) * 0.7 + 30, H + 40], [fx + (fx - 270) * 0.7, H + 40]], '#8a6b42', 0);
  }
  // rumpun padi bergoyang
  ctx.strokeStyle = '#4d8c36';
  ctx.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const x = hash(i * 13) * (W + 240) - 120;
    const y = hz + 70 + hash(i * 19) * (H - hz - 40);
    const hgt = 12 + (y - hz) * 0.05;
    const sw = Math.sin(t * 1.8 + i) * 3;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + sw, y - hgt * 0.6, x + sw * 1.6, y - hgt);
    ctx.stroke();
  }
  // kilau air
  ctx.fillStyle = 'rgba(190,230,250,.35)';
  for (let i = 0; i < 10; i++) {
    const x = hash(i * 23) * W;
    const y = hz + 60 + hash(i * 29) * 240;
    ctx.beginPath();
    ctx.ellipse(x + Math.sin(t * 1.4 + i) * 6, y, 26 + hash(i) * 30, 4, 0, 0, 7);
    ctx.fill();
  }
}

function riverBand(ctx: Ctx, hz: number, t: number) {
  const y0 = hz + 90;
  poly(ctx, [[-240, y0], [W + 240, y0 - 30], [W + 240, H + 60], [-240, H + 60]], '#4d9ec4', 0);
  const g = ctx.createLinearGradient(0, y0, 0, H);
  g.addColorStop(0, 'rgba(255,255,255,.25)');
  g.addColorStop(1, 'rgba(20,70,120,.35)');
  ctx.fillStyle = g;
  ctx.fillRect(-240, y0 - 30, W + 480, H - y0 + 90);
  // pantulan: kolom cahaya matahari + bayangan pohon bergoyang
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const refl = ctx.createLinearGradient(150, y0, 390, y0);
  refl.addColorStop(0, 'rgba(255,240,190,0)');
  refl.addColorStop(0.5, 'rgba(255,240,190,.34)');
  refl.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = refl;
  for (let i = 0; i < 22; i++) {
    const yy = y0 + 18 + i * ((H - y0) / 22);
    const wob = Math.sin(t * 2.2 + i * 1.7) * (6 + i * 0.8);
    ctx.fillRect(190 + wob - i * 2, yy, 160 + i * 4, 3.2);
  }
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = '#1e4d33';
  for (let i = 0; i < 14; i++) {
    const yy = y0 + 30 + hash(i * 7) * (H - y0 - 60);
    ctx.beginPath();
    ctx.ellipse(40 + Math.sin(t * 1.6 + i) * 8, yy, 52, 6, 0, 0, 7);
    ctx.ellipse(505 + Math.cos(t * 1.4 + i) * 8, yy + 22, 58, 6, 0, 0, 7);
    ctx.fill();
  }
  ctx.restore();
  // arus mengalir
  ctx.strokeStyle = 'rgba(255,255,255,.75)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const y = y0 + 24 + hash(i * 7) * (H - y0 - 30);
    const speed = 30 + (y - y0) * 0.12;
    const x = ((hash(i * 13) * (W + 300) + t * speed) % (W + 300)) - 150;
    const len = 26 + hash(i) * 44;
    ctx.lineWidth = 2.5 + hash(i * 3) * 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len / 2, y - 4, x + len, y);
    ctx.stroke();
  }
  // batu
  for (const [bx, by, br] of [[70, y0 + 120, 30], [470, y0 + 210, 40], [180, y0 + 300, 26]] as const) {
    ell(ctx, bx, by, br, br * 0.55, '#8d99a4', 3.5);
    ell(ctx, bx - br * 0.3, by - br * 0.22, br * 0.4, br * 0.2, '#aebac2', 0);
  }
  // jembatan bambu
  ctx.save();
  ctx.translate(270, y0 + 66);
  ctx.beginPath();
  ctx.moveTo(-300, 26);
  ctx.quadraticCurveTo(0, -44, 300, 26);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 20;
  ctx.stroke();
  ctx.strokeStyle = '#c9a15c';
  ctx.lineWidth = 13;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-300, -16);
  ctx.quadraticCurveTo(0, -86, 300, -16);
  ctx.strokeStyle = '#a06c3a';
  ctx.lineWidth = 6;
  ctx.stroke();
  for (let i = -5; i <= 5; i++) {
    const bx = i * 54;
    const by = 26 - (1 - (bx / 300) * (bx / 300)) * 58;
    line(ctx, bx, by - 4, bx, by - 44, '#a06c3a', 5);
  }
  ctx.restore();
}

function marketStall(ctx: Ctx, x: number, y: number, s: number, canopy: string, goods: string[]) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // meja lapak
  ctx.beginPath();
  ctx.rect(-86, -52, 172, 52);
  fillStroke(ctx, '#9b6a3f', 3.5);
  ctx.strokeStyle = 'rgba(80,45,20,.5)';
  for (let xx = -70; xx < 86; xx += 24) line(ctx, xx, -52, xx, 0, 'rgba(80,45,20,.5)', 2.5);
  // barang dagangan
  goods.forEach((c, i) => {
    const gx = -62 + i * 42;
    poly(ctx, [[gx - 19, -52], [gx + 19, -52], [gx + 14, -72], [gx - 14, -72]], '#c98d43', 3);
    for (let k = 0; k < 5; k++)
      ell(ctx, gx - 11 + (k % 3) * 11, -76 - Math.floor(k / 3) * 9, 7, 6.5, c, 2);
  });
  // tiang + payung/terpal
  line(ctx, -80, -52, -80, -150, '#7a4a28', 8);
  line(ctx, 80, -52, 80, -150, '#7a4a28', 8);
  poly(ctx, [[-112, -138], [0, -196], [112, -138], [86, -124], [58, -138], [28, -124], [0, -138], [-28, -124], [-58, -138], [-86, -124]], canopy, 3.5);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-112, -138); ctx.lineTo(0, -196); ctx.lineTo(112, -138); ctx.lineTo(86, -124);
  ctx.lineTo(58, -138); ctx.lineTo(28, -124); ctx.lineTo(0, -138); ctx.lineTo(-28, -124);
  ctx.lineTo(-58, -138); ctx.lineTo(-86, -124); ctx.closePath();
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,.45)';
  for (let xx = -112; xx < 112; xx += 36) ctx.fillRect(xx, -200, 17, 84);
  ctx.restore();
  ctx.restore();
}

function boat(ctx: Ctx, x: number, y: number, s: number, t: number) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 1.6) * 4);
  ctx.scale(s, s);
  ctx.rotate(Math.sin(t * 1.3) * 0.03);
  poly(ctx, [[-92, 0], [92, 0], [64, 34], [-58, 34]], '#8a5a30', 4);
  poly(ctx, [[-92, 0], [92, 0], [86, 12], [-84, 12]], '#c0392b', 3);
  line(ctx, 0, 0, 0, -118, '#7a4a28', 7);
  poly(ctx, [[4, -116], [4, -14], [66, -14]], '#fdf6e3', 3.5);
  poly(ctx, [[-4, -104], [-4, -14], [-48, -14]], '#f6cfc0', 3.5);
  ell(ctx, -30, -8, 12, 10, '#e7bf62', 3);
  ctx.restore();
}

function mountainShape(ctx: Ctx, x: number, hz: number, wdt: number, hgt: number, c: string) {
  poly(ctx, [[x - wdt, hz + 6], [x, hz - hgt], [x + wdt, hz + 6]], c, 0);
  poly(ctx, [[x - wdt * 0.22, hz - hgt * 0.78], [x, hz - hgt], [x + wdt * 0.22, hz - hgt * 0.78],
    [x + wdt * 0.08, hz - hgt * 0.7], [x, hz - hgt * 0.76], [x - wdt * 0.1, hz - hgt * 0.68]], '#f4f8fa', 0);
}

/* ---------- interior ---------- */
function interiorBase(ctx: Ctx, wall: string, floor: string) {
  ctx.fillStyle = wall;
  ctx.fillRect(-240, -240, W + 480, 760);
  const g = ctx.createLinearGradient(0, 520, 0, H + 60);
  g.addColorStop(0, shade(floor, 0.12));
  g.addColorStop(1, floor);
  ctx.fillStyle = g;
  ctx.fillRect(-240, 520, W + 480, H - 460);
  ctx.strokeStyle = 'rgba(90,55,25,.35)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 8; i++) line(ctx, -240, 556 + i * 58, W + 240, 556 + i * 58, 'rgba(90,55,25,.3)', 2.5);
  for (let i = -3; i < 9; i++) line(ctx, i * 110, 520, i * 170 - 120, H + 60, 'rgba(90,55,25,.25)', 2.5);
  line(ctx, -240, 520, W + 240, 520, 'rgba(70,40,20,.55)', 6);
  // tekstur dinding + lantai kayu
  speckle(ctx, -240, -240, W + 240, 520, 180, 41, 'rgba(110,80,50,', 'rgba(255,255,255,', 0.1);
  speckle(ctx, -240, 520, W + 240, H + 60, 160, 53, 'rgba(70,42,18,', 'rgba(255,240,210,', 0.14);
  // vignette sudut ruangan (kedalaman)
  const vg = ctx.createRadialGradient(W / 2, 430, 180, W / 2, 430, 720);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(46,26,12,.30)');
  ctx.fillStyle = vg;
  ctx.fillRect(-240, -240, W + 480, H + 300);
  // light shaft jendela: berkas miring bergradasi + debu melayang di dalamnya
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const shaft = ctx.createLinearGradient(330, 60, 520, 620);
  shaft.addColorStop(0, 'rgba(255,240,190,.34)');
  shaft.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = shaft;
  ctx.beginPath();
  ctx.moveTo(336, 70); ctx.lineTo(468, 70); ctx.lineTo(572, 620); ctx.lineTo(322, 620);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
function windowIn(ctx: Ctx, x: number, y: number, s = 1, night = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.roundRect(-62, -84, 124, 168, 8);
  fillStroke(ctx, night ? '#24406e' : '#bfe6f7', 5);
  if (night) {
    ell(ctx, 30, -48, 17, 17, '#f9f0d0', 2.5);
    for (let i = 0; i < 12; i++) ell(ctx, -48 + hash(i * 7) * 96, -70 + hash(i * 11) * 130, 2, 2, '#fff8dc', 0);
  } else {
    ell(ctx, -30, -46, 20, 20, '#ffd75a', 3);
    ell(ctx, 26, -30, 24, 13, '#ffffff', 0);
    ell(ctx, 44, -24, 17, 10, '#ffffff', 0);
    poly(ctx, [[-62, 84], [-20, 26], [18, 84]], '#7fbf6a', 0);
    poly(ctx, [[-6, 84], [38, 34], [62, 84]], '#5da557', 0);
  }
  line(ctx, 0, -84, 0, 84, '#7a4a28', 6);
  line(ctx, -62, 0, 62, 0, '#7a4a28', 6);
  // gorden
  poly(ctx, [[-62, -84], [-34, -84], [-44, 30], [-62, 60]], '#e86c9c', 3);
  poly(ctx, [[62, -84], [34, -84], [44, 30], [62, 60]], '#e86c9c', 3);
  ctx.restore();
}
function shelfGoods(ctx: Ctx, x: number, y: number, wdt: number, rows: number) {
  const cols = ['#e07a3f', '#5da557', '#e8c93d', '#c0392b', '#4b82b8', '#e86c9c', '#7fbf6a'];
  for (let r = 0; r < rows; r++) {
    const yy = y + r * 74;
    ctx.beginPath();
    ctx.rect(x - wdt / 2, yy, wdt, 10);
    fillStroke(ctx, '#8a5a30', 3);
    const n = Math.floor(wdt / 44);
    for (let i = 0; i < n; i++) {
      const gx = x - wdt / 2 + 24 + i * 44;
      const c = cols[(i + r * 3) % cols.length];
      if ((i + r) % 3 === 0) {
        ctx.beginPath();
        ctx.roundRect(gx - 13, yy - 44, 26, 44, 5);
        fillStroke(ctx, c, 2.5);
        ctx.beginPath();
        ctx.roundRect(gx - 8, yy - 52, 16, 10, 3);
        fillStroke(ctx, shade(c, -0.25), 2);
      } else {
        ctx.beginPath();
        ctx.roundRect(gx - 15, yy - 34, 30, 34, 4);
        fillStroke(ctx, c, 2.5);
        ell(ctx, gx, yy - 17, 7, 7, 'rgba(255,255,255,.75)', 0);
      }
    }
  }
}

function drawInterior(ctx: Ctx, preset: BackgroundPreset, t: number, night: boolean) {
  if (preset === 'dapur') {
    interiorBase(ctx, '#f6e3c2', '#b98a56');
    windowIn(ctx, 408, 210, 1, night);
    // rak piring
    ctx.beginPath(); ctx.rect(28, 128, 196, 10); fillStroke(ctx, '#8a5a30', 3);
    for (let i = 0; i < 5; i++) ell(ctx, 54 + i * 40, 112, 16, 16, i % 2 ? '#fdf6e3' : '#bfe0ee', 3);
    ctx.beginPath(); ctx.rect(28, 212, 196, 10); fillStroke(ctx, '#8a5a30', 3);
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.roundRect(42 + i * 48, 176, 30, 36, 5);
      fillStroke(ctx, ['#e07a3f', '#5da557', '#e8c93d', '#c0392b'][i], 2.5);
    }
    // meja dapur + kompor + panci beruap
    ctx.beginPath(); ctx.rect(-40, 470, 430, 26); fillStroke(ctx, '#9b6a3f', 4);
    ctx.beginPath(); ctx.rect(-40, 496, 430, 120); fillStroke(ctx, '#7d9b76', 3.5);
    for (const dx of [30, 150, 270]) {
      ctx.beginPath(); ctx.roundRect(dx, 522, 92, 66, 6); fillStroke(ctx, shade('#7d9b76', -0.12), 3);
      ell(ctx, dx + 46, 542, 4, 4, '#e5b94d', 2);
    }
    // kompor
    ctx.beginPath(); ctx.roundRect(64, 428, 128, 44, 8); fillStroke(ctx, '#4a4a55', 3.5);
    ell(ctx, 100, 432, 24, 7, '#2c2c33', 2.5);
    ell(ctx, 156, 432, 24, 7, '#2c2c33', 2.5);
    ctx.fillStyle = 'rgba(90,170,255,.85)';
    for (let i = 0; i < 6; i++) {
      const fx = 84 + i * 7, fh = 10 + Math.sin(t * 11 + i * 2) * 4;
      poly(ctx, [[fx - 4, 428], [fx + 4, 428], [fx, 428 - fh]], 'rgba(90,170,255,.85)', 0);
    }
    // panci
    ctx.beginPath(); ctx.roundRect(66, 372, 92, 58, 10); fillStroke(ctx, '#b9c4cc', 4);
    ctx.beginPath(); ctx.ellipse(112, 372, 48, 11, 0, 0, 7); fillStroke(ctx, '#d4dde3', 3.5);
    ell(ctx, 112, 362, 9, 7, '#4a4a55', 2.5);
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const sx = 88 + i * 24 + Math.sin(t * 2.4 + i * 2) * 5;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(sx, 352);
      ctx.bezierCurveTo(sx - 10, 326, sx + 12, 306, sx, 276 - Math.sin(t * 3 + i) * 6);
      ctx.stroke();
    }
    // wajan + bahan di meja
    ell(ctx, 268, 452, 44, 13, '#3a3a42', 3.5);
    line(ctx, 308, 448, 352, 436, '#3a3a42', 9);
    ell(ctx, 258, 444, 30, 8, '#e8a13c', 0);
    ell(ctx, 356, 452, 26, 16, '#5da557', 3);
    ell(ctx, 392, 456, 20, 13, '#e07a3f', 3);
    // gantungan panci
    line(ctx, 452, 330, 540, 330, '#7a4a28', 6);
    for (const [px, pr] of [[472, 24], [518, 19]] as const) {
      line(ctx, px, 330, px, 352, '#4a4a55', 4);
      ell(ctx, px, 352 + pr, pr, pr, '#9aa6ae', 3.5);
      ell(ctx, px, 352 + pr, pr * 0.6, pr * 0.6, '#c7d2da', 0);
    }
  } else if (preset === 'ruang-tamu') {
    interiorBase(ctx, '#f3e8d2', '#a9743f');
    windowIn(ctx, 96, 214, 0.92, night);
    // foto dinding
    for (const [fx, fy, fw, fh, c] of [[300, 150, 120, 92, '#bfe6f7'], [448, 168, 78, 98, '#f6cfc0']] as const) {
      ctx.beginPath(); ctx.roundRect(fx - fw / 2, fy - fh / 2, fw, fh, 6); fillStroke(ctx, '#7a4a28', 5);
      ctx.beginPath(); ctx.rect(fx - fw / 2 + 9, fy - fh / 2 + 9, fw - 18, fh - 18); fillStroke(ctx, c, 0);
      ell(ctx, fx - 14, fy - 8, 13, 15, '#c98d62', 2.5);
      ell(ctx, fx + 16, fy - 4, 11, 13, '#a96b42', 2.5);
      poly(ctx, [[fx - 30, fy + fh / 2 - 9], [fx - 14, fy + 8], [fx + 2, fy + fh / 2 - 9]], '#4b82b8', 0);
      poly(ctx, [[fx + 2, fy + fh / 2 - 9], [fx + 16, fy + 10], [fx + 30, fy + fh / 2 - 9]], '#e86c9c', 0);
    }
    // karpet
    ctx.beginPath();
    ctx.ellipse(270, 726, 238, 74, 0, 0, 7);
    fillStroke(ctx, '#a63d2f', 4);
    ctx.beginPath(); ctx.ellipse(270, 726, 196, 56, 0, 0, 7); fillStroke(ctx, '#c9553e', 0);
    ctx.beginPath(); ctx.ellipse(270, 726, 140, 38, 0, 0, 7); fillStroke(ctx, '#e8c98a', 0);
    // sofa
    ctx.beginPath(); ctx.roundRect(86, 400, 368, 96, 26); fillStroke(ctx, '#3d7a8c', 4);
    ctx.beginPath(); ctx.roundRect(66, 446, 408, 84, 24); fillStroke(ctx, '#47889c', 4);
    ctx.beginPath(); ctx.roundRect(52, 428, 62, 118, 24); fillStroke(ctx, '#356b7c', 4);
    ctx.beginPath(); ctx.roundRect(426, 428, 62, 118, 24); fillStroke(ctx, '#356b7c', 4);
    for (const cx of [150, 270, 390]) {
      ctx.beginPath(); ctx.roundRect(cx - 52, 452, 104, 62, 16); fillStroke(ctx, '#55a0b5', 3);
    }
    ctx.beginPath(); ctx.roundRect(168, 428, 58, 52, 12); fillStroke(ctx, '#e8c93d', 3);
    ctx.beginPath(); ctx.roundRect(322, 428, 58, 52, 12); fillStroke(ctx, '#e86c9c', 3);
    // meja + vas
    ctx.beginPath(); ctx.ellipse(270, 624, 118, 24, 0, 0, 7); fillStroke(ctx, '#8a5a30', 4);
    line(ctx, 196, 640, 186, 696, '#7a4a28', 10);
    line(ctx, 344, 640, 354, 696, '#7a4a28', 10);
    poly(ctx, [[254, 622], [286, 622], [280, 580], [260, 580]], '#4b82b8', 3);
    for (const [fx, fy, c] of [[252, 556, '#ff6fa5'], [272, 544, '#ffb84d'], [290, 558, '#e86c9c']] as const) {
      line(ctx, 270, 584, fx, fy + 8, '#3f9a45', 3.5);
      ell(ctx, fx, fy, 11, 11, c, 2.5);
      ell(ctx, fx, fy, 4, 4, '#fff3c4', 0);
    }
    // lampu lantai
    line(ctx, 508, 540, 508, 356, '#5a4632', 7);
    poly(ctx, [[478, 356], [538, 356], [524, 300], [492, 300]], night ? '#ffd98a' : '#f6e3c2', 3.5);
    if (night) { ctx.save(); ctx.globalAlpha = 0.35; ell(ctx, 508, 340, 66, 52, '#ffdf8a', 0); ctx.restore(); }
  } else if (preset === 'kamar') {
    interiorBase(ctx, night ? '#8fa3c8' : '#dbe7f5', '#9b6a3f');
    windowIn(ctx, 410, 206, 1, night);
    // poster bintang/bulan (tanpa tulisan)
    ctx.beginPath(); ctx.roundRect(56, 104, 118, 148, 8); fillStroke(ctx, '#24406e', 5);
    ell(ctx, 96, 156, 24, 24, '#f9f0d0', 3);
    ell(ctx, 108, 148, 19, 19, '#24406e', 0);
    for (let i = 0; i < 8; i++) sparkle(ctx, 70 + hash(i * 7) * 92, 118 + hash(i * 13) * 118, 7, t + i);
    // lemari
    ctx.beginPath(); ctx.roundRect(36, 300, 132, 262, 8); fillStroke(ctx, '#8a5a30', 4);
    line(ctx, 102, 300, 102, 562, '#6b4226', 4);
    ell(ctx, 92, 436, 5, 5, '#e5b94d', 2);
    ell(ctx, 112, 436, 5, 5, '#e5b94d', 2);
    ctx.beginPath(); ctx.roundRect(52, 322, 100, 34, 6); fillStroke(ctx, 'rgba(255,255,255,.16)', 0);
    // ranjang
    ctx.beginPath(); ctx.roundRect(168, 398, 330, 118, 18); fillStroke(ctx, '#7a4a28', 4);
    ctx.beginPath(); ctx.roundRect(182, 452, 316, 96, 16); fillStroke(ctx, '#fdf6e3', 3.5);
    ctx.beginPath(); ctx.roundRect(182, 492, 316, 62, 14); fillStroke(ctx, '#5d8cc9', 3.5);
    ctx.save();
    ctx.beginPath(); ctx.roundRect(182, 492, 316, 62, 14); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    for (let i = 0; i < 14; i++) drawStar(ctx, 200 + hash(i * 9) * 280, 502 + hash(i * 15) * 42, 6);
    ctx.restore();
    ctx.beginPath(); ctx.roundRect(196, 458, 96, 44, 14); fillStroke(ctx, '#ffffff', 3.5);
    // boneka beruang
    ell(ctx, 356, 478, 20, 18, '#b98a56', 3);
    ell(ctx, 340, 462, 8, 8, '#b98a56', 2.5);
    ell(ctx, 372, 462, 8, 8, '#b98a56', 2.5);
    ell(ctx, 349, 476, 2.6, 3, OUT, 0);
    ell(ctx, 363, 476, 2.6, 3, OUT, 0);
    ell(ctx, 356, 486, 6, 4.5, '#e8c98a', 2);
    // meja lampu tidur
    ctx.beginPath(); ctx.roundRect(492, 500, 66, 66, 6); fillStroke(ctx, '#8a5a30', 3.5);
    line(ctx, 525, 500, 525, 452, '#5a4632', 6);
    poly(ctx, [[498, 452], [552, 452], [540, 410], [510, 410]], night ? '#ffd98a' : '#f6e3c2', 3.5);
    if (night) { ctx.save(); ctx.globalAlpha = 0.4; ell(ctx, 525, 440, 72, 56, '#ffdf8a', 0); ctx.restore(); }
    // karpet
    ctx.beginPath(); ctx.ellipse(300, 716, 210, 58, 0, 0, 7); fillStroke(ctx, '#7a9cc9', 4);
    ctx.beginPath(); ctx.ellipse(300, 716, 150, 38, 0, 0, 7); fillStroke(ctx, '#a8c4e4', 0);
  } else if (preset === 'warung') {
    interiorBase(ctx, '#f0dfbc', '#a9743f');
    // papan nama polos bergaris (tanpa tulisan terbaca)
    ctx.beginPath(); ctx.roundRect(120, 52, 300, 62, 10); fillStroke(ctx, '#2e6b46', 4);
    ctx.strokeStyle = 'rgba(255,255,255,.8)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) line(ctx, 156 + i * 62, 84, 196 + i * 62, 84, 'rgba(255,255,255,.8)', 5);
    shelfGoods(ctx, 140, 196, 250, 3);
    shelfGoods(ctx, 408, 196, 236, 3);
    // etalase kaca
    ctx.beginPath(); ctx.roundRect(36, 452, 300, 118, 10); fillStroke(ctx, 'rgba(190,230,250,.5)', 4);
    for (let i = 0; i < 6; i++) {
      ell(ctx, 76 + i * 44, 532, 17, 14, ['#e8c93d', '#e07a3f', '#e86c9c'][i % 3], 2.5);
      ell(ctx, 76 + i * 44, 486, 15, 12, ['#5da557', '#c0392b', '#4b82b8'][i % 3], 2.5);
    }
    line(ctx, 36, 508, 336, 508, '#8a5a30', 5);
    ctx.beginPath(); ctx.rect(28, 570, 316, 22); fillStroke(ctx, '#8a5a30', 3.5);
    // timbangan
    ctx.save();
    ctx.translate(428, 566);
    line(ctx, 0, 0, 0, -86, '#4a4a55', 8);
    line(ctx, -64, -86, 64, -86, '#4a4a55', 6);
    for (const sd of [-1, 1]) {
      line(ctx, sd * 64, -86, sd * 64 - 20, -48, '#4a4a55', 3);
      line(ctx, sd * 64, -86, sd * 64 + 20, -48, '#4a4a55', 3);
      ctx.beginPath(); ctx.ellipse(sd * 64, -44, 30, 9, 0, 0, 7); fillStroke(ctx, '#c9a15c', 3);
    }
    ell(ctx, -64, -56, 13, 10, '#e07a3f', 2.5);
    ell(ctx, -50, -54, 11, 9, '#e8c93d', 2.5);
    ctx.beginPath(); ctx.roundRect(-26, -8, 52, 12, 4); fillStroke(ctx, '#4a4a55', 3);
    ctx.restore();
    // karung beras + galon
    ctx.beginPath();
    ctx.moveTo(452, 640);
    ctx.quadraticCurveTo(436, 566, 478, 556);
    ctx.quadraticCurveTo(520, 566, 508, 640);
    ctx.closePath();
    fillStroke(ctx, '#e8dcc0', 3.5);
    ell(ctx, 480, 600, 20, 13, '#c9b98a', 0);
    ctx.beginPath(); ctx.roundRect(366, 566, 44, 74, 12); fillStroke(ctx, 'rgba(120,200,240,.75)', 3.5);
    ctx.beginPath(); ctx.roundRect(378, 548, 20, 20, 5); fillStroke(ctx, '#2e6fd8', 3);
    // lampu gantung
    line(ctx, 270, -40, 270, 26, '#4a4a55', 5);
    poly(ctx, [[238, 58], [302, 58], [286, 24], [254, 24]], night ? '#ffd98a' : '#f6e3c2', 3.5);
    if (night) { ctx.save(); ctx.globalAlpha = 0.32; ell(ctx, 270, 70, 120, 70, '#ffdf8a', 0); ctx.restore(); }
  } else if (preset === 'kelas') {
    interiorBase(ctx, '#e9f0dc', '#b98a56');
    windowIn(ctx, 472, 200, 0.86, night);
    // papan tulis (coretan saja, tanpa tulisan terbaca)
    ctx.beginPath(); ctx.roundRect(44, 96, 330, 196, 8); fillStroke(ctx, '#2e5d4b', 7);
    ctx.strokeStyle = 'rgba(255,255,255,.75)';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    for (let r = 0; r < 4; r++) {
      ctx.beginPath();
      const yy = 140 + r * 40;
      ctx.moveTo(76, yy);
      for (let x = 76; x < 300 - r * 34; x += 18)
        ctx.quadraticCurveTo(x + 9, yy - 9 + hash(x + r) * 14, x + 18, yy);
      ctx.stroke();
    }
    // gambar matahari + rumah kapur
    ctx.beginPath(); ctx.arc(322, 150, 17, 0, 7); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      line(ctx, 322 + Math.cos(a) * 22, 150 + Math.sin(a) * 22, 322 + Math.cos(a) * 30, 150 + Math.sin(a) * 30, 'rgba(255,255,255,.75)', 3);
    }
    ctx.strokeRect(292, 226, 52, 40);
    ctx.beginPath(); ctx.moveTo(286, 226); ctx.lineTo(318, 202); ctx.lineTo(350, 226); ctx.stroke();
    ctx.beginPath(); ctx.rect(44, 292, 330, 12); fillStroke(ctx, '#8a5a30', 3);
    line(ctx, 330, 298, 356, 298, '#ffffff', 5);
    // jam dinding
    ell(ctx, 452, 84, 30, 30, '#fdf6e3', 4);
    line(ctx, 452, 84, 452, 64, OUT, 4);
    line(ctx, 452, 84, 466, 92, OUT, 4);
    // meja bangku murid
    for (const [mx, my, ms] of [[96, 560, 1], [300, 560, 1], [150, 700, 1.18], [396, 700, 1.18]] as const) {
      ctx.save();
      ctx.translate(mx, my);
      ctx.scale(ms, ms);
      ctx.beginPath(); ctx.roundRect(-78, -46, 156, 20, 6); fillStroke(ctx, '#c98d43', 3.5);
      ctx.beginPath(); ctx.roundRect(-70, -26, 140, 40, 5); fillStroke(ctx, '#a9743f', 3);
      ctx.beginPath(); ctx.roundRect(-78, 34, 156, 16, 6); fillStroke(ctx, '#c98d43', 3.5);
      line(ctx, -62, 14, -62, 66, '#7a4a28', 8);
      line(ctx, 62, 14, 62, 66, '#7a4a28', 8);
      // buku + pensil di meja
      ctx.beginPath(); ctx.roundRect(-34, -58, 44, 13, 3); fillStroke(ctx, '#c0392b', 2.5);
      ctx.beginPath(); ctx.roundRect(18, -56, 38, 11, 3); fillStroke(ctx, '#4b82b8', 2.5);
      line(ctx, 58, -52, 76, -60, '#e8c93d', 4);
      ctx.restore();
    }
    // bendera kecil polos di sudut (tanpa lambang)
    line(ctx, 40, 96, 40, 220, '#7a4a28', 5);
    poly(ctx, [[40, 100], [104, 112], [40, 132]], '#e8e2d2', 2.5);
  } else if (preset === 'kantor') {
    interiorBase(ctx, '#e6ecf2', '#8a6b4a');
    windowIn(ctx, 96, 208, 0.95, night);
    // papan pengumuman coretan
    ctx.beginPath(); ctx.roundRect(300, 96, 196, 150, 8); fillStroke(ctx, '#fdf6e3', 6);
    for (let i = 0; i < 6; i++) {
      const px = 324 + (i % 3) * 58, py = 122 + Math.floor(i / 3) * 62;
      ctx.beginPath(); ctx.roundRect(px, py, 46, 52, 4);
      fillStroke(ctx, ['#ffe9a8', '#f6cfc0', '#cfe3d8'][i % 3], 2.5);
      ell(ctx, px + 23, py + 6, 4, 4, '#c0392b', 1.5);
      line(ctx, px + 8, py + 22, px + 38, py + 22, 'rgba(90,70,50,.6)', 3);
      line(ctx, px + 8, py + 34, px + 32, py + 34, 'rgba(90,70,50,.6)', 3);
    }
    // lemari arsip
    ctx.beginPath(); ctx.roundRect(452, 286, 76, 250, 8); fillStroke(ctx, '#7d8a96', 4);
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.roundRect(462, 300 + i * 58, 56, 48, 5); fillStroke(ctx, '#93a2ae', 3);
      line(ctx, 478, 322 + i * 58, 502, 322 + i * 58, '#5a666f', 5);
    }
    // meja kerja + kursi + komputer polos
    ctx.beginPath(); ctx.roundRect(120, 486, 330, 24, 6); fillStroke(ctx, '#8a5a30', 4);
    ctx.beginPath(); ctx.rect(138, 510, 26, 96); fillStroke(ctx, '#7a4a28', 3);
    ctx.beginPath(); ctx.rect(406, 510, 26, 96); fillStroke(ctx, '#7a4a28', 3);
    ctx.beginPath(); ctx.roundRect(216, 392, 118, 80, 8); fillStroke(ctx, '#2c3440', 4);
    ctx.beginPath(); ctx.roundRect(226, 402, 98, 60, 5); fillStroke(ctx, night ? '#7fb8d9' : '#bfe6f7', 0);
    ctx.fillStyle = 'rgba(255,255,255,.65)';
    ctx.fillRect(238, 414, 52, 8);
    ctx.fillRect(238, 430, 70, 8);
    ctx.fillRect(238, 446, 40, 8);
    line(ctx, 275, 472, 275, 488, '#2c3440', 9);
    ctx.beginPath(); ctx.roundRect(196, 478, 110, 12, 4); fillStroke(ctx, '#e8ecf0', 3);
    // tumpukan berkas + cangkir
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.roundRect(150 + (i % 2) * 4, 462 - i * 9, 58, 10, 3);
      fillStroke(ctx, ['#fdf6e3', '#f6cfc0', '#cfe3d8', '#ffe9a8'][i], 2.5);
    }
    ctx.beginPath(); ctx.roundRect(372, 456, 30, 30, 5); fillStroke(ctx, '#c0392b', 3);
    ctx.beginPath(); ctx.arc(406, 471, 9, -1.2, 1.2); ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 5; ctx.stroke();
    // tanaman pot
    poly(ctx, [[44, 560], [92, 560], [84, 606], [52, 606]], '#a63d2f', 3.5);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.42;
      ell(ctx, 68 + Math.cos(a) * 34, 548 + Math.sin(a) * 34, 20, 9, '#3f9a45', 2.5, a);
    }
  } else if (preset === 'bengkel') {
    interiorBase(ctx, '#d8d2c4', '#6e6257');
    // pintu gulung terbuka sebagian
    ctx.beginPath(); ctx.rect(330, 60, 210, 300); fillStroke(ctx, '#9aa6ae', 4);
    ctx.strokeStyle = 'rgba(60,70,80,.55)';
    for (let yy = 88; yy < 356; yy += 26) line(ctx, 330, yy, 540, yy, 'rgba(60,70,80,.55)', 3);
    ctx.beginPath(); ctx.rect(330, 60, 210, 44); fillStroke(ctx, '#7d8a96', 3);
    // papan perkakas gantung
    ctx.beginPath(); ctx.roundRect(36, 92, 252, 196, 8); fillStroke(ctx, '#b98a56', 5);
    ctx.fillStyle = 'rgba(90,55,25,.4)';
    for (let gx = 56; gx < 280; gx += 22)
      for (let gy = 112; gy < 276; gy += 22) { ctx.beginPath(); ctx.arc(gx, gy, 2.4, 0, 7); ctx.fill(); }
    // kunci pas
    for (const [tx, ty, tc] of [[84, 150, '#b9c4cc'], [140, 150, '#e07a3f'], [196, 150, '#b9c4cc']] as const) {
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(0.5);
      ctx.beginPath(); ctx.roundRect(-5, -34, 10, 62, 5); fillStroke(ctx, tc, 2.5);
      ctx.beginPath(); ctx.arc(0, -42, 13, 0.7, 5.5); ctx.lineTo(0, -42); ctx.closePath(); fillStroke(ctx, tc, 2.5);
      ctx.restore();
    }
    // obeng + palu + tang
    for (const [tx, tc] of [[84, '#c0392b'], [118, '#2e6fd8']] as const) {
      line(ctx, tx, 216, tx, 262, '#b9c4cc', 6);
      ctx.beginPath(); ctx.roundRect(tx - 8, 196, 16, 26, 6); fillStroke(ctx, tc, 2.5);
    }
    line(ctx, 176, 262, 196, 210, '#a06c3a', 9);
    ctx.beginPath(); ctx.roundRect(178, 188, 44, 24, 6); fillStroke(ctx, '#7d8a96', 3);
    poly(ctx, [[238, 262], [252, 214], [264, 262]], '#b9c4cc', 2.5);
    ell(ctx, 251, 238, 6, 6, '#4a4a55', 2);
    // meja kerja + ragum + lampu
    ctx.beginPath(); ctx.rect(24, 470, 380, 26); fillStroke(ctx, '#8a5a30', 4);
    ctx.beginPath(); ctx.rect(40, 496, 24, 110); fillStroke(ctx, '#6b4226', 3);
    ctx.beginPath(); ctx.rect(364, 496, 24, 110); fillStroke(ctx, '#6b4226', 3);
    ctx.beginPath(); ctx.roundRect(70, 428, 66, 44, 6); fillStroke(ctx, '#2e6b8c', 3.5);
    ctx.beginPath(); ctx.roundRect(118, 410, 16, 26, 4); fillStroke(ctx, '#245a75', 3);
    line(ctx, 300, 470, 332, 396, '#4a4a55', 7);
    line(ctx, 332, 396, 296, 368, '#4a4a55', 7);
    poly(ctx, [[268, 386], [322, 356], [338, 384], [292, 402]], night ? '#ffd98a' : '#e8c93d', 3.5);
    if (night) { ctx.save(); ctx.globalAlpha = 0.3; ell(ctx, 300, 420, 90, 56, '#ffdf8a', 0); ctx.restore(); }
    // ban tumpuk
    for (let i = 0; i < 3; i++) {
      ell(ctx, 472, 606 - i * 44, 56, 30, '#2c2c33', 4);
      ell(ctx, 472, 606 - i * 44, 26, 15, '#6e6257', 3);
      ell(ctx, 472, 606 - i * 44, 12, 7, '#b9c4cc', 2.5);
    }
    // motor sederhana di kanan bawah
    ctx.save();
    ctx.translate(150, 716);
    ell(ctx, -86, 0, 34, 34, '#2c2c33', 5);
    ell(ctx, -86, 0, 15, 15, '#b9c4cc', 3);
    ell(ctx, 96, 0, 34, 34, '#2c2c33', 5);
    ell(ctx, 96, 0, 15, 15, '#b9c4cc', 3);
    poly(ctx, [[-70, -18], [-16, -66], [52, -60], [88, -16], [40, -8], [-30, -10]], '#c0392b', 4);
    ctx.beginPath(); ctx.roundRect(-58, -84, 72, 18, 9); fillStroke(ctx, '#2c2c33', 3.5);
    line(ctx, 78, -52, 104, -96, '#4a4a55', 8);
    line(ctx, 104, -96, 128, -88, '#4a4a55', 7);
    ell(ctx, 92, -70, 13, 11, night ? '#ffe9a8' : '#dfe8ee', 3.5);
    ctx.restore();
    // noda oli
    ctx.fillStyle = 'rgba(30,28,36,.35)';
    ctx.beginPath(); ctx.ellipse(330, 760, 90, 20, 0, 0, 7); ctx.fill();
  }
}

/**
 * Gambar latar satu frame penuh (540x960).
 * opts.parallaxX: geser kamera px; lapisan jauh bergerak lebih lambat.
 */

/** Atmosfer realistis: kabut perspektif udara, tekstur tanah, partikel hidup. */
export function atmosphere(ctx: Ctx, cfg: BackgroundConfig, t: number, hz: number) {
  const r = clamp(cfg.realism ?? 0.7);
  if (r <= 0.03) return;
  const night = cfg.time === 'malam' || cfg.preset === 'malam-desa';
  const interior = INTERIOR_PRESETS.includes(cfg.preset);
  ctx.save();
  if (!interior) {
    // atmospheric perspective: horizon pucat berkabut
    const haze = ctx.createLinearGradient(0, hz - 190, 0, hz + 130);
    const hc = night ? '120,150,205' : cfg.time === 'sore' ? '246,190,140' : '205,228,246';
    haze.addColorStop(0, `rgba(${hc},0)`);
    haze.addColorStop(0.62, `rgba(${hc},${0.34 * r})`);
    haze.addColorStop(1, `rgba(${hc},0)`);
    ctx.fillStyle = haze;
    ctx.fillRect(-260, hz - 190, W + 520, 320);
    // tekstur tanah foreground
    ctx.save();
    ctx.beginPath();
    ctx.rect(-260, hz + 60, W + 520, H - hz);
    ctx.clip();
    speckle(ctx, -120, hz + 70, W + 120, H + 40, Math.round(240 * r), 97,
      night ? 'rgba(10,24,18,' : 'rgba(80,55,25,', 'rgba(255,250,230,', 0.13);
    ctx.restore();
  }
  if (cfg.particles !== false) {
    if (night && !interior) {
      // kunang-kunang berdenyut dengan glow
      for (let i = 0; i < 22; i++) {
        const x = (hash(i * 19) * (W + 80) + Math.sin(t * 0.7 + i * 2.1) * 34 + W) % (W + 40) - 20;
        const y = hz + 90 + hash(i * 29) * 380 + Math.cos(t * 1.1 + i) * 18;
        const a = Math.pow(Math.abs(Math.sin(t * 1.9 + i * 1.7)), 3) * r;
        if (a < 0.04) continue;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const g = ctx.createRadialGradient(x, y, 0, x, y, 17);
        g.addColorStop(0, `rgba(255,244,160,${0.85 * a})`);
        g.addColorStop(1, 'rgba(255,244,160,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, 17, 0, 7); ctx.fill();
        ctx.restore();
      }
    } else if (interior) {
      // debu melayang di berkas cahaya + uap halus dapur
      for (let i = 0; i < 34; i++) {
        const x = 320 + hash(i * 13) * 220 + Math.sin(t * 0.5 + i * 2) * 12;
        const y = 90 + ((hash(i * 17) * 520 + t * (6 + hash(i) * 8)) % 520);
        ctx.fillStyle = `rgba(255,246,215,${0.5 * r * (0.4 + hash(i * 3))})`;
        ctx.beginPath(); ctx.arc(x, y, 1.4 + hash(i) * 1.8, 0, 7); ctx.fill();
      }
      if (cfg.preset === 'dapur') {
        for (let i = 0; i < 7; i++) {
          const ph = (t * 0.24 + i / 7) % 1;
          const x = 196 + Math.sin(t * 1.8 + i * 2.4) * 16 * ph;
          const y = 428 - ph * 170;
          ctx.save();
          ctx.globalAlpha = 0.3 * r * Math.sin(ph * Math.PI);
          ell(ctx, x, y, 13 + ph * 26, 9 + ph * 17, '#ffffff', 0);
          ctx.restore();
        }
      }
    } else {
      // debu cahaya pagi/siang + daun jatuh berputar
      for (let i = 0; i < 30; i++) {
        const x = (hash(i * 11) * (W + 60) + t * (7 + hash(i) * 10)) % (W + 60) - 30;
        const y = 120 + hash(i * 23) * 640 + Math.sin(t * 0.8 + i * 2) * 16;
        ctx.fillStyle = `rgba(255,248,220,${0.4 * r})`;
        ctx.beginPath(); ctx.arc(x, y, 1.3 + hash(i) * 1.7, 0, 7); ctx.fill();
      }
      for (let i = 0; i < 9; i++) {
        const ph = (t * 0.07 + hash(i * 31)) % 1;
        const x = hash(i * 37) * W + Math.sin(t * 1.7 + i * 3) * 42;
        const y = 90 + ph * 780;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * (1.4 + hash(i)) + i * 2);
        ctx.globalAlpha = 0.85 * r;
        ell(ctx, 0, 0, 8, 4.4, i % 2 ? '#7fbf4d' : '#d8a84d', 0);
        ctx.restore();
      }
    }
  }
  ctx.restore();
}

export function drawBackground(
  ctx: Ctx,
  cfg: BackgroundConfig | BackgroundPreset,
  t: number,
  opts: { parallaxX?: number } = {}
) {
  const c: BackgroundConfig = typeof cfg === 'string' ? { preset: cfg } : cfg;
  const preset = c.preset;
  const hz = c.horizon ?? 470;
  const px = opts.parallaxX || 0;
  const night = c.time === 'malam' || preset === 'malam-desa';
  const sore = c.time === 'sore';
  const lit = c.litWindows ?? night;
  const els = new Set(c.elements || []);
  const layer = (factor: number, fn: () => void) => {
    ctx.save();
    ctx.translate(-px * factor, 0);
    fn();
    ctx.restore();
  };

  if (INTERIOR_PRESETS.includes(preset)) {
    layer(0.15, () => drawInterior(ctx, preset, t, night));
    atmosphere(ctx, c, t, hz);
    return;
  }

  // langit
  if (night) nightSky(ctx, hz, t);
  else warmSky(ctx, hz, t, sore);

  const housesRow = (y: number, s: number, n: number, gap = 235) => {
    for (let i = 0; i < n; i++) {
      const hx = 40 + i * gap + (i % 2) * 18;
      house(ctx, hx, y + (i % 2) * 14, s * (0.92 + (i % 3) * 0.08),
        HOUSE_WALLS[i % HOUSE_WALLS.length], HOUSE_ROOFS[(i * 2 + 1) % HOUSE_ROOFS.length],
        lit && i % 2 === 0, i % 3 === 1);
    }
  };

  switch (preset) {
    case 'balai-desa':
      layer(0.2, () => hills(ctx, hz));
      layer(0.5, () => { palm(ctx, 40, hz + 90, 1.15, t, 0); balai(ctx, 290, hz + 44, 0.98); palm(ctx, 512, hz + 96, 0.95, t, 3); });
      ground(ctx, hz, sore ? '#e2b27a' : '#dcae6c', '#c08a4b');
      break;
    case 'sawah':
      layer(0.15, () => { mountainShape(ctx, 120, hz, 240, 170, '#7a9cc9'); mountainShape(ctx, 420, hz, 280, 210, '#6b8cc0'); });
      ground(ctx, hz, '#8fbf6a', '#639a4a');
      layer(0.4, () => { tree(ctx, 36, hz + 52, 0.85, t, 1); tree(ctx, 516, hz + 58, 0.75, t, 4); });
      riceField(ctx, hz, t);
      layer(0.8, () => scarecrow(ctx, 438, hz + 238, 0.95, t));
      break;
    case 'sungai':
      layer(0.2, () => hills(ctx, hz));
      layer(0.5, () => { tree(ctx, 52, hz + 70, 1.0, t, 2); palm(ctx, 500, hz + 84, 1.0, t, 5); tree(ctx, 452, hz + 40, 0.6, t, 7); });
      ground(ctx, hz, '#a8c686', '#7fae57');
      riverBand(ctx, hz, t);
      break;
    case 'pasar':
      layer(0.2, () => hills(ctx, hz));
      ground(ctx, hz, '#d9b57c', '#bd9257');
      layer(0.45, () => housesRow(hz + 36, 0.62, 3, 250));
      layer(0.75, () => {
        marketStall(ctx, 118, hz + 196, 0.95, '#c0392b', ['#e07a3f', '#5da557', '#e8c93d']);
        marketStall(ctx, 420, hz + 206, 1.0, '#2e6fd8', ['#e86c9c', '#7fbf6a', '#e07a3f']);
      });
      // bendera umbul-umbul pasar
      ctx.strokeStyle = 'rgba(90,60,30,.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-60, hz - 130);
      ctx.quadraticCurveTo(270, hz - 60, 600, hz - 130);
      ctx.stroke();
      for (let i = 0; i < 11; i++) {
        const fx = -30 + i * 60;
        const fy = hz - 122 + Math.sin((i / 10) * Math.PI) * 34 + Math.sin(t * 3 + i) * 3;
        poly(ctx, [[fx, fy], [fx + 26, fy + 3], [fx + 12, fy + 30]], HOUSE_ROOFS[i % HOUSE_ROOFS.length], 2);
      }
      break;
    case 'hutan':
      layer(0.15, () => { for (let i = 0; i < 7; i++) pine(ctx, -40 + i * 96, hz + 30, 0.9 + (i % 3) * 0.22); });
      layer(0.45, () => { tree(ctx, 30, hz + 120, 1.25, t, 1); pine(ctx, 500, hz + 130, 1.3); tree(ctx, 452, hz + 84, 0.8, t, 6); });
      ground(ctx, hz, '#7fae57', '#55803d');
      // jalan setapak + jamur + semak
      poly(ctx, [[228, hz + 90], [316, hz + 90], [420, H + 40], [110, H + 40]], '#c9a877', 0);
      for (const [mx, my] of [[84, hz + 300], [452, hz + 360], [130, hz + 430]] as const) {
        ctx.beginPath(); ctx.roundRect(mx - 5, my - 16, 10, 18, 4); fillStroke(ctx, '#fdf6e3', 2.5);
        ctx.beginPath(); ctx.ellipse(mx, my - 18, 22, 13, 0, Math.PI, 0); fillStroke(ctx, '#c0392b', 3);
        ell(ctx, mx - 8, my - 24, 3.4, 3.4, '#fff', 0);
        ell(ctx, mx + 7, my - 20, 2.8, 2.8, '#fff', 0);
      }
      for (const [bx, by] of [[60, hz + 210], [486, hz + 250], [96, hz + 500]] as const) {
        ell(ctx, bx, by, 44, 26, '#3f9a45', 3.5);
        ell(ctx, bx + 30, by + 6, 32, 20, '#4fae4d', 3.5);
        ell(ctx, bx - 12, by - 12, 5, 5, '#ff6fa5', 2);
        ell(ctx, bx + 18, by - 8, 5, 5, '#ffb84d', 2);
      }
      break;
    case 'pantai':
      layer(0.15, () => { mountainShape(ctx, 540, hz, 200, 120, '#8fb4c9'); });
      // laut
      poly(ctx, [[-240, hz], [W + 240, hz], [W + 240, hz + 250], [-240, hz + 250]], '#3d9ec9', 0);
      ctx.strokeStyle = 'rgba(255,255,255,.8)';
      ctx.lineCap = 'round';
      for (let i = 0; i < 18; i++) {
        const y = hz + 26 + hash(i * 7) * 200;
        const x = ((hash(i * 13) * (W + 260) + t * (16 + hash(i) * 20)) % (W + 260)) - 130;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 22, y - 6, x + 44, y);
        ctx.stroke();
      }
      layer(0.55, () => boat(ctx, 392, hz + 128, 0.95, t));
      // pasir
      poly(ctx, [[-240, hz + 238], [W + 240, hz + 208], [W + 240, H + 60], [-240, H + 60]], '#f2ddae', 0);
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-240, hz + 238);
      for (let x = -240; x <= W + 240; x += 60) ctx.quadraticCurveTo(x + 30, hz + 226 + Math.sin(t * 1.8 + x * 0.02) * 7, x + 60, hz + 236);
      ctx.stroke();
      layer(0.85, () => { palm(ctx, 44, hz + 330, 1.2, t, 2); palm(ctx, 512, hz + 360, 0.95, t, 8); });
      // payung pantai + bintang laut
      ctx.save();
      ctx.translate(150, hz + 420);
      line(ctx, 0, 0, 14, -118, '#7a4a28', 7);
      poly(ctx, [[-96, -104], [14, -168], [124, -104], [92, -90], [58, -104], [24, -90], [-12, -104], [-48, -90], [-78, -104]], '#e86c9c', 3.5);
      ctx.restore();
      sparkle(ctx, 420, hz + 470, 20, 0.4);
      ell(ctx, 420, hz + 470, 6, 6, '#e07a3f', 2);
      break;
    case 'gunung':
      layer(0.12, () => {
        mountainShape(ctx, 90, hz, 300, 300, '#8fb4c9');
        mountainShape(ctx, 430, hz, 340, 380, '#6b8cc0');
        mountainShape(ctx, 250, hz, 260, 240, '#7a9cc9');
      });
      layer(0.45, () => { for (let i = 0; i < 6; i++) pine(ctx, -20 + i * 112, hz + 74, 0.85 + (i % 2) * 0.3); });
      ground(ctx, hz, '#8fbf6a', '#5d9448');
      poly(ctx, [[236, hz + 80], [308, hz + 80], [430, H + 40], [100, H + 40]], '#c9a877', 0);
      layer(0.85, () => { pine(ctx, 36, hz + 300, 1.5); pine(ctx, 516, hz + 330, 1.35); });
      // bunga liar
      for (let i = 0; i < 26; i++) {
        const x = hash(i * 17) * W, y = hz + 120 + hash(i * 23) * 330;
        ell(ctx, x, y, 5, 5, ['#ff6fa5', '#ffb84d', '#ffffff', '#e86c9c'][i % 4], 1.8);
      }
      break;
    case 'malam-desa':
      layer(0.2, () => hills(ctx, hz));
      ground(ctx, hz, '#3d5a4a', '#2c4438');
      layer(0.5, () => housesRow(hz + 66, 0.82, c.houses ?? 3, 248));
      layer(0.85, () => { electricPole(ctx, 84, hz + 330, 0.95, true); tree(ctx, 500, hz + 320, 0.95, t, 3); });
      // kunang-kunang
      for (let i = 0; i < 16; i++) {
        const x = (hash(i * 19) * W + Math.sin(t * 0.9 + i * 2) * 26 + W) % W;
        const y = hz + 130 + hash(i * 29) * 300 + Math.cos(t * 1.3 + i) * 14;
        const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.2 + i * 1.7));
        ctx.save();
        ctx.globalAlpha = a;
        ell(ctx, x, y, 7, 7, 'rgba(255,240,150,.45)', 0);
        ell(ctx, x, y, 2.6, 2.6, '#fff3a0', 0);
        ctx.restore();
      }
      break;
    case 'jalan-desa':
      layer(0.2, () => hills(ctx, hz));
      ground(ctx, hz, '#8fbf6a', '#639a4a');
      layer(0.45, () => { tree(ctx, 30, hz + 66, 0.9, t, 1); tree(ctx, 516, hz + 60, 0.85, t, 5); housesRow(hz + 30, 0.55, 2, 430); });
      road(ctx, hz, true);
      layer(0.85, () => { electricPole(ctx, 66, hz + 330, 1.0, lit); electricPole(ctx, 500, hz + 300, 0.88, lit); tree(ctx, 520, hz + 420, 1.05, t, 9); });
      break;
    case 'rumah-kampung':
      layer(0.2, () => hills(ctx, hz));
      ground(ctx, hz, '#a8c686', '#7fae57');
      layer(0.5, () => housesRow(hz + 92, 0.95, c.houses ?? 3, 252));
      layer(0.85, () => { tree(ctx, 30, hz + 360, 1.1, t, 2); palm(ctx, 524, hz + 380, 1.0, t, 4); });
      break;
    case 'jalan-depan-rumah':
      layer(0.18, () => hills(ctx, hz));
      ground(ctx, hz, '#9cc47a', '#71a854');
      layer(0.45, () => housesRow(hz + 84, 0.92, c.houses ?? 3, 252));
      road(ctx, hz, false);
      layer(0.85, () => {
        electricPole(ctx, 62, hz + 340, 1.0, lit);
        tree(ctx, 512, hz + 360, 1.05, t, 6);
        marketStall(ctx, 84, hz + 428, 0.58, '#3d9e6b', ['#e07a3f', '#5da557']);
      });
      break;
    default:
      layer(0.2, () => hills(ctx, hz));
      ground(ctx, hz);
  }

  // elemen komposisi tambahan per episode
  if (els.has('gunung') && preset !== 'gunung')
    layer(0.12, () => mountainShape(ctx, 450, hz, 260, 250, '#7a9cc9'));
  if (els.has('rumah') && !['rumah-kampung', 'jalan-depan-rumah', 'malam-desa', 'pasar'].includes(preset))
    layer(0.5, () => housesRow(hz + 70, 0.8, c.houses ?? 2, 330));
  if (els.has('pohon'))
    layer(0.8, () => { tree(ctx, 34, hz + 330, 1.05, t, 11); tree(ctx, 514, hz + 350, 0.95, t, 13); });
  if (els.has('warung') && preset !== 'pasar')
    layer(0.8, () => marketStall(ctx, 478, hz + 430, 0.7, '#c0392b', ['#e8c93d', '#5da557', '#e07a3f']));
  if (els.has('sawah') && preset !== 'sawah') riceField(ctx, hz + 120, t);
  if (els.has('sungai') && preset !== 'sungai') riverBand(ctx, hz + 90, t);
  if (els.has('jalan') && !['jalan-desa', 'jalan-depan-rumah'].includes(preset)) road(ctx, hz, true);
  if (els.has('tiang-listrik')) layer(0.85, () => electricPole(ctx, 70, hz + 340, 1.0, lit));
  if (els.has('lampu-jalan')) layer(0.85, () => electricPole(ctx, 486, hz + 330, 0.95, true));
  if (els.has('pagar')) {
    ctx.strokeStyle = '#8a5a30';
    for (let fx = -30; fx < W + 40; fx += 34) {
      ctx.beginPath();
      ctx.roundRect(fx, hz + 330, 10, 58, 4);
      fillStroke(ctx, '#a06c3a', 2.5);
    }
    line(ctx, -40, hz + 348, W + 40, hz + 348, '#8a5a30', 6);
    line(ctx, -40, hz + 372, W + 40, hz + 372, '#8a5a30', 6);
  }
  if (els.has('perahu') && preset !== 'pantai') layer(0.6, () => boat(ctx, 400, hz + 300, 0.8, t));
  if (els.has('orang-orangan') && preset !== 'sawah') layer(0.8, () => scarecrow(ctx, 452, hz + 330, 0.9, t));
  atmosphere(ctx, c, t, hz);
}
