import { Ctx, OUT, clamp, lerp, ell, fillStroke, fillVolume, softShadow, clothFolds, rimArc, outlineOf, noise, poly, shade, drawStar, line } from './draw';
import { blinkAmount, squashStretch, walkBob, walkLeg, walkArmSwing, type Viseme } from './anim';

export type Outfit = 'shirt' | 'sarong' | 'kebaya' | 'dress';
export type Hat = 'caping' | 'peci' | 'hijab' | 'bun' | 'cap' | 'hair' | 'none';

/** Kelompok umur: mengubah proporsi, rambut, kerut, pipi, postur. */
export type AgeGroup = 'anak' | 'muda' | 'dewasa' | 'tua';

/** Aksesoris & properti profesi yang digambar mengikuti badan/tangan. */
export type AccessoryKind =
  | 'kacamata' | 'anting' | 'kalung' | 'gelang' | 'jam' | 'syal' | 'tas'
  | 'ikat-pinggang' | 'bunga' | 'tongkat' | 'celemek' | 'ransel' | 'buku'
  | 'keranjang' | 'bakul' | 'cangkul' | 'kunci' | 'ember' | 'jaring' | 'dasi';
export interface Accessory { kind: AccessoryKind; color?: string }

/** Profesi: menentukan topi/pakaian khas + aksesoris default (bisa ditimpa). */
export type Profession =
  | 'petani' | 'pedagang' | 'guru' | 'nelayan' | 'tukang'
  | 'ibu-rumah-tangga' | 'anak-sekolah' | 'perangkat-desa' | 'sopir-angkot';

/** Palet warna kulit bernama; `skin` juga tetap menerima hex bebas. */
export const SKIN_TONES = {
  'terang': '#f2c9a4',
  'kuning-langsat': '#e8b98a',
  'sawo-matang': '#c98d62',
  'cokelat': '#a96b42',
  'gelap': '#7c4a2d',
} as const;
export type SkinToneName = keyof typeof SKIN_TONES;
export function resolveSkin(skin: string): string {
  return (SKIN_TONES as Record<string, string>)[skin] || skin;
}

export interface AgeProfile {
  height: number; width: number; head: number; cheek: number;
  eye: number; wrinkle: number; hunch: number; grayHair: boolean;
}
export const AGE_PROFILES: Record<AgeGroup, AgeProfile> = {
  anak:   { height: 0.78, width: 0.90, head: 1.36, cheek: 1.0, eye: 1.18, wrinkle: 0, hunch: 0, grayHair: false },
  muda:   { height: 0.97, width: 0.97, head: 1.16, cheek: 0.65, eye: 1.08, wrinkle: 0, hunch: 0, grayHair: false },
  dewasa: { height: 1.0,  width: 1.0,  head: 1.09,  cheek: 0.3, eye: 1.0, wrinkle: 0.15, hunch: 0, grayHair: false },
  tua:    { height: 0.94, width: 0.99, head: 1.08,  cheek: 0.1, eye: 0.92, wrinkle: 1, hunch: 0.07, grayHair: true },
};
export function realismOf(L: Look): number { return clamp(L.realism ?? 0.55); }
export function ageOf(L: Look): AgeGroup {
  return L.age || (L.old ? 'tua' : 'dewasa');
}
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  if (Number.isNaN(n)) return 0.5;
  return (((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255;
}
/** Rambut tua otomatis memutih bila warna aslinya gelap. */
export function hairOf(L: Look): string {
  if (AGE_PROFILES[ageOf(L)].grayHair && luminance(L.hair) < 0.45) return '#c4c4cb';
  return L.hair;
}
export function accessoriesOf(L: Look): Accessory[] {
  const out: Accessory[] = [];
  const seen = new Set<string>();
  const push = (a: Accessory | AccessoryKind) => {
    const acc = typeof a === 'string' ? { kind: a } : a;
    if (!seen.has(acc.kind)) { seen.add(acc.kind); out.push(acc); }
  };
  (L.accessories || []).forEach(push);
  if (L.profession && L.professionStyle !== false)
    (PROFESSION_STYLE[L.profession].accessories || []).forEach(push);
  return out;
}
export function hasAccessory(L: Look, kind: AccessoryKind): Accessory | undefined {
  return accessoriesOf(L).find((a) => a.kind === kind);
}

interface ProfessionStyle {
  hat?: Hat; hatColor?: string; outfit?: Outfit; top?: string; bottom?: string;
  accessories?: (Accessory | AccessoryKind)[];
}
export const PROFESSION_STYLE: Record<Profession, ProfessionStyle> = {
  'petani':          { hat: 'caping', accessories: ['cangkul'] },
  'pedagang':        { accessories: [{ kind: 'celemek', color: '#3d6b8c' }, 'gelang', 'keranjang'] },
  'guru':            { outfit: 'shirt', accessories: ['kacamata', 'buku', 'dasi'] },
  'nelayan':         { hat: 'cap', hatColor: '#2e6f8e', accessories: ['ember', 'jaring'] },
  'tukang':          { hat: 'cap', hatColor: '#c0392b', accessories: ['kunci', 'ikat-pinggang'] },
  'ibu-rumah-tangga':{ accessories: ['bakul', 'anting', 'gelang'] },
  'anak-sekolah':    { outfit: 'shirt', top: '#ffffff', bottom: '#c0392b', accessories: [{ kind: 'ransel', color: '#2e6fd8' }] },
  'perangkat-desa':  { hat: 'peci', outfit: 'shirt', accessories: ['kacamata', 'dasi'] },
  'sopir-angkot':    { hat: 'cap', hatColor: '#2456a8', outfit: 'shirt', accessories: ['jam'] },
};
/** Look efektif setelah gaya profesi diterapkan (hijab/sanggul dipertahankan). */
export function effectiveLook(L: Look): Look {
  if (!L.profession || L.professionStyle === false) return L;
  const st = PROFESSION_STYLE[L.profession];
  const keepHat = L.hat === 'hijab' || L.hat === 'bun';
  return {
    ...L,
    hat: keepHat ? L.hat : (st.hat || L.hat),
    hatColor: keepHat ? L.hatColor : (st.hatColor || L.hatColor),
    outfit: st.outfit || L.outfit,
    top: st.top || L.top,
    bottom: st.bottom || L.bottom,
  };
}

export interface Look {
  skin: string;
  hair: string;
  top: string;
  bottom: string;
  outfit: Outfit;
  hat: Hat;
  hatColor?: string;
  pattern?: 'stars' | 'dots' | 'plaid' | 'none';
  patternColor?: string;
  mustache?: boolean;
  old?: boolean; // lama: setara age:'tua'
  age?: AgeGroup;
  accessories?: (Accessory | AccessoryKind)[];
  profession?: Profession;
  professionStyle?: boolean; // false = profesi tidak menimpa topi/pakaian
  longSleeve?: boolean;
  /** 0 = kartun datar lama, 1 = realistis penuh (shading, wajah, proporsi). Default 0.55. */
  realism?: number;
  /** skala kepala ekstra (1 = proporsi baru; <1 hanya untuk perbandingan lama) */
  headScale?: number;
  seed: number;
}

export interface Pose {
  x: number;
  y: number;
  s: number;
  flip: boolean;
  sit: boolean;
  lean: number;
  tilt: number;
  lookX: number;
  lookY: number;
  pupil: number; // pupil size multiplier
  smile: number; // -1 sad .. 1 big smile
  mouth: number; // 0 closed .. 1 wide open
  browRaise: number; // -1..1
  browAng: number; // -1 angry .. 1 worried
  blink: number; // forced eye close 0..1 (added to auto blink)
  autoBlink: boolean;
  blush: number;
  tear: number;
  sweat: number;
  shake: number;
  armL: [number, number];
  armR: [number, number];
  frontL: boolean;
  frontR: boolean;
  point: boolean;
  cross: boolean;
  hold: boolean; // sickle in right hand
  /** fase siklus jalan (radian); undefined = tidak jalan */
  walkPhase?: number;
  walkAmp?: number;
  /** squash & stretch: >0 stretch, <0 squash */
  squash?: number;
  /** napas 0..1 */
  breath?: number;
  /** tawa: bahu naik 0..1 */
  laugh?: number;
  /** hentakan kaki marah 0..1 */
  stomp?: number;
  /** bentuk mulut lip-sync */
  viseme?: Viseme;
  /** smear gerak cepat 0..1 */
  smear?: number;
  /** sisi karakter: depan | belakang | kiri | kanan (profil sungguhan) */
  view?: CharView;
  /**
   * Arah hadap kontinu radian: 0 depan (ke kamera), PI/2 kanan,
   * PI belakang, -PI/2 kiri. Menimpa view; putaran antar sisi halus.
   */
  facing?: number;
  /** false = ayun lengan jalan dimatikan (pose tangan manual) */
  walkArms?: boolean;
}

export type CharView = 'depan' | 'belakang' | 'kiri' | 'kanan';
export const VIEW_ANGLE: Record<CharView, number> = {
  depan: 0, kanan: Math.PI / 2, belakang: Math.PI, kiri: -Math.PI / 2,
};
/** Info arah hadap terhitung untuk satu pose. */
export interface ViewInfo {
  /** sudut hadap radian ternormalisasi -PI..PI */
  ang: number;
  /** sin: + menghadap kanan layar, - kiri */
  side: number;
  /** cos: +1 depan penuh, -1 belakang penuh */
  front: number;
  /** 0..1 seberapa profil */
  profile: number;
  /** 0..1 seberapa belakang */
  back: number;
  /** faktor lebar badan/kepala menurut sudut */
  widthK: number;
}
export function viewOf(p: Pose): ViewInfo {
  const raw = p.facing ?? (p.view ? VIEW_ANGLE[p.view] : 0);
  const ang = Math.atan2(Math.sin(raw), Math.cos(raw));
  const side = Math.sin(ang), front = Math.cos(ang);
  return {
    ang, side, front,
    profile: Math.abs(side),
    back: clamp(-front),
    widthK: 0.58 + 0.42 * Math.abs(front),
  };
}
/** Interpolasi sudut terpendek (putar badan halus antar sisi). */
export function lerpAngle(a: number, b: number, k: number): number {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * clamp(k);
}

export const basePose = (over: Partial<Pose> = {}): Pose => ({
  x: 0,
  y: 0,
  s: 1,
  flip: false,
  sit: false,
  lean: 0,
  tilt: 0,
  lookX: 0,
  lookY: 0,
  pupil: 1,
  smile: 0.15,
  mouth: 0,
  browRaise: 0,
  browAng: 0,
  blink: 0,
  autoBlink: true,
  blush: 0.4,
  tear: 0,
  sweat: 0,
  shake: 0,
  armL: [0.12, 0.2],
  armR: [0.12, 0.2],
  frontL: false,
  frontR: false,
  point: false,
  cross: false,
  hold: false,
  ...over,
});

export function drawSickle(ctx: Ctx, x: number, y: number, L: number, rot: number, stain = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const lw = Math.max(1, L * 0.035);
  const hx = L * 0.42;
  // handle
  ctx.beginPath();
  ctx.roundRect(-L * 0.02, -L * 0.05, hx + L * 0.04, L * 0.1, L * 0.05);
  fillStroke(ctx, '#8a4b25', lw);
  line(ctx, L * 0.04, -L * 0.012, hx - L * 0.03, -L * 0.012, '#b8733f', L * 0.02);
  // metal collar
  ctx.beginPath();
  ctx.rect(hx - L * 0.02, -L * 0.045, L * 0.05, L * 0.09);
  fillStroke(ctx, '#9aa6ae', lw * 0.8);
  // blade
  ctx.beginPath();
  ctx.moveTo(hx + L * 0.02, -L * 0.035);
  ctx.bezierCurveTo(hx + L * 0.35, -L * 0.05, hx + L * 0.6, -L * 0.12, hx + L * 0.5, -L * 0.3);
  ctx.bezierCurveTo(hx + L * 0.44, -L * 0.16, hx + L * 0.28, -L * 0.06, hx + L * 0.02, L * 0.05);
  ctx.closePath();
  fillStroke(ctx, '#d4dde3', lw);
  ctx.beginPath();
  ctx.moveTo(hx + L * 0.1, -L * 0.03);
  ctx.bezierCurveTo(hx + L * 0.35, -L * 0.05, hx + L * 0.55, -L * 0.11, hx + L * 0.47, -L * 0.26);
  ctx.strokeStyle = 'rgba(255,255,255,.85)';
  ctx.lineWidth = L * 0.025;
  ctx.stroke();
  if (stain) {
    ctx.fillStyle = '#8e1f1f';
    ctx.beginPath();
    ctx.ellipse(hx + L * 0.2, -L * 0.07, L * 0.09, L * 0.03, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(hx + L * 0.4, -L * 0.12, L * 0.05, L * 0.025, -0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function applyPattern(ctx: Ctx, kind: string | undefined, color: string, x0: number, y0: number, x1: number, y1: number) {
  if (!kind || kind === 'none') return;
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  if (kind === 'stars') {
    for (let y = y0; y < y1; y += 18)
      for (let x = x0 + (((y - y0) / 18) % 2) * 9; x < x1; x += 18) drawStar(ctx, x, y, 4);
  } else if (kind === 'dots') {
    for (let y = y0; y < y1; y += 14)
      for (let x = x0 + (((y - y0) / 14) % 2) * 7; x < x1; x += 14) {
        ctx.beginPath();
        ctx.arc(x, y, 2.6, 0, 7);
        ctx.fill();
      }
  } else if (kind === 'plaid') {
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 3;
    for (let x = x0; x < x1; x += 14) line(ctx, x, y0, x, y1, color, 3);
    for (let y = y0; y < y1; y += 14) line(ctx, x0, y, x1, y, color, 3);
  }
  ctx.restore();
}

interface ArmPoints { sx: number; sy: number; ex: number; ey: number; wx: number; wy: number }
function drawArm(
  ctx: Ctx,
  L: Look,
  p: Pose,
  side: number,
  shY: number,
  a: [number, number],
  t: number,
  pts?: ArmPoints,
  dark = 0
) {
  const sx = pts ? pts.sx : side * 25;
  const sy = pts ? pts.sy : shY + 8;
  const l1 = 30;
  const l2 = 27;
  let ex: number, ey: number, wx: number, wy: number;
  let a2 = a[1];
  if (pts) {
    ex = pts.ex; ey = pts.ey; wx = pts.wx; wy = pts.wy;
    a2 = Math.atan2((wx - ex) * side, wy - ey);
  } else if (p.cross) {
    ex = side * 22;
    ey = sy + 30;
    wx = -side * 14;
    wy = sy + 16 + (side > 0 ? 6 : 0);
    a2 = Math.atan2(wx - ex, -(wy - ey)) + Math.PI;
  } else {
    ex = sx + side * Math.sin(a[0]) * l1;
    ey = sy + Math.cos(a[0]) * l1;
    wx = ex + side * Math.sin(a[1]) * l2;
    wy = ey + Math.cos(a[1]) * l2;
  }
  const sleeve = dark > 0 ? shade(L.top, -dark) : L.top;
  const long = L.longSleeve || L.outfit === 'kebaya';
  const r = realismOf(L);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // smear: bayangan lengan tertinggal saat gerak sangat cepat
  if ((p.smear || 0) > 0.05) {
    ctx.save();
    ctx.globalAlpha = 0.28 * (p.smear || 0);
    ctx.strokeStyle = shade(sleeve, 0.1);
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(ex - side * 26 * (p.smear || 0), ey + 10, wx - side * 44 * (p.smear || 0), wy + 16);
    ctx.stroke();
    ctx.restore();
  }
  ctx.strokeStyle = r > 0.05 ? outlineOf(sleeve, -0.6) : OUT;
  ctx.lineWidth = lerp(21, 17.5, r);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.lineTo(wx, wy);
  ctx.stroke();
  ctx.lineWidth = 15;
  ctx.strokeStyle = sleeve;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.strokeStyle = long ? sleeve : resolveSkin(L.skin);
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(wx, wy);
  ctx.stroke();
  if (r > 0.05) {
    // shading volume lengan: sisi gelap bawah, highlight atas
    ctx.save();
    ctx.globalAlpha = 0.5 * r;
    ctx.strokeStyle = shade(long ? sleeve : resolveSkin(L.skin), -0.38);
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(sx + 3, sy + 5); ctx.lineTo(ex + 3, ey + 5); ctx.lineTo(wx + 3, wy + 5); ctx.stroke();
    ctx.globalAlpha = 0.55 * r;
    ctx.strokeStyle = shade(sleeve, 0.42);
    ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(sx - 4, sy - 4); ctx.lineTo(ex - 4, ey - 4); ctx.stroke();
    ctx.restore();
  }
  // elbow smoothing
  ctx.fillStyle = sleeve;
  ctx.beginPath();
  ctx.arc(ex, ey, 7.2, 0, 7);
  ctx.fill();
  // pointing finger
  const dx = p.cross ? Math.sign(wx - ex) : side * Math.sin(a2);
  const dy = p.cross ? 0 : Math.cos(a2);
  if (p.point && side > 0) {
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx + dx * 20, wy + dy * 20);
    ctx.stroke();
    ctx.strokeStyle = resolveSkin(L.skin);
    ctx.lineWidth = 6;
    ctx.stroke();
  }
  // gelang / jam tangan di pergelangan (mengikuti gerak tangan)
  const wristAcc = side > 0 ? hasAccessory(L, 'jam') : hasAccessory(L, 'gelang');
  if (wristAcc) {
    const bx = wx - dx * 10, by = wy - dy * 10;
    ctx.beginPath();
    ctx.arc(bx, by, 9, 0, 7);
    ctx.strokeStyle = wristAcc.color || (wristAcc.kind === 'jam' ? '#5a3a22' : '#e5b94d');
    ctx.lineWidth = 5;
    ctx.stroke();
    if (wristAcc.kind === 'jam') {
      ell(ctx, bx, by - 6, 6, 6, '#f4f6f8', 2);
      line(ctx, bx, by - 6, bx + 3, by - 9, OUT, 1.6);
      line(ctx, bx, by - 6, bx - 2, by - 3, OUT, 1.6);
    }
  }
  ell(ctx, wx, wy, 8.5, 8.5, resolveSkin(L.skin), lerp(3, 1.8, r));
  if (r > 0.3 && !p.cross) {
    // garis jari halus
    ctx.save();
    ctx.strokeStyle = shade(resolveSkin(L.skin), -0.35);
    ctx.globalAlpha = 0.6 * r;
    ctx.lineWidth = 1.4;
    for (const fo of [-3.5, 0, 3.5]) {
      ctx.beginPath();
      ctx.moveTo(wx + fo, wy + 3);
      ctx.quadraticCurveTo(wx + fo * 1.3, wy + 7, wx + fo * 1.1, wy + 9);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (p.hold && side > 0) {
    const ang = Math.atan2(dy, dx);
    drawSickle(ctx, wx, wy, 62, ang - 0.1);
    ell(ctx, wx, wy, 8, 8, resolveSkin(L.skin), 3);
  }
  void t;
  return { wx, wy, ex, ey, dx, dy };
}

/** Titik lengan: ayun jalan mengikuti arah hadap, atau pose sudut manual. */
function armPoints(p: Pose, side: number, shY: number, V: ViewInfo, walking: boolean): ArmPoints {
  const wAmp = p.walkAmp ?? 1;
  const manual = side > 0 ? p.frontR : p.frontL;
  const sx = side * 25 * (0.3 + 0.7 * Math.abs(V.front)) + V.side * 3;
  const sy = shY + 8;
  if (walking && p.walkArms !== false && !manual && !p.cross) {
    // ayun berlawanan kaki sisi sama, di bidang arah hadap (bukan ke samping)
    const ph = p.walkPhase! + (side > 0 ? 0 : Math.PI);
    const swing = walkArmSwing(ph) * wAmp; // +1 tangan di depan
    const fwdX = swing * 24 * V.side; // komponen layar menyamping
    const depth = swing * V.front; // + tangan mendekat kamera
    const ex = sx + fwdX * 0.55 + side * (3 + swing * 3.5) * Math.abs(V.front);
    const ey = sy + 27 - Math.max(0, swing) * 3;
    const wx = sx + fwdX + side * (5 + swing * 6) * Math.abs(V.front);
    const wy = sy + 52 - Math.max(0, swing) * 9 - depth * 5;
    return { sx, sy, ex, ey, wx, wy };
  }
  const a = side > 0 ? p.armR : p.armL;
  const l1 = 30, l2 = 27;
  const xK = 0.45 + 0.55 * Math.abs(V.front);
  const ex = sx + side * Math.sin(a[0]) * l1 * xK + V.side * Math.max(0, Math.sin(a[0])) * 8 * V.profile;
  const ey = sy + Math.cos(a[0]) * l1;
  const wx = ex + side * Math.sin(a[1]) * l2 * xK + V.side * Math.max(0, Math.sin(a[1])) * 8 * V.profile;
  const wy = ey + Math.cos(a[1]) * l2;
  return { sx, sy, ex, ey, wx, wy };
}

/** Sepatu/sandal mengikuti arah hadap + sudut jari siklus jalan. */
function drawShoe(ctx: Ctx, L: Look, x: number, y: number, V: ViewInfo, toe: number, scaleK: number, dark: number) {
  const r = realismOf(L);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-toe * V.side * V.profile);
  ctx.scale(scaleK, scaleK);
  const rx = lerp(13.5, 17, V.profile) + V.side * 3.5 * V.profile;
  const cx = V.side * 5 * V.profile;
  ctx.beginPath();
  ctx.ellipse(cx, -4, Math.abs(rx), lerp(7.5, 6.5, V.profile), 0, 0, 7);
  const col = dark > 0 ? shade('#4a2e1c', -dark) : '#4a2e1c';
  if (r > 0.05) fillVolume(ctx, col, -16, 20, 1.8, r);
  else fillStroke(ctx, col, 3);
  // sol: terlihat dari depan/belakang/profil
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  ctx.beginPath();
  ctx.ellipse(cx, 1.5, Math.abs(rx) * 0.92, 2.6, 0, 0, Math.PI);
  ctx.fill();
  if (V.back > 0.5) { // tumit dari belakang
    ctx.fillStyle = shade(col, -0.25);
    ctx.beginPath();
    ctx.ellipse(0, -6, 9, 5, 0, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Kaki siklus jalan bersih dengan IK dua tulang (lutut selalu menekuk
 * ke arah hadap). Berlaku jalan menyamping (profil), mendekat (depan),
 * menjauh (belakang), dan diagonal. dress=true: betis kulit di bawah rok.
 */
function drawLegs(
  ctx: Ctx, L: Look, p: Pose, V: ViewInfo, hipY: number,
  walking: boolean, dress: boolean, t: number
) {
  const r = realismOf(L);
  const wAmp = p.walkAmp ?? 1;
  const skin = resolveSkin(L.skin);
  // kaki jauh digambar dulu (di belakang), lalu kaki dekat
  const nearSd = V.profile > 0.35 ? Math.sign(V.side) : 1;
  const order = nearSd > 0 ? [-1, 1] : [1, -1];
  for (const sd of order) {
    const dark = sd === nearSd ? 0 : 0.22;
    const hipX = sd * 12.5 * V.widthK + V.side * 2;
    const hipYy = hipY - 2;
    let footX: number, footY: number, toe = 0, kneeExtra = 0, footScale = 1;
    if (walking) {
      const ph = p.walkPhase! + (sd > 0 ? 0 : Math.PI);
      const leg = walkLeg(ph);
      const stride = 31 * wAmp;
      footX = hipX + leg.fwd * stride * V.side + sd * 3.5 * Math.abs(V.front);
      footY = -4 - leg.lift * 18 * wAmp + leg.fwd * 7.5 * V.front;
      toe = leg.toe;
      kneeExtra = leg.knee;
      footScale = 1 + leg.fwd * 0.15 * V.front;
      // kaki tumpu tidak meluncur: saat stance kaki diam di tanah relatif badan
      if (leg.stance) footY = Math.min(footY, -3.5 + leg.fwd * 7.5 * V.front);
    } else if ((p.stomp || 0) > 0.02 && sd > 0) {
      footX = hipX + 6; footY = -4 - (p.stomp || 0) * 16; toe = -0.4 * (p.stomp || 0); kneeExtra = p.stomp || 0;
    } else {
      // berdiri: profil kaki fore-aft kecil, depan/belakang sejajar
      footX = hipX + (sd === nearSd ? 9 : -9) * V.profile + sd * 2 * Math.abs(V.front);
      footY = -4 + (sd === nearSd ? 2.5 : -2) * V.profile;
    }
    // IK dua tulang: lutut ke arah hadap
    const L1 = 34, L2 = 34;
    const dx = footX - hipX, dy = (footY - 5) - hipYy;
    const dist = Math.min(Math.hypot(dx, dy), L1 + L2 - 1.5);
    const ux = dx / (Math.hypot(dx, dy) || 1), uy = dy / (Math.hypot(dx, dy) || 1);
    const a = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const fwdVec: [number, number] = [V.side * 0.95 + sd * 0.07 * Math.abs(V.front), 0.3 * V.front + 0.12];
    let px = -uy, py = ux;
    if (px * fwdVec[0] + py * fwdVec[1] < 0) { px = -px; py = -py; }
    // IK lunak kartun: tonjolan lutut diskala menurut sisi (profil penuh,
    // depan/belakang kecil supaya kaki tidak mengangkang seperti katak)
    const hK = lerp(0.3, 0.82, V.profile);
    const kneeX = hipX + ux * a + px * h * hK + fwdVec[0] * kneeExtra * 5;
    const kneeY = hipYy + uy * a + py * h * hK + fwdVec[1] * kneeExtra * 3;
    const ankleX = footX, ankleY = footY - 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const trouser = !dress;
    const thighCol = trouser ? L.bottom : skin;
    const shinCol = trouser ? shade(L.bottom, dark > 0 ? -0.28 : -0.06) : skin;
    // outline
    ctx.strokeStyle = outlineOf(trouser ? L.bottom : skin, -0.6);
    ctx.lineWidth = lerp(24, 20, r) * (dress ? 0.72 : 1);
    ctx.beginPath(); ctx.moveTo(hipX, hipYy); ctx.lineTo(kneeX, kneeY); ctx.lineTo(ankleX, ankleY); ctx.stroke();
    // paha
    ctx.strokeStyle = dark > 0 ? shade(thighCol, -dark) : thighCol;
    ctx.lineWidth = lerp(18, 15.5, r) * (dress ? 0.68 : 1);
    ctx.beginPath(); ctx.moveTo(hipX, hipYy); ctx.lineTo(kneeX, kneeY); ctx.stroke();
    // betis
    ctx.strokeStyle = shinCol;
    ctx.lineWidth = lerp(15, 13, r) * (dress ? 0.66 : 1);
    ctx.beginPath(); ctx.moveTo(kneeX, kneeY); ctx.lineTo(ankleX, ankleY); ctx.stroke();
    if (r > 0.05) {
      ctx.save();
      ctx.globalAlpha = 0.4 * r;
      ctx.strokeStyle = shade(trouser ? L.bottom : skin, 0.42);
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(hipX - 4, hipYy); ctx.lineTo(kneeX - 4, kneeY); ctx.stroke();
      ctx.restore();
    }
    // kaus kaki anak sekolah
    if (L.profession === 'anak-sekolah') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 13 * (dress ? 0.66 : 1);
      ctx.beginPath();
      ctx.moveTo(kneeX + (ankleX - kneeX) * 0.72, kneeY + (ankleY - kneeY) * 0.72);
      ctx.lineTo(ankleX, ankleY);
      ctx.stroke();
    }
    drawShoe(ctx, L, footX, footY, V, toe, footScale, dark);
  }
  void t;
}

export function drawPerson(ctx: Ctx, rawL: Look, p: Pose, t: number) {
  const L = effectiveLook(rawL);
  const age = AGE_PROFILES[ageOf(L)];
  const r = realismOf(L);
  const V = viewOf(p);
  ctx.save();
  const shk = p.shake ? Math.sin(t * 70) * p.shake : 0;
  const walking = p.walkPhase !== undefined && !p.sit;
  const wAmp = p.walkAmp ?? 1;
  const bobY = walking ? walkBob(p.walkPhase!, wAmp) : 0;
  ctx.translate(p.x + shk, p.y + bobY * p.s);
  // Proporsi BARU (koreksi user 2026-12-26): kepala besar manis lagi,
  // badan hanya sedikit lebih tinggi dari chibi awal. Kepala kecil aneh dibuang.
  const sq = squashStretch(p.squash || 0);
  ctx.scale(
    p.s * (p.flip && p.facing === undefined && !p.view ? -1 : 1) * age.width * lerp(1, 0.98, r) * sq.sx,
    p.s * age.height * lerp(1, 1.06, r) * sq.sy
  );
  const sit = p.sit;
  const breath = p.breath ?? (Math.sin(t * 1.55 + L.seed * 6) * 0.5 + 0.5);
  const br = (breath - 0.5) * 2.6 + Math.sin(t * 2.3 + L.seed * 5) * 0.7;
  const hipY = sit ? -12 : -62;
  const shY = (sit ? -66 : -116) + br * 0.4 - (p.laugh || 0) * 6;
  const dress = L.outfit !== 'shirt';
  const skirtColor = L.outfit === 'sarong' || L.outfit === 'shirt' ? L.bottom : L.top;
  const skirtPattern = L.outfit === 'sarong' ? 'plaid' : L.pattern;
  const torsoHalf = 27 * V.widthK;

  // bayangan tanah mengikuti posisi (area 3D: di kaki karakter)
  if (r > 0.05) {
    softShadow(ctx, 4, 3, sit ? 66 : 54, 11, 0.34 * r + 0.1, 12);
    softShadow(ctx, 0, 2, 30, 6, 0.4 * r, 2);
  } else {
    ctx.fillStyle = 'rgba(40,20,10,.22)';
    ctx.beginPath();
    ctx.ellipse(0, 2, sit ? 58 : 44, 8, 0, 0, 7);
    ctx.fill();
  }

  // ===== lower body =====
  if (sit) {
    ctx.beginPath();
    ctx.ellipse(0, -14, dress ? 54 : 48, 16, 0, 0, 7);
    fillStroke(ctx, skirtColor, 3.5);
    ctx.save();
    ctx.clip();
    applyPattern(ctx, skirtPattern, L.patternColor || '#fff', -60, -34, 60, 10);
    ctx.restore();
    ell(ctx, -22, -6, 11, 8, resolveSkin(L.skin), 3);
    ell(ctx, 22, -6, 11, 8, resolveSkin(L.skin), 3);
  } else if (dress) {
    // kaki dulu (betis+sepatu siklus jalan), rok menutup paha
    drawLegs(ctx, L, p, V, hipY, walking, true, t);
    const sway = walking ? Math.sin(p.walkPhase! - 0.7) * 5 * wAmp : Math.sin(t * 2.1 + L.seed * 5) * 1.6;
    const hemY = L.outfit === 'sarong' ? -10 : -16;
    const hemHalf = (38 + V.profile * -6) * (0.72 + 0.28 * Math.abs(V.front));
    ctx.beginPath();
    ctx.moveTo(-26 * V.widthK, hipY - 6);
    ctx.quadraticCurveTo(-32 * V.widthK + sway * 0.4, -32, -hemHalf + sway + V.side * 4, hemY);
    ctx.quadraticCurveTo(sway + V.side * 4, hemY + 9, hemHalf + sway + V.side * 4, hemY);
    ctx.quadraticCurveTo(32 * V.widthK + sway * 0.4, -32, 26 * V.widthK, hipY - 6);
    ctx.closePath();
    if (r > 0.05) fillVolume(ctx, skirtColor, -38, 38, lerp(3.5, 2, r), r);
    else fillStroke(ctx, skirtColor, 3.5);
    ctx.save();
    ctx.clip();
    applyPattern(ctx, skirtPattern, L.patternColor || '#fff', -40, hipY - 8, 40, 0);
    if (r > 0.05) clothFolds(ctx, sway * 0.5, hipY - 2, hemY + 4, 24, 5, skirtColor, sway * 0.4);
    ctx.restore();
  } else {
    drawLegs(ctx, L, p, V, hipY, walking, false, t);
  }

  // ===== upper body (lean around hip) =====
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(p.lean + age.hunch * (0.4 + 0.6 * V.profile));
  ctx.translate(0, -hipY);

  const nearSd = V.profile > 0.35 ? Math.sign(V.side) : 1;
  const farSd = -nearSd;
  const armDark = (sd: number) => (V.profile > 0.35 && sd === farSd ? 0.26 : 0);
  let wristL: ReturnType<typeof drawArm> | undefined;
  let wristR: ReturnType<typeof drawArm> | undefined;
  const drawOneArm = (sd: number) => {
    const pts = p.cross ? undefined : armPoints(p, sd, shY, V, walking);
    const res = drawArm(ctx, L, p, sd, shY, sd > 0 ? p.armR : p.armL, t, pts, armDark(sd));
    if (sd > 0) wristR = res; else wristL = res;
  };
  // lengan jauh di belakang badan saat profil; lengan manual-depan nanti
  const manualFront = (sd: number) => (sd > 0 ? p.frontR : p.frontL);
  if (V.profile > 0.35 && !manualFront(farSd)) drawOneArm(farSd);

  // neck
  ctx.beginPath();
  ctx.roundRect(-8 + V.side * 3, shY - 16, 16, 22, 4);
  fillStroke(ctx, shade(resolveSkin(L.skin), -0.08), 3);

  // torso (lebar mengikuti sudut hadap)
  ctx.beginPath();
  ctx.moveTo(-torsoHalf, shY + 2);
  ctx.quadraticCurveTo(V.side * 4, shY - 10, torsoHalf, shY + 2);
  ctx.lineTo(torsoHalf - 2, hipY + 4);
  ctx.quadraticCurveTo(0, hipY + 10, -torsoHalf + 2, hipY + 4);
  ctx.closePath();
  if (r > 0.05) fillVolume(ctx, L.top, -torsoHalf, torsoHalf, lerp(3.5, 2, r), r);
  else fillStroke(ctx, L.top, 3.5);
  ctx.save();
  ctx.clip();
  if (L.outfit !== 'sarong' && V.back < 0.7) applyPattern(ctx, L.pattern, L.patternColor || '#fff', -30, shY - 6, 30, hipY + 8);
  if (r > 0.05) {
    clothFolds(ctx, V.side * 3, shY + 16, hipY + 4, 16 * V.widthK, 4, L.top, Math.sin(t * 2.4 + L.seed * 7) * 1.6);
    const chest = ctx.createRadialGradient(-8, shY + 22, 2, -8, shY + 22, 34);
    chest.addColorStop(0, `rgba(255,255,255,${0.16 * r * (0.6 + breath * 0.6)})`);
    chest.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = chest;
    ctx.fillRect(-30, shY - 8, 60, hipY - shY + 18);
    ctx.fillStyle = `rgba(40,18,8,${0.18 * r})`;
    ctx.beginPath();
    ctx.ellipse(0, hipY + 6, torsoHalf, 9, 0, 0, 7);
    ctx.fill();
  }
  // jahitan punggung saat belakang
  if (V.back > 0.4) {
    ctx.strokeStyle = shade(L.top, -0.3);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, shY);
    ctx.quadraticCurveTo(2, (shY + hipY) / 2, 0, hipY + 4);
    ctx.stroke();
  }
  ctx.restore();
  if (r > 0.05) rimArc(ctx, 0, (shY + hipY) / 2, torsoHalf, (hipY - shY) / 2, 0.4 * r);
  // collar hanya sisi depan/profil
  if (V.back < 0.55) {
    ctx.save();
    ctx.globalAlpha = clamp(1 - V.back * 1.4);
    ctx.translate(V.side * 7 * V.profile, 0);
    if (L.outfit === 'shirt' || L.outfit === 'sarong') {
      poly(ctx, [[-9, shY - 6], [9, shY - 6], [0, shY + 14]], shade(resolveSkin(L.skin), -0.05), 2.5);
      ctx.beginPath();
      ctx.moveTo(-10, shY - 6);
      ctx.lineTo(0, shY + 12);
      ctx.lineTo(10, shY - 6);
      ctx.strokeStyle = shade(L.top, 0.35);
      ctx.lineWidth = 3;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, shY - 5, 9, 0.1, Math.PI - 0.1);
      ctx.fillStyle = shade(resolveSkin(L.skin), -0.05);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = OUT;
      ctx.stroke();
    }
    ctx.restore();
  }
  if (L.outfit === 'sarong') {
    ctx.beginPath();
    ctx.roundRect(-torsoHalf, hipY - 4, torsoHalf * 2, 9, 3);
    fillStroke(ctx, '#d6b25a', 3);
  }

  // ransel: belakang = tas penuh di punggung; profil = di belakang badan; depan = tali saja
  const ransel = hasAccessory(L, 'ransel');
  if (ransel && V.back > 0.35) {
    const rc = ransel.color || '#2e6fd8';
    ctx.beginPath();
    ctx.roundRect(-34 * V.widthK, shY + 2, 68 * V.widthK, 62, 15);
    fillStroke(ctx, rc, 3.5);
    ctx.beginPath();
    ctx.roundRect(-24 * V.widthK, shY + 36, 48 * V.widthK, 24, 8);
    fillStroke(ctx, shade(rc, 0.16), 3);
    ctx.beginPath();
    ctx.roundRect(-16 * V.widthK, shY + 8, 32 * V.widthK, 18, 7);
    fillStroke(ctx, shade(rc, -0.14), 3);
    ell(ctx, 0, shY + 46, 6, 6, '#ffd75a', 2);
  } else if (ransel && V.profile > 0.35) {
    const rc = ransel.color || '#2e6fd8';
    const bx = -V.side * (torsoHalf + 12);
    ctx.beginPath();
    ctx.roundRect(bx - 15, shY + 4, 30, 58, 12);
    fillStroke(ctx, shade(rc, -0.1), 3.5);
    ctx.beginPath();
    ctx.roundRect(bx - 11, shY + 38, 22, 20, 7);
    fillStroke(ctx, shade(rc, 0.14), 3);
  } else if (ransel) {
    // sisi depan: hanya tepi tas mengintip di sisi badan, tali di aksesori
    const rc = ransel.color || '#2e6fd8';
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.roundRect(sd * torsoHalf - (sd > 0 ? 2 : 9), shY + 12, 11, 44, 5);
      fillStroke(ctx, shade(rc, -0.15), 3);
    }
  }


  drawBodyAccessories(ctx, L, p, t, shY, hipY, V);

  // lengan dekat + lengan depan/belakang biasa
  if (V.profile > 0.35) {
    if (!manualFront(nearSd)) drawOneArm(nearSd);
  } else {
    if (!manualFront(-1)) drawOneArm(-1);
    if (!manualFront(1)) drawOneArm(1);
  }

  // ===== head: 4 sisi berputar halus (crossfade antar sisi) =====
  const talkBob = p.mouth > 0.1 && V.back < 0.5 ? Math.sin(t * 9 + L.seed) * 0.9 : 0;
  ctx.save();
  ctx.translate(V.side * 4, shY - 44 + talkBob + br * 0.3);
  ctx.rotate(p.tilt * (1 - V.profile * 0.5) + noise(t * 0.7 + L.seed * 9) * 0.025);
  const headK = age.head * lerp(1, 0.985, r) * (L.headScale ?? 1);
  ctx.scale(headK * (0.82 + 0.18 * Math.abs(V.front)), headK / age.height * (ageOf(L) === 'anak' ? 0.86 : 1));
  const backK = clamp((V.back - 0.22) / 0.5);
  const profK = clamp((V.profile - 0.52) / 0.33) * (1 - backK);
  const frontK = clamp(1 - Math.max(backK, profK));
  if (frontK > 0.02) { ctx.save(); ctx.globalAlpha = frontK; drawHead(ctx, L, p, t, V); ctx.restore(); }
  if (profK > 0.02) { ctx.save(); ctx.globalAlpha = profK; drawHeadProfile(ctx, L, p, t, Math.sign(V.side) || 1); ctx.restore(); }
  if (backK > 0.02) { ctx.save(); ctx.globalAlpha = backK; drawHeadBack(ctx, L, p, t, V); ctx.restore(); }
  ctx.restore();

  if (manualFront(-1)) drawOneArm(-1);
  if (manualFront(1)) drawOneArm(1);
  if (V.back < 0.75) drawHeldProps(ctx, L, p, t, shY, hipY, wristL, wristR, V);
  ctx.restore();
  ctx.restore();
}

/** Aksesoris badan: kalung, syal, tas selempang, ikat pinggang, celemek, dasi, tali ransel. */
function drawBodyAccessories(ctx: Ctx, L: Look, p: Pose, t: number, shY: number, hipY: number, V: ViewInfo = viewOf(p)) {
  const frontA = clamp(1 - V.back * 1.5); // celemek/dasi/kalung hanya sisi depan
  const sway = Math.sin(t * 2.6 + L.seed * 7) * 3; // follow-through
  const celemek = hasAccessory(L, 'celemek');
  if (celemek && frontA > 0.05) {
    ctx.save(); ctx.globalAlpha = frontA;
    const c = celemek.color || '#3d6b8c';
    ctx.beginPath();
    ctx.moveTo(-16, shY + 8);
    ctx.lineTo(16, shY + 8);
    ctx.lineTo(24, hipY + 34);
    ctx.quadraticCurveTo(0, hipY + 42, -24, hipY + 34);
    ctx.closePath();
    fillStroke(ctx, c, 3);
    ctx.beginPath();
    ctx.roundRect(-12, hipY + 12, 24, 16, 4);
    fillStroke(ctx, shade(c, 0.18), 2.5);
    line(ctx, -16, shY + 8, -8, shY - 8, shade(c, -0.2), 4);
    line(ctx, 16, shY + 8, 8, shY - 8, shade(c, -0.2), 4);
    ctx.restore();
  }
  const ransel = hasAccessory(L, 'ransel');
  if (ransel && V.back < 0.4) {
    const rc = ransel.color || '#2e6fd8';
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sd * 12, shY - 4);
      ctx.quadraticCurveTo(sd * 26, shY + 26, sd * 24, hipY - 2);
      ctx.strokeStyle = shade(rc, -0.25);
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }
  const tas = hasAccessory(L, 'tas');
  if (tas) {
    const c = tas.color || '#b8553b';
    line(ctx, -20, shY - 2, 26, hipY + 6, shade(c, -0.3), 7);
    ctx.save();
    ctx.translate((28 * (0.5 + 0.5 * Math.abs(V.front)) + V.side * 6) + sway * 0.4, hipY + 16);
    ctx.rotate(sway * 0.012);
    ctx.beginPath();
    ctx.roundRect(-17, -14, 34, 30, 7);
    fillStroke(ctx, c, 3);
    ctx.beginPath();
    ctx.roundRect(-17, -14, 34, 13, 6);
    fillStroke(ctx, shade(c, -0.18), 2.5);
    ell(ctx, 0, 2, 4, 4, '#e5b94d', 2);
    ctx.restore();
  }
  const belt = hasAccessory(L, 'ikat-pinggang');
  if (belt) {
    ctx.beginPath();
    ctx.roundRect(-26, hipY - 3, 52, 10, 3);
    fillStroke(ctx, belt.color || '#4a2e1c', 3);
    ctx.beginPath();
    ctx.roundRect(-7, hipY - 2, 14, 8, 2);
    fillStroke(ctx, '#e5b94d', 2);
  }
  const dasi = hasAccessory(L, 'dasi');
  if (dasi && frontA > 0.05) {
    ctx.save(); ctx.globalAlpha = frontA;
    poly(ctx, [[-5, shY + 2], [5, shY + 2], [3, shY + 30], [0, shY + 38], [-3, shY + 30]], dasi.color || '#8c2f39', 2.5);
    ell(ctx, 0, shY + 3, 5, 5, shade(dasi.color || '#8c2f39', -0.15), 2);
    ctx.restore();
  }
  const kalung = hasAccessory(L, 'kalung');
  if (kalung && frontA > 0.05) {
    ctx.save(); ctx.globalAlpha = frontA;
    ctx.beginPath();
    ctx.arc(0, shY - 8, 15, 0.25, Math.PI - 0.25);
    ctx.strokeStyle = kalung.color || '#e5b94d';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ell(ctx, 0, shY + 9 + Math.abs(sway) * 0.3, 5, 6.5, kalung.color || '#e5b94d', 2);
    ell(ctx, 0, shY + 9 + Math.abs(sway) * 0.3, 2, 2.6, '#fff3c4', 0);
    ctx.restore();
  }
  const syal = hasAccessory(L, 'syal');
  if (syal) {
    const c = syal.color || '#c0392b';
    ctx.beginPath();
    ctx.ellipse(0, shY - 6, 19, 9, 0, 0, 7);
    fillStroke(ctx, c, 3);
    ctx.beginPath();
    ctx.moveTo(8, shY);
    ctx.quadraticCurveTo(16 + sway, shY + 26, 12 + sway * 1.4, shY + 44);
    ctx.lineTo(0, shY + 40);
    ctx.quadraticCurveTo(2, shY + 18, -2, shY + 2);
    ctx.closePath();
    fillStroke(ctx, shade(c, -0.08), 3);
    line(ctx, 4 + sway, shY + 34, 14 + sway * 1.3, shY + 38, shade(c, 0.35), 3);
  }
  void p;
}

/** Properti di tangan: tongkat, buku, keranjang, bakul, cangkul, kunci, ember, jaring. */
function drawHeldProps(
  ctx: Ctx, L: Look, p: Pose, t: number, shY: number, hipY: number,
  wristL?: { wx: number; wy: number }, wristR?: { wx: number; wy: number },
  V: ViewInfo = viewOf(p)
) {
  const sway = Math.sin(t * 2.8 + L.seed * 9) * 2.5;
  const tongkat = hasAccessory(L, 'tongkat');
  if (tongkat && wristR) {
    const gx = wristR.wx, gy = wristR.wy;
    ctx.beginPath();
    ctx.moveTo(gx - 8, gy - 6);
    ctx.quadraticCurveTo(gx + 4, gy - 14, gx + 6, gy - 2);
    ctx.lineTo(gx + 10, 0);
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = tongkat.color || '#8a5a30';
    ctx.lineWidth = 5;
    ctx.stroke();
    ell(ctx, gx, gy, 8, 8, resolveSkin(L.skin), 3);
  }
  const cangkul = hasAccessory(L, 'cangkul');
  if (cangkul && wristR && !p.hold) {
    const gx = wristR.wx, gy = wristR.wy;
    line(ctx, gx - 26, gy - 52, gx + 16, gy + 46, OUT, 10);
    line(ctx, gx - 26, gy - 52, gx + 16, gy + 46, '#a06c3a', 6);
    ctx.save();
    ctx.translate(gx - 26, gy - 52);
    ctx.rotate(0.5);
    poly(ctx, [[-4, -6], [34, -2], [30, 12], [-2, 8]], '#9aa6ae', 3);
    ctx.restore();
    ell(ctx, gx, gy, 8, 8, resolveSkin(L.skin), 3);
  }
  const kunci = hasAccessory(L, 'kunci');
  if (kunci && wristR) {
    const gx = wristR.wx, gy = wristR.wy;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(-0.7 + sway * 0.02);
    ctx.beginPath();
    ctx.roundRect(-4, -4, 34, 9, 4);
    fillStroke(ctx, '#b9c4cc', 2.5);
    ctx.beginPath();
    ctx.arc(36, 0, 9, 0.6, 5.6);
    ctx.lineTo(36, 0);
    ctx.closePath();
    fillStroke(ctx, '#9aa6ae', 2.5);
    ctx.restore();
    ell(ctx, gx, gy, 8, 8, resolveSkin(L.skin), 3);
  }
  const basket = hasAccessory(L, 'keranjang') || hasAccessory(L, 'bakul');
  if (basket && wristL) {
    const gx = wristL.wx, gy = wristL.wy;
    ctx.save();
    ctx.translate(gx - 6 + sway * 0.5, gy + 8);
    ctx.rotate(sway * 0.015);
    ctx.beginPath();
    ctx.arc(0, 2, 20, Math.PI, 0);
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = '#a06c3a';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    poly(ctx, [[-26, 0], [26, 0], [19, 34], [-19, 34]], basket.color || '#c98d43', 3);
    for (let i = -2; i <= 2; i++) line(ctx, i * 9, 2, i * 7, 32, 'rgba(110,65,25,.6)', 2.5);
    line(ctx, -24, 12, 24, 12, 'rgba(110,65,25,.6)', 2.5);
    line(ctx, -21, 24, 21, 24, 'rgba(110,65,25,.6)', 2.5);
    // isi: sayur / barang
    ell(ctx, -12, -3, 9, 7, '#5da557', 2.5);
    ell(ctx, 2, -6, 10, 8, '#7fbf6a', 2.5);
    ell(ctx, 14, -3, 8, 6.5, '#e07a3f', 2.5);
    ctx.restore();
  }
  const ember = hasAccessory(L, 'ember');
  if (ember && wristL) {
    const gx = wristL.wx, gy = wristL.wy;
    ctx.save();
    ctx.translate(gx - 4 + sway * 0.5, gy + 10);
    ctx.rotate(sway * 0.02);
    ctx.beginPath();
    ctx.arc(0, 0, 18, Math.PI, 0);
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 5;
    ctx.stroke();
    poly(ctx, [[-20, 0], [20, 0], [15, 36], [-15, 36]], ember.color || '#2e6f8e', 3);
    ell(ctx, 0, 1, 20, 5, '#9fdcff', 2.5);
    // ikan melompat kecil
    const jump = Math.max(0, Math.sin(t * 3 + L.seed * 8));
    if (jump > 0.55) {
      ctx.save();
      ctx.translate(4, -4 - jump * 12);
      ctx.rotate(-0.5);
      ell(ctx, 0, 0, 10, 4.5, '#c7d8e2', 2);
      poly(ctx, [[-9, 0], [-16, -5], [-16, 5]], '#8fb4c9', 2);
      ell(ctx, 5, -1, 1.6, 1.6, OUT, 0);
      ctx.restore();
    }
    ctx.restore();
  }
  const jaring = hasAccessory(L, 'jaring');
  if (jaring && wristR && !cangkul) {
    const gx = wristR.wx, gy = wristR.wy;
    ctx.save();
    ctx.translate(gx + 26, gy - 30 + sway);
    ctx.beginPath();
    ctx.ellipse(0, 0, 30, 38, 0.3, 0, 7);
    ctx.fillStyle = 'rgba(230,245,250,.35)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,120,130,.8)';
    ctx.lineWidth = 1.6;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(i * 8 - 8, -34); ctx.lineTo(i * 8 + 8, 34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-28, i * 10); ctx.lineTo(28, i * 10); ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, 30, 38, 0.3, 0, 7);
    ctx.strokeStyle = '#7a4a28';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
    line(ctx, gx, gy, gx + 14, gy - 8, '#7a4a28', 6);
  }
  const buku = hasAccessory(L, 'buku');
  if (buku) {
    ctx.save();
    ctx.translate(V.side * 20 * V.profile, hipY - 26 + Math.sin(t * 2.3 + L.seed * 5) * 1.2);
    ctx.rotate(Math.sin(t * 1.8 + L.seed) * 0.03);
    poly(ctx, [[-26, -16], [0, -21], [0, 18], [-26, 13]], '#fdf6e3', 3);
    poly(ctx, [[26, -16], [0, -21], [0, 18], [26, 13]], '#fffaf0', 3);
    poly(ctx, [[-28, -18], [0, -23], [28, -18], [28, -13], [0, -18], [-28, -13]], buku.color || '#8c2f39', 2.5);
    ctx.strokeStyle = 'rgba(90,70,50,.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      line(ctx, -21, -8 + i * 8, -5, -11 + i * 8, 'rgba(90,70,50,.55)', 2);
      line(ctx, 5, -11 + i * 8, 21, -8 + i * 8, 'rgba(90,70,50,.55)', 2);
    }
    ctx.restore();
  }
  void shY;
}

function drawHead(ctx: Ctx, L: Look, p: Pose, t: number, V: ViewInfo = viewOf(p)) {
  const r = realismOf(L);
  const skin = resolveSkin(L.skin);
  const hair = hairOf(L);
  const age = AGE_PROFILES[ageOf(L)];
  const isOld = ageOf(L) === 'tua' || !!L.old;
  const hatColor = L.hatColor || '#333';
  // ---- back layers
  if (L.hat === 'hijab') {
    ctx.beginPath();
    ctx.moveTo(0, -54);
    ctx.bezierCurveTo(44, -54, 54, -20, 50, 10);
    ctx.bezierCurveTo(48, 36, 54, 56, 58, 80);
    ctx.quadraticCurveTo(0, 96, -58, 80);
    ctx.bezierCurveTo(-54, 56, -48, 36, -50, 10);
    ctx.bezierCurveTo(-54, -20, -44, -54, 0, -54);
    fillStroke(ctx, hatColor, 3.5);
    ctx.beginPath();
    ctx.moveTo(-24, 60);
    ctx.quadraticCurveTo(0, 74, 24, 60);
    ctx.strokeStyle = shade(hatColor, -0.2);
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  if (L.hat === 'bun') {
    const bx = -V.side * 13;
    ell(ctx, bx, -46, 17, 15, hair, 3);
    ell(ctx, bx, -46, 9, 7, shade(hair, 0.12), 0);
  }
  // ears
  if (L.hat !== 'hijab') {
    ell(ctx, -34, 4, 6.5, 8.5, skin, lerp(3, 1.8, r));
    ell(ctx, 34, 4, 6.5, 8.5, skin, lerp(3, 1.8, r));
    if (r > 0.05) {
      for (const sd of [-1, 1]) {
        ctx.save();
        ctx.strokeStyle = shade(skin, -0.32);
        ctx.globalAlpha = 0.7 * r;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.ellipse(sd * 34, 4, 3.2, 5, 0, sd > 0 ? -1.2 : Math.PI - 1.9, sd > 0 ? 1.9 : Math.PI + 1.2);
        ctx.stroke();
        ctx.restore();
      }
    }
    const anting = hasAccessory(L, 'anting');
    if (anting || L.old) {
      const swing = Math.sin(t * 3.1 + L.seed * 6) * 2.2;
      for (const sd of [-1, 1]) {
        ell(ctx, sd * 34, 13, 2.6, 2.6, anting?.color || '#e5b94d', 1.5);
        if (anting) {
          line(ctx, sd * 34, 15, sd * 34 + swing, 24, anting.color || '#e5b94d', 2);
          ell(ctx, sd * 34 + swing, 27, 3.6, 4.6, anting.color || '#e5b94d', 1.8);
        }
      }
    }
  }
  // face
  const fx = L.hat === 'hijab' ? 30 : 34;
  const fy = L.hat === 'hijab' ? 31 : 34;
  if (L.hat === 'hijab') {
    ell(ctx, 0, 2, fx + 4, fy + 3, shade(L.hatColor || '#ddd', -0.18), 0);
  }
  // bentuk wajah: rahang menyempit ke dagu (makin realistis makin tegas)
  const jawK = lerp(1, ageOf(L) === 'anak' ? 0.92 : 0.76, r);
  ctx.beginPath();
  ctx.moveTo(-fx, -6);
  ctx.bezierCurveTo(-fx, -fy - 2, fx, -fy - 2, fx, -6);
  ctx.bezierCurveTo(fx, fy * 0.55, fx * jawK, fy * 0.92, 0, fy + 2);
  ctx.bezierCurveTo(-fx * jawK, fy * 0.92, -fx, fy * 0.55, -fx, -6);
  ctx.closePath();
  if (r > 0.05) fillVolume(ctx, skin, -fx, fx, lerp(3.5, 1.9, r), r * 0.85);
  else fillStroke(ctx, skin, 3.5);
  ctx.save();
  ctx.clip();
  // highlight dahi/pipi sisi cahaya, bayangan rahang & bawah hidung
  if (r > 0.05) {
    const hl = ctx.createRadialGradient(-13, -14, 2, -13, -14, 34);
    hl.addColorStop(0, `rgba(255,246,230,${0.4 * r})`);
    hl.addColorStop(1, 'rgba(255,246,230,0)');
    ctx.fillStyle = hl;
    ctx.fillRect(-fx, -fy - 4, fx * 2, fy * 2 + 8);
    const sh = ctx.createLinearGradient(6, 0, fx, 0);
    sh.addColorStop(0, 'rgba(110,45,18,0)');
    sh.addColorStop(1, `rgba(110,45,18,${0.26 * r})`);
    ctx.fillStyle = sh;
    ctx.fillRect(0, -fy - 4, fx, fy * 2 + 8);
  }
  ctx.fillStyle = 'rgba(120,50,20,.10)';
  ctx.beginPath();
  ctx.ellipse(0, 40, 44, 16, 0, 0, 7);
  ctx.fill();
  ctx.restore();
  if (r > 0.05) rimArc(ctx, 0, 2, fx - 1, fy - 1, 0.5 * r);

  // hair front
  if (L.hat === 'hair' || L.hat === 'bun') {
    ctx.beginPath();
    ctx.moveTo(-34, 0);
    ctx.bezierCurveTo(-40, -44, 40, -44, 34, 0);
    ctx.bezierCurveTo(26, -20, 6, -28, -6, -18);
    ctx.bezierCurveTo(-16, -26, -30, -18, -34, 0);
    ctx.closePath();
    if (r > 0.05) fillVolume(ctx, hair, -36, 36, lerp(3, 1.8, r), r);
    else fillStroke(ctx, hair, 3);
    if (r > 0.05) {
      // helai rambut: gumpalan + highlight mengikuti arah sisiran, goyang follow-through
      ctx.save();
      ctx.clip();
      const swayH = Math.sin(t * 2.6 - 0.5 + L.seed * 7) * 1.8;
      for (let i = 0; i < 14; i++) {
        const hx = -30 + i * 4.6;
        ctx.strokeStyle = i % 3 === 0 ? shade(hair, 0.45) : shade(hair, -0.28);
        ctx.globalAlpha = (i % 3 === 0 ? 0.42 : 0.32) * r;
        ctx.lineWidth = i % 3 === 0 ? 2.2 : 1.6;
        ctx.beginPath();
        ctx.moveTo(hx, -34 + Math.abs(i - 7) * 1.6);
        ctx.quadraticCurveTo(hx + 5 + swayH, -22, hx + 2 + swayH * 1.6, -12 + (i % 4) * 2.4);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // ---- face features
  const blushA = clamp(p.blush + (p.smile > 0.5 ? 0.2 : 0) + age.cheek * 0.25);
  ctx.fillStyle = `rgba(255,95,95,${0.28 * blushA})`;
  ctx.beginPath();
  ctx.ellipse(-22, 15, 8 + age.cheek * 4, 5 + age.cheek * 3, 0, 0, 7);
  ctx.ellipse(22, 15, 8 + age.cheek * 4, 5 + age.cheek * 3, 0, 0, 7);
  ctx.fill();
  if (age.cheek > 0.5) { // pipi bulat anak/muda
    ctx.strokeStyle = 'rgba(140,70,35,.35)';
    ctx.lineWidth = 2;
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(sd * 24, 12, 9, sd > 0 ? -0.5 : Math.PI - 1.1, sd > 0 ? 1.1 : Math.PI + 0.5);
      ctx.stroke();
    }
  }

  // kedip natural: tutup cepat, buka lambat, kadang ganda (anim.ts)
  let blink = p.blink;
  if (p.autoBlink) blink = Math.max(blink, blinkAmount(t, L.seed));
  blink = clamp(blink);
  const squint = clamp(p.smile * 0.3, 0, 0.35);
  const sac = noise(t * 1.3 + L.seed * 17) * 0.12; // micro saccade
  const lx = clamp(p.lookX + sac);
  const ly = clamp(p.lookY + noise(t * 1.1 + L.seed * 5) * 0.08);

  for (const sd of [-1, 1]) {
    const ex = sd * 14;
    const ey = 3;
    const eyeK = age.eye * lerp(1, 0.8, r);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex, ey, 8.6 * eyeK, 10 * eyeK, 0, 0, 7);
    const sclera = ctx.createLinearGradient(ex, ey - 10, ex, ey + 10);
    sclera.addColorStop(0, '#e8e2da');
    sclera.addColorStop(0.4, '#ffffff');
    sclera.addColorStop(1, '#f3e9e2');
    ctx.fillStyle = r > 0.05 ? sclera : '#fff';
    ctx.fill();
    ctx.clip();
    // iris bergradasi cokelat + pupil + catchlight ganda
    const pr = 5 * p.pupil * lerp(1, 0.92, r);
    const px = ex + lx * 3.6;
    const py = ey + ly * 4;
    if (r > 0.05) {
      const iris = ctx.createRadialGradient(px, py, 0.5, px, py, pr * 1.25);
      iris.addColorStop(0, '#1c0f08');
      iris.addColorStop(0.45, '#4a2a16');
      iris.addColorStop(0.8, '#7a4a26');
      iris.addColorStop(1, '#2c1a0e');
      ctx.fillStyle = iris;
      ctx.beginPath();
      ctx.arc(px, py, pr * 1.22, 0, 7);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,220,170,.5)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(px + Math.cos(a) * pr * 0.5, py + Math.sin(a) * pr * 0.5);
        ctx.lineTo(px + Math.cos(a) * pr * 1.1, py + Math.sin(a) * pr * 1.1);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#160c06';
    ctx.beginPath();
    ctx.arc(px, py, pr * (r > 0.05 ? 0.62 : 1), 0, 7);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(px - pr * 0.34, py - pr * 0.4, pr * lerp(0.34, 0.24, r), 0, 7);
    ctx.fill();
    if (r > 0.05) {
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(px + pr * 0.42, py + pr * 0.45, pr * 0.17, 0, 7);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // eyelid + lower lid
    if (blink > 0.01) {
      ctx.fillStyle = skin;
      ctx.fillRect(ex - 12, ey - 12, 24, 22 * blink + 1);
    }
    if (squint > 0.01) {
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.ellipse(ex, ey + 14 - squint * 14, 13, 8, 0, 0, 7);
      ctx.fill();
    }
    // upper lid shade (heavier for old / sad)
    ctx.fillStyle = skin;
    const lid = isOld ? 0.12 : 0.06 + Math.max(0, p.browAng) * 0.08;
    ctx.fillRect(ex - 12, ey - 12, 24, 22 * lid);
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(ex, ey, 8.6 * eyeK, 10 * eyeK, 0, 0, 7);
    ctx.lineWidth = lerp(2.6, 1.9, r);
    ctx.strokeStyle = r > 0.05 ? '#3a2418' : OUT;
    ctx.stroke();
    if (r > 0.2 && blink < 0.6) {
      // bulu mata atas + lipatan kelopak
      ctx.save();
      ctx.strokeStyle = '#2c1a10';
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const a = -2.35 + i * 0.5;
        const bx2 = ex + Math.cos(a) * 8.6 * eyeK;
        const by2 = ey + Math.sin(a) * 10 * eyeK;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(bx2, by2);
        ctx.lineTo(bx2 + Math.cos(a) * 2.3, by2 + Math.sin(a) * 2.3 - 0.8);
        ctx.stroke();
      }
      ctx.strokeStyle = shade(skin, -0.3);
      ctx.globalAlpha = 0.55 * r;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(ex, ey - 2.5, 9.6 * eyeK, 10.5 * eyeK, 0, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.restore();
    }
    if (blink > 0.45) {
      ctx.beginPath();
      ctx.moveTo(ex - 8.5, ey - 10 + 20 * blink - 2);
      ctx.quadraticCurveTo(ex, ey - 10 + 20 * blink + 3, ex + 8.5, ey - 10 + 20 * blink - 2);
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    // eyebrows
    const by = -14 - p.browRaise * 6;
    const inX = ex - sd * 9;
    const outX = ex + sd * 10;
    const inY = by - p.browAng * 5;
    const outY = by + p.browAng * 3.5;
    ctx.beginPath();
    ctx.moveTo(inX, inY);
    ctx.quadraticCurveTo((inX + outX) / 2, (inY + outY) / 2 - 3.5 - p.browRaise * 1.5, outX, outY);
    const browC = isOld ? '#8b8b92' : shade(hair === '#c9c9d0' ? '#555' : hair, -0.1);
    ctx.strokeStyle = browC;
    ctx.lineWidth = lerp(3.8, 2.6, r);
    ctx.lineCap = 'round';
    ctx.stroke();
    if (r > 0.05) {
      // helai alis mengikuti arah tumbuh
      ctx.save();
      ctx.strokeStyle = browC;
      ctx.globalAlpha = 0.75 * r;
      for (let i = 0; i < 7; i++) {
        const k2 = i / 6;
        const bx3 = inX + (outX - inX) * k2;
        const by3 = inY + (outY - inY) * k2 - Math.sin(k2 * Math.PI) * 3.2;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(bx3, by3 + 1.6);
        ctx.lineTo(bx3 + sd * 2.6, by3 - 2.2);
        ctx.stroke();
      }
      ctx.restore();
    }
    // tear
    if (p.tear > 0.01) {
      ctx.fillStyle = `rgba(120,205,255,${0.9 * p.tear})`;
      for (let i = 0; i < 3; i++) {
        const ph = (t * 1.1 + i / 3 + (sd > 0 ? 0.3 : 0)) % 1;
        ctx.beginPath();
        ctx.ellipse(sd * (16 + ph * 3), 12 + ph * 34, 2.8, 4.5, 0, 0, 7);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(ex + sd * 2, 12);
      ctx.quadraticCurveTo(ex + sd * 4, 28, ex + sd * 3, 42);
      ctx.strokeStyle = `rgba(150,215,255,${0.7 * p.tear})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  // wrinkles + kantung mata (tua)
  if (isOld) {
    ctx.strokeStyle = 'rgba(90,40,20,.4)';
    ctx.lineWidth = 1.8;
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(sd * 14, 10, 9, 0.25, Math.PI - 0.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sd * 14, 12, 11, 0.4, Math.PI - 0.4);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(90,40,20,.45)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.moveTo(-14, -24 + i * 4);
      ctx.quadraticCurveTo(0, -27 + i * 4, 14, -24 + i * 4);
      ctx.stroke();
    }
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sd * 16, 16);
      ctx.quadraticCurveTo(sd * 20, 24, sd * 14, 30);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(sd * 25, 5);
      ctx.lineTo(sd * 30, 3);
      ctx.moveTo(sd * 25, 9);
      ctx.lineTo(sd * 30, 10);
      ctx.stroke();
    }
  }

  // hidung: batang, ujung, lubang, bayangan bawah
  if (r > 0.05) {
    ctx.save();
    ctx.strokeStyle = shade(skin, -0.34);
    ctx.globalAlpha = 0.75 * r;
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.beginPath(); // batang hidung sisi gelap
    ctx.moveTo(2.6, 2);
    ctx.quadraticCurveTo(4.4, 8, 3.4, 12.5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,244,228,.8)'; // highlight batang
    ctx.globalAlpha = 0.55 * r;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-0.6, 1);
    ctx.quadraticCurveTo(0.6, 7, -0.4, 11.5);
    ctx.stroke();
    ctx.globalAlpha = 0.85 * r;
    ctx.strokeStyle = shade(skin, -0.4);
    ctx.lineWidth = 1.8;
    ctx.beginPath(); // sayap + lubang hidung
    ctx.moveTo(-5.4, 13.6);
    ctx.quadraticCurveTo(-2.6, 16.4, 0, 15.2);
    ctx.quadraticCurveTo(2.6, 16.4, 5.4, 13.6);
    ctx.stroke();
    ctx.fillStyle = shade(skin, -0.45);
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(sd * 2.9, 14.4, 1.25, 0.85, sd * 0.4, 0, 7);
      ctx.fill();
    }
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.ellipse(0, 12, 4.6, 3.6, 0, 0, 7);
    fillStroke(ctx, shade(skin, -0.1), 2);
  }

  // mouth
  const smile = p.smile;
  const open = p.mouth;
  const my = 24;
  const vis = p.viseme || 'rest';
  const visW = vis === 'o' ? 0.52 : vis === 'i' ? 1.22 : vis === 'm' ? 0.9 : 1;
  const mw = (9 + smile * 4.5) * (1 - open * 0.22) * lerp(1, visW, r);
  if (open > 0.07) {
    const lowY = my + open * 15 + Math.max(0, smile) * 3;
    ctx.beginPath();
    ctx.moveTo(-mw, my - smile * 3);
    ctx.quadraticCurveTo(0, my - 1 + smile * 4 - open * 2, mw, my - smile * 3);
    ctx.quadraticCurveTo(mw * 0.8, lowY + 2, 0, lowY + 3 + Math.max(0, smile) * 4);
    ctx.quadraticCurveTo(-mw * 0.8, lowY + 2, -mw, my - smile * 3);
    ctx.closePath();
    ctx.fillStyle = '#5b1b1d';
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (open > 0.2 || smile > 0.4) {
      const tg = ctx.createLinearGradient(0, my - 6, 0, my + 6);
      tg.addColorStop(0, '#ffffff');
      tg.addColorStop(1, '#e9e2d4');
      ctx.fillStyle = r > 0.05 ? tg : '#fff';
      ctx.fillRect(-mw, my - 6, mw * 2, 6 + Math.min(4, open * 5));
      if (r > 0.05) { // sekat gigi halus
        ctx.strokeStyle = 'rgba(150,130,110,.55)';
        ctx.lineWidth = 1;
        for (const gx of [-0.5, 0, 0.5]) {
          ctx.beginPath();
          ctx.moveTo(mw * gx, my - 5);
          ctx.lineTo(mw * gx, my + Math.min(4, open * 5));
          ctx.stroke();
        }
      }
    }
    ctx.fillStyle = '#e8737f';
    ctx.beginPath();
    ctx.ellipse(0, lowY + 2, mw * 0.55, 4 + open * 4, 0, 0, 7);
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = lerp(2.8, 2.1, r);
    ctx.strokeStyle = r > 0.05 ? '#8c4038' : OUT;
    ctx.lineJoin = 'round';
    ctx.stroke();
    if (r > 0.05) {
      // bibir bawah berisi + highlight
      ctx.save();
      ctx.strokeStyle = `rgba(205,110,100,${0.75 * r})`;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-mw * 0.62, lowY + 3.4);
      ctx.quadraticCurveTo(0, lowY + 7.5, mw * 0.62, lowY + 3.4);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(-mw, my - smile * 3);
    ctx.quadraticCurveTo(0, my + smile * 10 - (smile < 0 ? 0 : 0), mw, my - smile * 3);
    ctx.lineWidth = lerp(3, 2.3, r);
    ctx.strokeStyle = r > 0.05 ? '#8c4038' : OUT;
    ctx.lineCap = 'round';
    ctx.stroke();
    if (r > 0.05) {
      // bibir atas/bawah tipis + garis 'm' rapat
      ctx.save();
      ctx.strokeStyle = `rgba(205,110,100,${0.6 * r})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-mw * 0.7, my + smile * 6.4 + 2.6);
      ctx.quadraticCurveTo(0, my + smile * 9.4 + 3.4, mw * 0.7, my + smile * 6.4 + 2.6);
      ctx.stroke();
      ctx.restore();
    }
    if (smile > 0.2) {
      ctx.beginPath();
      ctx.moveTo(-mw - 1, my - smile * 3 - 3);
      ctx.lineTo(-mw + 1, my - smile * 3 + 3);
      ctx.moveTo(mw + 1, my - smile * 3 - 3);
      ctx.lineTo(mw - 1, my - smile * 3 + 3);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  if (L.mustache) {
    const mc = isOld ? '#d8d8dc' : '#2b1a12';
    ctx.beginPath();
    ctx.moveTo(0, 15);
    ctx.bezierCurveTo(10, 11, 22, 14, 26, 21);
    ctx.bezierCurveTo(16, 21, 8, 20, 0, 19);
    ctx.bezierCurveTo(-8, 20, -16, 21, -26, 21);
    ctx.bezierCurveTo(-22, 14, -10, 11, 0, 15);
    fillStroke(ctx, mc, 2.5);
  }

  // sweat
  if (p.sweat > 0.01) {
    for (let i = 0; i < 3; i++) {
      const ph = (t * 1.4 + i * 0.33) % 1;
      const sx = (i - 1) * 17 + (i === 1 ? 4 : 0);
      const sy = -18 + ph * 24;
      ctx.save();
      ctx.globalAlpha = p.sweat * (1 - ph * 0.5);
      ctx.translate(sx + (i === 0 ? -14 : 12), sy);
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.quadraticCurveTo(6, 2, 0, 6);
      ctx.quadraticCurveTo(-6, 2, 0, -6);
      fillStroke(ctx, '#9fdcff', 1.8);
      ctx.restore();
    }
  }

  // ---- hats
  if (L.hat === 'caping') {
    ctx.beginPath();
    ctx.moveTo(-64, -20);
    ctx.lineTo(0, -76);
    ctx.lineTo(64, -20);
    ctx.quadraticCurveTo(0, -4, -64, -20);
    ctx.closePath();
    fillStroke(ctx, '#e7bf62', 3.5);
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(150,100,30,.55)';
    ctx.lineWidth = 1.5;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(0, -76);
      ctx.lineTo(i * 9, -4);
      ctx.stroke();
    }
    for (let k = 1; k < 5; k++) {
      ctx.beginPath();
      ctx.moveTo(-64 * (k / 5), -76 + 56 * (k / 5));
      ctx.quadraticCurveTo(0, -76 + 72 * (k / 5), 64 * (k / 5), -76 + 56 * (k / 5));
      ctx.stroke();
    }
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(-61, -19);
    ctx.quadraticCurveTo(0, -3, 61, -19);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#b98a35';
    ctx.stroke();
  } else if (L.hat === 'peci') {
    ctx.beginPath();
    ctx.moveTo(-28, -16);
    ctx.lineTo(-27, -38);
    ctx.quadraticCurveTo(0, -50, 27, -38);
    ctx.lineTo(28, -16);
    ctx.quadraticCurveTo(0, -10, -28, -16);
    ctx.closePath();
    fillStroke(ctx, '#1f1f26', 3.5);
    ctx.beginPath();
    ctx.moveTo(-20, -34);
    ctx.quadraticCurveTo(0, -42, 20, -34);
    ctx.strokeStyle = 'rgba(255,255,255,.18)';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (L.hat === 'cap') {
    ctx.beginPath();
    ctx.moveTo(-35, -8);
    ctx.bezierCurveTo(-38, -58, 38, -58, 35, -8);
    ctx.quadraticCurveTo(0, -18, -35, -8);
    ctx.closePath();
    fillStroke(ctx, hatColor, 3.5);
    const brimDir = L.profession === 'tukang' ? -1 : 1; // tukang: topi terbalik
    ctx.beginPath();
    ctx.moveTo(-34 * brimDir, -12);
    ctx.quadraticCurveTo(0, -4, 36 * brimDir, -14);
    ctx.quadraticCurveTo(62 * brimDir, -12, 58 * brimDir, -6);
    ctx.quadraticCurveTo(30 * brimDir, -2, -30 * brimDir, -4);
    ctx.closePath();
    fillStroke(ctx, shade(hatColor, -0.18), 3);
    ell(ctx, 0, -49, 4, 3, shade(hatColor, -0.15), 2);
  } else if (L.hat === 'hijab') {
    ctx.beginPath();
    ctx.moveTo(-32, -4);
    ctx.bezierCurveTo(-26, -38, 26, -38, 32, -4);
    ctx.bezierCurveTo(20, -22, -20, -22, -32, -4);
    ctx.closePath();
    fillStroke(ctx, hatColor, 3);
  }

  // ---- aksesoris kepala: bunga rambut + kacamata (di atas topi/rambut)
  const bunga = hasAccessory(L, 'bunga');
  if (bunga) {
    const bx = L.hat === 'bun' ? 15 : 27;
    const by = L.hat === 'bun' ? -52 : -30;
    const c = bunga.color || '#ff6fa5';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + Math.sin(t * 2 + L.seed) * 0.05;
      ell(ctx, bx + Math.cos(a) * 6.5, by + Math.sin(a) * 6.5, 5.5, 5.5, c, 2);
    }
    ell(ctx, bx, by, 4, 4, '#ffd75a', 2);
  }
  const kacamata = hasAccessory(L, 'kacamata');
  if (kacamata) {
    const c = kacamata.color || '#333333';
    ctx.strokeStyle = c;
    ctx.lineWidth = 3.2;
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(sd * 14, 3, 12.5, 12, 0, 0, 7);
      ctx.fillStyle = 'rgba(190,230,250,.18)';
      ctx.fill();
      ctx.stroke();
      line(ctx, sd * 26, 0, sd * 35, -3, c, 3);
    }
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.quadraticCurveTo(0, -3.5, 3, 0);
    ctx.stroke();
  }
}

/** Kepala profil samping sungguhan: satu mata, hidung menonjol, sanggul di belakang. dir +1 hadap kanan. */
function drawHeadProfile(ctx: Ctx, L: Look, p: Pose, t: number, dir: number) {
  const r = realismOf(L);
  const skin = resolveSkin(L.skin);
  const hair = hairOf(L);
  const age = AGE_PROFILES[ageOf(L)];
  const isOld = ageOf(L) === 'tua' || !!L.old;
  const hatColor = L.hatColor || '#333';
  ctx.save();
  ctx.scale(dir, 1); // gambar selalu hadap kanan, cerminkan untuk kiri

  if (L.hat === 'hijab') {
    // drape hijab profil: menutup belakang + atas, wajah terbuka di depan
    ctx.beginPath();
    ctx.moveTo(16, -40);
    ctx.bezierCurveTo(-6, -56, -38, -46, -44, -12);
    ctx.bezierCurveTo(-48, 18, -44, 52, -38, 82);
    ctx.quadraticCurveTo(-6, 94, 22, 80);
    ctx.bezierCurveTo(10, 52, 8, 30, 12, 8);
    ctx.bezierCurveTo(20, -14, 22, -28, 16, -40);
    ctx.closePath();
    fillStroke(ctx, hatColor, 3.5);
    ctx.strokeStyle = shade(hatColor, -0.22);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-36, 62);
    ctx.quadraticCurveTo(-8, 76, 16, 64);
    ctx.stroke();
  }
  if (L.hat === 'bun') {
    ell(ctx, -27, -40, 16, 14, hair, 3);
    ell(ctx, -27, -40, 8, 6, shade(hair, 0.14), 0);
  }
  // wajah profil: dahi -> hidung menonjol -> bibir -> dagu -> rahang -> belakang kepala
  ctx.beginPath();
  ctx.moveTo(-26, -28);
  ctx.bezierCurveTo(-8, -42, 18, -40, 26, -24); // dahi
  ctx.bezierCurveTo(29, -14, 28, -6, 27, 0); // pangkal hidung
  ctx.lineTo(38, 9); // ujung hidung menonjol
  ctx.quadraticCurveTo(38, 14, 30, 14.5); // bawah hidung
  ctx.quadraticCurveTo(33, 18, 31, 21); // bibir atas
  ctx.quadraticCurveTo(28, 23, 30, 26); // bibir bawah
  ctx.quadraticCurveTo(29, 33, 20, 36); // dagu
  ctx.bezierCurveTo(6, 40, -8, 36, -14, 26); // rahang
  ctx.bezierCurveTo(-28, 16, -34, -8, -26, -28); // belakang kepala
  ctx.closePath();
  if (r > 0.05) fillVolume(ctx, skin, -34, 38, lerp(3.5, 1.9, r), r * 0.85);
  else fillStroke(ctx, skin, 3.5);
  ctx.save();
  ctx.clip();
  if (r > 0.05) {
    const hl = ctx.createRadialGradient(14, -16, 2, 14, -16, 36);
    hl.addColorStop(0, `rgba(255,246,230,${0.38 * r})`);
    hl.addColorStop(1, 'rgba(255,246,230,0)');
    ctx.fillStyle = hl;
    ctx.fillRect(-36, -44, 76, 88);
    ctx.fillStyle = `rgba(110,45,18,${0.2 * r})`;
    ctx.beginPath();
    ctx.ellipse(-24, 8, 15, 34, 0, 0, 7);
    ctx.fill();
  }
  ctx.restore();
  if (L.hat === 'hijab') {
    // band hijab menutup dahi profil
    ctx.beginPath();
    ctx.moveTo(28, -16);
    ctx.bezierCurveTo(24, -38, 2, -48, -14, -44);
    ctx.bezierCurveTo(6, -36, 16, -26, 19, -12);
    ctx.quadraticCurveTo(24, -8, 28, -16);
    ctx.closePath();
    fillStroke(ctx, hatColor, 3);
  }
  // lubang hidung
  ctx.fillStyle = shade(skin, -0.45);
  ctx.beginPath();
  ctx.ellipse(31.5, 13.4, 1.7, 1.1, 0.5, 0, 7);
  ctx.fill();
  // telinga tengah + anting
  if (L.hat !== 'hijab') {
    ell(ctx, -6, 6, 6, 8.5, skin, lerp(3, 1.8, r));
    ctx.save();
    ctx.strokeStyle = shade(skin, -0.32);
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.ellipse(-6, 6, 3, 5, 0, -1.2, 1.9);
    ctx.stroke();
    ctx.restore();
    const anting = hasAccessory(L, 'anting');
    if (anting || L.old) {
      const swing = Math.sin(t * 3.1 + L.seed * 6) * 2.2;
      ell(ctx, -6, 15, 2.6, 2.6, anting?.color || '#e5b94d', 1.5);
      if (anting) {
        line(ctx, -6, 17, -6 + swing, 26, anting.color || '#e5b94d', 2);
        ell(ctx, -6 + swing, 29, 3.6, 4.6, anting.color || '#e5b94d', 1.8);
      }
    }
  }
  // rambut: menutup atas + belakang, poni depan
  if (L.hat === 'hair' || L.hat === 'bun' || L.hat === 'none') {
    ctx.beginPath();
    ctx.moveTo(-30, 14);
    ctx.bezierCurveTo(-38, -22, -16, -46, 8, -44);
    ctx.bezierCurveTo(24, -42, 30, -30, 27, -18);
    ctx.bezierCurveTo(16, -28, 2, -30, -8, -22);
    ctx.bezierCurveTo(-18, -14, -20, 2, -18, 16);
    ctx.quadraticCurveTo(-26, 20, -30, 14);
    ctx.closePath();
    if (r > 0.05) fillVolume(ctx, hair, -38, 30, lerp(3, 1.8, r), r);
    else fillStroke(ctx, hair, 3);
    if (r > 0.05) {
      ctx.save();
      ctx.clip();
      const swayH = Math.sin(t * 2.6 - 0.5 + L.seed * 7) * 1.8;
      for (let i = 0; i < 9; i++) {
        ctx.strokeStyle = i % 3 === 0 ? shade(hair, 0.45) : shade(hair, -0.28);
        ctx.globalAlpha = (i % 3 === 0 ? 0.42 : 0.3) * r;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(18 - i * 5, -38 + i * 1.4);
        ctx.quadraticCurveTo(2 - i * 4 + swayH, -24, -14 - i * 1.6 + swayH * 1.5, -4 + i * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  // pipi
  const blushA = clamp(p.blush + age.cheek * 0.25);
  ctx.fillStyle = `rgba(255,95,95,${0.26 * blushA})`;
  ctx.beginPath();
  ctx.ellipse(16, 16, 7.5 + age.cheek * 3, 5 + age.cheek * 2.5, 0, 0, 7);
  ctx.fill();
  // satu mata profil + kedip
  let blink = p.blink;
  if (p.autoBlink) blink = Math.max(blink, blinkAmount(t, L.seed));
  blink = clamp(blink);
  const ex = 15, ey = 2;
  const eyeK = age.eye * lerp(1, 0.92, r);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(ex, ey, 6.8 * eyeK, 9.4 * eyeK, 0, 0, 7);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.clip();
  const pr = 4.6 * p.pupil;
  const px = ex + clamp(p.lookX) * 2 + 1.6, py = ey + clamp(p.lookY) * 3.6;
  if (r > 0.05) {
    const iris = ctx.createRadialGradient(px, py, 0.5, px, py, pr * 1.25);
    iris.addColorStop(0, '#1c0f08');
    iris.addColorStop(0.5, '#4a2a16');
    iris.addColorStop(1, '#2c1a0e');
    ctx.fillStyle = iris;
    ctx.beginPath(); ctx.arc(px, py, pr * 1.2, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#160c06';
  ctx.beginPath(); ctx.arc(px, py, pr * (r > 0.05 ? 0.62 : 1), 0, 7); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(px - 1.4, py - 1.8, pr * 0.26, 0, 7); ctx.fill();
  if (blink > 0.01) {
    ctx.fillStyle = skin;
    ctx.fillRect(ex - 9, ey - 11, 18, 21 * blink + 1);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(ex, ey, 6.8 * eyeK, 9.4 * eyeK, 0, 0, 7);
  ctx.lineWidth = lerp(2.6, 1.9, r);
  ctx.strokeStyle = r > 0.05 ? '#3a2418' : OUT;
  ctx.stroke();
  if (blink > 0.45) {
    ctx.beginPath();
    ctx.moveTo(ex - 6.5, ey - 9 + 19 * blink);
    ctx.quadraticCurveTo(ex, ey - 6 + 19 * blink, ex + 6.5, ey - 9 + 19 * blink);
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // bulu mata depan + alis
  if (r > 0.2 && blink < 0.6) {
    ctx.strokeStyle = '#2c1a10';
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.7;
    for (let i = 0; i < 3; i++) {
      const bx = ex + 3 + i * 2.4, by = ey - 8.6 + i * 1.8;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + 2.6, by - 1.6); ctx.stroke();
    }
  }
  const browC = isOld ? '#8b8b92' : shade(hair, -0.1);
  ctx.beginPath();
  ctx.moveTo(ex - 8, -13 - p.browRaise * 5 + p.browAng * 2);
  ctx.quadraticCurveTo(ex + 1, -17 - p.browRaise * 6, ex + 9, -12 - p.browRaise * 5 - p.browAng * 4);
  ctx.strokeStyle = browC;
  ctx.lineWidth = lerp(3.8, 2.8, r);
  ctx.lineCap = 'round';
  ctx.stroke();
  if (isOld) {
    ctx.strokeStyle = 'rgba(90,40,20,.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(ex, 9, 8, 0.3, Math.PI - 0.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -24); ctx.quadraticCurveTo(16, -27, 24, -23); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12, 17); ctx.quadraticCurveTo(18, 24, 14, 30); ctx.stroke();
  }
  // mulut profil di tepi depan
  const open = p.mouth, smile = p.smile;
  if (open > 0.07) {
    ctx.beginPath();
    ctx.moveTo(31, 20);
    ctx.quadraticCurveTo(24, 22 + open * 4, 25, 27 + open * 6);
    ctx.quadraticCurveTo(30, 29 + open * 5, 31.5, 24);
    ctx.closePath();
    ctx.fillStyle = '#5b1b1d';
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(26, 20.5, 5.5, 3.4);
    ctx.fillStyle = '#e8737f';
    ctx.beginPath(); ctx.ellipse(28, 27 + open * 5, 3.4, 2.4, 0, 0, 7); ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#8c4038';
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(22, 23 - smile * 2);
    ctx.quadraticCurveTo(27, 25 + smile * 4, 31.5, 22.5 - smile * 2.5);
    ctx.lineWidth = lerp(3, 2.3, r);
    ctx.strokeStyle = r > 0.05 ? '#8c4038' : OUT;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  if (L.mustache) {
    ctx.beginPath();
    ctx.moveTo(24, 17);
    ctx.bezierCurveTo(32, 15, 38, 18, 39, 23);
    ctx.bezierCurveTo(33, 23, 27, 21, 24, 20);
    ctx.closePath();
    fillStroke(ctx, isOld ? '#d8d8dc' : '#2b1a12', 2.5);
  }
  if (p.tear > 0.01) {
    ctx.fillStyle = `rgba(120,205,255,${0.9 * p.tear})`;
    for (let i = 0; i < 3; i++) {
      const ph = (t * 1.1 + i / 3) % 1;
      ctx.beginPath();
      ctx.ellipse(18 + ph * 3, 12 + ph * 32, 2.8, 4.5, 0, 0, 7);
      ctx.fill();
    }
  }
  // topi profil
  if (L.hat === 'caping') {
    ctx.beginPath();
    ctx.moveTo(-64, -20); ctx.lineTo(0, -76); ctx.lineTo(64, -20);
    ctx.quadraticCurveTo(0, -4, -64, -20);
    ctx.closePath();
    fillStroke(ctx, '#e7bf62', 3.5);
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(150,100,30,.55)'; ctx.lineWidth = 1.5;
    for (let i = -8; i <= 8; i++) { ctx.beginPath(); ctx.moveTo(0, -76); ctx.lineTo(i * 9, -4); ctx.stroke(); }
    ctx.restore();
  } else if (L.hat === 'peci') {
    ctx.beginPath();
    ctx.moveTo(-24, -16); ctx.lineTo(-22, -38);
    ctx.quadraticCurveTo(2, -50, 24, -38);
    ctx.lineTo(26, -16);
    ctx.quadraticCurveTo(0, -10, -24, -16);
    ctx.closePath();
    fillStroke(ctx, '#1f1f26', 3.5);
  } else if (L.hat === 'cap') {
    const back = L.profession === 'tukang';
    ctx.beginPath();
    ctx.moveTo(-32, -10);
    ctx.bezierCurveTo(-36, -56, 32, -58, 34, -12);
    ctx.quadraticCurveTo(0, -20, -32, -10);
    ctx.closePath();
    fillStroke(ctx, hatColor, 3.5);
    ctx.beginPath();
    if (back) { // lidah topi ke belakang
      ctx.moveTo(-30, -14);
      ctx.quadraticCurveTo(-58, -16, -60, -8);
      ctx.quadraticCurveTo(-42, -3, -26, -5);
    } else { // lidah topi ke depan
      ctx.moveTo(26, -14);
      ctx.quadraticCurveTo(58, -16, 60, -7);
      ctx.quadraticCurveTo(42, -2, 24, -5);
    }
    ctx.closePath();
    fillStroke(ctx, shade(hatColor, -0.18), 3);
    ell(ctx, 0, -50, 4, 3, shade(hatColor, -0.15), 2);
  }
  const bunga = hasAccessory(L, 'bunga');
  if (bunga) {
    const bx = L.hat === 'bun' ? -16 : -20, by = L.hat === 'bun' ? -50 : -28;
    const c = bunga.color || '#ff6fa5';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ell(ctx, bx + Math.cos(a) * 6.5, by + Math.sin(a) * 6.5, 5.5, 5.5, c, 2);
    }
    ell(ctx, bx, by, 4, 4, '#ffd75a', 2);
  }
  const kacamata = hasAccessory(L, 'kacamata');
  if (kacamata) {
    const c = kacamata.color || '#333333';
    ctx.strokeStyle = c;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(ex + 1, ey, 11.5, 11.5, 0, 0, 7);
    ctx.fillStyle = 'rgba(190,230,250,.18)';
    ctx.fill(); ctx.stroke();
    line(ctx, ex - 10, ey - 3, -6, ey - 5, c, 3); // tangkai ke telinga
  }
  ctx.restore();
}

/** Kepala belakang: tanpa wajah, rambut/hijab/sanggul belakang, telinga + anting. */
function drawHeadBack(ctx: Ctx, L: Look, p: Pose, t: number, V: ViewInfo) {
  const r = realismOf(L);
  const skin = resolveSkin(L.skin);
  const hair = hairOf(L);
  const hatColor = L.hatColor || '#333';
  const shift = V.side * 5;
  if (L.hat === 'hijab') {
    ctx.beginPath();
    ctx.moveTo(shift, -54);
    ctx.bezierCurveTo(44 + shift, -54, 54, -18, 50, 14);
    ctx.bezierCurveTo(48, 42, 54, 62, 58, 84);
    ctx.quadraticCurveTo(0, 100, -58, 84);
    ctx.bezierCurveTo(-54, 58, -48, 36, -50, 10);
    ctx.bezierCurveTo(-54, -20, -44 + shift, -54, shift, -54);
    ctx.closePath();
    if (r > 0.05) fillVolume(ctx, hatColor, -54, 54, 2.2, r);
    else fillStroke(ctx, hatColor, 3.5);
    ctx.strokeStyle = shade(hatColor, -0.22);
    ctx.lineWidth = 2.5;
    for (const yy of [38, 62]) {
      ctx.beginPath();
      ctx.moveTo(-40, yy);
      ctx.quadraticCurveTo(shift, yy + 16, 40, yy);
      ctx.stroke();
    }
  } else {
    // telinga sisi
    ell(ctx, -34, 5, 6.5, 8.5, skin, lerp(3, 1.8, r));
    ell(ctx, 34, 5, 6.5, 8.5, skin, lerp(3, 1.8, r));
    const anting = hasAccessory(L, 'anting');
    if (anting || L.old) {
      const swing = Math.sin(t * 3.1 + L.seed * 6) * 2.2;
      for (const sd of [-1, 1]) {
        ell(ctx, sd * 34, 14, 2.6, 2.6, anting?.color || '#e5b94d', 1.5);
        if (anting) {
          line(ctx, sd * 34, 16, sd * 34 + swing, 25, anting.color || '#e5b94d', 2);
          ell(ctx, sd * 34 + swing, 28, 3.6, 4.6, anting.color || '#e5b94d', 1.8);
        }
      }
    }
    // massa rambut belakang menutup seluruh kepala sampai leher
    ctx.beginPath();
    ctx.moveTo(-31, 20);
    ctx.bezierCurveTo(-39, -18, -22, -44, shift, -45);
    ctx.bezierCurveTo(24, -44, 39, -16, 31, 20);
    ctx.quadraticCurveTo(16, 30, 0, 27);
    ctx.quadraticCurveTo(-16, 30, -31, 20);
    ctx.closePath();
    if (r > 0.05) fillVolume(ctx, hair, -38, 38, lerp(3, 1.8, r), r);
    else fillStroke(ctx, hair, 3);
    if (r > 0.05) {
      ctx.save(); ctx.clip();
      const swayH = Math.sin(t * 2.6 - 0.5 + L.seed * 7) * 2;
      for (let i = 0; i < 13; i++) {
        const hx = -30 + i * 5;
        ctx.strokeStyle = i % 3 === 0 ? shade(hair, 0.45) : shade(hair, -0.3);
        ctx.globalAlpha = (i % 3 === 0 ? 0.4 : 0.32) * r;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(hx + shift * 0.5, -38 + Math.abs(i - 6) * 2.2);
        ctx.quadraticCurveTo(hx + swayH, -8, hx + swayH * 1.7, 26);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (L.hat === 'bun') {
      ell(ctx, shift, -47, 17, 15, hair, 3);
      ell(ctx, shift, -47, 9, 7, shade(hair, 0.14), 0);
      ctx.strokeStyle = shade(hair, -0.3);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(shift, -47, 13, 10, 0.4, 0, 7); ctx.stroke();
    }
  }
  // topi dari belakang
  if (L.hat === 'caping') {
    ctx.beginPath();
    ctx.moveTo(-64, -20); ctx.lineTo(0, -76); ctx.lineTo(64, -20);
    ctx.quadraticCurveTo(0, -4, -64, -20);
    ctx.closePath();
    fillStroke(ctx, '#e7bf62', 3.5);
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(150,100,30,.55)'; ctx.lineWidth = 1.5;
    for (let i = -8; i <= 8; i++) { ctx.beginPath(); ctx.moveTo(0, -76); ctx.lineTo(i * 9, -4); ctx.stroke(); }
    ctx.restore();
  } else if (L.hat === 'peci') {
    ctx.beginPath();
    ctx.moveTo(-28, -16); ctx.lineTo(-27, -38);
    ctx.quadraticCurveTo(0, -50, 27, -38);
    ctx.lineTo(28, -16);
    ctx.quadraticCurveTo(0, -10, -28, -16);
    ctx.closePath();
    fillStroke(ctx, '#1f1f26', 3.5);
  } else if (L.hat === 'cap') {
    ctx.beginPath();
    ctx.moveTo(-35, -8);
    ctx.bezierCurveTo(-38, -58, 38, -58, 35, -8);
    ctx.quadraticCurveTo(0, -18, -35, -8);
    ctx.closePath();
    fillStroke(ctx, hatColor, 3.5);
    // strap belakang topi (tukang terbalik: lidah terlihat dari belakang)
    if (L.profession === 'tukang') {
      ctx.beginPath();
      ctx.moveTo(-30, -10);
      ctx.quadraticCurveTo(0, 2, 30, -10);
      ctx.quadraticCurveTo(0, -4, -30, -10);
      ctx.closePath();
      fillStroke(ctx, shade(hatColor, -0.18), 3);
    } else {
      ctx.beginPath();
      ctx.roundRect(-16, -20, 32, 9, 4);
      fillStroke(ctx, shade(hatColor, -0.25), 2.5);
    }
    ell(ctx, 0, -49, 4, 3, shade(hatColor, -0.15), 2);
  }
  const bunga = hasAccessory(L, 'bunga');
  if (bunga) {
    const bx = L.hat === 'bun' ? 15 : 26, by = L.hat === 'bun' ? -54 : -30;
    const c = bunga.color || '#ff6fa5';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ell(ctx, bx + Math.cos(a) * 6.5, by + Math.sin(a) * 6.5, 5.5, 5.5, c, 2);
    }
    ell(ctx, bx, by, 4, 4, '#ffd75a', 2);
  }
  const kacamata = hasAccessory(L, 'kacamata');
  if (kacamata && L.hat !== 'hijab') {
    // hanya tangkai kacamata ke telinga dari belakang
    const c = kacamata.color || '#333333';
    line(ctx, -34, 0, -24, -4, c, 3);
    line(ctx, 34, 0, 24, -4, c, 3);
  }
  void p;
}
