import { Ctx, W, H, clamp, lerp, easeInOut, seg, hash, ell } from './draw';
import { Pose, basePose } from './character';

/* ================= sistem sinematik per episode =================
   Kamera, cahaya, grade, transisi sebagai config. Semua deterministik
   dalam t. Dipakai renderer (grade/vignette/grain/letterbox) dan
   scene/showcase (shot, parallax, foreground). */

export type ShotKind = 'wide' | 'medium' | 'closeup' | 'over-shoulder' | 'tracking';
export type Lighting = 'pagi' | 'siang' | 'senja' | 'malam';
export type Grade = 'none' | 'warm' | 'teal-orange' | 'senja' | 'malam-biru' | 'lembut';
export type Transition = 'cut' | 'fade' | 'dissolve' | 'match-cut';

export interface CinemaConfig {
  lighting?: Lighting;
  grade?: Grade;
  vignette?: number; // 0..1, default 0.32
  grain?: number; // 0..1 film grain halus, default 0
  letterbox?: boolean; // bar hitam atas-bawah momen dramatis, default mati
  handheld?: number; // 0..1 goyangan tangan halus, default 0
  godRays?: boolean;
  /** bloom cahaya lampu/matahari 0..1 */
  bloom?: number;
  /** depth of field: blur foreground 0..1 */
  dof?: number;
  /** animasi on-twos (pose ganti tiap 2 frame) */
  onTwos?: boolean;
}

export interface Shot {
  kind: ShotKind;
  t0: number;
  t1: number;
  /** pusat kamera awal -> akhir (push-in/pan), koordinat desain 540x960 */
  from: { cx: number; cy: number; zoom: number };
  to: { cx: number; cy: number; zoom: number };
  transitionIn?: Transition;
}

/** Kamera pada waktu t dari daftar shot (ease halus antar ujung shot). */
export function shotCamera(shots: Shot[], t: number) {
  const shot = shots.find((s) => t >= s.t0 && t < s.t1) || shots[shots.length - 1];
  const u = easeInOut(clamp((t - shot.t0) / Math.max(0.001, shot.t1 - shot.t0)));
  return {
    shot,
    cx: lerp(shot.from.cx, shot.to.cx, u),
    cy: lerp(shot.from.cy, shot.to.cy, u),
    zoom: lerp(shot.from.zoom, shot.to.zoom, u),
    u,
  };
}

/** Terapkan kamera shot ke ctx (panggil sebelum gambar scene). */
export function applyCamera(
  ctx: Ctx,
  cam: { cx: number; cy: number; zoom: number },
  t: number,
  handheld = 0
) {
  const hx = handheld ? (Math.sin(t * 1.7) + Math.sin(t * 2.9) * 0.6) * 2.2 * handheld : 0;
  const hy = handheld ? (Math.cos(t * 1.3) + Math.sin(t * 3.7) * 0.5) * 1.8 * handheld : 0;
  ctx.translate(W / 2, H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.cx + hx, -cam.cy + hy);
}

/** Alpha transisi masuk shot: fade/dissolve dari hitam, match-cut = cut. */
export function transitionAlpha(shot: Shot, t: number, dur = 0.55): number {
  if (!shot.transitionIn || shot.transitionIn === 'cut' || shot.transitionIn === 'match-cut') return 0;
  return 1 - seg(t, shot.t0, shot.t0 + dur);
}

/** Interpolasi pose antar beat: ekspresi/gerak berubah bertahap. */
export function lerpPose(a: Partial<Pose>, b: Partial<Pose>, k: number): Pose {
  const pa = basePose(a);
  const pb = basePose(b);
  const e = easeInOut(clamp(k));
  const num = (x: number, y: number) => lerp(x, y, e);
  return {
    ...pb,
    x: num(pa.x, pb.x), y: num(pa.y, pb.y), s: num(pa.s, pb.s),
    lean: num(pa.lean, pb.lean), tilt: num(pa.tilt, pb.tilt),
    lookX: num(pa.lookX, pb.lookX), lookY: num(pa.lookY, pb.lookY),
    smile: num(pa.smile, pb.smile), mouth: num(pa.mouth, pb.mouth),
    browRaise: num(pa.browRaise, pb.browRaise), browAng: num(pa.browAng, pb.browAng),
    blush: num(pa.blush, pb.blush), tear: num(pa.tear, pb.tear),
    armL: [num(pa.armL[0], pb.armL[0]), num(pa.armL[1], pb.armL[1])],
    armR: [num(pa.armR[0], pb.armR[0]), num(pa.armR[1], pb.armR[1])],
  };
}

/** Anticipation + follow-through sederhana untuk gerak masuk/keluar. */
export function anticipation(u: number): number {
  // mundur sedikit dulu, lalu meluncur, overshoot kecil di akhir
  const e = easeInOut(clamp(u));
  return e + Math.sin(clamp(u) * Math.PI * 2) * 0.035 * (1 - clamp(u));
}

/** Sinar matahari miring (god-ray) dari pojok atas. */
export function godRays(ctx: Ctx, t: number, strength = 0.16) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 5; i++) {
    const sway = Math.sin(t * 0.4 + i * 1.3) * 18;
    const x = 40 + i * 105 + sway;
    const g = ctx.createLinearGradient(x, 0, x + 190, H * 0.75);
    g.addColorStop(0, `rgba(255,236,180,${strength})`);
    g.addColorStop(1, 'rgba(255,236,180,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, -40);
    ctx.lineTo(x + 52, -40);
    ctx.lineTo(x + 300, H * 0.78);
    ctx.lineTo(x + 150, H * 0.78);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Elemen foreground siluet/blur lewat depan kamera (daun, pagar, tiang). */
export function foreground(
  ctx: Ctx,
  kind: 'daun' | 'pagar' | 'tiang' | 'jendela',
  t: number,
  parallaxX = 0
) {
  ctx.save();
  // depth of field: foreground blur ringan saja (dulu 5px + pagar raksasa
  // menutupi seperlima frame dan terlihat seperti bug)
  try { (ctx as unknown as { filter: string }).filter = 'blur(2.6px)'; } catch { /* browser lama */ }
  ctx.translate(-parallaxX * 1.6, 0);
  if (kind === 'daun') {
    ctx.fillStyle = 'rgba(24,58,32,.88)';
    for (let i = 0; i < 9; i++) {
      const x = -70 + i * 78 + Math.sin(t * 1.1 + i * 2) * 7;
      ctx.save();
      ctx.translate(x, -26);
      ctx.rotate(0.5 + Math.sin(t * 0.9 + i) * 0.07);
      ctx.beginPath();
      ctx.ellipse(0, 52, 21, 66, 0, 0, 7);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(18,44,26,.75)';
    for (let i = 0; i < 6; i++) {
      const x = -40 + i * 112 + Math.cos(t * 0.8 + i * 3) * 6;
      ctx.save();
      ctx.translate(x, H + 20);
      ctx.rotate(-0.4 + Math.sin(t + i) * 0.06);
      ctx.beginPath();
      ctx.ellipse(0, -44, 17, 54, 0, 0, 7);
      ctx.fill();
      ctx.restore();
    }
  } else if (kind === 'pagar') {
    // pagar depan rendah di tepi bawah saja, tidak menelan frame
    ctx.fillStyle = 'rgba(52,34,20,.88)';
    for (let x = -60; x < W + 90; x += 76) {
      ctx.beginPath();
      ctx.moveTo(x, H + 10);
      ctx.lineTo(x, H - 62);
      ctx.lineTo(x + 11, H - 76);
      ctx.lineTo(x + 22, H - 62);
      ctx.lineTo(x + 22, H + 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillRect(-100, H - 52, W + 240, 11);
    ctx.fillRect(-100, H - 22, W + 240, 11);
  } else if (kind === 'tiang') {
    ctx.fillStyle = 'rgba(40,32,28,.94)';
    ctx.fillRect(W - 64, -40, 44, H + 80);
    ctx.fillRect(-24, -40, 30, H + 80);
  } else {
    // bingkai jendela interior
    ctx.fillStyle = 'rgba(46,30,20,.95)';
    ctx.fillRect(-40, -40, W + 80, 54);
    ctx.fillRect(-40, H - 14, W + 80, 54);
    ctx.fillRect(-40, -40, 40, H + 80);
    ctx.fillRect(W, -40, 40, H + 80);
    ctx.fillRect(W / 2 - 9, -40, 18, 120);
  }
  ctx.restore();
}

/** Glow hangat lampu/jendela malam di titik layar. */
export function warmGlow(ctx: Ctx, x: number, y: number, r: number, strength = 0.4) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,214,130,${strength})`);
  g.addColorStop(1, 'rgba(255,214,130,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.fill();
  ctx.restore();
}


/** Bloom: halo cahaya menyebar dari titik terang (lampu, matahari, jendela). */
export function bloom(ctx: Ctx, points: { x: number; y: number; r: number; warm?: boolean }[], strength = 0.5) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const pt of points) {
    const c = pt.warm === false ? '210,230,255' : '255,222,150';
    for (const [rr, aa] of [[pt.r, 0.32], [pt.r * 0.55, 0.42], [pt.r * 0.26, 0.6]] as const) {
      const g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, rr);
      g.addColorStop(0, `rgba(${c},${aa * strength})`);
      g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, rr, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}

/** Berkas cahaya jendela interior (light shaft) dengan debu. */
export function lightShaft(ctx: Ctx, x: number, y: number, wdt: number, len: number, t: number, strength = 0.4) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const g = ctx.createLinearGradient(x, y, x + len * 0.35, y + len);
  g.addColorStop(0, `rgba(255,242,196,${strength})`);
  g.addColorStop(1, 'rgba(255,242,196,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + wdt, y);
  ctx.lineTo(x + wdt + len * 0.42, y + len);
  ctx.lineTo(x + len * 0.18, y + len);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 26; i++) {
    const ph = (hash(i * 13) + t * 0.03 * (0.5 + hash(i))) % 1;
    const dx = x + hash(i * 7) * wdt + ph * len * 0.3 + Math.sin(t + i * 2) * 5;
    const dy = y + ph * len;
    ctx.fillStyle = `rgba(255,248,220,${0.55 * strength * (1 - ph)})`;
    ctx.beginPath(); ctx.arc(dx, dy, 1.5 + hash(i) * 1.6, 0, 7); ctx.fill();
  }
  ctx.restore();
}

/** Motion blur ringan: gambar callback beberapa kali dengan offset+alpha. */
export function motionBlur(ctx: Ctx, draw: (dx: number, dy: number, alpha: number) => void, vx: number, vy: number, steps = 4) {
  for (let i = steps - 1; i >= 1; i--) {
    ctx.save();
    ctx.globalAlpha = 0.16;
    draw(-vx * i * 0.45, -vy * i * 0.45, 0.16);
    ctx.restore();
  }
  draw(0, 0, 1);
}

/**
 * Lapisan akhir sinematik: lighting, color grade, vignette, grain,
 * letterbox. Panggil dalam koordinat layar 540x960 setelah scene+caption.
 */
export function cinematicOverlay(ctx: Ctx, t: number, cfg: CinemaConfig = {}) {
  const lighting = cfg.lighting || 'siang';
  ctx.save();
  // lighting per waktu
  if (lighting === 'pagi') {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, 'rgba(255,214,150,.20)');
    g.addColorStop(1, 'rgba(120,160,220,.08)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  } else if (lighting === 'senja') {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(122,90,168,.18)');
    g.addColorStop(0.6, 'rgba(232,131,90,.20)');
    g.addColorStop(1, 'rgba(90,40,60,.22)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  } else if (lighting === 'malam') {
    ctx.fillStyle = 'rgba(18,34,78,.30)';
    ctx.fillRect(0, 0, W, H);
    warmGlow(ctx, W * 0.5, H * 0.62, 330, 0.22);
  }
  // color grade
  const grade = cfg.grade || 'none';
  if (grade === 'warm') {
    ctx.fillStyle = 'rgba(255,170,80,.10)';
    ctx.fillRect(0, 0, W, H);
  } else if (grade === 'teal-orange') {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(20,110,120,.16)');
    g.addColorStop(1, 'rgba(255,140,60,.14)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  } else if (grade === 'senja') {
    ctx.fillStyle = 'rgba(240,120,70,.12)';
    ctx.fillRect(0, 0, W, H);
  } else if (grade === 'malam-biru') {
    ctx.fillStyle = 'rgba(30,60,140,.16)';
    ctx.fillRect(0, 0, W, H);
  } else if (grade === 'lembut') {
    ctx.fillStyle = 'rgba(255,244,224,.10)';
    ctx.fillRect(0, 0, W, H);
  }
  if (cfg.godRays && lighting !== 'malam') godRays(ctx, t, lighting === 'siang' ? 0.06 : 0.09);
  const bl = cfg.bloom ?? (lighting === 'malam' ? 0.7 : lighting === 'pagi' || lighting === 'senja' ? 0.45 : 0.2);
  if (bl > 0) {
    if (lighting === 'malam') bloom(ctx, [{ x: W * 0.2, y: H * 0.64, r: 150 }, { x: W * 0.82, y: H * 0.6, r: 130 }, { x: W * 0.5, y: H * 0.78, r: 210 }], bl);
    else if (lighting === 'senja') bloom(ctx, [{ x: W * 0.5, y: H * 0.46, r: 240 }], bl);
    else bloom(ctx, [{ x: 88, y: 92, r: 170 }], bl);
  }
  // vignette
  const v = cfg.vignette ?? 0.32;
  if (v > 0) {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, H * 0.78);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(24,10,2,${v})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  // film grain halus deterministik per frame
  const grain = cfg.grain || 0;
  if (grain > 0) {
    const frame = Math.floor(t * 24);
    ctx.fillStyle = `rgba(255,255,255,${0.05 * grain})`;
    for (let i = 0; i < 260 * grain; i++) {
      const x = hash(frame * 131 + i * 7) * W;
      const y = hash(frame * 197 + i * 13) * H;
      ctx.fillRect(x, y, 1.6, 1.6);
    }
    ctx.fillStyle = `rgba(0,0,0,${0.05 * grain})`;
    for (let i = 0; i < 200 * grain; i++) {
      const x = hash(frame * 271 + i * 11) * W;
      const y = hash(frame * 337 + i * 17) * H;
      ctx.fillRect(x, y, 1.6, 1.6);
    }
  }
  // letterbox opsional
  if (cfg.letterbox) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, 74);
    ctx.fillRect(0, H - 74, W, 74);
  }
  ctx.restore();
}

/** Bayangan tanah konsisten arah cahaya (matahari kiri = bayangan ke kanan). */
export function sunShadow(ctx: Ctx, x: number, y: number, wdt: number, lighting: Lighting = 'siang') {
  const dx = lighting === 'pagi' ? 26 : lighting === 'senja' ? -30 : lighting === 'malam' ? 6 : 10;
  const a = lighting === 'malam' ? 0.16 : 0.26;
  ctx.save();
  ctx.fillStyle = `rgba(40,20,10,${a})`;
  ctx.beginPath();
  ctx.ellipse(x + dx, y + 3, wdt, wdt * 0.16, 0, 0, 7);
  ctx.fill();
  ctx.restore();
}

export { ell };
