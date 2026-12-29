// Episode "Lomba Paling Heboh" — 70 detik, 30 fps, 2D Kartun.
// Dialog persis brief Space Ide Cerita id 9, timing lines.json,
// mulut + caption sinkron dari WordBoundary asli (words-line*.json).
import { Look, SKIN_TONES } from './character';
import { clamp, noise } from './draw';
import type { BackgroundConfig } from './world';
import type { CinemaConfig } from './cinema';
import type { AreaConfig } from './area3d';

export type Who = 'dokter' | 'buwati' | 'narr';
export interface Line { t0: number; t1: number; who: Who; text: string }

export const SCENES = [
  { id: 'A', name: 'Hook Peluit', t0: 0, t1: 8 },
  { id: 'B', name: 'Start Lomba', t0: 8, t1: 22 },
  { id: 'C', name: 'Jalan Pintas Buntu', t0: 22, t1: 38 },
  { id: 'D', name: 'Saling Salip', t0: 38, t1: 46 },
  { id: 'E', name: 'Twist Juara Santai', t0: 46, t1: 60 },
  { id: 'F', name: 'Foto Bersama', t0: 60, t1: 70 },
];
export const DURATION = 70;

export const LINES: Line[] = [
  { t0: 3.2, t1: 8.408, who: 'dokter', text: 'Tahun ini saya yang juara. Lihat saja!' },
  { t0: 23.0, t1: 28.736, who: 'buwati', text: 'Jalan pintas ini rahasia saya. Jangan bilang-bilang!' },
  { t0: 33.0, t1: 38.28, who: 'dokter', text: 'Hei, itu bukan jalan pintas, itu jalan buntu!' },
  { t0: 47.5, t1: 51.988, who: 'buwati', text: 'Lho, yang santai itu kok sudah di garis akhir?' },
  { t0: 55.5, t1: 60.948, who: 'dokter', text: 'Pelan tapi pasti. Kita kalah sama yang santai.' },
  { t0: 63.0, t1: 66.84, who: 'buwati', text: 'Tahun depan saya ikut jalan santai saja.' },
];

/** Timing kata asli per baris (detik absolut) untuk mulut + caption. */
export const WORDS: { text: string; t0: number; t1: number }[][] = [[{"text": "Tahun", "t0": 3.3, "t1": 3.678}, {"text": "ini", "t0": 3.678, "t1": 4.068}, {"text": "saya", "t0": 4.068, "t1": 4.602}, {"text": "yang", "t0": 4.602, "t1": 4.862}, {"text": "juara", "t0": 4.863, "t1": 5.527}, {"text": "Lihat", "t0": 6.401, "t1": 6.844}, {"text": "saja", "t0": 6.844, "t1": 7.534}], [{"text": "Jalan", "t0": 23.1, "t1": 23.59}, {"text": "pintas", "t0": 23.59, "t1": 24.019}, {"text": "ini", "t0": 24.019, "t1": 24.338}, {"text": "rahasia", "t0": 24.338, "t1": 24.84}, {"text": "saya", "t0": 24.84, "t1": 25.563}, {"text": "Jangan", "t0": 26.419, "t1": 26.922}, {"text": "bilang-bilang", "t0": 26.922, "t1": 27.914}], [{"text": "Hei", "t0": 33.1, "t1": 33.821}, {"text": "itu", "t0": 34.206, "t1": 34.518}, {"text": "bukan", "t0": 34.518, "t1": 34.903}, {"text": "jalan", "t0": 34.903, "t1": 35.191}, {"text": "pintas", "t0": 35.191, "t1": 35.852}, {"text": "itu", "t0": 36.153, "t1": 36.441}, {"text": "jalan", "t0": 36.441, "t1": 36.826}, {"text": "buntu", "t0": 36.826, "t1": 37.463}], [{"text": "Lho", "t0": 47.6, "t1": 48.311}, {"text": "yang", "t0": 48.629, "t1": 48.911}, {"text": "santai", "t0": 48.911, "t1": 49.328}, {"text": "itu", "t0": 49.328, "t1": 49.597}, {"text": "kok", "t0": 49.597, "t1": 49.879}, {"text": "sudah", "t0": 49.879, "t1": 50.222}, {"text": "di", "t0": 50.222, "t1": 50.296}, {"text": "garis", "t0": 50.296, "t1": 50.614}, {"text": "akhir", "t0": 50.614, "t1": 51.166}], [{"text": "Pelan", "t0": 55.6, "t1": 56.017}, {"text": "tapi", "t0": 56.017, "t1": 56.394}, {"text": "pasti", "t0": 56.394, "t1": 57.097}, {"text": "Kita", "t0": 57.972, "t1": 58.349}, {"text": "kalah", "t0": 58.349, "t1": 58.701}, {"text": "sama", "t0": 58.701, "t1": 59.131}, {"text": "yang", "t0": 59.131, "t1": 59.365}, {"text": "santai", "t0": 59.365, "t1": 60.068}], [{"text": "Tahun", "t0": 63.1, "t1": 63.508}, {"text": "depan", "t0": 63.508, "t1": 63.827}, {"text": "saya", "t0": 63.827, "t1": 64.184}, {"text": "ikut", "t0": 64.184, "t1": 64.529}, {"text": "jalan", "t0": 64.529, "t1": 64.86}, {"text": "santai", "t0": 64.86, "t1": 65.243}, {"text": "saja", "t0": 65.243, "t1": 65.97}]];

export function sceneAt(t: number) {
  for (const s of SCENES) if (t >= s.t0 && t < s.t1) return s;
  return SCENES[SCENES.length - 1];
}

/** Mulut pembicara: terbuka mengikuti kata yang sedang diucapkan. */
export function talk(who: Who, t: number): number {
  for (let i = 0; i < LINES.length; i++) {
    const l = LINES[i];
    if (l.who !== who || t < l.t0 || t > l.t1) continue;
    for (const w of WORDS[i]) {
      if (t >= w.t0 && t <= w.t1) {
        const u = (t - w.t0) / Math.max(0.05, w.t1 - w.t0);
        return clamp(0.25 + 0.7 * Math.sin(u * Math.PI) * (0.7 + 0.3 * noise(t * 9)));
      }
    }
    return 0.06;
  }
  return 0;
}

export function activeLine(t: number) {
  return LINES.find((l) => t >= l.t0 && t <= l.t1 + 0.15);
}

/** Caption pop per kata, tepat pada timing kata aslinya. */
export function captionAt(t: number) {
  for (let i = 0; i < LINES.length; i++) {
    const l = LINES[i];
    if (t < l.t0 || t > l.t1 + 0.15) continue;
    const ws = WORDS[i];
    for (let j = 0; j < ws.length; j++) {
      if (t < ws[j].t1 + 0.12 || j === ws.length - 1) {
        const from = Math.max(0, j - 1);
        return { text: ws.slice(from, j + 1).map((w) => w.text).join(' '), age: t - ws[j].t0, who: l.who };
      }
    }
  }
  return null;
}

/* ---------- cast: kepala besar manis, jangan dikecilkan ---------- */
export const CAST: Record<string, Look> = {
  dokter: {
    skin: SKIN_TONES['kuning-langsat'], hair: '#2a1a12', top: '#ffffff', bottom: '#3b6ea5',
    outfit: 'shirt', hat: 'bun', age: 'dewasa', accessories: ['kacamata'],
    longSleeve: true, realism: 0.9, seed: 0.37,
  },
  buwati: {
    skin: SKIN_TONES['sawo-matang'], hair: '#3a2a22', top: '#e8c93d', bottom: '#7a2e3f',
    outfit: 'dress', hat: 'hijab', hatColor: '#7a2e3f', age: 'dewasa',
    accessories: ['anting'], longSleeve: true, realism: 0.9, seed: 0.61,
  },
  juara: {
    skin: SKIN_TONES['cokelat'], hair: '#241510', top: '#5ea04a', bottom: '#3b4258',
    outfit: 'shirt', hat: 'cap', hatColor: '#2e6f8e', age: 'dewasa',
    accessories: [{ kind: 'syal', color: '#e8c93d' }], realism: 0.9, seed: 0.83,
  },
  penonton1: {
    skin: SKIN_TONES['sawo-matang'], hair: '#2a1a12', top: '#4b82b8', bottom: '#2d3b57',
    outfit: 'shirt', hat: 'caping', age: 'dewasa', realism: 0.9, seed: 0.12,
  },
  penonton2: {
    skin: SKIN_TONES['kuning-langsat'], hair: '#2a1a12', top: '#f06fa0', bottom: '#f06fa0',
    outfit: 'dress', hat: 'hijab', hatColor: '#f5c93d', pattern: 'dots', patternColor: '#fff',
    age: 'muda', longSleeve: true, realism: 0.9, seed: 0.43,
  },
  penonton3: {
    skin: SKIN_TONES['cokelat'], hair: '#2a1a12', top: '#e3a13c', bottom: '#3d4f7a',
    outfit: 'shirt', hat: 'peci', mustache: true, age: 'dewasa', realism: 0.9, seed: 0.26,
  },
  wasit: {
    skin: SKIN_TONES['gelap'], hair: '#1c120c', top: '#d9482f', bottom: '#2c3a5c',
    outfit: 'shirt', hat: 'cap', hatColor: '#d9482f', age: 'muda', realism: 0.9, seed: 0.74,
  },
};
export const CAST_VARIAN = CAST;

export interface EpisodeConfig {
  title: string;
  duration: number;
  background: BackgroundConfig;
  cinema: CinemaConfig;
  cast: Record<string, Look>;
  realism?: number;
  onTwos?: boolean;
  area?: AreaConfig;
}
export function castWithRealism(cast: Record<string, Look>, realism: number): Record<string, Look> {
  return Object.fromEntries(Object.entries(cast).map(([k, v]) => [k, { ...v, realism }]));
}

export const EPISODE: EpisodeConfig = {
  title: 'Lomba Paling Heboh',
  duration: DURATION,
  background: { preset: 'bengkel', time: 'siang' },
  cinema: { lighting: 'siang', grade: 'warm', vignette: 0.25, grain: 0.15, letterbox: false },
  cast: CAST,
  realism: 0.9,
};
export const EXAMPLE_EPISODES: EpisodeConfig[] = [EPISODE];
