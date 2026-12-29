// Adegan "Lomba Paling Heboh": bengkel + lintasan lomba jalan cepat.
// Anti-tembus: jalur lomba di lantai depan (y 800-905), ban tumpuk/motor/
// meja bengkel di latar belakang (y <= 760), gang buntu berhenti sebelum
// tumpukan ban; tokoh tidak pernah masuk footprint benda.
import { Ctx, W, H, clamp, lerp, seg, easeInOut, ell, fillStroke, line, poly } from './draw';
import { CAST, talk } from './script';
import { Look, Pose, basePose, drawPerson } from './character';
import { drawBackground } from './world';

const person = (ctx: Ctx, L: Look, t: number, o: Partial<Pose>) =>
  drawPerson(ctx, L, basePose(o), t);

export interface Cam { zoom: number; cx: number; cy: number; shake?: number }
const cam = (zoom: number, cx = 270, cy = 520): Cam => ({ zoom, cx, cy });

function bengkel(ctx: Ctx, t: number) {
  drawBackground(ctx, { preset: 'bengkel', time: 'siang' }, t);
  // umbul-umbul lomba
  ctx.strokeStyle = 'rgba(90,60,30,.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-10, 36);
  ctx.quadraticCurveTo(270, 96, 550, 36);
  ctx.stroke();
  const cols = ['#d9482f', '#e8c93d', '#2e6fd8', '#5ea04a', '#f06fa0'];
  for (let i = 0; i < 11; i++) {
    const x = 14 + i * 51;
    const y = 40 + Math.sin((i / 10) * Math.PI) * 34 + Math.sin(t * 3 + i) * 2;
    poly(ctx, [[x, y], [x + 26, y + 3], [x + 13, y + 34]], cols[i % cols.length], 2);
  }
  // lintasan lomba di lantai depan + garis start/finish
  ctx.fillStyle = 'rgba(255,248,230,.55)';
  ctx.fillRect(0, 792, W, 128);
  ctx.strokeStyle = 'rgba(120,80,40,.6)';
  ctx.lineWidth = 3;
  line(ctx, 0, 792, W, 792, 'rgba(120,80,40,.6)', 3);
  line(ctx, 0, 920, W, 920, 'rgba(120,80,40,.6)', 3);
  for (let x = 10; x < W; x += 46) line(ctx, x, 856, x + 24, 856, 'rgba(160,60,40,.55)', 4);
}
function garis(ctx: Ctx, x: number) {
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#2c2c33' : '#ffffff';
      ctx.fillRect(x + j * 14, 796 + i * 21, 14, 21);
    }
}
function piala(ctx: Ctx, x: number, y: number, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  poly(ctx, [[-26, -64], [26, -64], [18, -18], [-18, -18]], '#e8c93d', 3.5);
  ctx.beginPath(); ctx.arc(-30, -48, 13, 1.2, 4.6); ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 6; ctx.stroke();
  ctx.beginPath(); ctx.arc(30, -48, 13, -1.4, 1.9); ctx.stroke();
  ctx.beginPath(); ctx.rect(-6, -18, 12, 16); fillStroke(ctx, '#c9a227', 3);
  ctx.beginPath(); ctx.rect(-20, -2, 40, 10); fillStroke(ctx, '#8a5a30', 3);
  ell(ctx, 0, -46, 8, 10, '#fff3b0', 0);
  ctx.restore();
}
function penonton(ctx: Ctx, t: number, sorak = 1) {
  const crowd: [Look, number][] = [
    [CAST.penonton1, 62], [CAST.penonton2, 150], [CAST.penonton3, 452],
  ];
  crowd.forEach(([L, x], i) => {
    const bounce = Math.abs(Math.sin(t * 5 + i * 1.7)) * 7 * sorak;
    person(ctx, L, t, {
      x, y: 782 - bounce, s: 1.05, smile: 0.85, blush: 0.6,
      armL: [2.85 + 0.25 * Math.sin(t * 6 + i), 2.85], armR: [2.85 - 0.25 * Math.sin(t * 6 + i + 2), 2.85],
      frontL: true, frontR: true, lookY: -0.1,
    });
  });
}
const jalan = (x: number, y: number, s: number, t: number, speed: number, dir = 1): Partial<Pose> => ({
  x, y, s, facing: dir > 0 ? Math.PI / 2 : -Math.PI / 2,
  walkPhase: t * speed, walkAmp: clamp(speed / 9, 0.5, 1.25),
});

/* A: hook peluit + Dokter percaya diri (0-8) */
function sceneA(ctx: Ctx, t: number, u: number) {
  bengkel(ctx, t);
  garis(ctx, 96);
  penonton(ctx, t, u < 3 ? 1.4 : 0.7);
  person(ctx, CAST.wasit, t, {
    x: 486, y: 905, s: 1.55, flip: true, smile: 0.5,
    armR: u < 1.2 ? [1.9, 2.6] : [0.3, 0.4], frontR: u < 1.2, mouth: u < 1.2 ? 0.5 : 0,
  });
  const jump = u < 3 ? Math.abs(Math.sin(u * 6)) * 16 : 0;
  person(ctx, CAST.buwati, t, {
    x: 205, y: 905 - jump, s: 1.8, smile: 0.75, mouth: talk('buwati', t),
    armL: [2.8, 2.8], armR: [2.8, 2.8], frontL: true, frontR: true, lookX: 0.4,
  });
  const m = talk('dokter', t);
  person(ctx, CAST.dokter, t, {
    x: 345, y: 915 - jump, s: 2.0, smile: 0.9, browRaise: 0.4, mouth: m,
    armR: m > 0 ? [1.65 + 0.12 * Math.sin(t * 5), 1.7] : [2.4, -2.2],
    point: m > 0, frontR: true, armL: [0.25, 0.35], lookX: -0.2,
  });
  piala(ctx, 452, 700, 0.9);
}

/* B: start lomba, strategi aneh vs santai (8-22) */
function sceneB(ctx: Ctx, t: number, u: number) {
  bengkel(ctx, t);
  penonton(ctx, t, 1);
  const k = easeInOut(seg(u, 0, 13));
  // peserta santai pelan menyapa, selalu di jalur belakang
  const jx = lerp(60, 300, seg(u, 2, 14));
  person(ctx, CAST.juara, t, {
    ...jalan(jx, 828, 1.35, t, 4.2), smile: 0.9,
    armR: [2.85 + 0.3 * Math.sin(t * 4), 2.85], frontR: true, walkArms: false,
  });
  // Dokter langkah lebar ngebut, Bu Wati ngebut melirik gang
  const dx = lerp(120, 470, k) + Math.sin(t * 2.2) * 14;
  person(ctx, CAST.dokter, t, {
    ...jalan(dx, 905, 1.85, t, 11), smile: 0.55, browAng: -0.3, sweat: seg(u, 8, 14) * 0.7,
    mouth: talk('dokter', t),
  });
  const bx = lerp(40, 395, easeInOut(seg(u, 0.4, 13.4)));
  person(ctx, CAST.buwati, t, {
    ...jalan(bx, 862, 1.6, t, 10), smile: 0.35, lookX: u > 9 ? 0.9 : 0.3,
    mouth: talk('buwati', t),
  });
}

/* C: jalan pintas ternyata buntu (22-38) */
function sceneC(ctx: Ctx, t: number, u: number) {
  bengkel(ctx, t);
  // gang samping kanan: dinding + tumpukan ban penghalang (footprint x>=428)
  ctx.fillStyle = '#cbb99e';
  ctx.fillRect(428, 360, 112, 432);
  ctx.strokeStyle = '#3a2216';
  ctx.lineWidth = 4;
  ctx.strokeRect(428, 360, 112, 432);
  for (let i = 0; i < 4; i++) {
    ell(ctx, 484, 742 - i * 52, 52, 30, '#2c2c33', 4);
    ell(ctx, 484, 742 - i * 52, 24, 14, '#8a7a63', 3);
  }
  penonton(ctx, t, 0.6);
  // Bu Wati masuk gang, berhenti sebelum ban (x maks 372), lalu putar balik
  const masuk = easeInOut(seg(u, 0, 6));
  const balik = easeInOut(seg(u, 9.5, 15));
  const bx = balik > 0 ? lerp(372, 150, balik) : lerp(90, 372, masuk);
  const diam = masuk >= 1 && balik === 0;
  person(ctx, CAST.buwati, t, {
    ...(diam
      ? { x: bx, y: 880, s: 1.75, flip: true, smile: -0.35, browRaise: 0.8, pupil: 0.75, sweat: 0.8, armL: [0.4, 0.6], armR: [0.4, 0.6] }
      : jalan(bx, 880, 1.75, t, balik > 0 ? 10 : 8.5, balik > 0 ? -1 : 1)),
    mouth: talk('buwati', t),
    lookX: diam ? 0.8 : 0.2,
  });
  const m = talk('dokter', t);
  person(ctx, CAST.dokter, t, {
    x: 128, y: 915, s: 1.95, smile: m > 0 ? 0.95 : 0.6, mouth: m,
    laugh: m > 0 ? 0.8 : 0, armR: [1.6 + 0.1 * Math.sin(t * 6), 1.65], point: true, frontR: true,
    armL: [0.25, 0.35], lookX: 0.7,
  });
}

/* D: saling salip, hampir tabrakan lalu memantul (38-46) */
function sceneD(ctx: Ctx, t: number, u: number) {
  bengkel(ctx, t);
  penonton(ctx, t, 1.3);
  const lap = (u % 4) / 4;
  const ping = lap < 0.5 ? lap * 2 : 2 - lap * 2;
  const dir = lap < 0.5 ? 1 : -1;
  // jalur terpisah y 862 vs 910: salip tanpa tembus, pantul kecil di titik temu
  const bounce = Math.exp(-Math.pow((u % 2) - 1, 2) * 9) * 10;
  person(ctx, CAST.dokter, t, {
    ...jalan(lerp(70, 470, ping), 910 - bounce, 1.85, t, 12.5, dir),
    smile: 0.4, browAng: -0.35, sweat: 0.85, mouth: talk('dokter', t),
  });
  person(ctx, CAST.buwati, t, {
    ...jalan(lerp(470, 70, ping), 862 + bounce * 0.6, 1.6, t, 12, -dir),
    smile: 0.3, browAng: -0.3, sweat: 0.85, mouth: talk('buwati', t),
  });
}

/* E: twist juara santai + ngos-ngosan (46-60) */
function sceneE(ctx: Ctx, t: number, u: number) {
  bengkel(ctx, t);
  garis(ctx, 404);
  penonton(ctx, t, 1.2);
  person(ctx, CAST.wasit, t, { x: 498, y: 905, s: 1.5, flip: true, smile: 0.8, armR: [2.85, 2.85], frontR: true });
  // juara santai sudah di garis akhir pegang piala
  person(ctx, CAST.juara, t, {
    x: 360, y: 888, s: 1.8, smile: 0.95, blush: 0.7,
    armR: [2.9, 2.9], frontR: true, armL: [0.25, 0.35],
  });
  piala(ctx, 418, 668, 1.05);
  const tiba = easeInOut(seg(u, 3, 8));
  const ngos = seg(u, 8, 10);
  person(ctx, CAST.buwati, t, {
    ...(tiba < 1
      ? jalan(lerp(30, 185, tiba), 868, 1.6, t, 10)
      : { x: 185, y: 868, s: 1.6, smile: -0.1, browRaise: 0.85, pupil: 0.8, sweat: 1, lean: 0.14 + 0.03 * Math.sin(t * 7), armL: [0.5, 0.7], armR: [0.5, 0.7] }),
    mouth: talk('buwati', t) || ngos * (0.35 + 0.3 * Math.sin(t * 7)),
    lookX: 0.8,
  });
  person(ctx, CAST.dokter, t, {
    ...(tiba < 1
      ? jalan(lerp(-30, 92, tiba), 915, 1.85, t, 10.5)
      : { x: 92, y: 915, s: 1.85, smile: 0.45, sweat: 1, lean: 0.1 + 0.025 * Math.sin(t * 7 + 2), armR: [1.15, 1.3], frontR: true, armL: [0.4, 0.6] }),
    mouth: talk('dokter', t) || ngos * (0.3 + 0.28 * Math.sin(t * 7 + 2)),
    lookX: 0.6,
  });
}

/* F: foto bersama juara santai (60-70) */
function sceneF(ctx: Ctx, t: number, u: number) {
  bengkel(ctx, t);
  penonton(ctx, t, 1.1);
  const k = easeInOut(seg(u, 0, 3));
  person(ctx, CAST.dokter, t, {
    x: lerp(92, 138, k), y: 905, s: 1.9, smile: 0.95, laugh: 0.5,
    mouth: talk('dokter', t), armR: [2.85 + 0.25 * Math.sin(t * 5), 2.85], frontR: true, armL: [0.25, 0.35],
  });
  person(ctx, CAST.juara, t, {
    x: 270, y: 895, s: 1.95, smile: 1, blush: 0.8,
    armR: [2.9, 2.9], frontR: true, armL: [2.85, 2.85], frontL: true,
  });
  piala(ctx, 338, 640, 1.15);
  person(ctx, CAST.buwati, t, {
    x: lerp(185, 402, k), y: 905, s: 1.85, smile: 0.95, laugh: 0.5,
    mouth: talk('buwati', t), armL: [2.85 - 0.25 * Math.sin(t * 5 + 2), 2.85], frontL: true, armR: [0.25, 0.35],
  });
  // kilat kamera foto di akhir
  const flash = Math.exp(-Math.pow(u - 8.6, 2) * 22) + Math.exp(-Math.pow(u - 9.4, 2) * 22);
  if (flash > 0.02) {
    ctx.fillStyle = `rgba(255,255,240,${clamp(flash) * 0.75})`;
    ctx.fillRect(0, 0, W, H);
  }
}

export const SCENE_FN = [
  { draw: sceneA, cam: (u: number) => cam(lerp(1.02, 1.16, easeInOut(seg(u, 0, 8))), 270, 545) },
  { draw: sceneB, cam: (u: number) => cam(1.08, 270 + Math.sin(u * 0.55) * 22, 540) },
  { draw: sceneC, cam: (u: number) => cam(lerp(1.05, 1.14, seg(u, 0, 16)), 285, 545) },
  { draw: sceneD, cam: (u: number) => cam(1.1, 270 + Math.sin(u * 1.6) * 26, 545) },
  { draw: sceneE, cam: (u: number) => cam(lerp(1.06, 1.15, seg(u, 0, 14)), 278, 545) },
  { draw: sceneF, cam: (u: number) => cam(lerp(1.12, 1.04, seg(u, 0, 10)), 270, 540) },
];

export { H, ell };
