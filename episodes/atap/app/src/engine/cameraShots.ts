// Sistem shot sinematik reusable ala dracin: kamera DEKAT mengikuti ide
// cerita (wajah, tangan yang memegang gagang, aksi), bukan jauh seperti
// kamera pengawas. Shot lama showcase berjarak 10,5-15,5 pada FOV 50 ->
// karakter hanya 13-19% tinggi frame. Preset di sini menargetkan karakter
// 50-70% tinggi frame vertikal pada shot utama (FOV 42, lensa lebih
// panjang = kompresi latar sinematik), close-up wajah/tangan lebih dekat
// lagi, dan establishing jauh hanya untuk pembuka singkat.
//
// Konvensi:
// - target shot karakter = posisi kaki/root; closeup-wajah = titik wajah;
//   closeup-tangan = titik tangan/gagang. Target boleh fungsi
//   (() => Vector3) untuk subjek bergerak (tracking/pan) atau gagang
//   pintu (door.handleWorldPos).
// - azimuthOffsetDeg relatif arah hadap subjek: 0 = depan wajah,
//   ±30-40 = tiga-perempat (paling sinematik), 90 = profil,
//   ~170 = belakang bahu (over-shoulder). Beri facingYaw (rad, mis.
//   rig.root.rotation.y) atau azimuthDeg absolut dunia (0 = kamera di +Z
//   dari target, sama seperti setCam lama).
// - frameFraction = tinggi subjek / tinggi frame vertikal di jarak target.
//
// Contoh tahap B:
//   const shot = shotFromRig('closeup-tangan', hero, {
//     lookTarget: () => houseDoor.handleWorldPos(), duration: 1.6 });
//   shot.applyAt(camera, lt - 2.4);              // lt = waktu segmen
//   const track = createShot({ kind: 'tracking-dekat',
//     target: () => motor.group.position, facingYaw: Math.PI / 2,
//     azimuthOffsetDeg: 42, duration: 3 });
import * as THREE from 'three';
import { CINEMATIC_FOV } from './cinematic';

export type Vec3Like = THREE.Vector3 | { x: number; y: number; z: number } | [number, number, number];
export type TargetSource = Vec3Like | (() => Vec3Like);

export type ShotKind =
  | 'establishing' | 'medium' | 'medium-close' | 'closeup-wajah' | 'closeup-tangan'
  | 'over-shoulder' | 'tracking-dekat' | 'arc' | 'push-in' | 'pan-ikuti';

export interface ShotPreset {
  /** Tinggi benda yang dibingkai (karakter 1.85, kepala+topi ~0.62, tangan+gagang ~0.5). */
  subjectSize: number;
  /** subjectSize sebagai fraksi tinggi frame vertikal. */
  frameFraction: number;
  frameFractionEnd?: number;
  elevationDeg: number;
  azimuthOffsetDeg: number;
  /** Offset titik pandang dari target (mis. root kaki -> dada/wajah). */
  lookOffsetY: number;
  lateralOffset: number;
  arcDeg: number;
  description: string;
}

export const SHOT_PRESETS: Record<ShotKind, ShotPreset> = {
  establishing: {
    subjectSize: 1.85, frameFraction: 0.16, elevationDeg: 10, azimuthOffsetDeg: 35,
    lookOffsetY: 0.9, lateralOffset: 0, arcDeg: 0,
    description: 'Pembuka lokasi singkat saja (0,8-1,5 dtk), lalu potong ke shot dekat.',
  },
  medium: {
    subjectSize: 1.85, frameFraction: 0.55, elevationDeg: 6, azimuthOffsetDeg: 28,
    lookOffsetY: 0.95, lateralOffset: 0, arcDeg: 0,
    description: 'Shot utama aksi: karakter 55% frame, latar tetap terbaca.',
  },
  'medium-close': {
    subjectSize: 1.85, frameFraction: 0.68, elevationDeg: 5, azimuthOffsetDeg: 20,
    lookOffsetY: 1.15, lateralOffset: 0, arcDeg: 0,
    description: 'Dialog/reaksi: karakter 68% frame, wajah besar tapi badan terlihat.',
  },
  'closeup-wajah': {
    subjectSize: 0.62, frameFraction: 0.5, elevationDeg: 3, azimuthOffsetDeg: 14,
    lookOffsetY: 0, lateralOffset: 0, arcDeg: 0,
    description: 'Kepala besar manis memenuhi ~50% frame; untuk emosi/reaksi.',
  },
  'closeup-tangan': {
    subjectSize: 0.5, frameFraction: 0.48, elevationDeg: 12, azimuthOffsetDeg: 32,
    lookOffsetY: 0, lateralOffset: 0, arcDeg: 0,
    description: 'Tangan memegang gagang/alat memenuhi frame; target = tangan/gagang.',
  },
  'over-shoulder': {
    subjectSize: 1.85, frameFraction: 0.66, elevationDeg: 7, azimuthOffsetDeg: 168,
    lookOffsetY: 1.35, lateralOffset: 0.5, arcDeg: 0,
    description: 'Dari belakang bahu subjek menatap objek/orang; beri lookTarget.',
  },
  'tracking-dekat': {
    subjectSize: 1.85, frameFraction: 0.52, elevationDeg: 6, azimuthOffsetDeg: 38,
    lookOffsetY: 0.95, lateralOffset: 0, arcDeg: 10,
    description: 'Kamera ikut bergerak sejajar subjek berjalan/berkendara, tetap dekat.',
  },
  arc: {
    subjectSize: 1.85, frameFraction: 0.56, elevationDeg: 7, azimuthOffsetDeg: -38,
    lookOffsetY: 0.95, lateralOffset: 0, arcDeg: 76,
    description: 'Orbit sebagian mengelilingi subjek (bukan 360 penuh), reveal latar.',
  },
  'push-in': {
    subjectSize: 1.85, frameFraction: 0.42, frameFractionEnd: 0.66,
    elevationDeg: 5, azimuthOffsetDeg: 24, lookOffsetY: 1.0, lateralOffset: 0, arcDeg: 6,
    description: 'Dolly/push-in pelan mendekat selama beat (42% -> 66% frame).',
  },
  'pan-ikuti': {
    subjectSize: 1.85, frameFraction: 0.52, elevationDeg: 6, azimuthOffsetDeg: 30,
    lookOffsetY: 0.95, lateralOffset: 0, arcDeg: 0,
    description: 'Kamera nyaris diam, pandangan mengikuti subjek melintas.',
  },
};

/** Fraksi tinggi frame vertikal yang diisi karakter pada jarak tertentu. */
export function characterFrameHeight(
  distance: number,
  fovDeg: number = CINEMATIC_FOV,
  characterHeight = 1.85,
): number {
  return characterHeight / (2 * distance * Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2));
}

/** Jarak kamera agar karakter mengisi `fraction` tinggi frame vertikal. */
export function distanceForFrameHeight(
  fraction: number,
  fovDeg: number = CINEMATIC_FOV,
  characterHeight = 1.85,
): number {
  return characterHeight / (2 * fraction * Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2));
}

/** Jarak kamera agar benda setinggi subjectSize mengisi fraction frame. */
export function distanceForSubject(
  subjectSize: number,
  fraction: number,
  fovDeg: number = CINEMATIC_FOV,
): number {
  return distanceForFrameHeight(fraction, fovDeg, subjectSize);
}

export type ShotEasing = 'smooth' | 'linear' | 'easeOut' | 'easeInOut';
export const SHOT_EASINGS: Record<ShotEasing, (t: number) => number> = {
  smooth: (t) => t * t * (3 - 2 * t),
  linear: (t) => t,
  easeOut: (t) => 1 - Math.pow(1 - t, 3),
  easeInOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
};

export interface ShotSpec {
  kind: ShotKind;
  /** Titik jangkar kamera (kaki/wajah/tangan/objek); fungsi untuk target bergerak. */
  target: TargetSource;
  /** Titik yang ditatap kamera; default target + lookOffset. */
  lookTarget?: TargetSource;
  /** Arah hadap subjek (rad); azimuthOffsetDeg dihitung dari sini. */
  facingYaw?: number | (() => number);
  /** Azimuth absolut dunia (derajat, 0 = kamera di +Z). Menimpa facing+offset. */
  azimuthDeg?: number;
  azimuthOffsetDeg?: number;
  elevationDeg?: number;
  frameFraction?: number;
  frameFractionEnd?: number;
  subjectSize?: number;
  /** Untuk laporan characterFrameFraction; default 1.85. */
  characterHeight?: number;
  fov?: number;
  fovEnd?: number;
  duration?: number;
  easing?: ShotEasing;
  /** Total ayunan azimuth selama shot (arc/push-in/tracking). */
  arcDeg?: number;
  /** Geser kamera menyamping (over-shoulder / rule of thirds). */
  lateralOffset?: number;
  lookOffset?: Vec3Like;
  /** Jangkar posisi kamera untuk pan-ikuti; default posisi target awal. */
  cameraAnchor?: TargetSource;
  /** Seberapa jauh kamera ikut bergeser saat pan (0 diam, 1 tracking). */
  followFactor?: number;
  /** Handheld sangat halus (deterministik); true = amp 0.014. */
  handheld?: boolean | { amp?: number; freq?: number; seed?: number };
  minDistance?: number;
}

export interface ShotSample {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  fov: number;
  distance: number;
  frameFraction: number;
  /** Tinggi karakter penuh / tinggi frame (>1 pada close-up, wajar). */
  characterFrameFraction: number;
}

export interface Shot {
  kind: ShotKind;
  duration: number;
  preset: ShotPreset;
  sample(t01: number): ShotSample;
  sampleAt(seconds: number): ShotSample;
  apply(camera: THREE.PerspectiveCamera, t01: number): ShotSample;
  applyAt(camera: THREE.PerspectiveCamera, seconds: number): ShotSample;
}

function toVec3(v: Vec3Like): THREE.Vector3 {
  if (v instanceof THREE.Vector3) return v.clone();
  if (Array.isArray(v)) return new THREE.Vector3(v[0], v[1], v[2]);
  return new THREE.Vector3(v.x, v.y, v.z);
}
function resolveTarget(src: TargetSource): THREE.Vector3 {
  return toVec3(typeof src === 'function' ? src() : src);
}

export function createShot(spec: ShotSpec): Shot {
  const preset = SHOT_PRESETS[spec.kind];
  const duration = spec.duration ?? 4;
  const ease = SHOT_EASINGS[spec.easing ?? 'smooth'];
  const subjectSize = spec.subjectSize ?? preset.subjectSize;
  const characterHeight = spec.characterHeight ?? 1.85;
  const fracStart = spec.frameFraction ?? preset.frameFraction;
  const fracEnd = spec.frameFractionEnd ?? preset.frameFractionEnd ?? fracStart;
  const elevation = THREE.MathUtils.degToRad(spec.elevationDeg ?? preset.elevationDeg);
  const arc = THREE.MathUtils.degToRad(spec.arcDeg ?? preset.arcDeg);
  const lateral = spec.lateralOffset ?? preset.lateralOffset;
  const lookOffset = spec.lookOffset ? toVec3(spec.lookOffset) : new THREE.Vector3(0, preset.lookOffsetY, 0);
  const fovStart = spec.fov ?? CINEMATIC_FOV;
  const fovEnd = spec.fovEnd ?? fovStart;
  const minDistance = spec.minDistance ?? 0.9;
  const followFactor = spec.followFactor ?? 0.3;
  const handheld = spec.handheld
    ? {
        amp: typeof spec.handheld === 'object' ? spec.handheld.amp ?? 0.014 : 0.014,
        freq: typeof spec.handheld === 'object' ? spec.handheld.freq ?? 0.55 : 0.55,
        seed: typeof spec.handheld === 'object' ? spec.handheld.seed ?? 7 : 7,
      }
    : null;
  let panStartTarget: THREE.Vector3 | null = null;

  const sample = (t01: number): ShotSample => {
    const t = THREE.MathUtils.clamp(t01, 0, 1);
    const e = ease(t);
    const target = resolveTarget(spec.target);
    const lookAt = spec.lookTarget
      ? resolveTarget(spec.lookTarget)
      : target.clone().add(lookOffset);
    const fov = THREE.MathUtils.lerp(fovStart, fovEnd, e);
    const frameFraction = THREE.MathUtils.lerp(fracStart, fracEnd, e);
    const distance = Math.max(minDistance, distanceForSubject(subjectSize, frameFraction, fov));

    const facing = typeof spec.facingYaw === 'function' ? spec.facingYaw() : spec.facingYaw ?? 0;
    const azimuth = spec.azimuthDeg !== undefined
      ? THREE.MathUtils.degToRad(spec.azimuthDeg) + arc * e
      : facing + THREE.MathUtils.degToRad(spec.azimuthOffsetDeg ?? preset.azimuthOffsetDeg) + arc * e;

    const anchor = lookAt.clone();
    if (spec.kind === 'pan-ikuti') {
      if (!panStartTarget) panStartTarget = target.clone();
      const base = spec.cameraAnchor ? resolveTarget(spec.cameraAnchor) : panStartTarget.clone().add(lookOffset);
      anchor.copy(base).add(target.clone().sub(panStartTarget).multiplyScalar(followFactor));
    }
    const offset = new THREE.Vector3(
      Math.sin(azimuth) * Math.cos(elevation),
      Math.sin(elevation),
      Math.cos(azimuth) * Math.cos(elevation),
    ).multiplyScalar(distance);
    const position = anchor.add(offset);
    if (lateral !== 0) {
      const right = new THREE.Vector3(Math.cos(azimuth), 0, -Math.sin(azimuth));
      position.addScaledVector(right, lateral);
    }
    if (handheld) {
      // Noise halus deterministik (jumlah sinus) — terasa hidup, tidak goyang.
      const s = t * duration * handheld.freq * Math.PI * 2;
      const n = (a: number, b: number, c: number) =>
        Math.sin(s * a + handheld.seed * c) * 0.6 + Math.sin(s * b + handheld.seed) * 0.4;
      position.x += n(1, 2.3, 1.7) * handheld.amp;
      position.y += n(1.4, 3.1, 2.9) * handheld.amp * 0.7;
      lookAt.x += n(0.9, 2.1, 4.1) * handheld.amp * 0.5;
      lookAt.y += n(1.2, 2.7, 5.3) * handheld.amp * 0.35;
    }
    return {
      position,
      lookAt,
      fov,
      distance,
      frameFraction,
      characterFrameFraction: characterFrameHeight(distance, fov, characterHeight),
    };
  };

  const apply = (camera: THREE.PerspectiveCamera, t01: number): ShotSample => {
    const s = sample(t01);
    camera.position.copy(s.position);
    if (Math.abs(camera.fov - s.fov) > 0.001) {
      camera.fov = s.fov;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(s.lookAt);
    return s;
  };

  return {
    kind: spec.kind,
    duration,
    preset,
    sample,
    sampleAt: (seconds) => sample(duration > 0 ? seconds / duration : 0),
    apply,
    applyAt: (camera, seconds) => apply(camera, duration > 0 ? seconds / duration : 0),
  };
}

/** Rig karakter minimal (VariantRig / rig Lawu sama-sama memenuhi). */
export interface ShotRigLike {
  root: THREE.Object3D;
  headGroup: THREE.Object3D;
  leftHandAnchor: THREE.Object3D;
  rightHandAnchor: THREE.Object3D;
  height?: number;
}

/**
 * Shot langsung dari rig: closeup-wajah menarget kepala, closeup-tangan
 * menarget anchor tangan, sisanya root; facingYaw dibaca dari arah hadap
 * dunia rig tiap sample (tetap benar saat duduk di kendaraan ter-parent).
 */
export function shotFromRig(
  kind: ShotKind,
  rig: ShotRigLike,
  opts: Omit<ShotSpec, 'kind' | 'target'> & { hand?: 'left' | 'right' } = {},
): Shot {
  const { hand, ...rest } = opts;
  const worldPos = (obj: THREE.Object3D) => () => obj.getWorldPosition(new THREE.Vector3());
  const target: TargetSource =
    kind === 'closeup-wajah' ? worldPos(rig.headGroup)
    : kind === 'closeup-tangan' ? worldPos(hand === 'left' ? rig.leftHandAnchor : rig.rightHandAnchor)
    : worldPos(rig.root);
  const facingYaw = () => {
    const dir = rig.root.getWorldDirection(new THREE.Vector3());
    return Math.atan2(dir.x, dir.z);
  };
  return createShot({
    kind,
    target,
    facingYaw,
    characterHeight: rig.height ?? 1.85,
    subjectSize: kind === 'medium' || kind === 'medium-close' || kind === 'tracking-dekat'
      || kind === 'arc' || kind === 'push-in' || kind === 'pan-ikuti' || kind === 'over-shoulder'
      ? (rig.height ?? 1.85)
      : undefined,
    ...rest,
  });
}
