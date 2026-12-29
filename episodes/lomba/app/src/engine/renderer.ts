import { Ctx, W, H, clamp, seg, easeOutBack } from './draw';
import { SCENES, captionAt, DURATION, EPISODE } from './script';
import { cinematicOverlay } from './cinema';
import { SCENE_FN } from './scenes';

export function renderFrame(ctx: Ctx, t: number, scale = 1) {
  t = clamp(t, 0, DURATION - 0.001);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  let idx = SCENES.findIndex((s) => t >= s.t0 && t < s.t1);
  if (idx < 0) idx = SCENES.length - 1;
  const sc = SCENES[idx];
  const u = t - sc.t0;
  const fn = SCENE_FN[idx];
  const cam = fn.cam(u);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  ctx.translate(W / 2, H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  const sh = cam.shake || 0;
  ctx.translate(-cam.cx + (sh ? Math.sin(t * 91) * sh : 0), -cam.cy + (sh ? Math.cos(t * 77) * sh : 0));
  fn.draw(ctx, t, u);
  ctx.restore();

  // lapisan sinematik dari config episode (lighting/grade/vignette/grain)
  cinematicOverlay(ctx, t, { ...EPISODE.cinema, letterbox: false });

  drawCaption(ctx, t);

  if (EPISODE.cinema.letterbox) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, 74);
    ctx.fillRect(0, H - 74, W, 74);
  }

  // fades
  const dur = sc.t1 - sc.t0;
  const fin = 1 - seg(u, 0, 0.3);
  const fout = idx === SCENES.length - 1 ? seg(u, dur - 0.7, dur) : seg(u, dur - 0.18, dur);
  const a = Math.max(idx === 0 ? 1 - seg(u, 0, 0.5) : fin, fout);
  if (a > 0) {
    ctx.fillStyle = `rgba(0,0,0,${a})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawCaption(ctx: Ctx, t: number) {
  const c = captionAt(t);
  if (!c) return;
  const text = c.text.toUpperCase();
  const k = easeOutBack(clamp(c.age / 0.16));
  ctx.save();
  ctx.translate(W / 2, 668);
  const sc = 0.65 + 0.35 * k;
  ctx.scale(sc, sc);
  let size = 46;
  ctx.font = `900 ${size}px "Arial Black", Impact, "Helvetica Neue", sans-serif`;
  const wmax = W - 60;
  const w = ctx.measureText(text).width;
  if (w > wmax) {
    size = Math.floor((size * wmax) / w);
    ctx.font = `900 ${size}px "Arial Black", Impact, "Helvetica Neue", sans-serif`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 11;
  ctx.strokeStyle = '#000';
  ctx.strokeText(text, 0, 3);
  ctx.fillStyle = c.who === 'narr' ? '#ffffff' : '#ffe14d';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/** Caption pop gaya engine untuk teks bebas (showcase/episode baru). */
export function drawCaptionText(ctx: Ctx, text: string, who: 'narr' | 'char' = 'narr', age = 1) {
  const up = text.toUpperCase();
  const k = easeOutBack(clamp(age / 0.16));
  ctx.save();
  ctx.translate(W / 2, 792);
  const sc = 0.65 + 0.35 * k;
  ctx.scale(sc, sc);
  let size = 40;
  ctx.font = `900 ${size}px "Arial Black", Impact, "Helvetica Neue", sans-serif`;
  const wmax = W - 56;
  const w = ctx.measureText(up).width;
  if (w > wmax) {
    size = Math.floor((size * wmax) / w);
    ctx.font = `900 ${size}px "Arial Black", Impact, "Helvetica Neue", sans-serif`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 11;
  ctx.strokeStyle = '#000';
  ctx.strokeText(up, 0, 3);
  ctx.fillStyle = who === 'narr' ? '#ffffff' : '#ffe14d';
  ctx.fillText(up, 0, 0);
  ctx.restore();
}
