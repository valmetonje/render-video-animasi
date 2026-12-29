// cameraOcclusion.ts — cek oklusi kamera reusable.
//
// Aturan user: sudut pengambilan adegan tidak boleh ada adegan yang
// terhalang apa pun, harus pas. Modul ini membuktikan itu dengan raycast
// dari kamera ke titik-titik wajib terlihat (wajah + titik aksi/kontak +
// titik badan): wajah dan aksi WAJIB 0% terhalang agar shot lolos.
// Bila terhalang, suggestClearCamera() mencoba kandidat geser
// azimuth/tinggi/jarak dan memilih yang 0% terhalang dengan perubahan
// terkecil, sambil menjaga frameFraction karakter 35-70% (aturan dracin
// cameraShots.ts). API cameraShots lama tidak diubah.
//
// Contoh pakai per shot episode:
//   const targets = {
//     face: hero.headGroup.getWorldPosition(new THREE.Vector3()),
//     action: contactPoint,                       // mis. tangan di gagang
//     bodyPoints: [chestPos, kneePos],
//   };
//   const occ = measureOcclusion(camera, [bg.group, cart.group], targets,
//     { excludeRoots: [hero.root] });
//   if (!occ.pass) { // occ.nearestBlocker.name = penghalang terdekat
//     const fix = suggestClearCamera(
//       { target: hero.root.position, lookAt: chestPos, azimuthDeg: 35,
//         elevationDeg: 7, distance: 4.4 },
//       [bg.group, cart.group], () => targets);
//     // pakai fix.azimuthDeg/elevationDeg/distance untuk shot ini
//   }
//
// Catatan: kubah langit, material transparan tipis (opacity < 0,5) dan
// mesh ber-userData.occluder === false otomatis dilewati. Beri nama pada
// grup penghalang (pohon.name = 'pohon-besar') agar laporan terbaca.
import * as THREE from 'three';
import { characterFrameHeight } from './cameraShots';
import { CINEMATIC_FOV } from './cinematic';

export interface OcclusionTargets {
  /** Titik wajah — wajib terlihat. */
  face: THREE.Vector3;
  /** Titik aksi/kontak (tangan memegang, pukulan mendarat) — wajib terlihat. */
  action: THREE.Vector3;
  /** Titik badan tambahan (dada, lutut, kaki) — dihitung persennya. */
  bodyPoints?: THREE.Vector3[];
  /** Wajah kedua (adegan dua karakter) — juga wajib terlihat. */
  face2?: THREE.Vector3;
  /** Titik aksi kedua — juga wajib terlihat. */
  action2?: THREE.Vector3;
}

export interface OcclusionPointResult {
  label: string;
  occluded: boolean;
  /** Nama penghalang terdekat (grup bernama terdekat ke atas). */
  blockerName: string | null;
  /** Jarak kamera -> penghalang (m). */
  blockerDistance: number | null;
  /** Jarak kamera -> titik target (m). */
  targetDistance: number;
}

export interface OcclusionResult {
  totalPoints: number;
  occludedPoints: number;
  /** Persen titik terhalang 0..100. */
  percent: number;
  faceOccluded: boolean;
  actionOccluded: boolean;
  /** Lolos = wajah + aksi 0% terhalang (titik badan boleh sebagian). */
  pass: boolean;
  nearestBlocker: { name: string; distance: number; label: string } | null;
  perPoint: OcclusionPointResult[];
}

export interface MeasureOcclusionOptions {
  /** Akar yang tidak dianggap penghalang (rig subjek sendiri). */
  excludeRoots?: THREE.Object3D[];
  /**
   * Jarak aman sebelum titik target (m): permukaan tepat di titik target
   * (mis. dada lawan di titik kontak) tidak dihitung penghalang.
   */
  epsilon?: number;
}

function isExcluded(obj: THREE.Object3D, roots: THREE.Object3D[]): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (roots.includes(cur)) return true;
    cur = cur.parent;
  }
  return false;
}

function isOccluderMesh(obj: THREE.Object3D): boolean {
  if (!(obj as THREE.Mesh).isMesh) return false;
  // Grup induk invisible (karakter belum muncul/sudah pergi) bukan penghalang.
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  if (obj.userData && obj.userData.occluder === false) return false;
  const mesh = obj as THREE.Mesh;
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  // Kubah langit / halo transparan / kaca tipis bukan penghalang adegan.
  return mats.some((m) => {
    if (!m) return false;
    if (m.depthWrite === false) return false;
    if (m.transparent && m.opacity < 0.5) return false;
    return true;
  });
}

function blockerName(obj: THREE.Object3D): string {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur.name) return cur.name;
    cur = cur.parent;
  }
  return obj.type || 'mesh-tanpa-nama';
}

const _dir = new THREE.Vector3();

/**
 * Ukur oklusi dari posisi kamera ke titik wajah/aksi/badan.
 * camera boleh PerspectiveCamera atau posisi Vector3 langsung.
 * occluders: grup/scene yang boleh menghalangi (latar, pohon, kendaraan).
 */
export function measureOcclusion(
  camera: THREE.Camera | THREE.Vector3,
  occluders: THREE.Object3D | THREE.Object3D[],
  targets: OcclusionTargets,
  opts: MeasureOcclusionOptions = {},
): OcclusionResult {
  // Headless/tanpa renderer: pastikan matrixWorld segar sebelum raycast.
  for (const root of Array.isArray(occluders) ? occluders : [occluders]) {
    root.updateMatrixWorld(true);
  }
  if (!(camera instanceof THREE.Vector3)) camera.updateWorldMatrix(true, false);
  const camPos = camera instanceof THREE.Vector3
    ? camera.clone()
    : camera.getWorldPosition(new THREE.Vector3());
  const excludeRoots = opts.excludeRoots ?? [];
  const epsilon = opts.epsilon ?? 0.05;
  const roots = Array.isArray(occluders) ? occluders : [occluders];

  const points: { label: string; pos: THREE.Vector3; required: boolean }[] = [
    { label: 'wajah', pos: targets.face, required: true },
    { label: 'aksi', pos: targets.action, required: true },
  ];
  if (targets.face2) points.push({ label: 'wajah-2', pos: targets.face2, required: true });
  if (targets.action2) points.push({ label: 'aksi-2', pos: targets.action2, required: true });
  (targets.bodyPoints ?? []).forEach((p, i) => {
    points.push({ label: `badan-${i + 1}`, pos: p, required: false });
  });

  const raycaster = new THREE.Raycaster();
  const perPoint: OcclusionPointResult[] = [];
  let occludedPoints = 0;
  let faceOccluded = false;
  let actionOccluded = false;
  let nearestBlocker: OcclusionResult['nearestBlocker'] = null;

  for (const pt of points) {
    _dir.copy(pt.pos).sub(camPos);
    const targetDistance = _dir.length();
    let occluded = false;
    let name: string | null = null;
    let blockerDistance: number | null = null;
    if (targetDistance > epsilon) {
      _dir.normalize();
      raycaster.set(camPos, _dir);
      raycaster.near = 0.05;
      raycaster.far = targetDistance - epsilon;
      const hits = raycaster.intersectObjects(roots, true);
      for (const hit of hits) {
        if (!isOccluderMesh(hit.object)) continue;
        if (isExcluded(hit.object, excludeRoots)) continue;
        occluded = true;
        name = blockerName(hit.object);
        blockerDistance = hit.distance;
        break; // intersectObjects terurut dari terdekat
      }
    }
    if (occluded) {
      occludedPoints++;
      if (pt.label.startsWith('wajah')) faceOccluded = true;
      if (pt.label.startsWith('aksi')) actionOccluded = true;
      if (
        blockerDistance !== null &&
        (!nearestBlocker || blockerDistance < nearestBlocker.distance)
      ) {
        nearestBlocker = { name: name ?? '?', distance: blockerDistance, label: pt.label };
      }
    }
    perPoint.push({
      label: pt.label,
      occluded,
      blockerName: name,
      blockerDistance,
      targetDistance,
    });
  }

  return {
    totalPoints: points.length,
    occludedPoints,
    percent: points.length ? (occludedPoints / points.length) * 100 : 0,
    faceOccluded,
    actionOccluded,
    pass: !faceOccluded && !actionOccluded,
    nearestBlocker,
    perPoint,
  };
}

/* ------------------------------------------------------------------ */
/* Saran perbaikan sudut: geser azimuth/tinggi/jarak sampai bersih     */
/* ------------------------------------------------------------------ */

export interface CameraCandidateSpec {
  /** Jangkar shot (biasanya root/kaki subjek atau titik tengah aksi). */
  target: THREE.Vector3;
  /** Titik tatap kamera; default target + (0, 1, 0). */
  lookAt?: THREE.Vector3;
  /** Azimuth absolut dunia (derajat, 0 = kamera di +Z dari target). */
  azimuthDeg: number;
  elevationDeg: number;
  distance: number;
  fov?: number;
  characterHeight?: number;
}

export interface ClearCameraSuggestion extends CameraCandidateSpec {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  /** Fraksi tinggi frame karakter pada jarak terpilih (target 0,35-0,70). */
  frameFraction: number;
  result: OcclusionResult;
  /** true bila sudut asal harus digeser. */
  changed: boolean;
  /** Jumlah kandidat yang dicoba. */
  tried: number;
}

export function cameraPositionFor(
  target: THREE.Vector3,
  azimuthDeg: number,
  elevationDeg: number,
  distance: number,
): THREE.Vector3 {
  const az = THREE.MathUtils.degToRad(azimuthDeg);
  const el = THREE.MathUtils.degToRad(elevationDeg);
  return new THREE.Vector3(
    target.x + Math.sin(az) * Math.cos(el) * distance,
    target.y + Math.sin(el) * distance,
    target.z + Math.cos(az) * Math.cos(el) * distance,
  );
}

/**
 * Cari sudut kamera terdekat dari spec asal yang wajah+aksinya 0%
 * terhalang dan frameFraction tetap 0,35-0,70. targetsFn dipanggil ulang
 * per kandidat (titik target dunia biasanya tetap; fungsi memberi
 * kesempatan menghitung ulang bila subjek mengikuti kamera).
 */
export function suggestClearCamera(
  spec: CameraCandidateSpec,
  occluders: THREE.Object3D | THREE.Object3D[],
  targetsFn: (cameraPos: THREE.Vector3) => OcclusionTargets,
  opts: MeasureOcclusionOptions & {
    minFrameFraction?: number;
    maxFrameFraction?: number;
  } = {},
): ClearCameraSuggestion {
  const fov = spec.fov ?? CINEMATIC_FOV;
  const charH = spec.characterHeight ?? 1.85;
  const minFrac = opts.minFrameFraction ?? 0.35;
  const maxFrac = opts.maxFrameFraction ?? 0.7;
  const lookAt = spec.lookAt ?? spec.target.clone().add(new THREE.Vector3(0, 1, 0));

  const azimuthOffsets = [0, 8, -8, 16, -16, 24, -24, 32, -32, 45, -45, 60, -60];
  const elevationOffsets = [0, 6, 12, -4, 18];
  const distanceScales = [1, 0.92, 1.08, 0.85, 1.16];

  interface Cand {
    azimuthDeg: number;
    elevationDeg: number;
    distance: number;
    cost: number;
  }
  const candidates: Cand[] = [];
  for (const da of azimuthOffsets) {
    for (const de of elevationOffsets) {
      for (const ds of distanceScales) {
        const distance = spec.distance * ds;
        const frac = characterFrameHeight(distance, fov, charH);
        if (frac < minFrac || frac > maxFrac) continue;
        candidates.push({
          azimuthDeg: spec.azimuthDeg + da,
          elevationDeg: spec.elevationDeg + de,
          distance,
          // Biaya perubahan: azimuth paling murah, jarak paling mahal
          // (mengubah frameFraction shot yang sudah dirancang).
          cost: Math.abs(da) + Math.abs(de) * 1.6 + Math.abs(ds - 1) * 160,
        });
      }
    }
  }
  candidates.sort((a, b) => a.cost - b.cost);

  let tried = 0;
  let best: ClearCameraSuggestion | null = null;
  for (const cand of candidates) {
    tried++;
    const position = cameraPositionFor(
      lookAt, cand.azimuthDeg, cand.elevationDeg, cand.distance,
    );
    const result = measureOcclusion(position, occluders, targetsFn(position), opts);
    const suggestion: ClearCameraSuggestion = {
      ...spec,
      azimuthDeg: cand.azimuthDeg,
      elevationDeg: cand.elevationDeg,
      distance: cand.distance,
      position,
      lookAt: lookAt.clone(),
      frameFraction: characterFrameHeight(cand.distance, fov, charH),
      result,
      changed: cand.cost > 0,
      tried,
    };
    if (result.pass && result.percent === 0) return suggestion;
    if (
      !best ||
      result.percent < best.result.percent ||
      (result.pass && !best.result.pass)
    ) {
      best = suggestion;
    }
    // Sudut asal sudah bersih total: tidak perlu mencoba yang lain.
    if (tried === 1 && result.pass && result.percent === 0) return suggestion;
  }
  // Tidak ada kandidat sempurna: kembalikan yang paling bersih (jujur).
  if (best) best.tried = tried;
  return best as ClearCameraSuggestion;
}
