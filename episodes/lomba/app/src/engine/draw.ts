export type Ctx = CanvasRenderingContext2D;

export const W = 540;
export const H = 960;
export const OUT = '#3a2216';

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
/** deterministic smooth pseudo noise in [-1,1] */
export const noise = (x: number) =>
  (Math.sin(x * 1.7) + Math.sin(x * 2.9 + 1.3) * 0.6 + Math.sin(x * 4.3 + 2.1) * 0.4) / 2;

export function hash(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (amt < 0) {
    r *= 1 + amt;
    g *= 1 + amt;
    b *= 1 + amt;
  } else {
    r += (255 - r) * amt;
    g += (255 - g) * amt;
    b += (255 - b) * amt;
  }
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}

export function fillStroke(ctx: Ctx, fill: string, lw = 4, stroke = OUT) {
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw > 0) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

export function ell(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string, lw = 3, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2);
  fillStroke(ctx, fill, lw);
}

export function poly(ctx: Ctx, pts: number[][], fill: string, lw = 3) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  fillStroke(ctx, fill, lw);
}

export function line(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, color: string, lw: number) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.stroke();
}

const layerCache = new Map<string, HTMLCanvasElement>();
/** Static layers are rasterised once at 2x and blitted every frame => very fast. */
export function cachedLayer(key: string, w: number, h: number, draw: (c: Ctx) => void, res = 2) {
  let c = layerCache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = Math.round(w * res);
    c.height = Math.round(h * res);
    const g = c.getContext('2d')!;
    g.scale(res, res);
    draw(g);
    layerCache.set(key, c);
  }
  return c;
}

export function drawStar(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

/* ============ shading volume & tekstur (mode realistis) ============ */

/** Outline berwarna turunan warna isi (bukan hitam tebal merata). */
export function outlineOf(hex: string, amt = -0.55): string {
  if (!hex.startsWith('#')) return OUT;
  return shade(hex, amt);
}
/** Gradasi volume kiri-terang -> kanan-gelap (cahaya dari kiri atas). */
export function volumeGradient(ctx: Ctx, base: string, x0: number, x1: number, strength = 1) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, shade(base, 0.34 * strength));
  g.addColorStop(0.38, shade(base, 0.1 * strength));
  g.addColorStop(0.72, base);
  g.addColorStop(1, shade(base, -0.34 * strength));
  return g;
}
/** Isi path saat ini dengan gradasi volume + outline tipis berwarna. */
export function fillVolume(ctx: Ctx, base: string, x0: number, x1: number, lw = 2, strength = 1) {
  ctx.fillStyle = volumeGradient(ctx, base, x0, x1, strength);
  ctx.fill();
  if (lw > 0) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = outlineOf(base);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}
/** Bayangan lembut bergradasi (kontak tanah / di bawah objek). */
export function softShadow(ctx: Ctx, x: number, y: number, rx: number, ry: number, alpha = 0.3, dx = 10) {
  ctx.save();
  const g = ctx.createRadialGradient(x + dx, y, 0, x + dx, y, rx);
  g.addColorStop(0, `rgba(35,18,8,${alpha})`);
  g.addColorStop(0.65, `rgba(35,18,8,${alpha * 0.55})`);
  g.addColorStop(1, 'rgba(35,18,8,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x + dx, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
/** Tekstur bintik prosedural deterministik di dalam clip saat ini. */
export function speckle(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, n: number, seed: number, dark = 'rgba(60,35,15,', light = 'rgba(255,250,235,', alpha = 0.16) {
  ctx.save();
  for (let i = 0; i < n; i++) {
    const x = x0 + hash(seed + i * 3.7) * (x1 - x0);
    const y = y0 + hash(seed + i * 9.1) * (y1 - y0);
    const r = 1 + hash(seed + i * 5.3) * 2.6;
    ctx.fillStyle = `${i % 2 ? dark : light}${alpha * (0.5 + hash(i + seed))})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.6, r, hash(i) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
/** Lipatan kain: kurva gelap + highlight di sebelahnya, di dalam clip. */
export function clothFolds(ctx: Ctx, cx: number, y0: number, y1: number, spread: number, n: number, base: string, sway = 0) {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const fx = cx + (i / Math.max(1, n - 1) - 0.5) * 2 * spread;
    const bend = (i % 2 ? 1 : -1) * 4 + sway;
    ctx.strokeStyle = shade(base, -0.3);
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(fx, y0);
    ctx.quadraticCurveTo(fx + bend, (y0 + y1) / 2, fx + bend * 1.6, y1);
    ctx.stroke();
    ctx.strokeStyle = shade(base, 0.32);
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(fx + 3.5, y0 + 2);
    ctx.quadraticCurveTo(fx + 3.5 + bend, (y0 + y1) / 2, fx + 3.5 + bend * 1.6, y1 - 2);
    ctx.stroke();
  }
  ctx.restore();
}
/** Rim light: garis cahaya hangat di tepi kanan bentuk (sisi berlawanan cahaya utama). */
export function rimArc(ctx: Ctx, x: number, y: number, rx: number, ry: number, alpha = 0.55) {
  ctx.save();
  ctx.strokeStyle = `rgba(255,226,170,${alpha})`;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, -0.9, 0.85);
  ctx.stroke();
  ctx.restore();
}
