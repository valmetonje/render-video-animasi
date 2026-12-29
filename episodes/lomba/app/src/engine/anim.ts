import { clamp, lerp, noise } from './draw';
import type { Pose } from './character';

/* ============ prinsip animasi sungguhan ============
   Squash & stretch, anticipation, follow-through, arcs, secondary
   action, timing/spacing (slow-in slow-out, hold, on-twos),
   siklus jalan kontak-turun-lewat-naik, kedip natural, eye lead,
   lip-sync viseme. Semua deterministik dalam t. */

export const easeInOutCubic = (k: number) =>
  k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
export const easeOutCubic = (k: number) => 1 - Math.pow(1 - clamp(k), 3);
export const easeInCubic = (k: number) => Math.pow(clamp(k), 3);
/** Overshoot halus (follow-through berhenti). */
export const easeOutBackSoft = (k: number) => {
  const c = 1.2;
  const u = clamp(k) - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
};
/** Anticipation: mundur/jongkok kecil dulu, lalu meluncur + overshoot. */
export function anticipate(u: number, depth = 0.12): number {
  u = clamp(u);
  if (u < 0.22) return -depth * Math.sin((u / 0.22) * Math.PI * 0.5);
  const k = (u - 0.22) / 0.78;
  return -depth + (1 + depth) * easeOutBackSoft(k);
}
/** Hold: gerak cepat di tengah, tahan pose di ujung-ujungnya. */
export function holdEase(u: number, holdFrac = 0.18): number {
  u = clamp(u);
  if (u < holdFrac) return 0;
  if (u > 1 - holdFrac) return 1;
  return easeInOutCubic((u - holdFrac) / (1 - 2 * holdFrac));
}
/** Animasi "on twos": pose hanya ganti tiap 2 frame (rasa gambar tangan). */
export function onTwos(t: number, fps = 24): number {
  return Math.floor(t * fps / 2) * 2 / fps;
}
/** Squash & stretch volume-konstan: k>0 stretch, k<0 squash. */
export function squashStretch(k: number): { sx: number; sy: number } {
  const sy = 1 + k;
  return { sx: 1 / Math.sqrt(Math.max(0.4, sy)), sy };
}

/** Kedip natural: tutup cepat (40ms), buka lambat, kadang kedip ganda. */
export function blinkAmount(t: number, seed: number): number {
  const per = 2.6 + (seed % 1) * 2.2;
  const ph = (t + seed * 3.71) % per;
  const one = (x: number) => {
    if (x < 0 || x > 0.34) return 0;
    if (x < 0.07) return easeOutCubic(x / 0.07); // tutup cepat
    if (x < 0.13) return 1; // tahan tertutup sebentar
    return 1 - easeInOutCubic((x - 0.13) / 0.21); // buka lambat
  };
  let b = one(ph);
  if (seed > 0.45) b = Math.max(b, one(ph - 0.52)); // kedip ganda
  return clamp(b);
}

/** Mata melirik dulu, kepala menyusul (eye lead). look -1..1 target. */
export function eyeLead(t: number, seed: number, targetX: number): { lookX: number; tilt: number } {
  // lirikan mikro + kepala tertinggal ~0.18 detik di belakang mata
  const micro = noise(t * 0.9 + seed * 13) * 0.14;
  const headLag = noise((t - 0.18) * 0.9 + seed * 13) * 0.05;
  return { lookX: clamp(targetX + micro), tilt: clamp(targetX * 0.07 + headLag, -0.16, 0.16) };
}

export type Viseme = 'a' | 'o' | 'i' | 'e' | 'm' | 'rest';
/**
 * Lip-sync viseme dari teks baris: petakan bunyi huruf ke bentuk mulut.
 * t dalam detik sejak baris mulai, dur durasi baris.
 */
export function lipSync(text: string, t: number, dur: number): { mouth: number; viseme: Viseme; nod: number } {
  if (t < 0 || t > dur) return { mouth: 0.03, viseme: 'rest', nod: 0 };
  const chars = text.replace(/[^a-zA-Z]/g, '').toLowerCase();
  if (!chars.length) return { mouth: 0.03, viseme: 'rest', nod: 0 };
  const per = dur / chars.length;
  const idx = Math.min(chars.length - 1, Math.floor(t / per));
  const frac = (t / per) % 1;
  const ch = chars[idx];
  const env = Math.sin(Math.min(1, frac * 1.15) * Math.PI); // spacing: buka-tutup per bunyi
  let viseme: Viseme = 'e';
  let open = 0.35;
  if ('a'.includes(ch)) { viseme = 'a'; open = 0.95; }
  else if ('ou'.includes(ch)) { viseme = 'o'; open = 0.62; }
  else if ('i'.includes(ch)) { viseme = 'i'; open = 0.3; }
  else if ('e'.includes(ch)) { viseme = 'e'; open = 0.5; }
  else if ('bmp'.includes(ch)) { viseme = 'm'; open = 0.02; }
  else if ('fv'.includes(ch)) { viseme = 'i'; open = 0.18; }
  else if ('kgh'.includes(ch)) { viseme = 'a'; open = 0.55; }
  else open = 0.32;
  const mouth = viseme === 'm' ? 0.02 : clamp(0.12 + open * (0.45 + 0.55 * env));
  // kepala angguk halus mengikuti irama kata
  const nod = Math.sin(t * 5.2) * 0.018 + (viseme === 'a' ? 0.012 : 0);
  return { mouth, viseme, nod };
}

/**
 * Siklus jalan animasi yang bersih (diperbaiki 2026-12-26):
 * kontak tumit -> turun menapak -> lewat (passing) -> tumit naik ->
 * jari mendorong (toe-off) -> ayun lutut menekuk -> jangkau -> kontak.
 * phase radian satu siklus penuh = 2 langkah; kaki kanan phase,
 * kaki kiri phase+PI. Kontak kaki terjadi tepat saat phase kelipatan PI
 * (dipakai untuk SFX langkah sinkron frame kontak).
 */
export interface WalkLeg {
  /** posisi kaki relatif pinggul, satuan langkah: +1 depan penuh, -1 belakang penuh */
  fwd: number;
  /** angkat kaki 0..1 (0 = menapak tanah) */
  lift: number;
  /** tekukan lutut ekstra 0..1 (maksimum saat ayun/passing) */
  knee: number;
  /** sudut sepatu radian: negatif tumit naik/jari mendorong, positif jari naik saat kontak */
  toe: number;
  /** true saat kaki menapak (stance), false saat ayun (swing) */
  stance: boolean;
}
// keyframe [u, fwd, lift, knee, toe] u=0 kontak tumit
const WALK_KEYS: [number, number, number, number, number][] = [
  [0.00,  1.00, 0.00, 0.06,  0.42], // kontak: tumit dulu, jari naik
  [0.10,  0.78, 0.00, 0.22,  0.05], // turun: telapak rata, lutut menyerap
  [0.25,  0.28, 0.00, 0.10,  0.00], // lewat: badan di atas kaki tumpu
  [0.40, -0.38, 0.00, 0.14, -0.18], // tumit mulai naik
  [0.52, -0.88, 0.02, 0.34, -0.62], // jari mendorong (toe-off)
  [0.66, -0.52, 0.62, 1.00, -0.30], // ayun awal: lutut menekuk penuh, kaki terangkat
  [0.80,  0.12, 0.78, 0.78, -0.05], // passing ayun: kaki melewati kaki tumpu, tidak menyilang
  [0.92,  0.72, 0.34, 0.22,  0.30], // jangkau: lutut melurus, siap kontak
  [1.00,  1.00, 0.00, 0.06,  0.42],
];
export function walkLeg(phase: number): WalkLeg {
  const u = ((phase / (Math.PI * 2)) % 1 + 1) % 1;
  let i = 0;
  while (i < WALK_KEYS.length - 2 && u > WALK_KEYS[i + 1][0]) i++;
  const a = WALK_KEYS[i], b = WALK_KEYS[i + 1];
  const raw = clamp((u - a[0]) / Math.max(1e-6, b[0] - a[0]));
  // stance: kaki bergerak ke belakang nyaris linear (tanah tidak meluncur);
  // swing: smoothstep supaya angkat-turun lembut.
  const stanceSeg = a[0] < 0.52;
  const k = stanceSeg ? raw : raw * raw * (3 - 2 * raw);
  const mix = (j: number) => a[j] + (b[j] - a[j]) * k;
  return { fwd: mix(1), lift: mix(2), knee: mix(3), toe: mix(4), stance: u < 0.54 };
}
/** Ayun lengan berlawanan kaki sisi sama: +1 tangan di depan penuh. */
export function walkArmSwing(phase: number): number {
  return -walkLeg(phase).fwd;
}
/**
 * Siklus jalan: partial pose. Ayun lengan/kaki digambar drawPerson dari
 * walkPhase mengikuti arah hadap (depan/belakang/profil), jadi armL/armR
 * di sini netral; pose tangan khusus (melambai dsb) menimpa lewat frontL/frontR.
 */
export function walkCycle(phase: number, amp = 1): Partial<Pose> {
  return {
    walkPhase: phase,
    walkAmp: amp,
    lean: 0.055 * amp,
    tilt: 0.022 * Math.cos(phase) * amp,
    squash: -0.02 * amp * Math.abs(Math.cos(phase)),
    breath: 0.5 + 0.5 * Math.sin(phase * 0.5),
  };
}
/**
 * Bob badan sinkron langkah: terendah saat kontak ganda (phase kelipatan PI),
 * tertinggi saat lewat di atas satu kaki (phase PI/2, 3PI/2). 2x per siklus.
 */
export function walkBob(phase: number, amp = 1): number {
  return (Math.cos(phase * 2) * 0.5 + 0.5) * 4.6 * amp - 2.3 * amp;
}
/** Frame kontak kaki: phase kelipatan PI. side +1 kanan, -1 kiri. */
export function walkContactSide(phase: number): number {
  return Math.round(phase / Math.PI) % 2 === 0 ? 1 : -1;
}

/** Melambai dengan anticipation (tarik tangan) + follow-through pergelangan. */
export function wavePose(u: number, t: number): Partial<Pose> {
  const raise = anticipate(clamp(u / 0.55), 0.16);
  const wave = Math.sin(t * 7.5) * 0.34 * clamp((u - 0.25) / 0.3);
  const wristLag = Math.sin(t * 7.5 - 0.55) * 0.4 * clamp((u - 0.25) / 0.3);
  return {
    armR: [lerp(0.15, 2.55, clamp(raise)) + wave * 0.35, lerp(0.3, 2.35, clamp(raise)) + wristLag],
    frontR: true,
    tilt: 0.07 * clamp(raise) + Math.sin(t * 3.4) * 0.02,
    squash: u < 0.2 ? -0.05 * Math.sin((u / 0.2) * Math.PI) : 0.03 * Math.sin(clamp((u - 0.2) / 0.4) * Math.PI),
  };
}

/** Terkejut: anticipation jongkok, stretch naik, mata lebar, tangan terangkat. */
export function surprisePose(u: number): Partial<Pose> {
  u = clamp(u);
  const jump = u < 0.18 ? -0.09 * Math.sin((u / 0.18) * Math.PI)
    : 0.16 * Math.sin(clamp((u - 0.18) / 0.55) * Math.PI);
  return {
    squash: jump,
    browRaise: easeOutCubic(clamp(u / 0.3)),
    pupil: 1 + 0.45 * easeOutCubic(clamp(u / 0.25)),
    mouth: u < 0.25 ? 0.1 : 0.75 * Math.sin(clamp((u - 0.25) / 0.6) * Math.PI),
    viseme: 'o',
    smile: -0.1,
    armL: [lerp(0.15, 1.9, easeOutBackSoft(clamp(u / 0.45))), 1.6],
    armR: [lerp(0.15, 1.9, easeOutBackSoft(clamp(u / 0.45))), 1.6],
    frontL: true, frontR: true,
  };
}

/** Tertawa: bahu naik-turun (secondary), kepala mendongak, mata menyipit. */
export function laughPose(t: number, amp = 1): Partial<Pose> {
  const ha = Math.abs(Math.sin(t * 9));
  return {
    laugh: amp * (0.4 + 0.6 * ha),
    squash: -0.045 * amp * ha,
    tilt: -0.09 * amp + Math.sin(t * 9) * 0.025 * amp,
    smile: 1,
    mouth: 0.55 + 0.4 * ha,
    viseme: 'a',
    browRaise: 0.35,
    armL: [0.5 + ha * 0.15, 1.15], armR: [0.5 + ha * 0.15, 1.15],
    frontL: true, frontR: true,
  };
}

/** Marah: kaki menghentak (secondary), alis turun, badan condong. */
export function angryPose(t: number, u: number): Partial<Pose> {
  const stomp = Math.max(0, Math.sin(t * 11)) * clamp(u / 0.3);
  return {
    browAng: -1, smile: -0.75, lean: 0.1 * clamp(u / 0.3),
    squash: -0.04 * stomp, stomp,
    armL: [0.85, 0.5], armR: [0.85, 0.5], frontL: true, frontR: true,
  };
}

/** Napas halus + idle hidup (bahu, kepala, berat badan bergeser). */
export function idleLife(t: number, seed: number): Partial<Pose> {
  return {
    breath: Math.sin(t * 1.55 + seed * 6) * 0.5 + 0.5,
    lean: noise(t * 0.35 + seed * 4) * 0.02,
    tilt: noise(t * 0.5 + seed * 8) * 0.035,
  };
}
