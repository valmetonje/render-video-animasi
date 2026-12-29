// Episode film 3D "Atap Baru Bocor Saat Hujan" (65 detik, konflik).
// Kakek menolak bayar sisa upah karena atap seng baru bocor deras;
// Tukang naik tangga membuktikan seng utuh — air meluap dari talang
// tersumbat daun + ranting pohon menekan sambungan. Talang dibersihkan,
// ranting dipotong, tes siram air tidak bocor, Kakek minta maaf +
// membayar upah dan kopi. Mode render bersih deterministik: grade
// anti-silau mendung terang lembut, shot dracin dekat (karakter
// 35-70% frame), dialog bersuara per karakter, TANPA MUSIK, watermark
// DUNIA BLOXE tengah, fisika pantul + oklusi kamera 0%, anti-flicker
// tanah (lapisan polygonOffset + pisah fisik >=5cm, repeat
// aspek-koreksi, kamera near 0,3 far 200, JPEG q0,96).
import * as THREE from 'three';
import { buildBackground } from './engine/buildings';
import {
  createVariantCharacter, getVariantEntry, CharacterVariantEntry, VariantRig,
} from './engine/characterVariants';
import { createMoneyStack } from './engine/episodeAssets';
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
const SEG_START = [0, 13, 24, 38, 50];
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

// Mendung hujan siang/sore: terang lembut, subjek pop, tidak silau,
// tidak gelap. Exposure 0,90 ACES; langit abu-biru terang.
const MENDUNG: Partial<CinematicPreset> = {
  name: 'siang-lembut', exposure: 0.9,
  sunColor: '#e8eef2', sunIntensity: 1.15, sunDirection: [8, 16, 9],
  hemiSky: '#c3d2dc', hemiGround: '#66755c', hemiIntensity: 0.66,
  ambientColor: '#dfe8ec', ambientIntensity: 0.2,
  skyTop: '#7d97a8', skyMid: '#a9bfc9', skyHorizon: '#cfd8d2', skyBottom: '#7d8f76',
  fogColor: '#bcc9c9', fogNear: 24, fogFar: 82,
  subjectColor: '#fff1dc', subjectIntensity: 3.7, rimColor: '#dfeaf2', rimIntensity: 0.42,
};
const CERAH: Partial<CinematicPreset> = {
  name: 'pagi-lembut', exposure: 0.9,
  sunColor: '#ffe9c4', sunIntensity: 1.5, sunDirection: [10, 15, 8],
  hemiSky: '#bcd6e8', hemiGround: '#6d7f5c', hemiIntensity: 0.62,
  ambientColor: '#dfe9f0', ambientIntensity: 0.16,
  skyTop: '#6f9fc2', skyMid: '#a8c4d6', skyHorizon: '#dde4da', skyBottom: '#8aa583',
  fogColor: '#c3d5dd', fogNear: 26, fogFar: 88,
  subjectColor: '#fff0d8', subjectIntensity: 3.5, rimColor: '#ffe9c9', rimIntensity: 0.42,
};
const rig = createCinematicRig(renderer, scene, MENDUNG);
let currentPreset = '';
function setPreset(p: Partial<CinematicPreset>, key: string) {
  if (key === currentPreset) return;
  currentPreset = key;
  rig.applyPreset(p);
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (t: number) => THREE.MathUtils.clamp(t, 0, 1);
const smooth = (t: number) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const seg01 = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const easeSeg = (t: number, a: number, b: number) => smooth(seg01(t, a, b));
const ADT = 0.25; // pose animate() snap penuh: fungsi murni dari t
const inWin = (t: number, a: number, b: number) => t >= a && t < b;
// Jendela dialog (start render script; durasi TTS terukur + margin).
const DL = {
  l1: [1.2, 7.3], l2: [7.6, 12.4], l3: [13.4, 18.2], l4: [31.4, 37.3],
  l5: [38.3, 42.0], l6: [42.2, 47.0], l7: [57.4, 63.0],
} as const;
const T_BRANCH_FALL = 48.9; // ranting terpotong jatuh menyentuh tanah ~49,05
const rainIntensity = (t: number) => 1 - easeSeg(t, 51.5, 56.5);

/* ---------------- ekspresi wajah (pola sawah/bakso) ---------------- */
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
// var-055 tukang dewasa (helm proyek), var-085 kakek (peci+sarung),
// tetangga: var-082 ibu, var-087 nenek, var-089 anak kampung.
const kakek = variant('var-085'); kakek.root.name = 'kakek';
const tukang = variant('var-055', { uniform: { hat: 'bandana' } }); tukang.root.name = 'tukang';
const ibu = variant('var-082'); ibu.root.name = 'tetangga-ibu';
const nenek = variant('var-087'); nenek.root.name = 'tetangga-nenek';
const anak = variant('var-089'); anak.root.name = 'tetangga-anak';
const ALL_RIGS = [kakek, tukang, ibu, nenek, anak];

/* ---------------- set: rumah kampung katalog + atap seng ---------------- */
const setGroup = new THREE.Group(); setGroup.name = 'set-rumah-atap-seng';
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

// Tanah anti-flicker: dasar bersegmen y=-0,14, halaman tanah atas
// y=+0,01 (15cm di atas dasar), lempeng batu y=+0,035, genangan
// y=+0,045; polygonOffset berlapis + repeat aspek-koreksi.
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(84, 54, 42, 27),
  makeSurfaceMaterial('grass', '#5f7f52', { repeat: 11, repeatY: 7 }),
);
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.14;
setGroundLayer(ground, 0); ground.receiveShadow = true; ground.name = 'tanah-rumput';
setGroup.add(ground);
const yard = new THREE.Mesh(
  new THREE.BoxGeometry(15, 0.1, 6.4),
  makeSurfaceMaterial('dirt', '#8a7355', { repeat: 4, repeatY: 2 }),
);
yard.position.set(0, -0.04, 2.2); yard.receiveShadow = true; yard.name = 'halaman-tanah';
setGroundLayer(yard, 1); setGroup.add(yard);
for (let i = 0; i < 5; i++) {
  const slab = celBox(0.95, 0.05, 0.7, '#8f979a', -1.58 + (i % 2) * 0.14 - 0.07, 0.01, 0.55 + i * 0.82);
  slab.position.y = 0.01; slab.castShadow = false;
  setGroundLayer(slab, 2); slab.name = 'lempeng-batu'; setGroup.add(slab);
}
const puddles: THREE.Mesh[] = [];
[[-2.6, 2.9, 0.85], [1.9, 3.3, 1.05], [3.6, 1.5, 0.7], [-0.4, 4.4, 0.9], [0.6, 0.9, 0.55]]
  .forEach(([px, pz, pr]) => {
    const p = new THREE.Mesh(
      new THREE.CircleGeometry(pr, 22),
      new THREE.MeshBasicMaterial({ color: '#93aeb8', transparent: true, opacity: 0.3 }),
    );
    p.rotation.x = -Math.PI / 2; p.position.set(px, 0.045, pz);
    p.scale.set(1, 0.62, 1); p.name = 'genangan';
    setGroundLayer(p, 2); setGroup.add(p); puddles.push(p);
  });

// Rumah katalog 100 latar: dinding 4,25 (2,3x karakter), pintu 2,2.
// Posisi: dinding depan z=-1,6, teras z -1,6..0,3, bubungan z=-4,6.
const house = buildBackground('rumah-kampung-kayu-pagi');
house.group.position.set(0.4, 0, -4.6);
house.group.name = 'rumah-kampung-katalog';
setGroup.add(house.group);
house.doors.forEach((d) => d.setOpen(0.85));
house.windows.forEach((w) => w.setOpen(0.25));
softenBackground(house.group, 0.1);
// Sembunyikan atap teras katalog (menutupi talang utama + tangga):
// mesh tipis lebar di y~4,05 z~-0,65 dan tiang terasnya. Talang seng
// utama jadi terbaca; teras tetap ada lantainya.
house.group.updateMatrixWorld(true);
const _v = new THREE.Vector3();
house.group.traverse((o) => {
  if (!(o instanceof THREE.Mesh)) return;
  o.getWorldPosition(_v);
  const bb = new THREE.Box3().setFromObject(o);
  const sx = bb.max.x - bb.min.x; const sy = bb.max.y - bb.min.y; const sz = bb.max.z - bb.min.z;
  if (sx > 6 && sy < 0.6 && _v.y > 3.7 && _v.y < 4.45 && _v.z > -1.9 && _v.z < 0.6) o.visible = false;
  if (sx < 0.4 && sz < 0.4 && sy > 2.6 && _v.z > -1.2 && _v.z < 0.4 && Math.abs(_v.x) > 3) o.visible = false;
  // Properti katalog di halaman depan (pagar putih, jemuran, kerucut
  // hijau) mengganggu panggung + garis kamera: sembunyikan.
  if (_v.z > 0.45 && _v.y < 2.4) o.visible = false;
  if (o.geometry.type === 'ConeGeometry') o.visible = false;
  // Pagar putih + rumpun rumput kerucut katalog di teras/halaman.
  if (_v.z > -0.15 && _v.y < 1.35 && sx < 0.34 && sz < 0.34) o.visible = false;
  if (_v.z > -1.7 && _v.y < 0.6 && sx < 0.72 && sz < 0.72 && sy < 0.78) o.visible = false;
  const matColor = (o.material as THREE.MeshToonMaterial).color;
  if (matColor && matColor.r > 0.88 && matColor.g > 0.88 && matColor.b > 0.85
    && _v.z > -1.25 && _v.y < 1.45 && sx < 2.6) o.visible = false;
});

// Atap seng baru di atas atap pelana katalog: dua bidang seng bergelombang
// (strip korugasi), kilap basah lembut bukan silau.
const zincGroup = new THREE.Group(); zincGroup.name = 'atap-seng-baru'; setGroup.add(zincGroup);
const SLOPE_ANG = Math.atan2(2.3, 3.55); // bubungan y6,92 z-4,6 -> lisplang y4,62 z-1,05
function zincSlope(front: boolean) {
  const g = new THREE.Group();
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(10.3, 0.07, 4.45),
    new THREE.MeshStandardMaterial({ color: '#93a7b4', roughness: 0.42, metalness: 0.35 }),
  );
  panel.castShadow = true; panel.receiveShadow = true; g.add(panel);
  for (let x = -4.95; x <= 4.95; x += 0.45) {
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.045, 4.45),
      new THREE.MeshStandardMaterial({ color: '#aebfca', roughness: 0.38, metalness: 0.35 }),
    );
    rib.position.set(x, 0.055, 0); rib.receiveShadow = true; g.add(rib);
  }
  // garis sambungan lembaran seng melintang (sambungan yang ditekan ranting)
  for (const zz of [-1.45, 0, 1.45]) {
    const seam = new THREE.Mesh(
      new THREE.BoxGeometry(10.3, 0.03, 0.09),
      new THREE.MeshStandardMaterial({ color: '#7e939f', roughness: 0.45, metalness: 0.3 }),
    );
    seam.position.set(0, 0.05, zz); g.add(seam);
  }
  g.position.set(0.4, 5.8, front ? -2.82 : -6.38);
  g.rotation.x = front ? SLOPE_ANG : -SLOPE_ANG;
  g.name = front ? 'seng-depan' : 'seng-belakang';
  zincGroup.add(g);
  return g;
}
zincSlope(true); zincSlope(false);
const ridge = celBox(10.4, 0.16, 0.42, '#7e939f', 0.4, 6.98, -4.6);
ridge.name = 'bubungan-seng'; zincGroup.add(ridge);
// Kilap basah lembut: bidang transparan tipis di atas seng depan.
const wetSheen = new THREE.Mesh(
  new THREE.PlaneGeometry(10.2, 4.3),
  new THREE.MeshBasicMaterial({ color: '#dcebf2', transparent: true, opacity: 0.13, depthWrite: false }),
);
wetSheen.position.set(0.4, 5.86, -2.8); wetSheen.rotation.x = -Math.PI / 2 + SLOPE_ANG;
wetSheen.name = 'kilap-basah-seng'; wetSheen.userData.occluder = false;
zincGroup.add(wetSheen);

// Talang air sepanjang lisplang depan + air di dalamnya + daun penyumbat.
const gutterGroup = new THREE.Group(); gutterGroup.name = 'talang-air'; setGroup.add(gutterGroup);
const GUTTER_Y = 4.48; const GUTTER_Z = -0.88;
const gutterBody = celBox(10.3, 0.15, 0.36, '#8fa5b1', 0.4, GUTTER_Y, GUTTER_Z);
gutterGroup.add(gutterBody);
gutterGroup.add(celBox(10.3, 0.24, 0.06, '#a7bcc7', 0.4, GUTTER_Y + 0.06, GUTTER_Z + 0.18));
gutterGroup.add(celBox(10.3, 0.24, 0.06, '#7e939f', 0.4, GUTTER_Y + 0.06, GUTTER_Z - 0.18));
const gutterWater = new THREE.Mesh(
  new THREE.BoxGeometry(10.15, 0.035, 0.27),
  new THREE.MeshBasicMaterial({ color: '#7fb2c9', transparent: true, opacity: 0.85 }),
);
gutterWater.position.set(0.4, GUTTER_Y + 0.1, GUTTER_Z); gutterWater.name = 'air-talang';
gutterGroup.add(gutterWater);
// Pipa turun di ujung timur + tong penampung.
const downspout = celCyl(0.075, 0.075, 4.1, '#8fa5b1', 4.62, 2.35, GUTTER_Z);
downspout.name = 'pipa-turun'; gutterGroup.add(downspout);
const barrel = celCyl(0.42, 0.36, 0.95, '#5d7a8c', 4.62, 0.48, -0.55);
barrel.name = 'tong-air'; setGroup.add(barrel);
const barrelWater = new THREE.Mesh(
  new THREE.CircleGeometry(0.38, 20),
  new THREE.MeshBasicMaterial({ color: '#8fc0d4', transparent: true, opacity: 0.9 }),
);
barrelWater.rotation.x = -Math.PI / 2; barrelWater.position.set(4.62, 0.97, -0.55);
setGroup.add(barrelWater);
// Gumpalan daun penyumbat talang (paling padat di x~1,75 titik tangga).
const leafClumps: THREE.Mesh[] = [];
const leafColors = ['#5d7038', '#75803c', '#4c6236', '#7d7a3a'];
for (let i = 0; i < 26; i++) {
  const lx = -4.2 + i * 0.36 + Math.sin(i * 7.3) * 0.09;
  const dense = Math.exp(-((lx - 1.75) ** 2) / 1.1);
  const r = 0.085 + dense * 0.075 + ((i * 37) % 10) / 10 * 0.035;
  const clump = celBall(r, leafColors[i % 4], lx, GUTTER_Y + 0.14 + dense * 0.07, GUTTER_Z + Math.sin(i * 3.1) * 0.06);
  clump.scale.y = 0.5; clump.name = 'daun-penyumbat-talang';
  gutterGroup.add(clump); leafClumps.push(clump);
}

/* ---------------- pohon besar + ranting menekan sambungan ---------------- */
const treeGroup = new THREE.Group(); treeGroup.name = 'pohon-besar'; setGroup.add(treeGroup);
const trunk = celCyl(0.3, 0.46, 5.6, '#5d4630', 5.15, 2.8, -1.7, 10);
treeGroup.add(trunk);
[[5.15, 6.6, -1.7, 1.9], [4.1, 5.9, -1.3, 1.35], [6.2, 6.0, -2.1, 1.4], [5.3, 7.5, -2.3, 1.45]]
  .forEach(([x, y, z, r], i) => {
    const blob = celBall(r, ['#4a7a44', '#5d8f52', '#3f6d3e', '#557f4a'][i], x, y, z);
    blob.scale.y = 0.85; treeGroup.add(blob);
  });
// Ranting panjang dari pohon ke sambungan seng/talang di x~1,75:
// pangkal tetap (stub) + ujung yang dipotong lalu jatuh.
function branchMesh(len: number, r: number) {
  const g = new THREE.Group();
  const cyl = celCyl(r * 0.65, r, len, '#6b4c33', 0, len / 2, 0, 8);
  g.add(cyl);
  for (let i = 0; i < 5; i++) {
    const leaf = celBall(0.16 - i * 0.012, leafColors[i % 4],
      Math.sin(i * 2.4) * 0.3, len * (0.55 + i * 0.1), Math.cos(i * 2.1) * 0.3);
    leaf.scale.y = 0.7; g.add(leaf);
  }
  return g;
}
const BRANCH_CUT = new THREE.Vector3(2.38, 4.82, -1.16);
const branchStub = branchMesh(2.75, 0.11);
branchStub.position.set(4.95, 5.5, -1.62);
branchStub.quaternion.setFromUnitVectors(
  new THREE.Vector3(0, 1, 0),
  BRANCH_CUT.clone().sub(branchStub.position).normalize(),
);
branchStub.name = 'ranting-pangkal'; treeGroup.add(branchStub);
const branchTip = branchMesh(0.78, 0.075);
branchTip.name = 'ranting-ujung-dipotong'; treeGroup.add(branchTip);
// Ujung ranting dari titik potong menjulur ke barat-bawah menekan
// talang/sambungan seng di (1,72,4,6,-0,92), terjangkau gergaji Tukang.
const BRANCH_A = BRANCH_CUT.clone();
const BRANCH_B = new THREE.Vector3(1.72, 4.6, -0.92);
function orientBranchTip(a: THREE.Vector3, b: THREE.Vector3) {
  branchTip.position.copy(a);
  const dir = b.clone().sub(a).normalize();
  branchTip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
}
orientBranchTip(BRANCH_A, BRANCH_B);

/* ---------------- tangga, ember, kasur basah, meja kopi ---------------- */
const ladder = new THREE.Group(); ladder.name = 'tangga-bambu'; setGroup.add(ladder);
{
  const railL = celCyl(0.045, 0.05, 5.3, '#a8895c', -0.27, 2.65, 0, 8);
  const railR = celCyl(0.045, 0.05, 5.3, '#a8895c', 0.27, 2.65, 0, 8);
  ladder.add(railL, railR);
  for (let i = 0; i < 13; i++) {
    const rung = celCyl(0.032, 0.032, 0.54, '#b5986c', 0, 0.42 + i * 0.39, 0, 8);
    rung.rotation.z = Math.PI / 2; ladder.add(rung);
  }
}
const LADDER_LEAN = 0.42; // rad dari vertikal, ujung menyentuh talang
function placeLadder(baseX: number, baseZ: number) {
  ladder.position.set(baseX, 0, baseZ);
  ladder.rotation.set(-LADDER_LEAN, 0, 0);
}
placeLadder(3.35, 1.05);

function makeBucket(color: string) {
  const g = new THREE.Group();
  const body = celCyl(0.27, 0.21, 0.52, color, 0, 0.26, 0, 16);
  g.add(body);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.27, 0.028, 8, 22), makeCelMaterial('#5d6a72'),
  );
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.52; rim.castShadow = true; g.add(rim);
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(0.245, 20),
    new THREE.MeshBasicMaterial({ color: '#8fc0d4', transparent: true, opacity: 0.92 }),
  );
  water.rotation.x = -Math.PI / 2; water.position.y = 0.47; g.add(water);
  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.26, 0.02, 6, 20, Math.PI), makeCelMaterial('#5d6a72'),
  );
  handle.position.y = 0.52; g.add(handle);
  g.name = 'ember';
  g.scale.setScalar(0.85);
  return g;
}
const bucketCarried = makeBucket('#3e7d9c'); bucketCarried.name = 'ember-dibawa-kakek';
setGroup.add(bucketCarried);
const bucketLeak = makeBucket('#c75b4e'); bucketLeak.name = 'ember-bocor-teras';
bucketLeak.position.set(1.5, 0.36, -0.72); setGroup.add(bucketLeak);
const bucketPour = makeBucket('#5d8a6b'); bucketPour.name = 'ember-tes-siram';
setGroup.add(bucketPour);

// Kasur basah disandarkan di dinding teras + bercak basah gelap.
const mattress = new THREE.Group(); mattress.name = 'kasur-basah'; setGroup.add(mattress);
{
  const body = celBox(1.15, 1.9, 0.24, '#cbb9a4', 0, 0.95, 0);
  mattress.add(body);
  for (let i = 0; i < 4; i++) {
    mattress.add(celBox(1.17, 0.1, 0.26, i % 2 ? '#a85f4e' : '#c08552', 0, 0.3 + i * 0.44, 0));
  }
  const wet = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 18),
    new THREE.MeshBasicMaterial({ color: '#4a6572', transparent: true, opacity: 0.45 }),
  );
  wet.position.set(0.08, 1.28, 0.135); wet.scale.set(1, 1.35, 1); mattress.add(wet);
  const pillow = celBox(0.62, 0.34, 0.16, '#e8e2d2', -0.1, 1.98, 0.05);
  mattress.add(pillow);
}
mattress.position.set(-3.05, 0.3, -1.18);
mattress.rotation.x = -0.16;

// Meja kecil teras: nampan kopi + uang upah (muncul di tangan Kakek akhir).
const coffeeTable = new THREE.Group(); coffeeTable.name = 'meja-kopi-teras'; setGroup.add(coffeeTable);
coffeeTable.add(celBox(0.95, 0.07, 0.62, '#8a6243', 0, 0.62, 0));
[[-0.4, -0.24], [0.4, -0.24], [-0.4, 0.24], [0.4, 0.24]].forEach(([x, z]) => {
  coffeeTable.add(celBox(0.07, 0.62, 0.07, '#6b4a2f', x, 0.31, z));
});
coffeeTable.position.set(-2.45, 0.36, -0.35);
function makeCoffeeCup() {
  const g = new THREE.Group();
  g.add(celCyl(0.085, 0.065, 0.11, '#f2ead8', 0, 0.055, 0, 14));
  const coffee = new THREE.Mesh(
    new THREE.CircleGeometry(0.075, 16),
    new THREE.MeshBasicMaterial({ color: '#4a2e1c' }),
  );
  coffee.rotation.x = -Math.PI / 2; coffee.position.y = 0.112; g.add(coffee);
  const ear = new THREE.Mesh(
    new THREE.TorusGeometry(0.045, 0.013, 6, 14, Math.PI), makeCelMaterial('#f2ead8'),
  );
  ear.position.set(0.09, 0.06, 0); ear.rotation.z = -Math.PI / 2; g.add(ear);
  g.name = 'cangkir-kopi';
  return g;
}
const tray = new THREE.Group(); tray.name = 'nampan-kopi-upah'; setGroup.add(tray);
tray.add(celBox(0.62, 0.035, 0.42, '#7a5a3b', 0, 0.02, 0));
const cupA = makeCoffeeCup(); cupA.position.set(-0.16, 0.04, 0.05); tray.add(cupA);
const cupB = makeCoffeeCup(); cupB.position.set(0.02, 0.04, -0.1); tray.add(cupB);
const moneyTray = createMoneyStack(); moneyTray.scale.setScalar(0.85);
moneyTray.position.set(0.18, 0.05, 0.1); moneyTray.rotation.y = 0.4; tray.add(moneyTray);
// Uap kopi: kepulan kecil transparan di atas cangkir.
const steamPuffs: THREE.Mesh[] = [];
for (let i = 0; i < 6; i++) {
  const puff = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 8, 8),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4, depthWrite: false }),
  );
  puff.userData.occluder = false; tray.add(puff); steamPuffs.push(puff);
}
// Uang di tangan Tukang sesudah dibayar.
const moneyHand = createMoneyStack(); moneyHand.scale.setScalar(0.9);
moneyHand.rotation.set(0.4, 0, 0.15); moneyHand.visible = false;
tukang.leftHandAnchor.add(moneyHand);
// Gergaji kecil Tukang untuk memotong ranting.
const saw = new THREE.Group(); saw.name = 'gergaji-tukang';
{
  const blade = celBox(0.05, 0.16, 0.62, '#c8d2d8', 0, 0, 0.34);
  saw.add(blade);
  saw.add(celBox(0.07, 0.2, 0.16, '#8a4a2f', 0, -0.02, -0.02));
}
saw.visible = false; tukang.rightHandAnchor.add(saw);

// Pagar + semak + rumah tetangga jauh + bukit + awan mendung.
for (const fx of [-6.4, -5.2, -4.0, 6.6, 7.8]) {
  setGroup.add(celBox(0.1, 0.85, 0.1, '#8a7355', fx, 0.42, 3.9));
}
setGroup.add(celBox(3.4, 0.08, 0.07, '#a8895c', -5.2, 0.68, 3.9));
setGroup.add(celBox(2.2, 0.08, 0.07, '#a8895c', 7.2, 0.68, 3.9));
[[-5.6, -0.6, 0.75], [-4.7, 1.8, 0.6], [6.4, 0.9, 0.8], [5.9, 3.1, 0.62], [-6.2, 3.2, 0.7]]
  .forEach(([x, z, r], i) => {
    const bush = celBall(r, ['#4a7a44', '#5d8f52', '#3f6d3e'][i % 3], x, r * 0.62, z);
    bush.scale.y = 0.72; bush.name = 'semak'; setGroup.add(bush);
  });
for (const [hx, hz, ry] of [[-11.5, -6.5, 0.3], [12, -7.5, -0.25]] as const) {
  const nb = buildBackground(hx < 0 ? 'rumah-limasan-siang' : 'rumah-joglo-pagi');
  nb.group.position.set(hx, 0, hz); nb.group.rotation.y = ry;
  nb.group.name = 'rumah-tetangga-jauh';
  softenBackground(nb.group, 0.16);
  setGroup.add(nb.group);
}
for (const [hx, hs] of [[-15, 10], [0, 13], [14, 11]] as const) {
  const hill = celBall(hs, '#7d9a8a', hx, -hs * 0.66, -24);
  hill.scale.y = 0.52; hill.name = 'bukit-jauh'; hill.castShadow = false;
  setGroup.add(hill);
}
const clouds: THREE.Group[] = [];
for (const [cx, cy, cz] of [[-9, 10.5, -18], [2, 12, -20], [11, 10, -17]] as const) {
  const cloud = new THREE.Group(); cloud.name = 'awan-mendung';
  const cm = new THREE.MeshBasicMaterial({ color: '#c7d2d6', transparent: true, opacity: 0.9 });
  [[0, 0, 0, 1.9], [-1.7, -0.2, 0, 1.3], [1.7, -0.15, 0, 1.4]].forEach((p) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(p[3], 12, 8), cm);
    s.position.set(p[0], p[1], p[2]); s.scale.y = 0.42; cloud.add(s);
  });
  cloud.position.set(cx, cy, cz); setGroup.add(cloud); clouds.push(cloud);
}
ALL_RIGS.forEach((r) => boostSubject(r.root, 0.08));
// Latar rendah/jauh bukan penghalang oklusi.
setGroup.traverse((o) => {
  if (['tanah-rumput', 'halaman-tanah', 'lempeng-batu', 'genangan', 'bukit-jauh',
    'awan-mendung', 'rumah-tetangga-jauh', 'semak'].includes(o.name)) {
    o.traverse((c) => { c.userData.occluder = false; });
  }
});

/* ---------------- hujan: garis jatuh + cipratan + luapan ---------------- */
const RAIN_N = 650;
const rainGeo = new THREE.BufferGeometry();
const rainPos = new Float32Array(RAIN_N * 6);
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainMat = new THREE.LineBasicMaterial({ color: '#cfe4ee', transparent: true, opacity: 0.5 });
const rain = new THREE.LineSegments(rainGeo, rainMat);
rain.name = 'hujan'; rain.userData.occluder = false; rain.frustumCulled = false;
setGroup.add(rain);
const rainSeeds = Array.from({ length: RAIN_N }, (_, i) => ({
  x: -7 + ((i * 37.7) % 14), z: -2.2 + ((i * 53.3) % 8.5),
  y: (i * 29.7) % 8, sp: 6.4 + ((i * 13) % 10) / 10 * 1.6,
}));
function updateRain(t: number) {
  const k = rainIntensity(t);
  rain.visible = k > 0.02;
  rainMat.opacity = 0.5 * k;
  if (!rain.visible) return;
  for (let i = 0; i < RAIN_N; i++) {
    const s = rainSeeds[i];
    const y = 8 - ((s.y + t * s.sp) % 8);
    const x = s.x + (8 - y) * 0.06; // miring halus tertiup angin
    rainPos[i * 6] = x; rainPos[i * 6 + 1] = y; rainPos[i * 6 + 2] = s.z;
    rainPos[i * 6 + 3] = x - 0.035; rainPos[i * 6 + 4] = y - 0.34; rainPos[i * 6 + 5] = s.z;
  }
  rainGeo.attributes.position.needsUpdate = true;
}
// Cipratan di tanah/genangan: cincin kecil membesar-memudar deterministik.
const splashes: THREE.Mesh[] = [];
for (let i = 0; i < 46; i++) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.05, 0.085, 14),
    new THREE.MeshBasicMaterial({ color: '#dceef5', transparent: true, opacity: 0.6, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(-5.5 + ((i * 41.3) % 11), 0.06, -0.4 + ((i * 67.7) % 5.4));
  ring.name = 'cipratan-hujan'; ring.userData.occluder = false;
  setGroup.add(ring); splashes.push(ring);
}
function updateSplashes(t: number) {
  const k = rainIntensity(t);
  splashes.forEach((ring, i) => {
    const ph = (t * 1.7 + i * 0.37) % 1;
    ring.scale.setScalar(0.5 + ph * 1.7);
    (ring.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - ph) * k;
    ring.visible = k > 0.03;
  });
}
// Aliran luapan talang -> ember bocor di teras (berhenti sesudah dibersihkan).
function makeStream(r: number, color = '#9fd0e4') {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r * 1.25, 1, 10),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.52, depthWrite: false }),
  );
  m.name = 'aliran-air'; m.userData.occluder = false;
  setGroup.add(m);
  return m;
}
const overflowStream = makeStream(0.032);
const ceilingDrip = makeStream(0.022);
const pourStream = makeStream(0.036);
const downspoutStream = makeStream(0.04);
function placeStream(m: THREE.Mesh, x: number, yTop: number, yBot: number, z: number, k: number) {
  const len = Math.max(0.01, yTop - yBot);
  m.scale.set(k, len, k);
  m.position.set(x, (yTop + yBot) / 2, z);
  m.visible = k > 0.03;
  (m.material as THREE.MeshBasicMaterial).opacity = 0.52 * Math.min(1, k);
}
// Daun jatuh saat talang dibersihkan + ranting jatuh memantul.
const fallingLeaves: THREE.Mesh[] = [];
for (let i = 0; i < 22; i++) {
  const leaf = celBall(0.09, leafColors[i % 4]);
  leaf.scale.set(1.3, 0.35, 0.9); leaf.name = 'daun-jatuh';
  leaf.userData.occluder = false; setGroup.add(leaf); fallingLeaves.push(leaf);
}

/* ---------------- fisika pantul deterministik (pola sawah) ---------------- */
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
  // Dinding depan rumah (celah pintu di x=-1,58 untuk Kakek keluar).
  ...[-3.9, -3.05, -2.2, -0.75, 0.1, 0.95, 1.8, 2.65, 3.5, 4.35]
    .map((x): StaticSpec => ['dinding-rumah', x, -1.6, 0.45]),
  ['pohon-besar', 5.15, -1.7, 0.58],
  ['tong-air', 4.62, -0.55, 0.46],
  ['kasur-basah', -3.05, -1.05, 0.52],
  ['meja-kopi-teras', -2.45, -0.35, 0.48],
  ['ember-bocor-teras', 1.5, -0.72, 0.32],
  ['ember-dibawa-kakek', -1.78, 1.42, 0.3],
  ['pagar', -5.2, 3.9, 0.3], ['pagar', 7.2, 3.9, 0.3],
];
const world = new PhysicsWorld({ bounceThreshold: 0.18 });
addStatics(world, STATICS);
const charBody = (id: string, x: number, z: number, mass = 65, r = 0.36) =>
  world.addBody({ id, x, z, radius: r, mass, restitution: 0.45, friction: 0.06, damping: 0.35 });
const bodies: Record<string, PhysicsBody> = {
  kakek: charBody('kakek', -1.58, -1.0, 60),
  tukang: charBody('tukang', 0.95, 1.55, 72),
  'tetangga-ibu': charBody('tetangga-ibu', -5.4, 2.9, 60),
  'tetangga-nenek': charBody('tetangga-nenek', -5.8, 0.5, 50),
  'tetangga-anak': charBody('tetangga-anak', 5.9, 3.0, 38, 0.32),
};
const ROUTES: Record<string, { init: [number, number]; route: Route; max?: number }> = {
  kakek: {
    init: [-1.58, -1.0],
    route: [
      [0.15, 2.0, -1.12, 1.02],
      [18.4, 20.0, -0.5, 1.7],
      [24.4, 26.0, -0.45, 2.35],
      [38.0, 38.6, -0.3, 2.15],
      [54.6, 56.0, -1.85, 0.35],
      [56.4, 57.2, -0.4, 1.9],
    ],
  },
  tukang: {
    init: [0.95, 1.55],
    route: [
      [18.2, 20.1, 3.3, 1.35],
      [20.7, 23.4, 1.78, 1.62],
      [55.2, 56.6, 0.78, 2.0],
    ],
  },
  'tetangga-ibu': {
    init: [-5.4, 2.9],
    route: [
      [12.6, 15.8, -2.85, 2.0],
      [15.8, 17.0, -2.42, 0.98],
      [55.0, 56.8, -1.38, 2.22],
    ],
  },
  'tetangga-nenek': {
    init: [-5.8, 0.5],
    route: [
      [13.2, 16.4, -3.05, 0.72],
      [55.4, 57.0, -3.05, 0.72],
    ],
  },
  'tetangga-anak': {
    init: [5.9, 3.0], max: 3.2,
    route: [
      [13.6, 16.8, 4.35, 2.55],
      [46.6, 48.0, 3.5, 1.95],
      [55.2, 56.8, 2.18, 2.52],
    ],
  },
};
const avoid = avoidOf(STATICS.filter((s) => s[3] < 0.6));
const sim = simulate('halaman-rumah', world, 0, DURATION, (t) => {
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
(window as any).__setSync = (caps: CaptionChunk[], tracks: MouthTrack[]) => {
  captions = caps;
  mouthTracks = Array.isArray(tracks) ? tracks.filter((x) => x && Array.isArray(x.env)) : [];
};
const SPEAKER_RIGS: Record<string, VariantRig> = { kakek, tukang };

const collision = { frames: 0, violations: 0, minClearance: 99, worst: '' };
const collisionByLabel: Record<string, { violations: number; minClearance: number }> = {};
interface SweepCircle { label: string; x: number; z: number; r: number; statik?: boolean }
function sweepFrame(t: number): void {
  const circles: SweepCircle[] = [];
  const add = (label: string, x: number, z: number, r: number, statik = false) =>
    circles.push({ label, x, z, r, statik });
  const addRig = (r: VariantRig, rad = 0.36) =>
    add(r.root.name, r.root.position.x, r.root.position.z, rad);
  ALL_RIGS.forEach((r) => addRig(r, r === anak ? 0.32 : 0.36));
  STATICS.forEach(([label, x, z, r]) => add(label, x, z, r, true));
  add('tangga-bambu', ladder.position.x, ladder.position.z, 0.3, true);
  const exclusions = new Set<string>([
    // Tukang memegang/menaiki tangga: kontak wajar, bukan tembus.
    'tangga-bambu|tukang',
    // Ember yang dibawa Kakek menempel di tangannya sebelum diletakkan.
    ...(t < 4.4 ? ['ember-dibawa-kakek|kakek'] : []),
  ]);
  // Tukang di atas tangga (y>0,4) berada di atas footprint tanah:
  // lingkaran tanahnya tidak lagi melawan dinding/ember di bawahnya.
  const tukangElevated = tukang.root.position.y > 0.4;
  for (let i = 0; i < circles.length; i++) {
    for (let j = i + 1; j < circles.length; j++) {
      const a = circles[i]; const b = circles[j];
      if (a.statik && b.statik) continue;
      if (a.label === b.label) continue;
      const pairLabel = [a.label, b.label].sort().join('|');
      if (exclusions.has(pairLabel)) continue;
      if (tukangElevated && (a.label === 'tukang' || b.label === 'tukang')
        && (a.statik || b.statik)) continue;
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
// Segmen 0 (0-13): hook ember + tuduhan + Tukang menenangkan.
beat(0, 0, 1.6, 'push-in Kakek keluar bawa ember penuh', 'push-in',
  'Kakek keluar pintu mengangkat ember penuh air, hujan deras, atap seng latar',
  { target: wp(kakek.root), lookOffset: [0, 1.0, 0],
    frameFraction: 0.44, frameFractionEnd: 0.58,
    azimuthDeg: 18, arcDeg: -12, elevationDeg: 7 }, wp(kakek.headGroup),
  { face: faceOf(kakek), action: wp(bucketCarried), body: bodyOf(kakek),
    exclude: () => [kakek.root, bucketCarried] });
beat(0, 1.6, 4.4, 'close-up Kakek menunjuk atap bocor', 'medium-close',
  'Kakek berteriak menunjuk atap seng baru, ember di tangan satunya',
  { target: wp(kakek.root), lookOffset: [0, 1.12, 0],
    frameFraction: 0.62, frameFractionEnd: 0.68,
    azimuthDeg: 26, arcDeg: -10, elevationDeg: 5 }, wp(kakek.headGroup),
  { face: faceOf(kakek), action: handOf(kakek), body: bodyOf(kakek),
    exclude: () => [kakek.root, bucketCarried] });
beat(0, 4.4, 7.5, 'dua orang Kakek menolak bayar', 'medium',
  'Kakek vs Tukang berhadapan di halaman hujan, ember penuh di tanah',
  { target: midOf(wp(kakek.root), wp(tukang.root)), lookOffset: [0, 1.0, 0],
    subjectSize: 2.3, frameFraction: 0.5, frameFractionEnd: 0.54,
    azimuthDeg: -6, arcDeg: 10, elevationDeg: 6 },
  midOf(wp(kakek.headGroup), wp(tukang.headGroup)),
  { face: faceOf(kakek), action: faceOf(tukang), face2: faceOf(tukang),
    action2: wp(bucketCarried),
    exclude: () => [kakek.root, tukang.root, bucketCarried] });
beat(0, 7.5, 10.3, 'medium-close Tukang menenangkan', 'medium-close',
  'Tukang mengangkat dua tangan, sengnya baru semua',
  { target: wp(tukang.root), lookOffset: [0, 1.12, 0],
    frameFraction: 0.6, frameFractionEnd: 0.66,
    azimuthDeg: -54, arcDeg: 12, elevationDeg: 3 }, wp(tukang.headGroup),
  { face: faceOf(tukang), action: handOf(tukang), body: bodyOf(tukang),
    exclude: () => [tukang.root] });
beat(0, 10.3, 13, 'Tukang minta izin naik periksa', 'medium',
  'Tukang menunjuk tangga/atap, Kakek mendengarkan marah',
  { target: wp(tukang.root), lookOffset: [0, 1.05, 0],
    frameFraction: 0.5, frameFractionEnd: 0.56,
    azimuthDeg: -44, arcDeg: 14, elevationDeg: 6 }, wp(tukang.headGroup),
  { face: faceOf(tukang), action: handOf(tukang), face2: faceOf(kakek),
    exclude: () => [tukang.root, kakek.root] });
// Segmen 1 (13-24): kasur basah, tetangga berkumpul, tangga digeser.
beat(1, 0, 2.7, 'Kakek kasur basah di teras', 'medium',
  'Kakek menunjuk kasur basah + ember bocor, tetangga mulai datang',
  { target: wp(kakek.root), lookOffset: [0, 1.05, 0],
    frameFraction: 0.52, frameFractionEnd: 0.58,
    azimuthDeg: 30, arcDeg: -14, elevationDeg: 6 }, wp(kakek.headGroup),
  { face: faceOf(kakek), action: wp(mattress), face2: faceOf(ibu),
    exclude: () => [kakek.root, mattress, ibu.root] });
beat(1, 2.7, 5.4, 'tetangga berkumpul menilai', 'medium',
  'Ibu/nenek/anak tetangga berkumpul menunjuk atap, Kakek di tengah',
  { target: midOf(wp(kakek.root), wp(ibu.root)), lookOffset: [0, 1.0, 0], subjectSize: 2.7,
    frameFraction: 0.42, frameFractionEnd: 0.47,
    azimuthDeg: 14, arcDeg: -16, elevationDeg: 7 }, wp(kakek.headGroup),
  { face: faceOf(kakek), action: faceOf(ibu), face2: faceOf(nenek),
    action2: faceOf(anak),
    exclude: () => [kakek.root, ibu.root, nenek.root, anak.root] });
beat(1, 5.4, 8.2, 'Tukang mengambil tangga', 'tracking-dekat',
  'Tukang berjalan ke tangga di sisi rumah, tetangga mengawasi',
  { target: wp(tukang.root), lookOffset: [0, 1.0, 0],
    frameFraction: 0.5, frameFractionEnd: 0.56,
    azimuthDeg: 36, arcDeg: -18, elevationDeg: 6 }, wp(tukang.headGroup),
  { face: faceOf(tukang), action: wp(ladder), body: bodyOf(tukang),
    exclude: () => [tukang.root, ladder] });
beat(1, 8.2, 11, 'tangga digeser ke talang', 'medium',
  'Tukang menggeser tangga ke bawah talang tersumbat, Kakek tangan bersilang',
  { target: wp(tukang.root), lookOffset: [0, 1.15, 0], subjectSize: 2.2,
    frameFraction: 0.5, frameFractionEnd: 0.56,
    azimuthDeg: -64, arcDeg: 16, elevationDeg: 12 }, wp(tukang.headGroup),
  { face: faceOf(tukang), action: wp(ladder), face2: faceOf(kakek),
    exclude: () => [tukang.root, ladder, kakek.root] });
// Segmen 2 (24-38): naik tangga, periksa, twist talang.
beat(2, 0, 2.9, 'Tukang naik tangga', 'tracking-dekat',
  'Tukang memanjat tangga bambu ke talang, Kakek+tetangga menonton bawah',
  { target: wp(tukang.root), lookOffset: [0, 1.05, 0],
    frameFraction: 0.5, frameFractionEnd: 0.56,
    azimuthDeg: -42, arcDeg: 18, elevationDeg: 10 }, wp(tukang.headGroup),
  { face: faceOf(tukang), action: handOf(tukang), body: bodyOf(tukang),
    exclude: () => [tukang.root, ladder] });
beat(2, 2.9, 5.4, 'close-up talang penuh daun', 'closeup-tangan',
  'Tangan Tukang menyentuh daun penyumbat + ranting menekan sambungan',
  { target: fixedPoint(1.7, 4.32, -0.85), lookOffset: [0, 0.05, 0],
    subjectSize: 1.35, frameFraction: 0.54, frameFractionEnd: 0.6,
    azimuthDeg: -68, arcDeg: 14, elevationDeg: 5 }, fixedPoint(1.7, 4.32, -0.85),
  { face: faceOf(tukang), action: fixedPoint(1.78, 4.58, -0.9),
    action2: fixedPoint(2.2, 4.72, -1.05),
    exclude: () => [tukang.root, gutterGroup, branchTip, branchStub] });
beat(2, 5.4, 7.5, 'seng utuh air meluap talang', 'medium',
  'Bidang seng utuh tanpa lubang, air meluap dari talang ke ember teras',
  { target: fixedPoint(1.55, 3.6, -0.85), lookOffset: [0, 0.55, 0],
    subjectSize: 2.6, frameFraction: 0.46, frameFractionEnd: 0.52,
    azimuthDeg: -28, arcDeg: 12, elevationDeg: 14 }, fixedPoint(1.6, 4.3, -0.9),
  { face: faceOf(tukang), action: fixedPoint(1.5, 4.45, -0.85),
    face2: faceOf(kakek), action2: wp(bucketLeak),
    exclude: () => [tukang.root, kakek.root, gutterGroup, bucketLeak, zincGroup] });
beat(2, 7.5, 10.7, 'Tukang menjelaskan dari tangga', 'medium-close',
  'Tukang berbalik di tangga: seng utuh, talang penuh daun dan ranting',
  { target: wp(tukang.root), lookOffset: [0, 1.12, 0],
    frameFraction: 0.58, frameFractionEnd: 0.64,
    azimuthDeg: -34, arcDeg: 14, elevationDeg: 4 }, wp(tukang.headGroup),
  { face: faceOf(tukang), action: handOf(tukang), body: bodyOf(tukang),
    exclude: () => [tukang.root, ladder] });
beat(2, 10.7, 14, 'reaksi Kakek dan tetangga kaget', 'medium',
  'Kakek+tetangga menatap talang, sadar bukan sengnya yang bocor',
  { target: wp(kakek.root), lookOffset: [0, 1.05, 0], subjectSize: 2.4,
    frameFraction: 0.44, frameFractionEnd: 0.5,
    azimuthDeg: 24, arcDeg: -14, elevationDeg: 10 }, wp(kakek.headGroup),
  { face: faceOf(kakek), action: fixedPoint(1.7, 4.55, -0.9),
    face2: faceOf(ibu), action2: faceOf(anak),
    exclude: () => [kakek.root, ibu.root, anak.root, gutterGroup, tukang.root, ladder] });
// Segmen 3 (38-50): sadar, bersihkan talang, potong ranting.
beat(3, 0, 4.1, 'close-up Kakek sadar meluap dari talang', 'medium-close',
  'Kakek menatap ke atas: jadi airnya meluap dari talang, bukan atap?',
  { target: wp(kakek.root), lookOffset: [0, 1.12, 0],
    frameFraction: 0.6, frameFractionEnd: 0.66,
    azimuthDeg: 28, arcDeg: -12, elevationDeg: 8 }, wp(kakek.headGroup),
  { face: faceOf(kakek), action: handOf(kakek), body: bodyOf(kakek),
    exclude: () => [kakek.root] });
beat(3, 4.1, 7.4, 'Tukang betul kita bersihkan', 'medium-close',
  'Tukang di tangga mengangguk, akan membersihkan lalu tes pakai air',
  { target: wp(tukang.root), lookOffset: [0, 1.12, 0],
    frameFraction: 0.58, frameFractionEnd: 0.64,
    azimuthDeg: -34, arcDeg: 12, elevationDeg: 4 }, wp(tukang.headGroup),
  { face: faceOf(tukang), action: handOf(tukang), face2: faceOf(kakek),
    exclude: () => [tukang.root, ladder, kakek.root] });
beat(3, 7.4, 9.8, 'membersihkan daun talang', 'closeup-tangan',
  'Tangan Tukang mengeruk daun penyumbat, daun jatuh ke halaman',
  { target: fixedPoint(1.7, 4.32, -0.85), lookOffset: [0, 0.05, 0],
    subjectSize: 1.35, frameFraction: 0.54, frameFractionEnd: 0.6,
    azimuthDeg: -54, arcDeg: 16, elevationDeg: 5 }, fixedPoint(1.7, 4.32, -0.85),
  { face: faceOf(tukang), action: handOf(tukang),
    exclude: () => [tukang.root, gutterGroup] });
beat(3, 9.8, 12, 'memotong ranting penekan sambungan', 'medium',
  'Tukang menggergaji ranting, ujung ranting jatuh memantul di halaman',
  { target: wp(tukang.root), lookOffset: [0, 1.2, 0], subjectSize: 2.2,
    frameFraction: 0.5, frameFractionEnd: 0.56,
    azimuthDeg: -38, arcDeg: 18, elevationDeg: 10 }, wp(tukang.headGroup),
  { face: faceOf(tukang), action: wp(branchTip), face2: faceOf(anak),
    exclude: () => [tukang.root, ladder, branchTip, branchStub, anak.root] });
// Segmen 4 (50-65): tes siram, hujan reda, minta maaf + upah + kopi.
beat(4, 0, 2.7, 'tes siram air ke talang', 'medium',
  'Tukang menuang seember air ke talang bersih, air mengalir lancar',
  { target: wp(tukang.root), lookOffset: [0, 1.45, 0], subjectSize: 2.4,
    frameFraction: 0.46, frameFractionEnd: 0.52,
    azimuthDeg: -42, arcDeg: 16, elevationDeg: 10 }, wp(tukang.headGroup),
  { face: faceOf(tukang), action: wp(bucketPour), face2: faceOf(kakek),
    exclude: () => [tukang.root, ladder, bucketPour, kakek.root] });
beat(4, 2.7, 5.2, 'air lancar pipa turun tidak bocor', 'medium',
  'Air mengalir di pipa turun ke tong, ember teras kering, Kakek lega',
  { target: wp(kakek.root), lookOffset: [0, 1.05, 0], subjectSize: 2.5,
    frameFraction: 0.44, frameFractionEnd: 0.5,
    azimuthDeg: 30, arcDeg: -16, elevationDeg: 8 }, wp(kakek.headGroup),
  { face: faceOf(kakek), action: wp(barrel), face2: faceOf(ibu),
    action2: wp(bucketLeak),
    exclude: () => [kakek.root, ibu.root, barrel, bucketLeak] });
beat(4, 5.2, 7.5, 'Kakek membawa nampan kopi upah', 'tracking-dekat',
  'Hujan reda, Kakek membawa nampan kopi + upah ke Tukang yang turun tangga',
  { target: wp(kakek.root), lookOffset: [0, 1.0, 0],
    frameFraction: 0.5, frameFractionEnd: 0.57,
    azimuthDeg: 10, arcDeg: -10, elevationDeg: 6 }, wp(kakek.headGroup),
  { face: faceOf(kakek), action: wp(tray), face2: faceOf(tukang),
    exclude: () => [kakek.root, tray, tukang.root] });
beat(4, 7.5, 10.6, 'Kakek minta maaf bayar upah', 'medium-close',
  'Kakek menyerahkan upah: maaf ya, saya keburu menuduh',
  { target: wp(kakek.root), lookOffset: [0, 1.12, 0],
    frameFraction: 0.6, frameFractionEnd: 0.66,
    azimuthDeg: 26, arcDeg: -12, elevationDeg: 5 }, wp(kakek.headGroup),
  { face: faceOf(kakek), action: wp(tray), face2: faceOf(tukang),
    exclude: () => [kakek.root, tray, tukang.root] });
beat(4, 10.6, 12.9, 'Tukang menerima upah dan kopi', 'medium-close',
  'Tukang menerima uang + kopi hangat, tersenyum lega',
  { target: wp(tukang.root), lookOffset: [0, 1.12, 0],
    frameFraction: 0.6, frameFractionEnd: 0.66,
    azimuthDeg: -32, arcDeg: 12, elevationDeg: 5 }, wp(tukang.headGroup),
  { face: faceOf(tukang), action: wp(moneyHand), face2: faceOf(kakek),
    exclude: () => [tukang.root, moneyHand, kakek.root] });
beat(4, 12.9, 15, 'arc penutup semua tersenyum', 'arc',
  'Kakek+Tukang+tetangga tersenyum, atap seng bersih berkilap lembut, langit cerah',
  { target: midOf(wp(kakek.root), wp(tukang.root)), lookOffset: [0, 1.05, 0],
    subjectSize: 2.7, frameFraction: 0.42, frameFractionEnd: 0.5,
    azimuthDeg: -26, arcDeg: 44, elevationDeg: 8, handheld: { amp: 0.009 } },
  midOf(wp(kakek.headGroup), wp(tukang.headGroup)),
  { face: faceOf(kakek), action: faceOf(tukang), face2: faceOf(tukang),
    action2: faceOf(anak),
    exclude: () => [kakek.root, tukang.root, anak.root] });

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
// Posisi Tukang di tangga: kaki naik sepanjang tangga miring ke talang.
function ladderPose(t: number): { x: number; y: number; z: number; climbK: number } | null {
  const up = easeSeg(t, 24.2, 28.4);
  const down = easeSeg(t, 52.8, 55.0);
  const k = up * (1 - down);
  if (k <= 0.001) return null;
  return {
    x: 1.78,
    y: lerp(0, 2.92, k),
    z: lerp(1.62, -0.42, k),
    climbK: k,
  };
}
function applyTime(t: number) {
  let seg = 0;
  for (let i = 0; i < 5; i++) if (t >= SEG_START[i]) seg = i;
  const lt = t - SEG_START[seg];
  setPreset(seg < 4 ? MENDUNG : CERAH, seg < 4 ? 'mendung' : 'cerah');
  collision.frames++;
  const rainK = rainIntensity(t);
  updateRain(t);
  updateSplashes(t);
  wetSheen.visible = rainK > 0.05;
  (wetSheen.material as THREE.MeshBasicMaterial).opacity = 0.13 * rainK + 0.04;
  clouds.forEach((c, i) => {
    c.position.x += Math.sin(t * 0.05 + i * 2.1) * 0.002;
    c.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        (o.material as THREE.MeshBasicMaterial).opacity = lerp(0.55, 0.92, rainK);
      }
    });
  });

  // Tangga: awal di timur, digeser Tukang ke titik talang 20,7-23,4.
  const ladderX = lerp(3.35, 1.78, easeSeg(t, 20.7, 23.4));
  const ladderZ = lerp(1.05, 1.62, easeSeg(t, 20.7, 23.4));
  placeLadder(ladderX, ladderZ);
  // Daun penyumbat: menyusut saat dibersihkan 45,4-47,6 (dari titik tangga).
  const cleanK = easeSeg(t, 45.4, 47.6);
  leafClumps.forEach((clump, i) => {
    const order = Math.abs(i - 16) / 16; // tengah (dekat tangga) dulu
    const gone = clamp01((cleanK - order * 0.55) / 0.45);
    const s = Math.max(0.001, 1 - gone);
    clump.scale.set(s, 0.5 * s, s);
    clump.visible = s > 0.02;
  });
  gutterWater.position.y = GUTTER_Y + lerp(0.1, 0.055, cleanK);
  // Luapan berhenti sesudah talang bersih; tetes plafon teras ikut berhenti.
  const overflowK = rainK * (1 - easeSeg(t, 45.8, 47.4));
  placeStream(overflowStream, 1.5, GUTTER_Y + 0.02, 0.95, -0.72, overflowK);
  placeStream(ceilingDrip, -2.2, 3.55, 0.42, -1.05, overflowK * 0.8);
  // Tes siram 50,2-52,4: tuang ke talang -> pipa turun mengalir ke tong.
  const pourK = easeSeg(t, 50.2, 50.7) * (1 - easeSeg(t, 52.0, 52.5));
  placeStream(pourStream, 1.62, 4.82, GUTTER_Y + 0.12, GUTTER_Z, pourK);
  const downK = Math.max(pourK, rainK * cleanK * 0.7);
  placeStream(downspoutStream, 4.62, 4.35, 1.0, GUTTER_Z, downK);
  // Ember tes siram: di tanah dekat tangga -> diangkat Tukang -> dituang.
  {
    const liftK = easeSeg(t, 49.6, 50.3) * (1 - easeSeg(t, 52.4, 53.2));
    const lp = ladderPose(t);
    if (lp && liftK > 0.01) {
      bucketPour.position.set(
        lerp(2.55, lp.x - 0.15, liftK),
        lerp(0, lp.y + 1.78, liftK),
        lerp(1.9, lp.z - 0.25, liftK),
      );
      bucketPour.rotation.set(pourK * -1.9, 0, pourK * 0.35);
    } else {
      bucketPour.position.set(2.55, 0, 1.9);
      bucketPour.rotation.set(0, 0, 0);
    }
  }
  // Ranting: digergaji 47,8-48,9, ujung jatuh memantul sekali di halaman.
  {
    if (t < T_BRANCH_FALL) {
      const shake = inWin(t, 47.8, T_BRANCH_FALL) ? Math.sin(t * 42) * 0.012 : 0;
      orientBranchTip(
        BRANCH_A.clone().add(new THREE.Vector3(0, shake, 0)),
        BRANCH_B.clone().add(new THREE.Vector3(0, shake * 1.6, 0)),
      );
    } else {
      const age = t - T_BRANCH_FALL;
      const fall = Math.min(1, age / 0.62);
      const y = lerp(BRANCH_A.y, 0.16, fall * fall);
      const bounce = age > 0.62 && age < 1.15
        ? Math.sin(((age - 0.62) / 0.53) * Math.PI) * 0.34 : 0;
      const a = new THREE.Vector3(
        lerp(BRANCH_A.x, 2.9, easeSeg(t, T_BRANCH_FALL, T_BRANCH_FALL + 0.7)),
        y + bounce,
        lerp(BRANCH_A.z, 0.65, easeSeg(t, T_BRANCH_FALL, T_BRANCH_FALL + 0.7)),
      );
      const tipYaw = lerp(0, 2.5, easeSeg(t, T_BRANCH_FALL, T_BRANCH_FALL + 0.85));
      const b = a.clone().add(new THREE.Vector3(
        Math.sin(tipYaw) * 0.72, lerp(-0.2, 0.05, fall), Math.cos(tipYaw) * 0.72,
      ));
      orientBranchTip(a, b);
    }
  }
  // Daun jatuh saat membersihkan.
  fallingLeaves.forEach((leaf, i) => {
    const start = 45.5 + (i % 11) * 0.19;
    const age = t - start;
    if (age < 0 || age > 2.6) { leaf.visible = false; return; }
    leaf.visible = true;
    const fall = Math.min(1, age / 1.7);
    leaf.position.set(
      1.78 + Math.sin(i * 2.7 + age * 3.1) * 0.42 + age * 0.14,
      lerp(GUTTER_Y + 0.1, 0.06, fall * fall * 0.6 + fall * 0.4),
      GUTTER_Z + 0.35 + Math.cos(i * 1.9 + age * 2.3) * 0.3 + age * 0.32,
    );
    leaf.rotation.set(age * 4.2 + i, i * 1.3, age * 3.1);
  });

  /* ----- Kakek ----- */
  {
    const s = track('kakek').at(t);
    const speed = Math.hypot(s.vx, s.vz);
    const walking = speed > 0.42;
    kakek.root.position.set(s.x, t < 2.0 ? lerp(0.4, 0, easeSeg(t, 0.7, 2.0)) : 0, s.z);
    let yaw: number;
    if (walking) yaw = Math.atan2(s.vx, s.vz);
    else if (t < 13) yaw = 0.85;
    else if (t < 24) yaw = 0.95;
    else if (t < 50) yaw = 1.02; // tiga-perempat ke kamera, kepala menoleh ke tangga
    else if (t < 54.6) yaw = yawTo(s, 4.62, -0.55);
    else yaw = -0.35 + 1.5; // menghadap Tukang di akhir (timur)
    kakek.root.rotation.y = yaw;
    const talking = inWin(t, ...DL.l1) || inWin(t, ...DL.l3)
      || inWin(t, ...DL.l5) || inWin(t, ...DL.l7);
    kakek.animate(t, ADT, { action: walking ? 'walk' : talking ? 'talk' : 'idle' });
    // Ember penuh di tangan kiri sampai diletakkan 3,6-4,3.
    const setDownK = easeSeg(t, 3.6, 4.3);
    if (setDownK < 1) {
      const hand = new THREE.Vector3();
      kakek.leftHandAnchor.getWorldPosition(hand);
      bucketCarried.position.set(
        lerp(hand.x, -1.78, setDownK),
        lerp(Math.max(0.35, hand.y - 0.62), 0, setDownK),
        lerp(hand.z, 1.42, setDownK),
      );
      bucketCarried.rotation.set(0, yaw, Math.sin(t * 5.2) * 0.05 * (1 - setDownK));
      kakek.leftArm.rotation.x = lerp(-0.72, -0.25, setDownK);
      kakek.leftArm.rotation.z = 0.42;
    } else {
      bucketCarried.position.set(-1.78, 0, 1.42);
      bucketCarried.rotation.set(0, 0.4, 0);
    }
    if (inWin(t, 1.2, 7.4)) {
      // Menunjuk atap seng baru di atas (hook), lalu menunjuk Tukang.
      const pointRoof = easeSeg(t, 1.4, 2.0) * (1 - easeSeg(t, 4.6, 5.2));
      kakek.rightArm.rotation.x = lerp(-1.45, -2.5, pointRoof);
      kakek.rightArm.rotation.z = -0.18;
      kakek.headGroup.rotation.x = lerp(0.05, -0.42, pointRoof);
    } else if (inWin(t, ...DL.l3)) {
      kakek.rightArm.rotation.x = -1.5 + Math.sin(t * 7.5) * 0.13; // menunjuk kasur/tetangga
      kakek.rightArm.rotation.z = -0.55;
    } else if (inWin(t, 18.2, 24)) {
      // Tangan bersilang menilai.
      kakek.rightArm.rotation.x = -0.95; kakek.rightArm.rotation.z = 0.72;
      kakek.leftArm.rotation.x = -0.9; kakek.leftArm.rotation.z = -0.72;
    } else if (inWin(t, 24, 50)) {
      kakek.headGroup.rotation.x = -0.38; // menatap Tukang di tangga/talang
      kakek.headGroup.rotation.y = -0.42;
      if (inWin(t, ...DL.l5)) {
        kakek.rightArm.rotation.x = -1.35; kakek.rightArm.rotation.z = -0.3;
      }
    }
    // Nampan kopi+upah di dua tangan sejak diambil 55,8.
    const trayK = easeSeg(t, 55.6, 56.2);
    if (trayK > 0) {
      const handL = new THREE.Vector3(); const handR = new THREE.Vector3();
      kakek.leftHandAnchor.getWorldPosition(handL);
      kakek.rightHandAnchor.getWorldPosition(handR);
      const mid = handL.add(handR).multiplyScalar(0.5);
      tray.position.set(
        lerp(-2.45, mid.x, trayK), lerp(1.02, mid.y - 0.06, trayK), lerp(-0.35, mid.z, trayK),
      );
      tray.rotation.y = yaw;
      kakek.leftArm.rotation.x = -0.92; kakek.leftArm.rotation.z = 0.34;
      kakek.rightArm.rotation.x = -0.92; kakek.rightArm.rotation.z = -0.34;
    } else {
      tray.position.set(-2.45, 1.02, -0.35);
      tray.rotation.y = 0;
    }
    steamPuffs.forEach((puff, i) => {
      const ph = (t * 0.55 + i / 6) % 1;
      puff.position.set(-0.16 + Math.sin(ph * 9 + i) * 0.03, 0.2 + ph * 0.34, 0.05);
      puff.scale.setScalar(0.7 + ph * 1.1);
      (puff.material as THREE.MeshBasicMaterial).opacity = 0.38 * (1 - ph) * trayK;
      puff.visible = trayK > 0.05;
    });
    applyBounceRecoil(kakek, 'kakek', t);
    setExpression(kakek,
      t < 24 ? 'marah' : t < 38 ? 'sedih' : t < 50 ? 'kaget' : t < 57 ? 'terharu' : 'senyum',
      t < 24 ? 0.95 : 0.85);
  }

  /* ----- Tukang ----- */
  {
    const s = track('tukang').at(t);
    const speed = Math.hypot(s.vx, s.vz);
    const walking = speed > 0.42;
    const lp = ladderPose(t);
    const climbing = lp !== null && ((t > 24.2 && t < 28.6) || (t > 52.8 && t < 55.2));
    if (lp) {
      tukang.root.position.set(lp.x, lp.y, lp.z);
    } else {
      tukang.root.position.set(s.x, 0, s.z);
    }
    let yaw: number;
    if (climbing) yaw = Math.PI;
    else if (lp && t < 44.9) yaw = lerp(Math.PI, Math.PI * 2 - 0.72, easeSeg(t, 29.4, 31.3)); // berbalik menghadap Kakek/kamera menjelaskan
    else if (lp && t < 50) yaw = lerp(Math.PI * 2 - 0.72, 3.72, easeSeg(t, 44.9, 45.7)); // berbalik lagi menghadap talang/ranting untuk bekerja
    else if (lp) yaw = 3.95;
    else if (walking) yaw = Math.atan2(s.vx, s.vz);
    else if (t < 18.2) yaw = -1.22;
    else if (t < 24.2) yaw = Math.PI - 0.35;
    else yaw = -1.12;
    tukang.root.rotation.y = yaw;
    const talking = inWin(t, ...DL.l2) || inWin(t, ...DL.l4) || inWin(t, ...DL.l6);
    tukang.animate(t, ADT, {
      action: climbing ? 'walk' : walking ? 'walk' : talking ? 'talk' : 'idle',
    });
    if (climbing) {
      // Memanjat: lengan meraih bergantian, kaki melangkah anak tangga.
      const ph = t * 4.6;
      tukang.rightArm.rotation.x = -2.45 + Math.sin(ph) * 0.42;
      tukang.leftArm.rotation.x = -2.45 + Math.cos(ph) * 0.42;
      tukang.rightArm.rotation.z = -0.22; tukang.leftArm.rotation.z = 0.22;
      tukang.rightLeg.rotation.x = Math.sin(ph) * 0.62;
      tukang.leftLeg.rotation.x = Math.cos(ph) * 0.62;
      tukang.bodyGroup.rotation.x = 0.3;
      tukang.headGroup.rotation.x = -0.3;
    } else if (lp && t < 29.2) {
      // Memeriksa talang: tangan kanan menyentuh daun, kepala menoleh.
      tukang.rightArm.rotation.x = -1.72 + Math.sin(t * 2.2) * 0.1;
      tukang.rightArm.rotation.z = -0.3;
      tukang.leftArm.rotation.x = -1.5; tukang.leftArm.rotation.z = 0.35;
      tukang.headGroup.rotation.x = 0.22;
      tukang.headGroup.rotation.y = -0.55;
      tukang.bodyGroup.rotation.x = 0.18;
    } else if (lp && inWin(t, 31.4, 45.4)) {
      // Menjelaskan: menunjuk talang lalu ke Kakek di bawah.
      const pointDown = easeSeg(t, 34.8, 35.4) * (1 - easeSeg(t, 41.8, 42.4));
      // Menghadap Kakek/kamera: jempol menunjuk talang di belakang bahu,
      // lalu tangan menunjuk ke Kakek di bawah.
      tukang.rightArm.rotation.x = lerp(0.85, -0.95, pointDown);
      tukang.rightArm.rotation.z = lerp(-0.55, -0.6, pointDown);
      tukang.leftArm.rotation.x = 0.55; tukang.leftArm.rotation.z = 0.45;
      tukang.headGroup.rotation.x = lerp(-0.14, 0.3, pointDown);
      tukang.headGroup.rotation.y = 0.12;
    } else if (lp && inWin(t, 45.4, 47.8)) {
      // Mengeruk daun penyumbat dengan tangan kanan.
      tukang.rightArm.rotation.x = -1.65 + Math.sin(t * 6.4) * 0.34;
      tukang.rightArm.rotation.z = -0.42 + Math.cos(t * 6.4) * 0.16;
      tukang.leftArm.rotation.x = -1.45; tukang.leftArm.rotation.z = 0.38;
      tukang.headGroup.rotation.x = 0.3;
      tukang.bodyGroup.rotation.x = 0.22;
    } else if (lp && inWin(t, 47.8, 49.6)) {
      // Menggergaji ranting.
      tukang.rightArm.rotation.x = -1.55 + Math.sin(t * 11) * 0.3;
      tukang.rightArm.rotation.z = -0.55;
      tukang.leftArm.rotation.x = -1.6; tukang.leftArm.rotation.z = 0.3;
      tukang.headGroup.rotation.x = 0.18;
      tukang.bodyGroup.rotation.x = 0.2 + Math.sin(t * 11) * 0.03;
    } else if (lp && t >= 49.6) {
      // Menuang ember tes siram ke talang.
      tukang.rightArm.rotation.x = -2.05; tukang.rightArm.rotation.z = -0.3;
      tukang.leftArm.rotation.x = -1.8; tukang.leftArm.rotation.z = 0.42;
      tukang.headGroup.rotation.x = 0.28;
    } else if (inWin(t, ...DL.l2)) {
      // Dua tangan terangkat menenangkan.
      tukang.rightArm.rotation.x = -1.38; tukang.rightArm.rotation.z = -0.28;
      tukang.leftArm.rotation.x = -1.38; tukang.leftArm.rotation.z = 0.28;
      const pointRoof = easeSeg(t, 10.6, 11.2);
      tukang.rightArm.rotation.x = lerp(-1.38, -2.35, pointRoof);
      tukang.headGroup.rotation.x = lerp(-0.16, -0.4, pointRoof);
    } else if (inWin(t, 20.7, 23.6)) {
      // Menggeser tangga: dua tangan memegang rel.
      tukang.rightArm.rotation.x = -1.32; tukang.rightArm.rotation.z = -0.3;
      tukang.leftArm.rotation.x = -1.32; tukang.leftArm.rotation.z = 0.3;
      tukang.bodyGroup.rotation.x = 0.24;
    }
    saw.visible = inWin(t, 47.6, 49.8);
    if (saw.visible) saw.rotation.set(-0.5 + Math.sin(t * 11) * 0.14, 0, 0);
    // Upah diterima 60,4: uang pindah ke tangan Tukang, nampan kopi diangkat.
    moneyHand.visible = t >= 60.4;
    moneyTray.visible = t < 60.4;
    if (t >= 60.4) {
      tukang.leftArm.rotation.x = -1.02; tukang.leftArm.rotation.z = 0.4;
      tukang.rightArm.rotation.x = -0.78; tukang.rightArm.rotation.z = -0.3;
    }
    applyBounceRecoil(tukang, 'tukang', t);
    setExpression(tukang,
      t < 13 ? 'sedih' : t < 29 ? 'netral' : t < 45 ? 'senyum' : t < 55 ? 'netral' : 'senyum',
      0.8);
  }

  /* ----- Tetangga penonton ----- */
  const neighbors: [VariantRig, string][] = [
    [ibu, 'tetangga-ibu'], [nenek, 'tetangga-nenek'], [anak, 'tetangga-anak'],
  ];
  neighbors.forEach(([r, id], i) => {
    const s = track(id).at(t);
    const speed = Math.hypot(s.vx, s.vz);
    const walking = speed > 0.42;
    r.root.position.set(s.x, 0, s.z);
    r.root.rotation.y = walking ? Math.atan2(s.vx, s.vz)
      : t < 24 ? yawTo(s, -0.2, 1.2)
        : t < 55 ? yawTo(s, 1.78, -0.5)
          : yawTo(s, 0.2, 1.95);
    r.animate(t + i * 0.71, ADT, {
      action: walking ? 'walk' : t >= 62.9 && i === 2 ? 'wave' : 'idle',
    });
    if (inWin(t, 14.5, 24) && !walking) {
      // Menilai: menunjuk atap/Tukang bergantian, tangan ke mulut.
      if (i === 0) { r.rightArm.rotation.x = -2.15; r.rightArm.rotation.z = -0.3; r.headGroup.rotation.x = -0.3; }
      if (i === 1) { r.rightArm.rotation.x = -1.05; r.rightArm.rotation.z = -0.65; }
      if (i === 2) { r.leftArm.rotation.x = -2.3; r.leftArm.rotation.z = 0.35; r.headGroup.rotation.x = -0.34; }
    } else if (inWin(t, 31.4, 38) && !walking) {
      r.rightArm.rotation.x = -1.0; r.rightArm.rotation.z = -0.7; // tangan ke mulut kaget
      r.headGroup.rotation.x = -0.36;
    } else if (inWin(t, 45.4, 50) && !walking) {
      r.headGroup.rotation.x = -0.38;
      if (i === 2) { r.rightArm.rotation.x = -2.2; r.rightArm.rotation.z = -0.4; }
    } else if (t >= 57.4 && !walking && i !== 2) {
      // Tepuk tangan pelan di akhir.
      const clap = Math.sin(t * 7.2 + i * 1.4) * 0.16;
      r.rightArm.rotation.x = -1.15; r.rightArm.rotation.z = -0.32 + clap;
      r.leftArm.rotation.x = -1.15; r.leftArm.rotation.z = 0.32 - clap;
    }
    applyBounceRecoil(r, id, t);
    setExpression(r,
      t < 13 ? 'senyum' : t < 31 ? 'sedih' : t < 45 ? 'kaget' : t < 57 ? 'senyum' : 'terharu',
      0.8);
  });

  // Mulut pembicara dari envelope audio dialognya sendiri.
  for (const trackM of mouthTracks) {
    const idx = Math.floor((t - trackM.t0) * FPS);
    if (idx < 0 || idx >= trackM.env.length) continue;
    const sp = SPEAKER_RIGS[trackM.speaker];
    if (!sp) continue;
    const v = trackM.env[idx] ?? 0;
    const wide = faceKit(sp).expr === 'senyum' || faceKit(sp).expr === 'terharu' ? 1.35 : 1.05;
    sp.mouth.scale.set(wide, 0.45 + v * 2.8, 1);
  }
  sweepFrame(t);
  const b = applyShotBeat(seg, lt);
  rig.followSubject(b.focus(), camera.position);
  if (!skipRender) renderer.render(scene, camera);
}

/* ---------------- oklusi kamera: ukur + geser sudut sampai bersih ---------------- */
const SPECIAL_SAMPLE_TIMES = [
  1.2, 4.4, 7.6, 10.6, 13.4, 18.2, 20.7, 24.2, 28.4, 31.4, 34.8,
  38.3, 42.2, 45.4, 47.8, T_BRANCH_FALL, 50.2, 52.8, 57.4, 60.4, 62.9,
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
const OCCLUDERS: THREE.Object3D[] = [
  house.group, zincGroup, gutterGroup, treeGroup, ladder, mattress,
  coffeeTable, barrel, bucketCarried, bucketLeak, bucketPour, tray,
  kakek.root, tukang.root, ibu.root, nenek.root, anak.root,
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
    hitTimeSec: +(T_BRANCH_FALL + 0.62).toFixed(3),
    hitFrame: Math.round((T_BRANCH_FALL + 0.62) * FPS),
    branchFallSec: T_BRANCH_FALL,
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
    finalPositions: {
      kakek: pos(track('kakek').end),
      tukang: pos(track('tukang').end),
      ibu: pos(track('tetangga-ibu').end),
      nenek: pos(track('tetangga-nenek').end),
      anak: pos(track('tetangga-anak').end),
    },
    houseMetrics: house.metrics,
    houseDescription: house.description,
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
    method: 'sapuan semua frame: semua pasangan lingkaran footprint '
      + '(antar-karakter, karakter vs dinding/pohon/tong/kasur/meja/ember/tangga); '
      + 'pengecualian: Tukang memegang/menaiki tangga, ember di tangan Kakek, '
      + 'Tukang terangkat di tangga vs statis tanah di bawahnya',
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
(window as any).__hitTime = T_BRANCH_FALL + 0.62;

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
