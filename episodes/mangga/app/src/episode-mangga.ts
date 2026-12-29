// Episode film 3D DUNIA BLOXE "Dituduh Gara-Gara Pohon Mangga di
// Batas Kebun" (65 detik, 30 fps, 1.950 frame, 720x1280, ss=1,25).
// Guru sekolah dituduh Perangkat desa soal pohon mangga di batas
// kebun; jejak kaki membuktikan pelaku orang lain; Perangkat minta
// maaf di depan warga, warga antre membantu memanen/membersihkan.
// Pola episode-atap.ts: cel/toon + ink outline, shot dekat dracin
// 35-70% frame, oklusi wajah/aksi 0% (disesuaikan otomatis),
// collision/pantulan PhysicsWorld, watermark DUNIA BLOXE tengah
// alpha 0,24, caption+mulut sinkron timing dialog terukur, tanah
// anti-flicker, terang tidak silau (exposure 0,90), TANPA MUSIK.
// Timing dialog final terukur (worker suara):
//   L1 perangkat 1,000-4,984   L2 guru      7,500-14,628
//   L3 perangkat 24,000-27,480 L4 guru     36,000-41,568
//   L5 perangkat 50,000-55,064 L6 guru     57,000-63,480
// render-range.mjs mengirim caption kata + envelope mulut dari
// lines.json + suara/words-line*.json lewat __setSync; tanpa itu
// episode memakai caption bawaan dari jendela di bawah ini.
import * as THREE from 'three';
import { buildBackground } from './engine/buildings';
import {
  createVariantCharacter, getVariantEntry, CharacterVariantEntry, VariantRig,
} from './engine/characterVariants';
import { makeCelMaterial, makeSurfaceMaterial, setGroundLayer } from './engine/celMaterials';
import {
  applySupersampling, boostSubject, compositeDraw, createCinematicRig,
  resolveSupersample, softenBackground, CINEMATIC_FOV, CinematicPreset,
} from './engine/cinematic';
import { createShot, Shot, ShotKind, ShotSpec } from './engine/cameraShots';
import {
  PhysicsWorld, PhysicsBody, BounceEvent, RecoilTracker, applyRecoilPose,
} from './engine/physics';
import { measureOcclusion, OcclusionTargets } from './engine/cameraOcclusion';

let seed = 20261229;
Math.random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

const FPS = 30;
export const DURATION = 65;
const SEG_START = [0, 16, 32, 48];
const app = document.getElementById('app')!;
const scene = new THREE.Scene();
// near/far rapat anti-flicker (aturan 2026-12-29).
const camera = new THREE.PerspectiveCamera(CINEMATIC_FOV, innerWidth / innerHeight, 0.3, 200);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
app.appendChild(renderer.domElement);
const supersample = applySupersampling(
  renderer, innerWidth, innerHeight,
  resolveSupersample(new URLSearchParams(location.search).get('ss'), 1),
);
(window as any).__supersample = supersample;

// Pagi kebun cerah lembut: terang, subjek pop, tidak silau.
// Exposure 0,90 ACES (preset anti-silau 0,84-0,92).
const PAGI: Partial<CinematicPreset> = {
  name: 'pagi-lembut', exposure: 0.9,
  sunColor: '#ffe9c4', sunIntensity: 1.5, sunDirection: [10, 15, 8],
  hemiSky: '#bcd6e8', hemiGround: '#6d7f5c', hemiIntensity: 0.62,
  ambientColor: '#dfe9f0', ambientIntensity: 0.16,
  skyTop: '#6f9fc2', skyMid: '#a8c4d6', skyHorizon: '#dde4da', skyBottom: '#8aa583',
  fogColor: '#c3d5dd', fogNear: 26, fogFar: 88,
  subjectColor: '#fff0d8', subjectIntensity: 3.5, rimColor: '#ffe9c9', rimIntensity: 0.42,
};
const rig = createCinematicRig(renderer, scene, PAGI);
rig.applyPreset(PAGI);

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (t: number) => THREE.MathUtils.clamp(t, 0, 1);
const smooth = (t: number) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const seg01 = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const easeSeg = (t: number, a: number, b: number) => smooth(seg01(t, a, b));
const ADT = 0.25; // pose animate() snap penuh: fungsi murni dari t
const inWin = (t: number, a: number, b: number) => t >= a && t < b;
// Jendela dialog final terukur (start-end detik).
const DL = {
  l1: [1.0, 4.984], l2: [7.5, 14.628], l3: [24.0, 27.48],
  l4: [36.0, 41.568], l5: [50.0, 55.064], l6: [57.0, 63.48],
} as const;
const DL_LINES = [
  { speaker: 'perangkat', label: 'PERANGKAT DESA', t0: DL.l1[0], t1: DL.l1[1], text: 'Dialah pelakunya! Saya lihat sendiri!' },
  { speaker: 'guru', label: 'GURU', t0: DL.l2[0], t1: DL.l2[1], text: 'Kalau berani menuduh, berani membuktikan. Di sini, sekarang!' },
  { speaker: 'perangkat', label: 'PERANGKAT DESA', t0: DL.l3[0], t1: DL.l3[1], text: 'Saya... saya tidak bisa membuktikannya.' },
  { speaker: 'guru', label: 'GURU', t0: DL.l4[0], t1: DL.l4[1], text: 'Jejak ini bukan punya saya. Ini punya orang lain!' },
  { speaker: 'perangkat', label: 'PERANGKAT DESA', t0: DL.l5[0], t1: DL.l5[1], text: 'Maafkan saya. Saya hanya iri dan ikut-ikutan.' },
  { speaker: 'guru', label: 'GURU', t0: DL.l6[0], t1: DL.l6[1], text: 'Nama baik itu dijaga, bukan diinjak. Tapi saya maafkan.' },
];

/* ---------------- ekspresi wajah (pola atap/sawah) ---------------- */
type Expression = 'senyum' | 'marah' | 'gemetar' | 'pucat' | 'terharu' | 'kaget' | 'sedih' | 'netral';
interface FaceKit {
  browL: THREE.Mesh; browR: THREE.Mesh;
  sweat: THREE.Group; tears: THREE.Group;
  skinMat: THREE.MeshToonMaterial; skinOrig: THREE.Color;
  expr: Expression;
}
const faceKits = new Map<VariantRig, FaceKit>();
function faceKit(r: VariantRig): FaceKit {
  const hit = faceKits.get(r);
  if (hit) return hit;
  const browMat = new THREE.MeshBasicMaterial({ color: '#241d18' });
  const mkBrow = (sx: number) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.02, 0.016), browMat);
    b.position.set(sx * 0.095, 0.128, 0.272);
    r.headGroup.add(b);
    return b;
  };
  const drop = (color: string) => {
    const d = new THREE.Mesh(
      new THREE.SphereGeometry(0.026, 8, 8),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }),
    );
    d.scale.set(0.8, 1.5, 0.6);
    return d;
  };
  const sweat = new THREE.Group();
  [[-0.24, 0.16, 0.16], [0.25, 0.2, 0.14], [0.28, 0.02, 0.1]].forEach((p) => {
    const d = drop('#bfe3f2'); d.position.set(p[0], p[1], p[2]); sweat.add(d);
  });
  sweat.visible = false; r.headGroup.add(sweat);
  const tears = new THREE.Group();
  [-1, 1].forEach((sx) => {
    const d = drop('#9fd4ee'); d.position.set(sx * 0.11, -0.06, 0.27); tears.add(d);
  });
  tears.visible = false; r.headGroup.add(tears);
  const headMesh = r.headGroup.children[0] as THREE.Mesh;
  const skinMat = headMesh.material as THREE.MeshToonMaterial;
  const kit: FaceKit = {
    browL: mkBrow(-1), browR: mkBrow(1), sweat, tears,
    skinMat, skinOrig: skinMat.color.clone(), expr: 'netral',
  };
  faceKits.set(r, kit);
  return kit;
}
function setExpression(r: VariantRig, expr: Expression, k = 1) {
  const f = faceKit(r);
  f.expr = expr;
  const browAng = expr === 'marah' ? 0.55 : expr === 'sedih' || expr === 'terharu' ? -0.4
    : expr === 'kaget' || expr === 'pucat' ? -0.15 : 0.1;
  f.browL.rotation.z = -browAng * k;
  f.browR.rotation.z = browAng * k;
  const browY = 0.128 + (expr === 'kaget' || expr === 'pucat' ? 0.035 * k : 0);
  f.browL.position.y = browY; f.browR.position.y = browY;
  const eyeY = expr === 'marah' ? 0.78 : expr === 'kaget' || expr === 'pucat' ? 1.5
    : expr === 'sedih' ? 0.9 : 1.15;
  r.leftEye.scale.y = lerp(1.15, eyeY, k);
  r.rightEye.scale.y = lerp(1.15, eyeY, k);
  f.sweat.visible = (expr === 'pucat' || expr === 'gemetar') && k > 0.3;
  f.tears.visible = (expr === 'terharu' || expr === 'sedih') && k > 0.3;
  if (expr === 'pucat') {
    f.skinMat.color.copy(f.skinOrig).lerp(new THREE.Color('#e8e2d4'), 0.75 * k);
  } else {
    f.skinMat.color.copy(f.skinOrig);
  }
  if (expr === 'senyum' || expr === 'terharu') r.mouth.scale.set(1.6, 0.55, 1);
  else if (expr === 'kaget' || expr === 'pucat') r.mouth.scale.set(0.85, 2.6, 1);
  else if (expr === 'marah') r.mouth.scale.set(1.35, 1.1, 1);
  else if (expr === 'sedih') r.mouth.scale.set(0.8, 0.6, 1);
  else r.mouth.scale.set(1, 1, 1);
}

/* ---------------- karakter katalog 100 ---------------- */
function variant(id: string, mods: Omit<Partial<CharacterVariantEntry>, 'uniform' | 'outfit'> & {
  uniform?: Partial<CharacterVariantEntry['uniform']>;
  outfit?: Partial<CharacterVariantEntry['outfit']>;
} = {}): VariantRig {
  const base = getVariantEntry(id)!;
  const entry: CharacterVariantEntry = {
    ...base, ...mods,
    outfit: { ...base.outfit, ...(mods.outfit ?? {}) },
    uniform: { ...base.uniform, ...(mods.uniform ?? {}) },
  };
  return createVariantCharacter(entry);
}
// var-019 guru perempuan dewasa (seragam guru khaki/batik, kepala
// besar radius 0,285), var-049 perangkat desa laki-laki dewasa
// (seragam khaki + peci, berwibawa). Kerumunan warga katalog:
// petani, pedagang, ibu rumah tangga, anak kampung. Pelaku:
// petani muda var-003.
const guru = variant('var-019'); guru.root.name = 'guru';
const perangkat = variant('var-049'); perangkat.root.name = 'perangkat';
const warga1 = variant('var-001'); warga1.root.name = 'warga-petani';
const warga2 = variant('var-045'); warga2.root.name = 'warga-pedagang';
const warga3 = variant('var-082'); warga3.root.name = 'warga-ibu';
const warga4 = variant('var-089'); warga4.root.name = 'warga-anak';
const warga5 = variant('var-046'); warga5.root.name = 'warga-pedagang-muda';
const pelaku = variant('var-003'); pelaku.root.name = 'pelaku';
const CROWD = [warga1, warga2, warga3, warga4, warga5];
const ALL_RIGS = [guru, perangkat, ...CROWD, pelaku];

/* ---------------- set: kebun katalog + pohon mangga batas ---------------- */
const setGroup = new THREE.Group(); setGroup.name = 'set-kebun-mangga';
scene.add(setGroup);
ALL_RIGS.forEach((r) => setGroup.add(r.root));

function celBox(w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), makeCelMaterial(color));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function celCyl(rt: number, rb: number, h: number, color: string, x = 0, y = 0, z = 0, seg = 14) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), makeCelMaterial(color));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function celBall(r: number, color: string, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 11), makeCelMaterial(color));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}

// Tanah anti-flicker: dasar bersegmen y=-0,14, tanah kebun atas
// y=+0,01 (15cm di atas dasar), jalur tanah y=+0,035; polygonOffset
// berlapis + repeat aspek-koreksi.
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(84, 54, 42, 27),
  makeSurfaceMaterial('grass', '#66855a', { repeat: 11, repeatY: 7 }),
);
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.14;
setGroundLayer(ground, 0); ground.receiveShadow = true; ground.name = 'tanah-rumput';
setGroup.add(ground);
const yard = new THREE.Mesh(
  new THREE.BoxGeometry(16, 0.1, 7.5),
  makeSurfaceMaterial('dirt', '#8a7355', { repeat: 4, repeatY: 2 }),
);
yard.position.set(0, -0.04, 0.6); yard.receiveShadow = true; yard.name = 'tanah-kebun';
setGroundLayer(yard, 1); setGroup.add(yard);
const path = new THREE.Mesh(
  new THREE.BoxGeometry(3.4, 0.05, 6.4),
  makeSurfaceMaterial('dirt', '#9a8262', { repeat: 2, repeatY: 3 }),
);
path.position.set(0.15, 0.01, 1.15); path.receiveShadow = true; path.name = 'jalur-tanah';
setGroundLayer(path, 2); setGroup.add(path);

// Latar Kebun katalog 100 (kebun-sayur: gubuk + bedengan sayur),
// digeser ke belakang-kiri agar panggung batas kebun bersih;
// properti katalog yang masuk panggung disembunyikan (pola atap).
const kebun = buildBackground('kebun-sayur');
kebun.group.position.set(-9, 0, -9);
kebun.group.name = 'kebun-katalog';
setGroup.add(kebun.group);
softenBackground(kebun.group, 0.12);
kebun.group.updateMatrixWorld(true);
const _v = new THREE.Vector3();
kebun.group.traverse((o) => {
  if (!(o instanceof THREE.Mesh)) return;
  o.getWorldPosition(_v);
  if (_v.z > -1.35 && _v.y < 2.6) o.visible = false;
  if (o.geometry.type === 'ConeGeometry' && _v.z > -3) o.visible = false;
});

// Pagar bambu batas kebun sepanjang z=-2,0.
const fence = new THREE.Group(); fence.name = 'pagar-bambu-batas'; setGroup.add(fence);
for (let x = -6.3; x <= 6.31; x += 0.45) {
  const post = celCyl(0.045, 0.05, 1.25, x % 0.9 < 0.45 ? '#b5986c' : '#a8895c', x, 0.62, -2.0, 8);
  post.name = 'tiang-pagar-bambu'; fence.add(post);
}
for (const ry of [0.42, 0.92]) {
  const rail = celCyl(0.035, 0.035, 12.8, '#c2a878', 0, ry, -1.94, 8);
  rail.rotation.z = Math.PI / 2; rail.name = 'rel-pagar-bambu'; fence.add(rail);
}

// Pohon mangga besar tepat di batas pagar (2,7,-1,7): batang,
// cabang, kanopi bola cel, buah mangga kuning bergelantungan.
const mangoTree = new THREE.Group(); mangoTree.name = 'pohon-mangga-batas'; setGroup.add(mangoTree);
const trunk = celCyl(0.3, 0.48, 3.4, '#5d4630', 2.7, 1.7, -1.7, 10);
trunk.name = 'batang-mangga'; mangoTree.add(trunk);
for (const [bx, by, bz, rz] of [[2.25, 3.6, -1.55, 0.7], [3.2, 3.7, -1.8, -0.65], [2.7, 3.9, -1.45, 0.15]] as const) {
  const branch = celCyl(0.09, 0.16, 1.7, '#6b4c33', bx, by, bz, 8);
  branch.rotation.z = rz; branch.name = 'cabang-mangga'; mangoTree.add(branch);
}
const canopyBlobs: THREE.Mesh[] = [];
[[2.7, 4.9, -1.7, 1.85], [1.55, 4.25, -1.45, 1.25], [3.85, 4.35, -1.9, 1.3],
 [2.45, 5.75, -2.0, 1.35], [3.35, 5.35, -1.3, 1.05]].forEach(([x, y, z, r], i) => {
  const blob = celBall(r, ['#4a7a44', '#5d8f52', '#3f6d3e', '#557f4a', '#679a58'][i], x, y, z);
  blob.scale.y = 0.85; blob.name = 'kanopi-mangga';
  mangoTree.add(blob); canopyBlobs.push(blob);
});
const mangoes: THREE.Mesh[] = [];
for (let i = 0; i < 26; i++) {
  const ang = i * 2.39996; // golden angle, deterministik
  const rad = 0.7 + ((i * 37) % 10) / 10 * 1.15;
  const mx = 2.7 + Math.cos(ang) * rad;
  const mz = -1.65 + Math.sin(ang) * rad * 0.55;
  const my = 3.55 + ((i * 53) % 10) / 10 * 1.5;
  const fruit = celBall(0.11, i % 3 === 0 ? '#f2c14e' : '#e8a93b', mx, my, mz);
  fruit.scale.set(0.85, 1.15, 0.85); fruit.name = 'buah-mangga-kuning';
  mangoTree.add(fruit); mangoes.push(fruit);
}
// Mangga jatuh di tanah bawah pohon (bukti keributan).
[[2.05, -0.95], [3.3, -1.05], [2.5, -0.7]].forEach(([x, z]) => {
  const fallen = celBall(0.11, '#e8a93b', x, 0.1, z);
  fallen.scale.set(0.85, 1.1, 0.85); fallen.name = 'mangga-jatuh';
  setGroup.add(fallen);
});

// Keranjang panen anyaman (3) + karung pelaku.
function makeBasket(x: number, z: number) {
  const g = new THREE.Group(); g.name = 'keranjang-panen';
  const body = celCyl(0.34, 0.26, 0.46, '#b5986c', 0, 0.23, 0, 14); g.add(body);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 8, 22), makeCelMaterial('#8a6d42'));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.46; rim.castShadow = true; g.add(rim);
  for (let i = 0; i < 5; i++) {
    const f = celBall(0.105, i % 2 ? '#f2c14e' : '#e8a93b',
      Math.sin(i * 2.5) * 0.16, 0.5, Math.cos(i * 2.5) * 0.16);
    f.scale.set(0.85, 1.15, 0.85); f.name = 'mangga-keranjang'; g.add(f);
  }
  g.position.set(x, 0, z);
  setGroup.add(g);
  return g;
}
const basketA = makeBasket(-1.55, 1.25);
const basketB = makeBasket(2.5, 1.15);
const basketC = makeBasket(-2.75, 0.75);
const sack = new THREE.Group(); sack.name = 'karung-pelaku'; setGroup.add(sack);
{
  const body = celBall(0.34, '#a89a72', 0, 0.3, 0);
  body.scale.set(1, 1.15, 0.9); sack.add(body);
  sack.add(celCyl(0.13, 0.18, 0.22, '#8c7f5c', 0, 0.72, 0, 10));
  for (let i = 0; i < 3; i++) {
    const f = celBall(0.1, '#f2c14e', Math.sin(i * 2.2) * 0.13, 0.62, Math.cos(i * 2.2) * 0.13);
    f.scale.set(0.85, 1.15, 0.85); sack.add(f);
  }
}

// Jejak kaki besar di tanah: dari bawah pohon mangga menuju jalur,
// sepatu boot pelaku (tapak lebar + hak). Sepatu Guru kecil beda
// warna ditaruh di samping jejak untuk perbandingan twist.
const prints = new THREE.Group(); prints.name = 'jejak-kaki-tanah'; setGroup.add(prints);
const printMat = new THREE.MeshBasicMaterial({ color: '#4a3826', transparent: true, opacity: 0.82 });
const PRINT_PATH: [number, number][] = [
  [2.15, -0.85], [1.82, -0.42], [1.55, 0.02], [1.24, 0.42], [0.95, 0.78], [0.62, 1.05],
];
PRINT_PATH.forEach(([x, z], i) => {
  const side = i % 2 === 0 ? -1 : 1;
  const sole = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), printMat);
  sole.rotation.x = -Math.PI / 2;
  sole.rotation.z = 0.65;
  sole.scale.set(0.72, 1.55, 1);
  sole.position.set(x + side * 0.09, 0.045, z + side * 0.05);
  sole.name = 'jejak-boot-besar';
  setGroundLayer(sole, 2); prints.add(sole);
  const heel = new THREE.Mesh(new THREE.CircleGeometry(0.075, 12), printMat);
  heel.rotation.x = -Math.PI / 2;
  heel.position.set(x + side * 0.09 + 0.1, 0.046, z + side * 0.05 + 0.16);
  heel.name = 'jejak-hak-boot';
  setGroundLayer(heel, 2); prints.add(heel);
});
function makeShoe(color: string, s: number) {
  const g = new THREE.Group();
  const sole = celBox(0.13, 0.05, 0.34, '#3a3230', 0, 0.025, 0); g.add(sole);
  const upper = celBall(0.11, color, 0, 0.09, -0.02);
  upper.scale.set(0.62, 0.55, 1.5); g.add(upper);
  g.scale.setScalar(s);
  return g;
}
const guruShoe = makeShoe('#c75b7a', 0.82); // sepatu Guru kecil pink
guruShoe.name = 'sepatu-guru-kecil';
guruShoe.position.set(0.18, 0.03, 1.42); guruShoe.rotation.y = 0.65;
setGroup.add(guruShoe);
const bootShoe = makeShoe('#4a3826', 1.3); // boot pelaku besar cokelat
bootShoe.name = 'boot-pelaku-besar';
bootShoe.position.set(0.98, 0.03, 1.38); bootShoe.rotation.y = 0.65;
setGroup.add(bootShoe);

// HP warga terangkat merekam (3 warga) + map berkas Perangkat.
function makePhone() {
  const g = new THREE.Group(); g.name = 'hp-warga';
  g.add(celBox(0.11, 0.22, 0.025, '#23262e', 0, 0, 0));
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.09, 0.19),
    new THREE.MeshBasicMaterial({ color: '#bfe0f2' }),
  );
  screen.position.z = 0.014; g.add(screen);
  const dot = new THREE.Mesh(
    new THREE.CircleGeometry(0.016, 10),
    new THREE.MeshBasicMaterial({ color: '#e63946' }),
  );
  dot.position.set(0.028, 0.075, 0.016); g.add(dot);
  return g;
}
const phones = [warga1, warga2, warga3].map((r) => {
  const p = makePhone();
  p.position.set(0, 0.1, 0.05); p.rotation.x = -0.25;
  r.rightHandAnchor.add(p);
  return p;
});
const folder = celBox(0.3, 0.4, 0.045, '#8c4a2f', 0, -0.05, 0.06);
folder.name = 'map-berkas-perangkat';
perangkat.leftHandAnchor.add(folder);

// Semak + pohon kebun lain + bukit + awan pagi (latar, bukan okluder).
[[-4.6, -1.2, 0.8], [-3.6, 2.6, 0.62], [5.2, -1.1, 0.85], [4.7, 2.8, 0.66], [-5.8, 1.4, 0.72]]
  .forEach(([x, z, r], i) => {
    const bush = celBall(r, ['#4a7a44', '#5d8f52', '#3f6d3e'][i % 3], x, r * 0.62, z);
    bush.scale.y = 0.72; bush.name = 'semak-kebun'; setGroup.add(bush);
  });
for (const [tx, tz, ts] of [[-5.6, -3.4, 1], [6.4, -3.8, 1.15], [-8.5, -2.5, 0.9]] as const) {
  const t = new THREE.Group(); t.name = 'pohon-kebun-latar';
  t.add(celCyl(0.24, 0.38, 3.0, '#5d4630', 0, 1.5, 0, 9));
  const blob = celBall(1.55, '#557f4a', 0, 4.0, 0); blob.scale.y = 0.85; t.add(blob);
  const blob2 = celBall(1.05, '#679a58', 0.9, 3.4, 0.3); blob2.scale.y = 0.85; t.add(blob2);
  t.position.set(tx, 0, tz); t.scale.setScalar(ts);
  setGroup.add(t);
}
for (const [hx, hs] of [[-15, 10], [0, 13], [14, 11]] as const) {
  const hill = celBall(hs, '#7d9a8a', hx, -hs * 0.66, -24);
  hill.scale.y = 0.52; hill.name = 'bukit-jauh'; hill.castShadow = false;
  setGroup.add(hill);
}
const clouds: THREE.Group[] = [];
for (const [cx, cy, cz] of [[-9, 10.5, -18], [2, 12, -20], [11, 10, -17]] as const) {
  const cloud = new THREE.Group(); cloud.name = 'awan-pagi';
  const cm = new THREE.MeshBasicMaterial({ color: '#eef3f5', transparent: true, opacity: 0.92 });
  [[0, 0, 0, 1.9], [-1.7, -0.2, 0, 1.3], [1.7, -0.15, 0, 1.4]].forEach((p) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(p[3], 12, 8), cm);
    s.position.set(p[0], p[1], p[2]); s.scale.y = 0.42; cloud.add(s);
  });
  cloud.position.set(cx, cy, cz); setGroup.add(cloud); clouds.push(cloud);
}
ALL_RIGS.forEach((r) => boostSubject(r.root, 0.08));
setGroup.traverse((o) => {
  if (['tanah-rumput', 'tanah-kebun', 'jalur-tanah', 'bukit-jauh', 'awan-pagi',
    'semak-kebun', 'pohon-kebun-latar', 'jejak-kaki-tanah'].includes(o.name)) {
    o.traverse((c) => { c.userData.occluder = false; });
  }
});

/* ---------------- fisika pantul deterministik (pola atap) ---------------- */
const PHYS_DT = 1 / 240;
interface BodySample { x: number; z: number; vx: number; vz: number }
class Track {
  constructor(private samples: BodySample[], private t0: number, private dt: number) {}
  at(t: number): BodySample {
    const f = THREE.MathUtils.clamp((t - this.t0) / this.dt, 0, this.samples.length - 1);
    const i = Math.floor(f);
    const j = Math.min(this.samples.length - 1, i + 1);
    const u = f - i;
    const a = this.samples[i]; const b = this.samples[j];
    return { x: lerp(a.x, b.x, u), z: lerp(a.z, b.z, u), vx: lerp(a.vx, b.vx, u), vz: lerp(a.vz, b.vz, u) };
  }
  get end(): BodySample { return this.samples[this.samples.length - 1]; }
}
type StaticSpec = [string, number, number, number];
function addStatics(world: PhysicsWorld, specs: StaticSpec[]): void {
  specs.forEach(([id, x, z, r]) => world.addStatic({ kind: 'circle', id, x, z, radius: r }));
}
interface SimResult { tracks: Map<string, Track>; events: (BounceEvent & { world: string })[] }
function simulate(worldName: string, world: PhysicsWorld, t0: number, t1: number,
  control: (t: number) => void): SimResult {
  world.time = t0;
  const samples = new Map<string, BodySample[]>();
  world.bodies.forEach((b) => samples.set(b.id, [{ x: b.x, z: b.z, vx: b.vx, vz: b.vz }]));
  const steps = Math.round((t1 - t0) / PHYS_DT);
  for (let i = 0; i < steps; i++) {
    control(t0 + i * PHYS_DT);
    world.step(PHYS_DT);
    world.bodies.forEach((b) => samples.get(b.id)!.push({ x: b.x, z: b.z, vx: b.vx, vz: b.vz }));
  }
  const tracks = new Map<string, Track>();
  samples.forEach((arr, id) => tracks.set(id, new Track(arr, t0, PHYS_DT)));
  return { tracks, events: world.events.map((e) => ({ ...e, world: worldName })) };
}
function steerSlide(b: PhysicsBody, tx: number, tz: number, maxSpeed: number, accel: number,
  avoid: { x: number; z: number; r: number }[] = [], arrive = 1.6): void {
  const dx = tx - b.x; const dz = tz - b.z;
  const d = Math.hypot(dx, dz);
  const sp = arrive > 0 ? Math.min(maxSpeed, d * arrive) : maxSpeed;
  let dvx = d > 1e-6 ? (dx / d) * sp : 0;
  let dvz = d > 1e-6 ? (dz / d) * sp : 0;
  for (const s of avoid) {
    const rx = b.x - s.x; const rz = b.z - s.z;
    const rd = Math.hypot(rx, rz);
    const rr = s.r + b.radius + 0.14;
    if (rd < rr && rd > 1e-6) {
      const nx = rx / rd; const nz = rz / rd;
      const vn = dvx * nx + dvz * nz;
      if (vn < 0) { dvx -= nx * vn * 0.82; dvz -= nz * vn * 0.82; }
      let tx2 = -nz; let tz2 = nx;
      if (tx2 * dx + tz2 * dz < 0) { tx2 = -tx2; tz2 = -tz2; }
      const strength = maxSpeed * 0.75 * (1 - rd / rr + 0.35);
      dvx += tx2 * strength; dvz += tz2 * strength;
    }
  }
  dvx -= b.vx; dvz -= b.vz;
  const dv = Math.hypot(dvx, dvz);
  const max = accel * PHYS_DT;
  if (dv > max) { b.vx += (dvx / dv) * max; b.vz += (dvz / dv) * max; }
  else { b.vx += dvx; b.vz += dvz; }
}
const avoidOf = (specs: StaticSpec[]) => specs.map(([, x, z, r]) => ({ x, z, r }));
type Route = [number, number, number, number][];
function routeControl(b: PhysicsBody, init: [number, number], route: Route, t: number,
  avoid: { x: number; z: number; r: number }[], maxSpeed = 2.4): void {
  let px = init[0]; let pz = init[1];
  for (const [t0, t1, x, z] of route) {
    if (t < t0) { steerSlide(b, px, pz, 1.3, 12, avoid); return; }
    if (t <= t1) {
      const dist = Math.hypot(x - px, z - pz);
      const speed = Math.min(maxSpeed, Math.max(0.7, (dist / Math.max(0.1, t1 - t0)) * 1.3));
      steerSlide(b, x, z, speed, 14, avoid, 2.4);
      return;
    }
    px = x; pz = z;
  }
  steerSlide(b, px, pz, 1.3, 12, avoid);
}

const STATICS: StaticSpec[] = [
  ['pohon-mangga-batas', 2.7, -1.7, 0.58],
  // Pagar bambu batas kebun: lingkaran sepanjang z=-2,0.
  ...[-5.4, -4.5, -3.6, -2.7, -1.8, -0.9, 0, 0.9, 1.8, 2.7, 3.6, 4.5, 5.4]
    .map((x): StaticSpec => ['pagar-bambu-batas', x, -2.0, 0.28]),
  ['keranjang-panen-a', -1.55, 1.25, 0.34],
  ['keranjang-panen-b', 2.5, 1.15, 0.34],
  ['keranjang-panen-c', -2.75, 0.75, 0.34],
];
const world = new PhysicsWorld({ bounceThreshold: 0.18 });
addStatics(world, STATICS);
const charBody = (id: string, x: number, z: number, mass = 65, r = 0.36) =>
  world.addBody({ id, x, z, radius: r, mass, restitution: 0.45, friction: 0.06, damping: 0.35 });
const bodies: Record<string, PhysicsBody> = {
  guru: charBody('guru', -0.75, 0.95, 58),
  perangkat: charBody('perangkat', 0.9, 0.75, 72),
  'warga-petani': charBody('warga-petani', -1.95, -0.25, 68),
  'warga-pedagang': charBody('warga-pedagang', -1.4, -0.85, 60),
  'warga-ibu': charBody('warga-ibu', 1.95, -0.4, 62),
  'warga-anak': charBody('warga-anak', 0.1, -1.15, 38, 0.32),
  'warga-pedagang-muda': charBody('warga-pedagang-muda', 3.15, -0.75, 66),
  pelaku: charBody('pelaku', 4.05, -1.05, 70),
};
const ROUTES: Record<string, { init: [number, number]; route: Route; max?: number }> = {
  guru: {
    init: [-0.75, 0.95],
    route: [
      [14.8, 16.0, -0.4, 1.2],       // maju menuntut pembuktian
      [28.8, 32.0, 0.0, 1.5],        // berjalan ke jejak kaki
      [43.0, 46.0, -0.35, 1.15],     // kembali ke tengah
      [55.5, 57.0, -0.45, 1.05],     // menerima maaf
    ],
  },
  perangkat: {
    init: [0.9, 0.75],
    route: [
      [11.5, 14.0, 1.65, 0.25],      // mundur menghindar
      [20.0, 23.0, 1.95, -0.15],     // makin menghindar
      [28.5, 31.0, 1.55, 0.35],
      [46.0, 49.5, 0.65, 0.95],      // maju minta maaf di depan warga
      [59.0, 62.0, 1.45, 1.0],        // ikut membantu keranjang
    ],
  },
  'warga-petani': {
    init: [-1.95, -0.25],
    route: [
      [16.0, 19.0, -2.5, -0.5],      // menjauhi Guru (tuduhan menyebar)
      [55.5, 59.0, -1.7, 0.35],      // antre membantu
    ],
  },
  'warga-pedagang': {
    init: [-1.4, -0.85],
    route: [
      [16.0, 19.0, -1.95, -1.15],
      [56.0, 60.0, -2.45, -0.25],
    ],
  },
  'warga-ibu': {
    init: [1.95, -0.4],
    route: [
      [16.0, 19.0, 2.45, -0.65],
      [56.0, 60.0, 2.25, 0.3],       // membantu di bawah pohon
    ],
  },
  'warga-anak': {
    init: [0.1, -1.15],
    route: [
      [16.0, 18.5, -0.5, -1.3],
      [57.0, 61.0, -0.95, -0.15],
    ],
  },
  'warga-pedagang-muda': {
    init: [3.15, -0.75],
    route: [
      [17.0, 20.0, 3.35, -0.35],
      [56.5, 60.5, 3.0, -0.2],
    ],
  },
  pelaku: {
    init: [4.05, -1.05], max: 3.6,
    route: [
      [41.8, 45.5, 5.6, 1.4],        // kabur bawa karung saat ketahuan
    ],
  },
};
const avoid = avoidOf(STATICS);
const sim = simulate('kebun-mangga', world, 0, DURATION, (t) => {
  for (const [id, b] of Object.entries(bodies)) {
    const r = ROUTES[id];
    routeControl(b, r.init, r.route, t, avoid, r.max ?? 2.4);
  }
});
const track = (id: string) => sim.tracks.get(id)!;
const ALL_BOUNCE_EVENTS = sim.events;
class RecoilTrackerWith extends RecoilTracker {
  constructor(dirX: number, dirZ: number, strength: number, at: number) {
    super();
    this.trigger(dirX, dirZ, strength, at);
  }
}
function recoilPoseFor(bodyId: string, t: number) {
  let best: BounceEvent | null = null;
  for (const e of ALL_BOUNCE_EVENTS) {
    if (e.time > t) break;
    if (e.pair.includes(bodyId)) best = e;
  }
  if (!best) return null;
  const dir = best.pair[1] === bodyId
    ? { x: best.normal.x, z: best.normal.z }
    : { x: -best.normal.x, z: -best.normal.z };
  const strength = THREE.MathUtils.clamp(best.normalSpeedBefore / 2.0, 0.25, 1);
  return new RecoilTrackerWith(dir.x, dir.z, strength, best.time).sample(t);
}
function applyBounceRecoil(r: VariantRig, bodyId: string, t: number): void {
  const pose = recoilPoseFor(bodyId, t);
  if (!pose || pose.strength01 < 0.02) return;
  applyRecoilPose(r.bodyGroup, pose, r.root.rotation.y, r.bodyGroup.position.y);
}

/* ---------------- sinkron dialog + collision ---------------- */
interface CaptionChunk { t0: number; t1: number; text: string; label?: string }
interface MouthTrack { speaker: string; t0: number; env: number[] }
let captions: CaptionChunk[] = [];
let mouthTracks: MouthTrack[] = [];
// Caption bawaan (tanpa __setSync): potong 3 kata merata di jendela
// dialog final; render-range menggantinya dengan timing kata asli.
function defaultCaptions(): CaptionChunk[] {
  const out: CaptionChunk[] = [];
  for (const line of DL_LINES) {
    const words = line.text.split(' ');
    const chunks: string[][] = [];
    for (let i = 0; i < words.length; i += 3) chunks.push(words.slice(i, i + 3));
    chunks.forEach((chunk, i) => {
      out.push({
        t0: line.t0 + ((line.t1 - line.t0) * i) / chunks.length,
        t1: line.t0 + ((line.t1 - line.t0) * (i + 1)) / chunks.length,
        text: chunk.join(' '), label: line.label,
      });
    });
  }
  return out;
}
captions = defaultCaptions();
(window as any).__setSync = (caps: CaptionChunk[], tracks: MouthTrack[]) => {
  if (Array.isArray(caps) && caps.length) captions = caps;
  mouthTracks = Array.isArray(tracks) ? tracks.filter((x) => x && Array.isArray(x.env)) : [];
};
(window as any).__dialogWindows = DL_LINES;
const SPEAKER_RIGS: Record<string, VariantRig> = { guru, perangkat };

const collision = { frames: 0, violations: 0, minClearance: 99, worst: '' };
const collisionByLabel: Record<string, { violations: number; minClearance: number }> = {};
interface SweepCircle { label: string; x: number; z: number; r: number; statik?: boolean }
function sweepFrame(t: number): void {
  const circles: SweepCircle[] = [];
  const add = (label: string, x: number, z: number, r: number, statik = false) =>
    circles.push({ label, x, z, r, statik });
  const addRig = (r: VariantRig, rad = 0.36) =>
    add(r.root.name, r.root.position.x, r.root.position.z, rad);
  ALL_RIGS.forEach((r) => addRig(r, r === warga4 ? 0.32 : 0.36));
  STATICS.forEach(([label, x, z, r]) => add(label, x, z, r, true));
  for (let i = 0; i < circles.length; i++) {
    for (let j = i + 1; j < circles.length; j++) {
      const a = circles[i]; const b = circles[j];
      if (a.statik && b.statik) continue;
      if (a.label === b.label) continue;
      const clear = Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r;
      const label = `${a.label} vs ${b.label}`;
      if (clear < collision.minClearance) {
        collision.minClearance = clear;
        collision.worst = `${label} @t${t.toFixed(2)}`;
      }
      const rec = collisionByLabel[label] ?? { violations: 0, minClearance: 99 };
      rec.minClearance = Math.min(rec.minClearance, clear);
      if (clear < -0.01) { collision.violations++; rec.violations++; }
      collisionByLabel[label] = rec;
    }
  }
}

/* ---------------- shot beat dracin dekat + target oklusi ---------------- */
interface BeatTargets {
  face: () => THREE.Vector3;
  action: () => THREE.Vector3;
  face2?: () => THREE.Vector3;
  action2?: () => THREE.Vector3;
  body?: () => THREE.Vector3[];
  exclude: () => THREE.Object3D[];
}
interface ShotAdjustment {
  changed: boolean;
  originalAzimuthDeg: number; azimuthDeg: number;
  originalElevationDeg: number; elevationDeg: number;
  originalFrameFraction: number; frameFraction: number;
  originalMaxOccludedPercent: number;
  originalWorst: { t: number; percent: number; blocker: string | null } | null;
  tried: number;
}
interface ShotBeat {
  seg: number; t0: number; t1: number; name: string; kind: ShotKind;
  targetDesc: string; shot: Shot; focus: () => THREE.Vector3;
  spec: ShotSpec; targets: BeatTargets; adjustment: ShotAdjustment | null;
}
const wp = (o: THREE.Object3D) => () => o.getWorldPosition(new THREE.Vector3());
const midOf = (...fns: (() => THREE.Vector3)[]) => () => {
  const v = new THREE.Vector3();
  fns.forEach((f) => v.add(f()));
  return v.multiplyScalar(1 / fns.length);
};
const faceOf = (r: VariantRig) => wp(r.headGroup);
const handOf = (r: VariantRig) => wp(r.rightHandAnchor);
const bodyOf = (r: VariantRig) => () => [
  new THREE.Vector3(r.root.position.x, r.root.position.y + 1.1, r.root.position.z),
  new THREE.Vector3(r.root.position.x, r.root.position.y + 0.45, r.root.position.z),
];
const fixedPoint = (x: number, y: number, z: number) => () => new THREE.Vector3(x, y, z);
const SHOT_BEATS: ShotBeat[] = [];
function beat(seg: number, t0: number, t1: number, name: string, kind: ShotKind,
  targetDesc: string, spec: Omit<ShotSpec, 'kind' | 'duration'>,
  focus: () => THREE.Vector3, targets: BeatTargets) {
  const fullSpec: ShotSpec = { ...spec, kind, duration: t1 - t0 };
  SHOT_BEATS.push({
    seg, t0, t1, name, kind, targetDesc, focus, targets,
    spec: fullSpec, shot: createShot(fullSpec), adjustment: null,
  });
}
// Segmen 0 (0-16): hook tuduhan + HP warga + Guru menuntut bukti.
beat(0, 0, 4.8, 'hook Perangkat menunjuk Guru', 'medium',
  'Perangkat menunjuk Guru di depan kerumunan kebun, HP warga terangkat merekam, pohon mangga batas latar',
  { target: midOf(wp(guru.root), wp(perangkat.root)), lookOffset: [0, 1.02, 0],
    subjectSize: 2.45, frameFraction: 0.5, frameFractionEnd: 0.56,
    azimuthDeg: -4, arcDeg: 10, elevationDeg: 6 },
  midOf(wp(guru.headGroup), wp(perangkat.headGroup)),
  { face: faceOf(perangkat), action: handOf(perangkat), face2: faceOf(guru),
    action2: faceOf(warga1),
    exclude: () => [perangkat.root, guru.root, warga1.root] });
beat(0, 4.8, 7.4, 'close-up Guru terdiam', 'medium-close',
  'Guru terdiam kaget dituduh, kerumunan berbisik di belakang',
  { target: wp(guru.root), lookOffset: [0, 1.12, 0],
    frameFraction: 0.62, frameFractionEnd: 0.68,
    azimuthDeg: 30, arcDeg: -12, elevationDeg: 5 }, wp(guru.headGroup),
  { face: faceOf(guru), action: handOf(guru), body: bodyOf(guru),
    exclude: () => [guru.root] });
beat(0, 7.4, 11.4, 'Guru menuntut pembuktian', 'medium-close',
  'Guru berani menuntut: kalau berani menuduh, berani membuktikan',
  { target: wp(guru.root), lookOffset: [0, 1.12, 0],
    frameFraction: 0.6, frameFractionEnd: 0.66,
    azimuthDeg: 24, arcDeg: -14, elevationDeg: 4 }, wp(guru.headGroup),
  { face: faceOf(guru), action: handOf(guru), face2: faceOf(perangkat),
    exclude: () => [guru.root, perangkat.root] });
beat(0, 11.4, 16, 'dua orang Guru vs Perangkat mundur', 'medium',
  'Guru menunjuk tanah di sini sekarang, Perangkat mulai mundur menghindar',
  { target: midOf(wp(guru.root), wp(perangkat.root)), lookOffset: [0, 1.0, 0],
    subjectSize: 2.5, frameFraction: 0.48, frameFractionEnd: 0.54,
    azimuthDeg: 6, arcDeg: -12, elevationDeg: 6 },
  midOf(wp(guru.headGroup), wp(perangkat.headGroup)),
  { face: faceOf(guru), action: handOf(guru), face2: faceOf(perangkat),
    action2: handOf(perangkat),
    exclude: () => [guru.root, perangkat.root] });
// Segmen 1 (16-32): tuduhan menyebar, Guru dijauhi, Perangkat mengaku tak bisa membuktikan.
beat(1, 0, 4.2, 'kerumunan menjauhi Guru', 'medium',
  'Warga mundur menjauhi Guru, bisik-bisik tuduhan menyebar',
  { target: wp(guru.root), lookOffset: [0, 1.02, 0], subjectSize: 2.4,
    frameFraction: 0.46, frameFractionEnd: 0.52,
    azimuthDeg: 18, arcDeg: -16, elevationDeg: 7 }, wp(guru.headGroup),
  { face: faceOf(guru), action: faceOf(warga1), face2: faceOf(warga2),
    action2: handOf(guru),
    exclude: () => [guru.root, warga1.root, warga2.root] });
beat(1, 4.2, 7.8, 'Guru sendiri menuntut terbuka', 'medium-close',
  'Guru sendirian tangan terbuka menuntut pembuktian terbuka',
  { target: wp(guru.root), lookOffset: [0, 1.1, 0],
    frameFraction: 0.58, frameFractionEnd: 0.64,
    azimuthDeg: 28, arcDeg: -12, elevationDeg: 5 }, wp(guru.headGroup),
  { face: faceOf(guru), action: handOf(guru), body: bodyOf(guru),
    exclude: () => [guru.root] });
beat(1, 7.8, 12.0, 'close-up Perangkat menghindar', 'medium-close',
  'Perangkat menunduk: saya tidak bisa membuktikannya',
  { target: wp(perangkat.root), lookOffset: [0, 1.1, 0],
    frameFraction: 0.6, frameFractionEnd: 0.66,
    azimuthDeg: -30, arcDeg: 12, elevationDeg: 5 }, wp(perangkat.headGroup),
  { face: faceOf(perangkat), action: handOf(perangkat), body: bodyOf(perangkat),
    exclude: () => [perangkat.root] });
beat(1, 12.0, 16, 'Guru berjalan ke jejak', 'tracking-dekat',
  'Guru berjalan memeriksa tanah menuju jejak kaki di jalur kebun',
  { target: wp(guru.root), lookOffset: [0, 0.95, 0],
    frameFraction: 0.52, frameFractionEnd: 0.58,
    azimuthDeg: 34, arcDeg: -18, elevationDeg: 9 }, wp(guru.headGroup),
  { face: faceOf(guru), action: fixedPoint(0.62, 0.08, 1.05), body: bodyOf(guru),
    exclude: () => [guru.root] });
// Segmen 2 (32-48): twist jejak bukan punya Guru, pelaku kabur.
beat(2, 0, 3.8, 'close-up jejak vs sepatu Guru', 'closeup-tangan',
  'Jejak boot besar di tanah berdampingan sepatu Guru kecil beda warna',
  { target: fixedPoint(0.55, 0.1, 1.08), lookOffset: [0, 0.02, 0],
    subjectSize: 1.15, frameFraction: 0.56, frameFractionEnd: 0.62,
    azimuthDeg: -16, arcDeg: 14, elevationDeg: 36 }, fixedPoint(0.55, 0.1, 1.08),
  { face: faceOf(guru), action: fixedPoint(0.62, 0.06, 1.05),
    action2: wp(guruShoe),
    exclude: () => [guru.root, guruShoe, bootShoe] });
beat(2, 3.8, 9.8, 'Guru jejak ini bukan punya saya', 'medium-close',
  'Guru menunjuk jejak: ini punya orang lain',
  { target: wp(guru.root), lookOffset: [0, 1.08, 0],
    frameFraction: 0.58, frameFractionEnd: 0.64,
    azimuthDeg: 26, arcDeg: -14, elevationDeg: 6 }, wp(guru.headGroup),
  { face: faceOf(guru), action: handOf(guru), face2: faceOf(perangkat),
    action2: fixedPoint(0.62, 0.06, 1.05),
    exclude: () => [guru.root, perangkat.root] });
beat(2, 9.8, 13.2, 'pelaku kabur bawa karung', 'tracking-dekat',
  'Pelaku asli kabur membawa karung mangga memanfaatkan keributan',
  { target: wp(pelaku.root), lookOffset: [0, 0.95, 0],
    frameFraction: 0.5, frameFractionEnd: 0.56,
    azimuthDeg: 22, arcDeg: -20, elevationDeg: 7 }, wp(pelaku.headGroup),
  { face: faceOf(pelaku), action: wp(sack), body: bodyOf(pelaku),
    exclude: () => [pelaku.root, sack] });
beat(2, 13.2, 16, 'reaksi Perangkat dan warga kaget', 'medium',
  'Perangkat dan warga kaget sadar Guru tidak bersalah',
  { target: wp(perangkat.root), lookOffset: [0, 1.02, 0], subjectSize: 2.4,
    frameFraction: 0.46, frameFractionEnd: 0.52,
    azimuthDeg: -18, arcDeg: 14, elevationDeg: 7 }, wp(perangkat.headGroup),
  { face: faceOf(perangkat), action: faceOf(warga3), face2: faceOf(guru),
    action2: handOf(perangkat),
    exclude: () => [perangkat.root, warga3.root, guru.root] });
// Segmen 3 (48-65): minta maaf, nama bersih, antre membantu panen.
beat(3, 0, 7.4, 'Perangkat minta maaf membungkuk', 'medium-close',
  'Perangkat membungkuk minta maaf di depan warga: saya hanya iri dan ikut-ikutan',
  { target: wp(perangkat.root), lookOffset: [0, 1.08, 0],
    frameFraction: 0.58, frameFractionEnd: 0.64,
    azimuthDeg: -26, arcDeg: 12, elevationDeg: 5 }, wp(perangkat.headGroup),
  { face: faceOf(perangkat), action: handOf(perangkat), face2: faceOf(guru),
    exclude: () => [perangkat.root, guru.root] });
beat(3, 7.4, 9.0, 'close-up Guru terharu', 'medium-close',
  'Guru terharu nama baiknya bersih kembali',
  { target: wp(guru.root), lookOffset: [0, 1.12, 0],
    frameFraction: 0.62, frameFractionEnd: 0.66,
    azimuthDeg: 28, arcDeg: -10, elevationDeg: 5 }, wp(guru.headGroup),
  { face: faceOf(guru), action: handOf(guru), body: bodyOf(guru),
    exclude: () => [guru.root] });
beat(3, 9.0, 15.6, 'Guru memaafkan nama baik dijaga', 'medium-close',
  'Guru: nama baik itu dijaga, bukan diinjak, tapi saya maafkan; warga mulai antre membantu',
  { target: wp(guru.root), lookOffset: [0, 1.1, 0],
    frameFraction: 0.56, frameFractionEnd: 0.62,
    azimuthDeg: 22, arcDeg: -16, elevationDeg: 5 }, wp(guru.headGroup),
  { face: faceOf(guru), action: handOf(guru), face2: faceOf(perangkat),
    action2: faceOf(warga1),
    exclude: () => [guru.root, perangkat.root, warga1.root] });
beat(3, 15.6, 17, 'arc penutup antre membantu panen', 'arc',
  'Warga antre membantu memanen dan membersihkan kebun, semua tersenyum',
  { target: midOf(wp(guru.root), wp(perangkat.root)), lookOffset: [0, 1.0, 0],
    subjectSize: 2.7, frameFraction: 0.44, frameFractionEnd: 0.5,
    azimuthDeg: -20, arcDeg: 38, elevationDeg: 8, handheld: { amp: 0.009 } },
  midOf(wp(guru.headGroup), wp(perangkat.headGroup)),
  { face: faceOf(guru), action: faceOf(perangkat), face2: faceOf(perangkat),
    action2: faceOf(warga3),
    exclude: () => [guru.root, perangkat.root, warga3.root] });

let currentBeat: (ShotBeat & { sample: ReturnType<Shot['sample']> }) | null = null;
function applyShotBeat(seg: number, lt: number) {
  const b = SHOT_BEATS.find((x) => x.seg === seg && lt >= x.t0 && lt < x.t1)
    ?? SHOT_BEATS.filter((x) => x.seg === seg).pop()!;
  const sample = b.shot.applyAt(camera, Math.min(lt - b.t0, b.t1 - b.t0 - 1e-4));
  currentBeat = { ...b, sample };
  return b;
}

/* ---------------- timeline ---------------- */
let skipRender = false;
const yawTo = (from: BodySample, tx: number, tz: number) => Math.atan2(tx - from.x, tz - from.z);
function applyTime(t: number) {
  let seg = 0;
  for (let i = 0; i < SEG_START.length; i++) if (t >= SEG_START[i]) seg = i;
  const lt = t - SEG_START[seg];
  collision.frames++;
  clouds.forEach((c, i) => {
    c.position.x = [-9, 2, 11][i] + Math.sin(t * 0.05 + i * 2.1) * 0.35;
  });
  // Kanopi bergoyang sangat pelan (deterministik dari t).
  canopyBlobs.forEach((blob, i) => {
    blob.rotation.z = Math.sin(t * 0.7 + i * 1.3) * 0.012;
  });
  // Karung: di samping pelaku, lalu dipanggul saat kabur 41,8+.
  {
    const s = track('pelaku').at(t);
    if (t < 41.8) {
      sack.position.set(4.45, 0, -0.72);
      sack.rotation.set(0, 0.4, 0);
    } else {
      sack.position.set(s.x - 0.32, 0.95, s.z - 0.18);
      sack.rotation.set(0.35, Math.atan2(s.vx, s.vz), 0.2);
    }
  }

  /* ----- Guru ----- */
  {
    const s = track('guru').at(t);
    const speed = Math.hypot(s.vx, s.vz);
    const walking = speed > 0.42;
    guru.root.position.set(s.x, 0, s.z);
    let yaw: number;
    if (walking) yaw = Math.atan2(s.vx, s.vz);
    else if (t < 28.8) yaw = 0.95;            // menghadap Perangkat (timur-depan)
    else if (t < 43) yaw = 0.55;              // menatap jejak di tanah
    else yaw = 0.35;                          // menghadap warga/kamera
    guru.root.rotation.y = yaw;
    const talking = inWin(t, ...DL.l2) || inWin(t, ...DL.l4) || inWin(t, ...DL.l6);
    guru.animate(t, ADT, {
      action: walking ? 'walk' : talking ? 'talk' : t >= 63.6 ? 'wave' : 'idle',
    });
    if (inWin(t, 0, 7.4)) {
      // Terdiam: tangan ke dada, kepala menunduk sedikit.
      guru.rightArm.rotation.x = -0.85; guru.rightArm.rotation.z = -0.5;
      guru.leftArm.rotation.x = -0.7; guru.leftArm.rotation.z = 0.45;
      guru.headGroup.rotation.x = 0.18;
    } else if (inWin(t, ...DL.l2)) {
      // Menuntut: telunjuk ke Perangkat, lalu menunjuk tanah "di sini".
      const pointGround = easeSeg(t, 12.2, 12.9);
      guru.rightArm.rotation.x = lerp(-1.5, -1.05, pointGround);
      guru.rightArm.rotation.z = -0.35;
      guru.leftArm.rotation.x = -0.55; guru.leftArm.rotation.z = 0.5;
      guru.headGroup.rotation.x = lerp(-0.08, 0.28, pointGround);
    } else if (inWin(t, 16, 28.8)) {
      // Dijauhi tapi tegak: dua tangan terbuka menuntut terbuka.
      const open = Math.sin(Math.min(1, (t - 16) / 2) * Math.PI * 0.5);
      guru.rightArm.rotation.x = -1.05 * open; guru.rightArm.rotation.z = -0.75 * open;
      guru.leftArm.rotation.x = -1.05 * open; guru.leftArm.rotation.z = 0.75 * open;
      guru.headGroup.rotation.y = Math.sin(t * 0.55) * 0.35; // menatap warga bergantian
    } else if (inWin(t, 32, 43)) {
      // Membungkuk menunjuk jejak boot vs sepatunya.
      guru.bodyGroup.rotation.x = 0.34;
      guru.rightArm.rotation.x = -1.35 + Math.sin(t * 2.4) * 0.08;
      guru.rightArm.rotation.z = -0.55;
      guru.leftArm.rotation.x = -0.5; guru.leftArm.rotation.z = 0.55;
      guru.headGroup.rotation.x = 0.32;
    } else if (inWin(t, 48, 57)) {
      guru.rightArm.rotation.x = -0.8; guru.rightArm.rotation.z = -0.45;
      guru.leftArm.rotation.x = -0.8; guru.leftArm.rotation.z = 0.45;
      guru.headGroup.rotation.x = 0.1;
    } else if (inWin(t, ...DL.l6)) {
      guru.rightArm.rotation.x = -1.15; guru.rightArm.rotation.z = -0.4;
      guru.leftArm.rotation.x = -0.6; guru.leftArm.rotation.z = 0.5;
    }
    applyBounceRecoil(guru, 'guru', t);
    setExpression(guru,
      t < 7.4 ? 'kaget' : t < 16 ? 'marah' : t < 32 ? 'sedih'
        : t < 43 ? 'marah' : t < 57 ? 'terharu' : 'senyum',
      t < 16 ? 0.95 : 0.85);
  }

  /* ----- Perangkat desa ----- */
  {
    const s = track('perangkat').at(t);
    const speed = Math.hypot(s.vx, s.vz);
    const walking = speed > 0.42;
    perangkat.root.position.set(s.x, 0, s.z);
    let yaw: number;
    if (walking && t < 46) yaw = Math.atan2(s.vx, s.vz) + 0.6; // mundur sambil menoleh
    else if (walking) yaw = Math.atan2(s.vx, s.vz);
    else if (t < 28.5) yaw = -0.95;           // menghadap Guru (barat-depan)
    else if (t < 46) yaw = -0.55;
    else yaw = -0.35;
    perangkat.root.rotation.y = yaw;
    const talking = inWin(t, ...DL.l1) || inWin(t, ...DL.l3) || inWin(t, ...DL.l5);
    perangkat.animate(t + 0.37, ADT, {
      action: walking ? 'walk' : talking ? 'talk' : t >= 62 ? 'work' : 'idle',
    });
    // Map berkas di tangan kiri sepanjang episode.
    perangkat.leftArm.rotation.x = -0.72; perangkat.leftArm.rotation.z = 0.42;
    if (inWin(t, 0.6, 7.4)) {
      // Hook: menunjuk Guru dengan tegas.
      perangkat.rightArm.rotation.x = -1.52 + Math.sin(t * 6.5) * 0.06;
      perangkat.rightArm.rotation.z = -0.22;
      perangkat.headGroup.rotation.x = -0.05;
    } else if (inWin(t, 7.4, 20)) {
      // Menghindar: tangan terangkat menenangkan, mundur.
      perangkat.rightArm.rotation.x = -1.25; perangkat.rightArm.rotation.z = -0.3;
      perangkat.headGroup.rotation.y = 0.4;
    } else if (inWin(t, 20, 32)) {
      // Menunduk mengaku tidak bisa membuktikan.
      perangkat.rightArm.rotation.x = -0.35; perangkat.rightArm.rotation.z = -0.25;
      perangkat.headGroup.rotation.x = 0.38;
      perangkat.bodyGroup.rotation.x = 0.14;
    } else if (inWin(t, 41.8, 48)) {
      perangkat.rightArm.rotation.x = -1.7; perangkat.rightArm.rotation.z = -0.5; // menunjuk pelaku
      perangkat.headGroup.rotation.x = -0.12;
    } else if (inWin(t, 48, 57)) {
      // Membungkuk minta maaf, dua tangan di dada.
      const bow = easeSeg(t, 49.2, 50.2) * (1 - easeSeg(t, 55.4, 56.4));
      perangkat.bodyGroup.rotation.x = 0.42 * bow;
      perangkat.headGroup.rotation.x = 0.3 * bow;
      perangkat.rightArm.rotation.x = -0.85; perangkat.rightArm.rotation.z = -0.45;
      perangkat.leftArm.rotation.x = -0.85; perangkat.leftArm.rotation.z = 0.45;
    }
    applyBounceRecoil(perangkat, 'perangkat', t);
    setExpression(perangkat,
      t < 11.4 ? 'marah' : t < 28.5 ? 'pucat' : t < 43 ? 'sedih'
        : t < 50 ? 'kaget' : t < 57 ? 'sedih' : 'senyum',
      t < 28.5 ? 0.9 : 0.85);
  }

  /* ----- Kerumunan warga ----- */
  CROWD.forEach((r, i) => {
    const id = r.root.name;
    const s = track(id).at(t);
    const speed = Math.hypot(s.vx, s.vz);
    const walking = speed > 0.42;
    r.root.position.set(s.x, 0, s.z);
    const guruS = track('guru').at(t);
    r.root.rotation.y = walking ? Math.atan2(s.vx, s.vz)
      : t < 41.8 ? yawTo(s, guruS.x, guruS.z)
        : t < 50 ? yawTo(s, 4.6, 0.4)
          : t < 59 ? yawTo(s, guruS.x, guruS.z)
            : 0.25 + i * 0.12;
    const helping = t >= 59 && !walking;
    r.animate(t + i * 0.71, ADT, {
      action: walking ? 'walk' : helping ? 'work' : t >= 63.6 && i === 3 ? 'wave' : 'idle',
    });
    const hasPhone = i < 3;
    if (inWin(t, 0.4, 15.5) && !walking) {
      // HP terangkat merekam / menunjuk ikut-ikutan.
      if (hasPhone) {
        r.rightArm.rotation.x = -2.05; r.rightArm.rotation.z = -0.28;
        r.headGroup.rotation.x = -0.18;
      } else {
        r.rightArm.rotation.x = -1.45; r.rightArm.rotation.z = -0.45;
      }
      if (i === 4) { r.leftArm.rotation.x = -1.3; r.leftArm.rotation.z = 0.5; }
    } else if (inWin(t, 15.5, 32) && !walking) {
      // Berbisik menjauhi Guru: tangan ke mulut, kepala menoleh.
      r.rightArm.rotation.x = -1.02; r.rightArm.rotation.z = -0.68;
      r.headGroup.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.45;
      if (hasPhone) phones[i].visible = t < 18;
    } else if (inWin(t, 32, 41.8) && !walking) {
      r.headGroup.rotation.x = 0.3; // menatap jejak
      if (i === 0) { r.rightArm.rotation.x = -1.3; r.rightArm.rotation.z = -0.5; }
    } else if (inWin(t, 41.8, 50) && !walking) {
      // Kaget menunjuk pelaku kabur.
      r.rightArm.rotation.x = -1.65; r.rightArm.rotation.z = -0.55;
      r.headGroup.rotation.x = -0.1;
    } else if (inWin(t, 55, 59) && !walking) {
      // Tepuk tangan pelan saat Guru memaafkan.
      const clap = Math.sin(t * 7.2 + i * 1.4) * 0.16;
      r.rightArm.rotation.x = -1.15; r.rightArm.rotation.z = -0.32 + clap;
      r.leftArm.rotation.x = -1.15; r.leftArm.rotation.z = 0.32 - clap;
    }
    if (hasPhone && t >= 18) phones[i].visible = false;
    applyBounceRecoil(r, id, t);
    setExpression(r,
      t < 15.5 ? 'kaget' : t < 32 ? 'sedih' : t < 41.8 ? 'kaget'
        : t < 55 ? 'kaget' : t < 59 ? 'terharu' : 'senyum', 0.8);
  });

  /* ----- Pelaku ----- */
  {
    const s = track('pelaku').at(t);
    const speed = Math.hypot(s.vx, s.vz);
    const walking = speed > 0.42;
    pelaku.root.position.set(s.x, 0, s.z);
    pelaku.root.rotation.y = walking ? Math.atan2(s.vx, s.vz) : -0.7;
    pelaku.animate(t + 1.13, ADT, { action: walking ? 'run' : 'idle' });
    if (!walking) {
      // Bersembunyi jongkok di samping karung, mengintip keributan.
      pelaku.bodyGroup.rotation.x = 0.5;
      pelaku.bodyGroup.position.y = -0.32;
      pelaku.headGroup.rotation.x = -0.25;
      pelaku.rightArm.rotation.x = -0.9; pelaku.rightArm.rotation.z = -0.4;
    } else {
      // Kabur memanggul karung.
      pelaku.rightArm.rotation.x = -2.3; pelaku.rightArm.rotation.z = -0.35;
      pelaku.leftArm.rotation.x = -0.6; pelaku.leftArm.rotation.z = 0.6;
      pelaku.bodyGroup.rotation.x = 0.22;
    }
    applyBounceRecoil(pelaku, 'pelaku', t);
    setExpression(pelaku, t < 41.8 ? 'pucat' : 'kaget', 0.9);
  }

  // Mulut pembicara dari envelope dialognya sendiri; tanpa track
  // (tanpa __setSync) mulut sintetis hanya di jendela dialognya.
  if (mouthTracks.length) {
    for (const trackM of mouthTracks) {
      const idx = Math.floor((t - trackM.t0) * FPS);
      if (idx < 0 || idx >= trackM.env.length) continue;
      const sp = SPEAKER_RIGS[trackM.speaker];
      if (!sp) continue;
      const v = trackM.env[idx] ?? 0;
      const wide = faceKit(sp).expr === 'senyum' || faceKit(sp).expr === 'terharu' ? 1.35 : 1.05;
      sp.mouth.scale.set(wide, 0.45 + v * 2.8, 1);
    }
  } else {
    for (const line of DL_LINES) {
      if (!inWin(t, line.t0, line.t1)) continue;
      const sp = SPEAKER_RIGS[line.speaker];
      const v = 0.35 + 0.65 * Math.abs(Math.sin(t * 11.3) * Math.sin(t * 3.7));
      sp.mouth.scale.set(1.05, 0.45 + v * 2.4, 1);
    }
  }
  sweepFrame(t);
  const b = applyShotBeat(seg, lt);
  rig.followSubject(b.focus(), camera.position);
  if (!skipRender) renderer.render(scene, camera);
}

/* ---------------- oklusi kamera: ukur + geser sudut sampai bersih ---------------- */
const SPECIAL_SAMPLE_TIMES = [
  1.0, 4.8, 7.5, 11.4, 14.6, 16.0, 20.0, 24.0, 27.48, 28.8, 32.0,
  36.0, 41.568, 41.8, 45.5, 48.0, 50.0, 55.064, 57.0, 63.48,
  ...ALL_BOUNCE_EVENTS.map((e) => e.time),
];
function beatSampleTimes(b: ShotBeat): number[] {
  const start = SEG_START[b.seg] + b.t0;
  const end = SEG_START[b.seg] + b.t1;
  const times = [0.08, 0.3, 0.5, 0.7, 0.92].map((u) => start + (end - start) * u);
  for (const t of SPECIAL_SAMPLE_TIMES) {
    if (t >= start + 0.02 && t <= end - 0.02) times.push(t);
  }
  return [...new Set(times.map((t) => +t.toFixed(3)))].sort((a, c) => a - c);
}
// Okluder panggung: pohon/kanopi mangga, pagar, keranjang, karung,
// semua karakter. Latar katalog kebun di belakang pagar tidak bisa
// menghalangi kamera selatan, jadi tidak diraycast.
const OCCLUDERS: THREE.Object3D[] = [
  mangoTree, fence, basketA, basketB, basketC, sack, guruShoe, bootShoe,
  guru.root, perangkat.root, ...CROWD.map((r) => r.root), pelaku.root,
];
interface OcclusionSample {
  t: number; percent: number; requiredPercent: number; pass: boolean;
  blocker: string | null; blockedLabels: string[];
  frameFraction: number; characterFrameFraction: number;
}
function measureBeat(b: ShotBeat, shot: Shot, earlyExit = false): OcclusionSample[] {
  const samples: OcclusionSample[] = [];
  for (const t of beatSampleTimes(b)) {
    applyTime(t);
    const lt = t - SEG_START[b.seg];
    const sample = shot.applyAt(camera, Math.min(lt - b.t0, b.t1 - b.t0 - 1e-4));
    const targets: OcclusionTargets = {
      face: b.targets.face(),
      action: b.targets.action(),
      face2: b.targets.face2?.(),
      action2: b.targets.action2?.(),
      bodyPoints: b.targets.body?.(),
    };
    const occ = measureOcclusion(camera, OCCLUDERS, targets, {
      excludeRoots: b.targets.exclude(),
    });
    const required = occ.perPoint.filter((p) => !p.label.startsWith('badan'));
    const requiredOccluded = required.filter((p) => p.occluded).length;
    samples.push({
      t: +t.toFixed(3),
      percent: +occ.percent.toFixed(1),
      requiredPercent: +(required.length
        ? (requiredOccluded / required.length) * 100 : 0).toFixed(1),
      pass: occ.pass,
      blocker: occ.nearestBlocker?.name ?? null,
      blockedLabels: occ.perPoint.filter((p) => p.occluded)
        .map((p) => `${p.label} oleh ${p.blockerName}`),
      frameFraction: +sample.frameFraction.toFixed(3),
      characterFrameFraction: +sample.characterFrameFraction.toFixed(3),
    });
    if (earlyExit && !occ.pass) break;
  }
  return samples;
}
function adjustShotsOcclusion(): void {
  skipRender = true;
  for (const b of SHOT_BEATS) {
    const original = measureBeat(b, b.shot);
    const originalMax = Math.max(...original.map((s) => s.requiredPercent));
    const worst = original.reduce((a, c) => (c.requiredPercent > a.requiredPercent ? c : a));
    const baseAz = b.spec.azimuthDeg ?? 0;
    const baseEl = b.spec.elevationDeg ?? 6;
    const baseFrac = b.spec.frameFraction ?? 0.5;
    const adjustment: ShotAdjustment = {
      changed: false,
      originalAzimuthDeg: baseAz, azimuthDeg: baseAz,
      originalElevationDeg: baseEl, elevationDeg: baseEl,
      originalFrameFraction: baseFrac, frameFraction: baseFrac,
      originalMaxOccludedPercent: originalMax,
      originalWorst: originalMax > 0
        ? { t: worst.t, percent: worst.requiredPercent, blocker: worst.blocker }
        : null,
      tried: 1,
    };
    b.adjustment = adjustment;
    if (original.every((s) => s.pass)) continue;
    const candidates: { da: number; de: number; fs: number; cost: number }[] = [];
    for (const da of [8, -8, 16, -16, 26, -26, 40, -40]) {
      for (const de of [0, 7, 14, -3]) {
        for (const fs of [1, 0.9, 1.1]) {
          const frac = baseFrac * fs;
          const fracEnd = (b.spec.frameFractionEnd ?? baseFrac) * fs;
          if (frac < 0.35 || frac > 0.72 || fracEnd < 0.35 || fracEnd > 0.72) continue;
          candidates.push({
            da, de, fs,
            cost: Math.abs(da) + Math.abs(de) * 1.6 + Math.abs(fs - 1) * 160,
          });
        }
      }
    }
    candidates.sort((a, c) => a.cost - c.cost);
    let best: { shot: Shot; spec: ShotSpec; max: number } | null = null;
    for (const cand of candidates) {
      adjustment.tried++;
      const spec: ShotSpec = {
        ...b.spec,
        azimuthDeg: baseAz + cand.da,
        elevationDeg: baseEl + cand.de,
        frameFraction: baseFrac * cand.fs,
        frameFractionEnd: (b.spec.frameFractionEnd ?? baseFrac) * cand.fs,
      };
      const shot = createShot(spec);
      const samples = measureBeat(b, shot, true);
      const max = Math.max(...samples.map((s) => s.requiredPercent));
      if (samples.every((s) => s.pass)) { best = { shot, spec, max }; break; }
      if (!best || max < best.max) best = { shot, spec, max };
    }
    if (best) {
      b.shot = best.shot;
      b.spec = best.spec;
      adjustment.changed = true;
      adjustment.azimuthDeg = best.spec.azimuthDeg ?? baseAz;
      adjustment.elevationDeg = best.spec.elevationDeg ?? baseEl;
      adjustment.frameFraction = +(best.spec.frameFraction ?? baseFrac).toFixed(3);
    }
  }
  skipRender = false;
  collision.frames = 0; collision.violations = 0;
  collision.minClearance = 99; collision.worst = '';
  for (const k of Object.keys(collisionByLabel)) delete collisionByLabel[k];
}
function occlusionReportData() {
  skipRender = true;
  const perShot = SHOT_BEATS.map((b) => {
    const samples = measureBeat(b, b.shot);
    return {
      seg: b.seg,
      t0: +(SEG_START[b.seg] + b.t0).toFixed(2),
      t1: +(SEG_START[b.seg] + b.t1).toFixed(2),
      name: b.name, kind: b.kind, target: b.targetDesc,
      azimuthDeg: b.spec.azimuthDeg ?? null,
      elevationDeg: b.spec.elevationDeg ?? null,
      frameFraction: b.spec.frameFraction ?? null,
      frameFractionEnd: b.spec.frameFractionEnd ?? b.spec.frameFraction ?? null,
      samples: samples.length,
      maxOccludedPercent: Math.max(...samples.map((s) => s.percent)),
      maxRequiredOccludedPercent: Math.max(...samples.map((s) => s.requiredPercent)),
      pass: samples.every((s) => s.pass),
      adjustment: b.adjustment,
      detail: samples,
    };
  });
  skipRender = false;
  applyTime(simTime);
  return {
    method: 'raycast kamera->wajah/aksi (cameraOcclusion.measureOcclusion), '
      + 'sampel awal/tengah/akhir + frame dialog/aksi/pantulan per shot; '
      + 'shot terhalang digeser azimuth/tinggi/jarak termurah, frameFraction 0,35-0,72',
    allPass: perShot.every((s) => s.pass),
    shotsAdjusted: perShot.filter((s) => s.adjustment?.changed).map((s) => s.name),
    perShot,
  };
}
function bounceReportData() {
  const pos = (s: BodySample) => ({ x: +s.x.toFixed(3), z: +s.z.toFixed(3) });
  return {
    method: 'PhysicsWorld pre-simulasi 1/240, trek posisi deterministik; '
      + 'peristiwa pantulan = kontak restitution di atas ambang 0,18 m/dtk',
    events: ALL_BOUNCE_EVENTS.map((e) => ({
      tSec: +e.time.toFixed(3),
      frame: Math.round(e.time * FPS),
      world: e.world,
      pair: e.pair,
      normal: { x: +e.normal.x.toFixed(3), z: +e.normal.z.toFixed(3) },
      normalSpeedBefore: +e.normalSpeedBefore.toFixed(3),
      normalSpeedAfter: +e.normalSpeedAfter.toFixed(3),
      penetrationBefore: +e.penetrationBefore.toFixed(4),
      penetrationAfter: +e.penetrationAfter.toFixed(4),
      impulse: +e.impulse.toFixed(1),
    })),
    finalPositions: Object.fromEntries(
      Object.keys(bodies).map((id) => [id, pos(track(id).end)]),
    ),
    kebunMetrics: kebun.metrics,
    kebunDescription: kebun.description,
    dialogWindows: DL_LINES,
  };
}

let simTime = 0;
(window as any).__seek = (t: number) => { simTime = t; applyTime(t); };
(window as any).__stepTo = (t: number) => {
  const target = Math.min(t, DURATION - 1 / FPS);
  while (simTime < target - 1e-9) { simTime = Math.min(simTime + 1 / FPS, target); applyTime(simTime); }
  if (target === 0) applyTime(0);
};
(window as any).__collisionStats = () => ({ ...collision });
(window as any).__collisionSweep = () => {
  collision.frames = 0; collision.violations = 0; collision.minClearance = 99; collision.worst = '';
  for (const k of Object.keys(collisionByLabel)) delete collisionByLabel[k];
  skipRender = true;
  for (let f = 0; f < DURATION * FPS; f++) applyTime(f / FPS);
  skipRender = false;
  const frames = collision.frames;
  applyTime(simTime);
  collision.frames = frames;
  return {
    ...collision,
    method: 'sapuan semua 1.950 frame: semua pasangan lingkaran footprint '
      + '(antar-karakter, karakter vs pohon mangga/pagar bambu/keranjang)',
    byLabel: collisionByLabel,
  };
};
(window as any).__duration = DURATION;
(window as any).__currentShot = () => currentBeat && {
  seg: currentBeat.seg, t0: currentBeat.t0, t1: currentBeat.t1,
  name: currentBeat.name, kind: currentBeat.kind, target: currentBeat.targetDesc,
  frameFraction: +currentBeat.sample.frameFraction.toFixed(3),
  characterFrameFraction: +currentBeat.sample.characterFrameFraction.toFixed(3),
  distance: +currentBeat.sample.distance.toFixed(2),
  camera: camera.position.toArray().map((v) => +v.toFixed(2)),
  lookAt: currentBeat.sample.lookAt.toArray().map((v) => +v.toFixed(2)),
};
(window as any).__shotList = () => SHOT_BEATS.map((b) => ({
  seg: b.seg, t0: SEG_START[b.seg] + b.t0, t1: SEG_START[b.seg] + b.t1,
  name: b.name, kind: b.kind, target: b.targetDesc,
  azimuthDeg: b.spec.azimuthDeg ?? null,
  elevationDeg: b.spec.elevationDeg ?? null,
  frameFraction: b.spec.frameFraction ?? null,
  adjustment: b.adjustment,
}));
(window as any).__occlusionReport = occlusionReportData;
(window as any).__bounceReport = bounceReportData;

const compCanvas = document.createElement('canvas');
compCanvas.width = innerWidth; compCanvas.height = innerHeight;
const compCtx = compCanvas.getContext('2d')!;
(window as any).__renderBatch = (startFrame: number, count: number) => {
  const urls: string[] = [];
  for (let f = startFrame; f < startFrame + count; f++) {
    const t = f / FPS;
    simTime = t;
    applyTime(t);
    compositeDraw(compCtx, renderer.domElement, innerWidth, innerHeight);
    // Watermark transparan "DUNIA BLOXE" di tengah frame sepanjang video.
    {
      const wmSize = Math.round(52 * (innerWidth / 720));
      compCtx.save();
      compCtx.font = `900 ${wmSize}px "Arial Black", Arial, sans-serif`;
      compCtx.textAlign = 'center'; compCtx.textBaseline = 'middle';
      compCtx.lineJoin = 'round'; compCtx.lineWidth = wmSize / 7;
      compCtx.strokeStyle = 'rgba(0,0,0,0.16)';
      compCtx.fillStyle = 'rgba(255,255,255,0.24)';
      compCtx.strokeText('DUNIA BLOXE', innerWidth / 2, innerHeight / 2);
      compCtx.fillText('DUNIA BLOXE', innerWidth / 2, innerHeight / 2);
      compCtx.restore();
    }
    const cap = captions.find((c) => t >= c.t0 && t < c.t1);
    if (cap) {
      const pop = Math.min(1, (t - cap.t0) / 0.14);
      const size = Math.round(40 * (0.8 + 0.2 * pop) * (innerWidth / 720));
      compCtx.font = `900 ${size}px "Arial Black", Arial, sans-serif`;
      compCtx.textAlign = 'center'; compCtx.textBaseline = 'middle';
      compCtx.lineJoin = 'round'; compCtx.lineWidth = size / 5;
      compCtx.strokeStyle = '#000'; compCtx.fillStyle = '#fff';
      const words = cap.text.toUpperCase().split(' ');
      const lines: string[] = []; let cur = '';
      for (const w of words) {
        if (compCtx.measureText(cur + ' ' + w).width > innerWidth * 0.92 && cur) { lines.push(cur); cur = w; }
        else cur = cur ? cur + ' ' + w : w;
      }
      if (cur) lines.push(cur);
      lines.forEach((ln, i) => {
        const y = innerHeight * 0.905 + (i - (lines.length - 1) / 2) * size * 1.15;
        compCtx.strokeText(ln, innerWidth / 2, y);
        compCtx.fillText(ln, innerWidth / 2, y);
      });
      if (cap.label) {
        const ls = Math.round(24 * (innerWidth / 720));
        compCtx.font = `900 ${ls}px "Arial Black", Arial, sans-serif`;
        compCtx.lineWidth = ls / 4;
        compCtx.strokeStyle = '#000'; compCtx.fillStyle = '#ffd76a';
        const ly = innerHeight * 0.905 - (lines.length / 2) * size * 1.15 - ls * 0.9;
        compCtx.strokeText(cap.label, innerWidth / 2, ly);
        compCtx.fillText(cap.label, innerWidth / 2, ly);
      }
    }
    let fade = 0;
    if (t < 0.4) fade = Math.max(fade, 1 - t / 0.4);
    if (t > DURATION - 0.5) fade = Math.max(fade, (t - (DURATION - 0.5)) / 0.5);
    if (fade > 0) { compCtx.fillStyle = `rgba(0,0,0,${fade})`; compCtx.fillRect(0, 0, innerWidth, innerHeight); }
    urls.push(compCanvas.toDataURL('image/jpeg', 0.96));
  }
  return urls;
};

adjustShotsOcclusion();
applyTime(0);
(window as any).__ready = true;
