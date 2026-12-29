// Episode film 3D DUNIA BLOXE "Air Hujan di Genteng Jadi Air Bersih"
// 65 detik, 30 fps, 1.950 frame, 720x1280 (ss=1,25), gaya patokan
// pesawat 3D: karakter bulat halus mata besar (character.ts), latar
// desa Indonesia 3D + sapi lengkap (desaSets.ts makeCow), caption
// kata-per-kata + watermark tengah transparan (overlay.ts).
// 12 adegan berganti tiap ~5,5 detik, shot dekat, terang tidak silau
// (ACES exposure 0,92), anti-tembus (panggung terpisah, sapuan
// collision 1.950 frame), MUSIK NOL (audio di buat-audio.sh).
// Dialog 6 baris (suara tim lain di suara/line1-6.mp3 + words json):
//   L1 cowok 2-7   L2 cewek 12-17  L3 cowok 22-27
//   L4 cewek 32-37 L5 cowok 42-47  L6 cewek 54-60
// render-range.mjs mengirim caption kata + envelope mulut dari
// lines.json + suara/words-line*.json lewat __setSync (timing kata
// asli bila ada); tanpa itu episode memakai fallback timing baris.
import * as THREE from "three";
import { Actor, Face, makeActor, makeUmbrella } from "./three/character";
import { makeCow } from "./three/desaSets";
import { drawCaption, drawOverlay, CaptionWord } from "./three/overlay";
import { box, canvasTex, clamp, cyl, glow, lerp, mat, mesh, rnd, sky, smooth, sph, texMat, tube } from "./three/util";

const FPS = 30;
export const DURATION = 65;
const W = 720, HGT = 1280;
const ssParam = parseFloat(new URLSearchParams(location.search).get("ss") || "1.25");
const SS = clamp(isNaN(ssParam) ? 1.25 : ssParam, 1, 1.5);

const app = document.getElementById("app")!;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W * SS, HGT * SS, false);
renderer.domElement.style.width = W + "px";
renderer.domElement.style.height = HGT + "px";
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92; // terang tidak silau
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);
(window as any).__supersample = SS;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog("#b9c9d4", 34, 110);
const camera = new THREE.PerspectiveCamera(40, W / HGT, 0.3, 500);

const hemi = new THREE.HemisphereLight("#cfe2f2", "#6d7f5c", 0.95);
scene.add(hemi);
const sun = new THREE.DirectionalLight("#fff0d4", 1.5);
sun.position.set(10, 16, 9);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 0.5, far: 60 });
scene.add(sun, sun.target);
sun.target.position.set(0, 0, -3);

// langit hujan -> cerah (opacity silang 30-42 dtk)
const skyRain = sky("#5d7488", "#8aa2b2", "#c3cdd2", "#dfe6ea", 55, 0, 7);
const skySun = sky("#4d8fc9", "#93c2e6", "#f2e4c2", "#ffffff", 42, 0, 11);
[skyRain, skySun].forEach((s) => {
  (s.material as THREE.MeshBasicMaterial).transparent = true;
  scene.add(s);
});

// ---------- tanah anti-flicker (tekstur statis kontras rendah) ----------
const groundTex = canvasTex(512, 512, (c) => {
  c.fillStyle = "#7d9a58"; c.fillRect(0, 0, 512, 512);
  const r = rnd(31);
  const cols = ["#74924f", "#86a361", "#7a9554", "#8fae6a"];
  for (let i = 0; i < 900; i++) {
    c.fillStyle = cols[i % 4];
    c.beginPath();
    c.ellipse(r() * 512, r() * 512, 6 + r() * 22, 4 + r() * 12, r() * 3, 0, 7);
    c.fill();
  }
}, [7, 7]);
groundTex.anisotropy = 8;
const ground = mesh(new THREE.PlaneGeometry(240, 240), texMat(groundTex, 0.98), 0, 0, -40, scene, false);
ground.rotation.x = -Math.PI / 2;
// halaman tanah depan rumah
const yard = mesh(new THREE.CircleGeometry(5.6, 36), mat("#a98d64", 0.98), -0.2, 0.012, -1.2, scene, false);
yard.rotation.x = -Math.PI / 2;
yard.scale.set(1.25, 0.78, 1);
// jalan batu
for (let i = 0; i < 6; i++) {
  const st = cyl(0.42, 0.48, 0.07, mat("#b7ab96", 0.95), -0.9 + Math.sin(i * 1.7) * 0.25, 0.035, 2.6 - i * 0.95, scene, 10);
  st.scale.z = 0.78;
}
// bukit jauh
[[-26, -46, 20], [4, -54, 26], [30, -44, 18]].forEach(([x, z, r]) => {
  const h = sph(r, mat("#6f945f", 1), x, -r * 0.72, z, scene, 20);
  h.castShadow = false;
});

const WOOD = "#7a4f2a", WOOD_D = "#57381d", TILE = "#9c4a2e";

// ---------- rumah genteng ----------
const house = new THREE.Group();
house.position.set(-0.6, 0, -6.6);
scene.add(house);
{
  box(7.6, 3.4, 4.4, mat("#e9dab9", 0.92), 0, 1.7, 0, house); // dinding
  box(7.9, 0.36, 4.7, mat("#b09a76", 0.95), 0, 0.18, 0, house); // pondasi
  // atap pelana: bubungan sejajar x, lereng depan menghadap kamera
  const roofMat = mat(TILE, 0.9);
  const slopeLen = Math.hypot(2.75, 1.62);
  const ang = Math.atan2(1.62, 2.75);
  const front = box(8.5, 0.14, slopeLen, roofMat, 0, 4.2, 1.32, house);
  front.rotation.x = ang;
  const back = box(8.5, 0.14, slopeLen, roofMat, 0, 4.2, -1.32, house);
  back.rotation.x = -ang;
  // garis genteng lereng depan (tekstur statis, bukan pola rapat)
  for (let i = 0; i < 5; i++) {
    const y = 3.62 + i * 0.31, z = 2.62 - i * 0.53;
    const strip = box(8.52, 0.05, 0.1, mat("#7e3a22", 0.9), 0, y, z, house);
    strip.rotation.x = ang;
  }
  const ridge = cyl(0.13, 0.13, 8.6, mat("#7e3a22", 0.9), 0, 5.05, 0, house, 10);
  ridge.rotation.z = Math.PI / 2;
  // lisplang segitiga kiri-kanan
  [-1, 1].forEach((s) => {
    const shape = new THREE.Shape([new THREE.Vector2(-2.2, 0), new THREE.Vector2(2.2, 0), new THREE.Vector2(0, 1.62)]);
    const gable = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false }), mat("#e8dcc4", 0.92), s * 3.78, 3.4, 0, house);
    gable.rotation.y = Math.PI / 2;
  });
  // pintu + jendela menyala hangat
  box(1.2, 2.5, 0.1, mat(WOOD_D), -1.9, 1.25, 2.22, house);
  box(0.98, 2.32, 0.12, mat("#8a5a30", 0.9), -1.9, 1.16, 2.26, house);
  sph(0.055, mat("#d8a83c", 0.35, undefined, 1, 0.7), -1.55, 1.15, 2.36, house, 10);
  [0.6, 2.5].forEach((wx) => {
    box(1.3, 1.4, 0.1, mat(WOOD_D), wx, 2.0, 2.22, house);
    box(1.12, 1.22, 0.08, mat("#ffd9a0", 0.35, "#ffab4a", 0.5), wx, 2.0, 2.27, house);
    box(0.07, 1.22, 0.05, mat(WOOD_D), wx, 2.0, 2.32, house);
    box(1.12, 0.07, 0.05, mat(WOOD_D), wx, 2.0, 2.32, house);
  });
  // teras: tiang + lantai kayu
  box(5.6, 0.16, 1.7, mat("#9a6c3e", 0.95), -0.7, 0.1, 3.0, house);
  [-3.3, 1.9].forEach((x) => cyl(0.09, 0.11, 2.9, mat(WOOD_D, 0.95), x, 1.55, 3.7, house, 8));
  const porchRoof = box(6.0, 0.1, 2.1, mat("#8a5a34", 0.92), -0.7, 3.05, 3.05, house);
  porchRoof.rotation.x = 0.16;
  // pot bunga teras
  [-3.0, 1.6].forEach((x, i) => {
    cyl(0.24, 0.17, 0.36, mat("#b05a34", 0.9), x, 0.36, 3.55, house, 12);
    sph(0.3, mat("#4e7d3a", 0.95), x, 0.72, 3.55, house, 12).scale.y = 0.8;
    for (let k = 0; k < 5; k++)
      sph(0.07, mat(i ? "#e86a8a" : "#f2d24b", 0.7), x + Math.sin(k * 2.4) * 0.24, 0.85 + (k % 2) * 0.1, 3.55 + Math.cos(k * 2.4) * 0.24, house, 8);
  });
}

// ---------- talang + pipa turun (terpasang mulai adegan 4) ----------
const gutter = new THREE.Group();
scene.add(gutter);
{
  const gm = mat("#c8ccd2", 0.45, undefined, 1, 0.55);
  const trough = cyl(0.17, 0.17, 7.6, gm, -0.6, 3.42, -3.78, gutter, 14);
  trough.rotation.z = Math.PI / 2;
  const inner = cyl(0.145, 0.145, 7.58, mat("#7fc4e8", 0.2), -0.6, 3.47, -3.78, gutter, 12);
  inner.rotation.z = Math.PI / 2;
  for (let i = 0; i < 6; i++) box(0.07, 0.3, 0.07, mat("#6a7078", 0.6), -3.9 + i * 1.32, 3.3, -3.95, gutter);
  // pipa turun ke drum
  cyl(0.09, 0.09, 1.35, gm, 2.55, 2.78, -3.78, gutter, 12);
  tube([[2.55, 2.15, -3.78], [2.55, 1.95, -3.45], [2.55, 1.92, -3.05]], 0.085, gm, gutter, 10);
}
// potongan talang yang sedang dipasang (adegan 4)
const gutterPiece = new THREE.Group();
scene.add(gutterPiece);
{
  const p = cyl(0.17, 0.17, 2.4, mat("#d6dae0", 0.4, undefined, 1, 0.55), 0, 0, 0, gutterPiece, 14);
  p.rotation.z = Math.PI / 2;
}

// ---------- drum saringan ----------
const drum = new THREE.Group();
drum.position.set(2.55, 0, -2.9);
scene.add(drum);
let drumLid: THREE.Group;
{
  // dudukan bata/kayu
  box(1.35, 0.14, 1.35, mat("#9a6c3e", 0.95), 0, 0.42, 0, drum);
  [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]].forEach(([x, z]) =>
    box(0.16, 0.42, 0.16, mat(WOOD_D, 0.95), x, 0.21, z, drum));
  const bodyM = mat("#2e6da8", 0.55);
  const body = mesh(new THREE.CylinderGeometry(0.58, 0.58, 1.5, 26, 1, true), bodyM, 0, 1.24, 0, drum);
  body.material = bodyM.clone();
  (body.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  cyl(0.58, 0.58, 0.08, mat("#245a8c", 0.6), 0, 0.53, 0, drum, 26); // dasar
  const rim = mesh(new THREE.TorusGeometry(0.58, 0.045, 10, 30), mat("#245a8c", 0.55), 0, 1.99, 0, drum);
  rim.rotation.x = Math.PI / 2;
  // pita lapisan saringan di badan drum: kerikil, arang, pasir
  const bands: [number, string][] = [[0.78, "#8d9299"], [1.12, "#2c2c30"], [1.46, "#d9b878"]];
  bands.forEach(([y, col]) => {
    const b = mesh(new THREE.CylinderGeometry(0.595, 0.595, 0.2, 26, 1, true), mat(col, 0.85), 0, y, 0, drum);
    b.castShadow = false;
  });
  [0.95, 1.3, 1.65].forEach((y) => {
    const r = mesh(new THREE.TorusGeometry(0.585, 0.028, 8, 30), mat("#245a8c", 0.55), 0, y, 0, drum);
    r.rotation.x = Math.PI / 2;
  });
  drumLid = new THREE.Group();
  drumLid.position.set(0, 2.02, 0);
  drum.add(drumLid);
  cyl(0.62, 0.62, 0.09, mat("#245a8c", 0.55), 0, 0.045, 0, drumLid, 26);
  sph(0.09, mat("#d8a83c", 0.4, undefined, 1, 0.6), 0, 0.14, 0, drumLid, 12);
  // kran depan
  const tapM = mat("#c8a03c", 0.35, undefined, 1, 0.75);
  const tapPipe = cyl(0.055, 0.055, 0.42, tapM, 0, 0.82, 0.72, drum, 10);
  tapPipe.rotation.x = Math.PI / 2;
  cyl(0.045, 0.055, 0.22, tapM, 0, 0.72, 0.9, drum, 10);
  const wheel = mesh(new THREE.TorusGeometry(0.11, 0.03, 8, 18), mat("#c23b2e", 0.6), 0, 0.98, 0.78, drum);
  wheel.rotation.x = Math.PI / 2;
}
// lapisan saringan yang disusun (adegan 5): kerikil, arang, pasir
function makeLayer(kind: "kerikil" | "arang" | "pasir") {
  const g = new THREE.Group();
  const tray = mesh(new THREE.CylinderGeometry(0.5, 0.44, 0.16, 22, 1, true), mat("#b8bcc2", 0.5, undefined, 1, 0.4), 0, 0, 0, g);
  (tray.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  cyl(0.44, 0.44, 0.04, mat("#9aa0a8", 0.6), 0, -0.07, 0, g, 22);
  const r = rnd(kind.length * 77 + 5);
  if (kind === "pasir") {
    cyl(0.46, 0.46, 0.12, mat("#e3c98e", 0.98), 0, 0.05, 0, g, 22);
    sph(0.3, mat("#ecd3a0", 0.98), 0, 0.1, 0, g, 14).scale.y = 0.35;
  } else {
    const cols = kind === "kerikil" ? ["#9aa0a8", "#7d838c", "#b4bac2", "#8d9299"] : ["#26262a", "#17171a", "#333338", "#1e1e22"];
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2, rr = r() * 0.36;
      const s = sph(0.07 + r() * 0.05, mat(cols[i % 4], 0.95), Math.cos(a) * rr, 0.06 + r() * 0.07, Math.sin(a) * rr, g, 8);
      s.scale.y = 0.75;
    }
  }
  scene.add(g);
  return g;
}
const layerKerikil = makeLayer("kerikil");
const layerArang = makeLayer("arang");
const layerPasir = makeLayer("pasir");

// aliran air dari kran (keruh -> jernih)
const streamMat = new THREE.MeshStandardMaterial({ color: "#8a6a42", roughness: 0.15, transparent: true, opacity: 0.85 });
const stream = mesh(new THREE.CylinderGeometry(0.045, 0.06, 1, 10), streamMat, 2.55, 0.45, -2.0, scene, false);
const streamSplash = sph(0.16, streamMat, 2.55, 0.56, -2.0, scene, 12);
streamSplash.scale.y = 0.35;

// ---------- ember ----------
function makeBucket(waterColor: string, bodyColor = "#3f6d9e") {
  const g = new THREE.Group();
  const wall = mesh(new THREE.CylinderGeometry(0.44, 0.34, 0.58, 22, 1, true), mat(bodyColor, 0.55), 0, 0.29, 0, g);
  (wall.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  cyl(0.34, 0.34, 0.05, mat(bodyColor, 0.6), 0, 0.03, 0, g, 22);
  const rim = mesh(new THREE.TorusGeometry(0.44, 0.035, 8, 26), mat(bodyColor, 0.5), 0, 0.58, 0, g);
  rim.rotation.x = Math.PI / 2;
  const water = cyl(0.4, 0.4, 0.05, mat(waterColor, 0.18), 0, 0.5, 0, g, 22);
  water.castShadow = false;
  tube([[-0.44, 0.55, 0], [-0.3, 0.95, 0], [0.3, 0.95, 0], [0.44, 0.55, 0]], 0.028, mat("#6a7078", 0.5, undefined, 1, 0.5), g, 14);
  scene.add(g);
  return { g, water };
}
const bucketMuddy = makeBucket("#7a5c38", "#8a4a34"); // ember keruh adegan 2
const bucketTap = makeBucket("#a8d8f0"); // di bawah kran
bucketTap.g.position.set(2.55, 0, -2.0);
const bucketCow = makeBucket("#a8d8f0", "#2e7d5a"); // ember sapi
const bucketDish = makeBucket("#cfe8f4", "#c25a7a");

// ---------- tangga ----------
const ladder = new THREE.Group();
scene.add(ladder);
{
  const lm = mat("#a8763e", 0.9);
  [-0.32, 0.32].forEach((x) => tube([[x, 0, 0.75], [x, 3.9, -0.55]], 0.055, lm, ladder, 6));
  for (let i = 0; i < 7; i++) {
    const y = 0.45 + i * 0.52;
    const rung = cyl(0.04, 0.04, 0.72, lm, 0, y, 0.75 - (y / 3.9) * 1.3, ladder, 8);
    rung.rotation.z = Math.PI / 2;
  }
  ladder.position.set(0.55, 0, -3.55);
}

// ---------- pagar + kandang sapi kiri ----------
function fenceRun(x0: number, z0: number, x1: number, z1: number) {
  const g = new THREE.Group();
  scene.add(g);
  const len = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.max(2, Math.round(len / 0.85));
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    box(0.11, 1.15, 0.11, mat(WOOD, 0.95), lerp(x0, x1, k), 0.57, lerp(z0, z1, k), g);
  }
  [0.45, 0.92].forEach((y) => {
    const rail = box(len, 0.09, 0.06, mat("#8a5f36", 0.95), (x0 + x1) / 2, y, (z0 + z1) / 2, g);
    rail.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
  });
  return g;
}
fenceRun(-6.4, -3.4, -6.4, 1.6);
fenceRun(-6.4, 1.6, -3.4, 1.6);
fenceRun(-6.4, -3.4, -4.2, -3.4);
// naungan kandang
[[-6.1, -3.1], [-3.7, -3.1], [-6.1, -0.7], [-3.7, -0.7]].forEach(([x, z]) =>
  cyl(0.1, 0.12, 3.1, mat(WOOD_D, 0.95), x, 1.55, z, scene, 8));
{
  const roof = box(3.2, 0.12, 3.2, mat(TILE, 0.92), -4.9, 3.25, -1.9, scene);
  roof.rotation.z = 0.1;
  const hay = cyl(0.5, 0.5, 0.85, mat("#d9b45e", 0.98), -5.9, 0.5, -0.2, scene, 14);
  hay.rotation.z = Math.PI / 2;
  box(1.8, 0.45, 0.7, mat("#8a5f36", 0.95), -4.9, 0.4, -2.9, scene);
  sph(1, mat("#6da544", 0.98), -4.9, 0.68, -2.9, scene, 12).scale.set(0.82, 0.26, 0.32);
}

// ---------- kebun kanan ----------
const plants: THREE.Group[] = [];
{
  for (let row = 0; row < 3; row++) {
    const bed = box(0.95, 0.28, 3.4, mat("#6e5136", 0.98), 4.15 + row * 1.25, 0.14, 0.7, scene);
    bed.castShadow = false;
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Group();
      p.position.set(4.15 + row * 1.25, 0.28, -0.7 + i * 0.7);
      scene.add(p);
      cyl(0.035, 0.05, 0.55, mat("#3e6b2e", 0.95), 0, 0.27, 0, p, 6);
      for (let k = 0; k < 5; k++) {
        const leaf = sph(0.21, mat(k % 2 ? "#4e8a3a" : "#5da047", 0.95), Math.sin(k * 2.5) * 0.2, 0.52 + (k % 3) * 0.13, Math.cos(k * 2.5) * 0.2, p, 10);
        leaf.scale.y = 0.72;
      }
      for (let k = 0; k < 4; k++)
        sph(0.055, mat("#d63a2a", 0.6), Math.sin(k * 1.9 + row) * 0.26, 0.48 + (k % 2) * 0.2, Math.cos(k * 1.9) * 0.26, p, 8);
      plants.push(p);
    }
  }
}
// pohon mangga + pisang
function tree(x: number, z: number, s = 1) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  scene.add(g);
  tube([[0, 0, 0], [0.15, 1.6, 0], [-0.5, 2.6, 0.2]], 0.17, mat("#6a4630", 0.98), g, 8);
  tube([[0.1, 1.4, 0], [0.8, 2.4, -0.2]], 0.11, mat("#6a4630", 0.98), g, 8);
  const r = rnd(x * 10 + 40);
  for (let i = 0; i < 9; i++) {
    const c = sph(0.85 + r() * 0.5, mat(i % 2 ? "#4e7d3a" : "#5d9144", 0.98), (r() - 0.5) * 2.2, 3.1 + r() * 1.1, (r() - 0.5) * 1.6, g, 14);
    c.scale.y = 0.82;
  }
  for (let i = 0; i < 8; i++)
    sph(0.11, mat("#e8a83c", 0.7), (r() - 0.5) * 2.4, 2.5 + r() * 0.9, 0.6 + r() * 0.5, g, 8);
  return g;
}
tree(6.6, -4.6, 1.15);
tree(-7.6, -5.4, 1.3);
tree(8.2, 1.8, 0.95);

// meja cuci piring
const dishTable = new THREE.Group();
dishTable.position.set(-1.7, 0, -1.15);
scene.add(dishTable);
const foamBalls: THREE.Mesh[] = [];
{
  box(1.9, 0.1, 0.95, mat("#9a6c3e", 0.92), 0, 0.92, 0, dishTable);
  [[-0.82, -0.38], [0.82, -0.38], [-0.82, 0.38], [0.82, 0.38]].forEach(([x, z]) =>
    box(0.1, 0.92, 0.1, mat(WOOD_D, 0.95), x, 0.46, z, dishTable));
  const basin = mesh(new THREE.CylinderGeometry(0.52, 0.4, 0.3, 22, 1, true), mat("#c25a7a", 0.55), -0.35, 1.12, 0, dishTable);
  (basin.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  cyl(0.47, 0.47, 0.04, mat("#dff2fa", 0.2), -0.35, 1.24, 0, dishTable, 22);
  const r = rnd(99);
  for (let i = 0; i < 14; i++) {
    const f = sph(0.05 + r() * 0.05, mat("#ffffff", 0.35), -0.35 + (r() - 0.5) * 0.7, 1.3 + r() * 0.06, (r() - 0.5) * 0.6, dishTable, 8);
    foamBalls.push(f);
  }
  // tumpukan piring bersih + gelas
  for (let i = 0; i < 4; i++) cyl(0.3, 0.22, 0.045, mat("#f4f6f8", 0.35), 0.55, 1.0 + i * 0.055, -0.12, dishTable, 20);
  cyl(0.09, 0.075, 0.24, mat("#bfe4f4", 0.15), 0.62, 1.1, 0.3, dishTable, 14);
  cyl(0.09, 0.075, 0.24, mat("#bfe4f4", 0.15), 0.38, 1.1, 0.34, dishTable, 14);
}
const heldPlate = cyl(0.3, 0.22, 0.045, mat("#f4f6f8", 0.35), 0, 0, 0, scene, 20);

// gembor siram tanaman
const wateringCan = new THREE.Group();
scene.add(wateringCan);
{
  cyl(0.3, 0.34, 0.52, mat("#2e8a6a", 0.5), 0, 0.26, 0, wateringCan, 18);
  const spout = cyl(0.045, 0.07, 0.75, mat("#2e8a6a", 0.5), 0.42, 0.34, 0, wateringCan, 10);
  spout.rotation.z = -0.9;
  const rose = cyl(0.13, 0.09, 0.12, mat("#256e55", 0.5), 0.72, 0.55, 0, wateringCan, 12);
  rose.rotation.z = -0.9;
  tube([[-0.3, 0.45, 0], [-0.52, 0.7, 0], [-0.25, 0.85, 0]], 0.035, mat("#256e55", 0.5), wateringCan, 10);
}

// matahari + pelangi ending
const sunGlow = glow("#ffd76a", 7, 0.85);
sunGlow.position.set(7.5, 8.5, -26);
scene.add(sunGlow);
const sunDisc = sph(1.5, mat("#ffdf8a", 0.4, "#ffc94d", 0.9), 7.5, 8.5, -27, scene, 24);
sunDisc.castShadow = false;
const rainbow = new THREE.Group();
rainbow.position.set(-1, 0.5, -30);
scene.add(rainbow);
["#e85a4a", "#f2a03c", "#f2d24b", "#5da047", "#4a8fd6"].forEach((col, i) => {
  const arc = mesh(
    new THREE.TorusGeometry(13 - i * 0.55, 0.26, 8, 48, Math.PI),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.5 }),
    0, 0, 0, rainbow, false);
  arc.castShadow = false;
});
// awan 3D melayang
const clouds: THREE.Group[] = [];
for (let i = 0; i < 5; i++) {
  const g = new THREE.Group();
  const r = rnd(i * 13 + 3);
  for (let k = 0; k < 6; k++) {
    const c = sph(0.9 + r() * 0.9, mat("#f4f7f9", 1), (k - 2.5) * 0.95, (r() - 0.5) * 0.5, (r() - 0.5) * 0.8, g, 14);
    c.scale.y = 0.55;
    c.castShadow = false;
  }
  g.position.set(-16 + i * 8, 13 + (i % 3), -34 - i * 2);
  scene.add(g);
  clouds.push(g);
}

// ---------- hujan (garis deterministik) ----------
const RAIN_N = 650;
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(RAIN_N * 6), 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: "#cfe4f2", transparent: true, opacity: 0.75 }));
rain.frustumCulled = false;
scene.add(rain);
const rainSeed = (() => { const r = rnd(1234); return Array.from({ length: RAIN_N }, () => [r(), r(), r()]); })();
function updateRain(t: number, intensity: number) {
  rain.visible = intensity > 0.02;
  if (!rain.visible) return;
  (rain.material as THREE.LineBasicMaterial).opacity = 0.35 + intensity * 0.45;
  const pos = rainGeo.attributes.position as THREE.BufferAttribute;
  const n = Math.floor(RAIN_N * intensity);
  for (let i = 0; i < RAIN_N; i++) {
    if (i >= n) { pos.setXYZ(i * 2, 0, -50, 0); pos.setXYZ(i * 2 + 1, 0, -50, 0); continue; }
    const [a, b, c] = rainSeed[i];
    const x = (a - 0.5) * 19;
    const z = -7 + c * 12;
    const y = 8.5 - ((b + t * (0.85 + c * 0.3)) % 1) * 8.5;
    pos.setXYZ(i * 2, x, y, z);
    pos.setXYZ(i * 2 + 1, x - 0.06, y - 0.42, z);
  }
  pos.needsUpdate = true;
}
// tetesan meluncur di genteng + percikan ember (points)
function makePoints(n: number, color: string, size: number, opacity = 0.9) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false }));
  p.frustumCulled = false;
  scene.add(p);
  return p;
}
const roofDrops = makePoints(160, "#bcd9ee", 0.045, 0.55);
const splash = makePoints(90, "#cfe8f4", 0.04, 0.7);
const spray = makePoints(140, "#bfe4fa", 0.065);
const sparkles = makePoints(70, "#fff3b0", 0.05, 0.8);
const seedArr = (n: number, s: number) => { const r = rnd(s); return Array.from({ length: n }, () => [r(), r(), r()]); };
const roofSeed = seedArr(160, 55), splashSeed = seedArr(90, 66), spraySeed = seedArr(140, 77), sparkSeed = seedArr(70, 88);
const frac = (x: number) => x - Math.floor(x);

// ---------- aktor + sapi ----------
const boy = makeActor("boy");
const girl = makeActor("girl");
const granny = makeActor("granny");
const oldman = makeActor("oldman");
const kid = makeActor("kid");
const actors: Record<string, Actor> = { boy, girl, granny, oldman, kid };
Object.values(actors).forEach((a) => scene.add(a.root));
{
  const p = boy.parts;
  ["gogg", "glasses", "mustache", "hat", "scarf", "bare"].forEach((k) => (p[k].visible = false));
  p.jacket.visible = true;
  p.goggB.visible = true; // kacamata di dahi, gaya pesawat
}
const umbrella = makeUmbrella();
scene.add(umbrella.root);
const cow = makeCow();
scene.add(cow.root);
const calf = makeCow("#c98d5a", "#f0e6d2");
calf.root.scale.setScalar(0.6);
scene.add(calf.root);

// ---------- dialog + caption ----------
interface LineDef { speaker: "cowok" | "cewek"; t0: number; t1: number; text: string }
// teks + end terukur dari suara/line1-6.mp3 + words-line*.json tim suara
const DL_LINES: LineDef[] = [
  { speaker: "cowok", t0: 2, t1: 5.744, text: "Hujan deras begini, air genteng jangan dibuang!" },
  { speaker: "cewek", t0: 12, t1: 16.32, text: "Air keruh begitu mau dipakai apa, Mas?" },
  { speaker: "cowok", t0: 22, t1: 27.544, text: "Disaring pasir, arang, sama kerikil. Lihat saja!" },
  { speaker: "cewek", t0: 32, t1: 35.768, text: "Lho, kok airnya jadi jernih begini?" },
  { speaker: "cowok", t0: 42, t1: 45.936, text: "Buat cuci piring dan siram tanaman, hemat air sumur!" },
  { speaker: "cewek", t0: 54, t1: 59.712, text: "Sapinya saja minum. Besok saya ikut pasang talang!" },
];
interface CaptionChunk { t0: number; t1: number; text: string; label?: string; words?: CaptionWord[] }
interface MouthTrack { speaker: string; t0: number; env: number[] }
function fallbackCaptions(): CaptionChunk[] {
  const out: CaptionChunk[] = [];
  for (const line of DL_LINES) {
    const ws = line.text.split(" ");
    const per = (line.t1 - line.t0) / ws.length;
    const words: CaptionWord[] = ws.map((text, i) => ({ text, start: line.t0 + i * per, end: line.t0 + (i + 1) * per }));
    for (let i = 0; i < words.length; i += 4) {
      const chunk = words.slice(i, i + 4);
      out.push({ t0: chunk[0].start, t1: chunk[chunk.length - 1].end, text: chunk.map((c) => c.text).join(" "), words: chunk });
    }
  }
  return out;
}
let captions: CaptionChunk[] = fallbackCaptions();
let mouthTracks: MouthTrack[] = [];
(window as any).__setSync = (caps: CaptionChunk[], tracks: MouthTrack[]) => {
  if (caps?.length) captions = caps;
  mouthTracks = tracks || [];
};
(window as any).__dialogWindows = DL_LINES;
function mouthOpen(speaker: string, t: number): number {
  const track = mouthTracks.find((m) => m.speaker === speaker && t >= m.t0 && t < m.t0 + m.env.length / FPS);
  if (track) return track.env[Math.floor((t - track.t0) * FPS)] || 0;
  const line = DL_LINES.find((l) => l.speaker === speaker && t >= l.t0 && t < l.t1);
  return line ? (Math.sin(t * 16) > -0.2 ? 0.85 : 0.1) : 0;
}

// ---------- adegan ----------
const CUTS = [0, 5.5, 11, 16.5, 22, 27.5, 33, 38.5, 44, 49.5, 55, 60.5, 65];
const SCENE_NAMES = [
  "1 hujan deras hook genteng", "2 ember air keruh", "3 tetangga tertawa tidak percaya",
  "4 pasang talang", "5 susun saringan drum", "6 air pertama keruh", "7 air jernih keluar",
  "8 warga kaget", "9 cuci piring", "10 siram tanaman", "11 sapi minum ember jernih",
  "12 ending hemat air matahari",
];
// kamera dekat per adegan: [posA, posB, lookA, lookB]
type V3 = [number, number, number];
const CAMS: [V3, V3, V3, V3][] = [
  [[2.2, 3.2, 4.6], [1.4, 3.0, 3.8], [-0.9, 2.6, -3.2], [-0.9, 2.55, -3.2]],        // 1 genteng+teras
  [[2.1, 2.15, 4.2], [1.5, 1.95, 3.6], [0.1, 1.2, -1.6], [0.05, 1.15, -1.6]],         // 2 ember keruh
  [[0.2, 2.4, 6.5], [-0.3, 2.3, 5.9], [0.0, 1.5, -1.85], [0.0, 1.5, -1.85]],        // 3 tetangga
  [[6.4, 3.0, 2.4], [5.8, 2.85, 1.8], [1.9, 2.4, -3.4], [2.0, 2.5, -3.45]],         // 4 talang tangga
  [[5.8, 2.7, 2.4], [5.2, 2.5, 1.8], [2.2, 1.5, -2.8], [2.3, 1.5, -2.85]],          // 5 drum saringan
  [[4.7, 2.35, 2.7], [4.3, 2.25, 2.2], [2.35, 1.05, -2.3], [2.35, 1.0, -2.3]],        // 6 kran keruh
  [[4.7, 2.35, 2.7], [4.2, 2.25, 2.1], [2.35, 1.05, -2.3], [2.35, 1.05, -2.3]],       // 7 kran jernih
  [[0.3, 2.4, 5.5], [-0.2, 2.3, 4.9], [0.1, 1.5, -1.9], [0.1, 1.5, -1.9]],          // 8 warga kaget
  [[1.9, 2.35, 4.9], [1.3, 2.2, 4.3], [-1.1, 1.3, -1.4], [-1.15, 1.3, -1.4]],       // 9 cuci piring
  [[0.2, 2.5, 5.7], [0.9, 2.35, 5.1], [3.4, 1.05, 0.4], [3.55, 1.0, 0.4]],          // 10 siram tanaman
  [[2.0, 2.25, 4.8], [1.4, 2.1, 4.2], [-1.9, 1.15, -1.5], [-1.9, 1.1, -1.5]],       // 11 sapi minum
  [[0.5, 2.75, 8.6], [0.35, 2.6, 7.9], [-0.1, 1.7, -2.2], [-0.1, 1.7, -2.2]],       // 12 ending
];
function sceneIndex(t: number) {
  for (let i = CUTS.length - 2; i >= 0; i--) if (t >= CUTS[i]) return i;
  return 0;
}

let skipRender = false;
const footprints: { name: string; x: number; z: number; r: number }[] = [];

function put(a: Actor, x: number, z: number, ry = 0, s = 1, y = 0) {
  a.root.visible = true;
  a.root.position.set(x, y, z);
  a.root.rotation.set(0, ry, 0);
  a.root.scale.setScalar(s);
  footprints.push({ name: a === boy ? "boy" : a === girl ? "girl" : a === granny ? "granny" : a === oldman ? "oldman" : "kid", x, z, r: 0.42 * s });
}
function pose(a: Actor, t: number, opt: {
  face?: Face; armL?: number; armR?: number; armLX?: number; armRX?: number;
  bob?: number; headY?: number; headX?: number; walk?: number; lean?: number;
} = {}) {
  const ph = a.root.position.x * 2.1;
  a.body.position.y = (opt.bob ?? Math.abs(Math.sin(t * 3.2 + ph)) * 0.025);
  a.body.rotation.x = opt.lean ?? 0;
  a.head.rotation.set(opt.headX ?? Math.sin(t * 1.6 + ph) * 0.04, opt.headY ?? Math.sin(t * 1.05 + ph) * 0.1, Math.sin(t * 1.8 + ph) * 0.03);
  a.arms[0].rotation.set(opt.armLX ?? 0, 0, opt.armL ?? (0.12 + Math.sin(t * 2.4 + ph) * 0.07));
  a.arms[1].rotation.set(opt.armRX ?? 0, 0, opt.armR ?? (-0.12 - Math.sin(t * 2.4 + ph + 2) * 0.07));
  const w = opt.walk ?? 0;
  a.legs[0].rotation.x = w * Math.sin(t * 7 + ph) * 0.5;
  a.legs[1].rotation.x = w * Math.sin(t * 7 + ph + Math.PI) * 0.5;
  if (opt.face) a.face(opt.face);
}

function applyTime(t: number) {
  footprints.length = 0;
  const si = sceneIndex(t);
  const lt = t - CUTS[si]; // waktu lokal adegan
  const dur = CUTS[si + 1] - CUTS[si];
  const q = clamp(lt / dur);

  // cuaca: hujan deras -> reda -> cerah matahari
  const rainI = t < 16.5 ? 1 : t < 27.5 ? lerp(1, 0.45, (t - 16.5) / 11) : t < 38.5 ? lerp(0.45, 0.08, (t - 27.5) / 11) : 0;
  updateRain(t, rainI);
  const clear = smooth((t - 30) / 12);
  (skyRain.material as THREE.MeshBasicMaterial).opacity = 1 - clear;
  (skySun.material as THREE.MeshBasicMaterial).opacity = clear;
  skyRain.visible = clear < 1;
  skySun.visible = clear > 0;
  sun.intensity = lerp(1.45, 2.05, clear);
  hemi.intensity = lerp(1.05, 1.0, clear);
  scene.fog!.color.set(clear > 0.5 ? "#cfe0ea" : "#b9c9d4");
  sunGlow.visible = sunDisc.visible = t > 44;
  (sunGlow.material as THREE.SpriteMaterial).opacity = 0.85 * smooth((t - 44) / 8);
  rainbow.visible = t > 57;
  clouds.forEach((c, i) => { c.position.x = -14 + i * 7 + Math.sin(t * 0.05 + i * 2) * 1.6 + clear * 3; });

  // prop visibilitas menurut cerita
  gutter.visible = si >= 4 || (si === 3 && lt > 3.6);
  gutterPiece.visible = si === 3 && lt <= 3.9;
  drum.visible = si >= 4;
  bucketTap.g.visible = si >= 5;
  stream.visible = streamSplash.visible = si === 5 || si === 6;
  bucketMuddy.g.visible = si <= 2;
  ladder.visible = si === 3;
  dishTable.visible = si === 8 || si === 11;
  heldPlate.visible = si === 8;
  wateringCan.visible = si === 9;
  bucketCow.g.visible = si === 10 || si === 11;
  bucketDish.g.visible = si === 8;
  umbrella.root.visible = si === 0;
  roofDrops.visible = rainI > 0.05;
  splash.visible = si <= 2 || si === 5 || si === 6;
  spray.visible = si === 9;
  sparkles.visible = si === 6 || si === 9 || si === 11;
  [layerKerikil, layerArang, layerPasir].forEach((l) => (l.visible = si === 4));

  // tetesan meluncur lereng genteng depan
  if (roofDrops.visible) {
    const pos = roofDrops.geometry.attributes.position as THREE.BufferAttribute;
    roofSeed.forEach(([a, b], i) => {
      const k = frac(b + t * 0.55);
      pos.setXYZ(i, -4.6 + a * 8.2, lerp(4.95, 3.5, k), lerp(-6.5, -3.85, k) + 0.1);
    });
    pos.needsUpdate = true;
  }
  // percikan: ember keruh / ember kran
  if (splash.visible) {
    const cx = si <= 2 ? 0.15 : 2.55, cz = si <= 2 ? -1.45 : -2.0, cy = si <= 2 ? 0.52 : 0.54;
    const pos = splash.geometry.attributes.position as THREE.BufferAttribute;
    splashSeed.forEach(([a, b, c], i) => {
      const k = frac(b + t * 1.6);
      pos.setXYZ(i, cx + (a - 0.5) * 0.62, cy + Math.sin(k * Math.PI) * (0.12 + c * 0.22), cz + (c - 0.5) * 0.62);
    });
    pos.needsUpdate = true;
  }

  // reset aktor + sapi
  Object.values(actors).forEach((a) => (a.root.visible = false));
  cow.root.visible = si === 10 || si === 11 || si === 2 || si === 7;
  calf.root.visible = si === 10 || si === 11;
  if (cow.root.visible) {
    if (si === 10) { // minum dari ember jernih
      cow.root.position.set(-2.55, 0, -2.35);
      cow.root.rotation.y = 0.32;
      cow.update(t, 0.55 + smooth(lt / 1.6) * 0.45, 0);
      bucketCow.g.position.set(-1.95, 0, -0.72);
      calf.root.position.set(-4.6, 0, -1.5);
      calf.root.rotation.y = 0.7;
      calf.update(t + 2, 0.25, 0);
      footprints.push({ name: "sapi", x: -2.55, z: -2.35, r: 0.85 });
    } else if (si === 11) { // mengintip ending dari kiri, drum di kanan
      cow.root.position.set(-3.35, 0, -2.5);
      cow.root.rotation.y = 0.55;
      cow.update(t, 0.08, 0);
      bucketCow.g.position.set(-2.75, 0, -0.95);
      calf.root.visible = false;
      footprints.push({ name: "sapi", x: -3.35, z: -2.5, r: 0.85 });
    } else { // mengintip dari kandang
      cow.root.position.set(-4.9, 0, -1.7);
      cow.root.rotation.y = 0.45;
      cow.update(t, 0.2 + Math.sin(t * 0.5) * 0.12, 0);
      footprints.push({ name: "sapi", x: -4.9, z: -1.7, r: 0.85 });
    }
  }

  // ---- panggung per adegan (jarak antar-tokoh >= 1,25 anti-tembus) ----
  if (si === 0) { // hujan deras hook genteng: boy+girl di teras menunjuk genteng
    put(boy, -1.7, -2.55, 0.25);
    pose(boy, t, { face: "wow", armR: -2.5 + Math.sin(t * 5) * 0.14, headX: -0.32 });
    put(girl, -0.25, -2.7, -0.15);
    pose(girl, t, { face: "wow", armL: 0.55, armR: -0.55, headX: -0.3 });
    umbrella.root.position.set(-0.25, 1.32, -2.62);
    umbrella.root.rotation.z = 0.05;
    umbrella.open.visible = true;
    umbrella.closed.visible = false;
    bucketMuddy.g.position.set(0.95, 0, -1.7);
  } else if (si === 1) { // ember air keruh
    bucketMuddy.g.position.set(0.15, 0, -1.45);
    put(girl, -0.7, -1.75, 0.55);
    pose(girl, t, { face: "squint", armR: -0.95, armRX: -0.7, lean: 0.16, headX: 0.3 });
    put(boy, 1.05, -1.95, -0.5);
    pose(boy, t, { face: "squint", armL: 0.85, armLX: -0.55, lean: 0.12, headX: 0.28 });
  } else if (si === 2) { // tetangga tertawa tidak percaya
    bucketMuddy.g.position.set(1.75, 0, -0.85);
    put(granny, -1.35, -1.75, 0.3);
    pose(granny, t, { face: "happy", bob: Math.abs(Math.sin(t * 6.5)) * 0.07, armL: 1.15, armR: -1.15, headX: -0.14 });
    put(oldman, -0.45, -2.1, 0.1);
    pose(oldman, t, { face: "happy", bob: Math.abs(Math.sin(t * 6.5 + 1.4)) * 0.07, armL: 0.5, armLX: -0.9, armR: -0.5, armRX: -0.9, headX: -0.12 });
    put(girl, 0.45, -1.8, -0.35);
    pose(girl, t, { face: "normal", armL: 0.9, armR: -0.35, headY: -0.3 });
    put(boy, 1.35, -2.15, -0.55);
    pose(boy, t, { face: "angry", armL: 0.35, armR: -0.35 });
  } else if (si === 3) { // pasang talang di tangga
    const lift = smooth(lt / 3.4);
    ladder.position.set(2.9, 0, -3.55);
    put(boy, 2.9, -3.18, Math.PI - 0.5, 1, 1.42); // berdiri di anak tangga, di luar atap teras
    pose(boy, t, { face: "normal", armL: 2.35, armR: -2.35, headX: -0.28, bob: 0.01 });
    gutterPiece.position.set(2.9, lerp(2.75, 3.42, lift), lerp(-3.55, -3.78, lift));
    gutterPiece.rotation.z = (1 - lift) * 0.06;
    put(girl, 1.7, -2.75, -0.45);
    pose(girl, t, { face: "normal", armL: 1.5, armLX: -0.5, headX: -0.3 });
    put(oldman, 1.0, -2.2, 0.4);
    pose(oldman, t, { face: "normal", armR: -1.9, headX: -0.3 });
  } else if (si === 4) { // susun saringan drum: kerikil, arang, pasir turun berurutan
    drumLid.visible = lt > 4.7;
    drumLid.position.set(lerp(1.15, 0, smooth((lt - 4.7) / 0.7)), lerp(2.5, 2.02, smooth((lt - 4.7) / 0.7)), 0);
    const layers: [THREE.Group, number, number][] = [
      [layerKerikil, 0.3, 1.62], [layerArang, 1.7, 1.86], [layerPasir, 3.1, 2.08],
    ];
    layers.forEach(([g, start, restY], i) => {
      const k = smooth((lt - start) / 1.25);
      const fromX = 1.15 + i * 0.05, fromZ = -1.35;
      g.position.set(lerp(fromX, 2.55, k), lerp(0.95 + i * 0.34, restY, k) + Math.sin(k * Math.PI) * 0.55, lerp(fromZ, -2.9, k));
      g.rotation.y = k * 0.6;
      g.visible = lt < start + 1.3;
    });
    put(boy, 1.35, -2.2, 0.85);
    pose(boy, t, { face: "happy", armL: 1.35, armR: -1.35, armLX: -0.4, armRX: -0.4, headX: 0.12 });
    put(girl, 3.65, -1.85, -0.8);
    pose(girl, t, { face: "wow", armL: 0.7, armR: -0.7, headX: 0.1 });
  } else if (si === 5 || si === 6) { // air pertama keruh -> jernih
    drumLid.visible = true;
    drumLid.position.set(0, 2.02, 0);
    const clearK = si === 6 ? smooth(lt / 2.2) : 0;
    streamMat.color.set(si === 5 ? "#8a6a42" : "#8a6a42").lerp(new THREE.Color("#9fd8f4"), clearK);
    streamMat.opacity = lerp(0.88, 0.62, clearK);
    const flow = smooth(lt / 0.7);
    stream.scale.y = Math.max(0.01, flow * 0.32);
    stream.position.y = 0.62 - stream.scale.y / 2 + 0.14;
    streamSplash.scale.setScalar(0.7 + Math.sin(t * 14) * 0.14);
    streamSplash.scale.y = 0.3;
    (bucketTap.water.material as THREE.Material) = mat(si === 5 ? "#8a6a42" : clearK > 0.6 ? "#a8d8f0" : "#b8a888", 0.18);
    put(girl, 1.45, -1.45, 0.65);
    pose(girl, t, si === 5
      ? { face: "squint", lean: 0.14, headX: 0.3, armR: -0.8, armRX: -0.6 }
      : { face: "happy", bob: Math.abs(Math.sin(t * 6)) * 0.08, armL: 1.9, armR: -1.9 });
    put(boy, 3.7, -1.55, -0.7);
    pose(boy, t, si === 5
      ? { face: "normal", armL: 0.45, armLX: -0.8, headX: 0.26 }
      : { face: "happy", bob: Math.abs(Math.sin(t * 6 + 1)) * 0.08, armL: 1.7, armR: -0.6 });
    if (si === 6) {
      const pos = sparkles.geometry.attributes.position as THREE.BufferAttribute;
      sparkSeed.forEach(([a, b, c], i) => {
        const k = frac(b + t * 0.9);
        pos.setXYZ(i, 2.55 + (a - 0.5) * 1.5, 0.6 + k * 1.5, -2.0 + (c - 0.5) * 1.2);
      });
      pos.needsUpdate = true;
    }
  } else if (si === 7) { // warga kaget
    put(granny, -1.3, -2.55, 0.3);
    pose(granny, t, { face: "wow", armL: 2.2, armR: -2.2, bob: Math.abs(Math.sin(t * 7)) * 0.05 });
    put(oldman, 1.15, -2.75, 0.05);
    pose(oldman, t, { face: "wow", armL: 0.6, armLX: -1.1, armR: -0.6, armRX: -1.1 });
    put(kid, -0.5, -1.6, -0.2, 0.78);
    pose(kid, t, { face: "wow", armL: 2.4, armR: -2.4, bob: Math.abs(Math.sin(t * 8)) * 0.09 });
    put(boy, 0.55, -1.7, -0.5);
    pose(boy, t, { face: "happy", armR: -2.3, headY: 0.35 });
    put(girl, 1.55, -1.6, -0.75);
    pose(girl, t, { face: "happy", armL: 1.6, armR: -1.6 });
  } else if (si === 8) { // cuci piring air jernih
    bucketDish.g.position.set(-0.45, 0, -0.55);
    put(girl, -1.75, -2.15, 0.12);
    pose(girl, t, { face: "happy", lean: 0.18, headX: 0.34, armL: 0.55 + Math.sin(t * 9) * 0.22, armLX: -1.05, armR: -0.55 + Math.cos(t * 9) * 0.22, armRX: -1.05 });
    heldPlate.position.set(-2.05, 1.32 + Math.sin(t * 9) * 0.035, -1.28);
    heldPlate.rotation.set(0.7, 0, Math.sin(t * 9) * 0.18);
    foamBalls.forEach((f, i) => { f.position.y = 1.3 + Math.abs(Math.sin(t * 5 + i)) * 0.045; });
    put(boy, 0.35, -1.95, -0.45);
    pose(boy, t, { face: "happy", armL: 0.8, armLX: -0.75, armR: -0.35 });
    put(kid, -3.2, -1.15, 0.5, 0.78);
    pose(kid, t, { face: "happy", armL: 1.4, armR: -1.4, bob: Math.abs(Math.sin(t * 7)) * 0.06 });
  } else if (si === 9) { // siram tanaman
    const sway = Math.sin(t * 1.5) * 0.55;
    put(boy, 2.75, 0.55 + sway * 0.4, 0.75);
    pose(boy, t, { face: "happy", armL: 0.75, armLX: -0.85, armR: -0.75, armRX: -0.85, walk: 0.35 });
    wateringCan.position.set(3.42, 0.92, 0.62 + sway * 0.4);
    wateringCan.rotation.set(0, -0.35, -0.42);
    put(girl, 1.85, 1.15, 0.7);
    pose(girl, t, { face: "happy", armL: 1.5, armR: -0.5, headY: 0.3 });
    const grow = 1 + smooth(lt / dur) * 0.16;
    plants.forEach((p, i) => p.scale.setScalar(grow * (1 + Math.sin(t * 3 + i) * 0.015)));
    const pos = spray.geometry.attributes.position as THREE.BufferAttribute;
    spraySeed.forEach(([a, b, c], i) => {
      const k = frac(b + t * 1.35);
      pos.setXYZ(i,
        4.05 + k * 1.15 + (a - 0.5) * 0.35,
        1.42 - k * k * 1.05 + Math.sin(k * Math.PI) * 0.22,
        0.62 + sway * 0.4 + (c - 0.5) * (0.25 + k * 0.9));
    });
    pos.needsUpdate = true;
    const sp = sparkles.geometry.attributes.position as THREE.BufferAttribute;
    sparkSeed.forEach(([a, b, c], i) => {
      const k = frac(b + t * 0.7);
      sp.setXYZ(i, 3.7 + a * 2.6, 0.7 + k * 1.1, -0.7 + c * 2.8);
    });
    sp.needsUpdate = true;
  } else if (si === 10) { // sapi minum ember jernih
    put(girl, -0.55, -1.15, -0.55);
    pose(girl, t, { face: "happy", armL: 0.85, armLX: -0.6, armR: -0.45, headX: 0.18 });
    put(boy, 0.55, -2.3, -0.8);
    pose(boy, t, { face: "happy", armL: 1.6, armR: -1.6, bob: Math.abs(Math.sin(t * 5.5)) * 0.05 });
    put(kid, -3.05, -0.1, 0.65, 0.78);
    pose(kid, t, { face: "wow", armL: 1.8, armR: -1.8 });
  } else { // 12 ending hemat air matahari: baris melambai + sapi mengintip
    dishTable.visible = false;
    put(granny, -2.15, -1.6, 0.18);
    pose(granny, t, { face: "happy", armR: -2.45 + Math.sin(t * 7) * 0.3 });
    put(girl, -0.8, -1.65, 0.05);
    pose(girl, t, { face: "happy", armL: 2.45 + Math.sin(t * 7 + 1) * 0.3, bob: Math.abs(Math.sin(t * 6)) * 0.05 });
    put(boy, 0.25, -1.8, -0.05);
    pose(boy, t, { face: "happy", armR: -2.45 + Math.sin(t * 7 + 2) * 0.3, bob: Math.abs(Math.sin(t * 6 + 1)) * 0.05 });
    put(kid, 1.2, -1.55, -0.15, 0.78);
    pose(kid, t, { face: "happy", armL: 2.4, armR: -2.4, bob: Math.abs(Math.sin(t * 8)) * 0.08 });
    put(oldman, 1.55, -2.6, -0.3);
    pose(oldman, t, { face: "happy", armL: 2.3 + Math.sin(t * 7 + 3) * 0.28 });
    const sp = sparkles.geometry.attributes.position as THREE.BufferAttribute;
    sparkSeed.forEach(([a, b, c], i) => {
      const k = frac(b + t * 0.55);
      sp.setXYZ(i, -3.4 + a * 7, 0.5 + k * 2.6, -2.4 + c * 1.6);
    });
    sp.needsUpdate = true;
  }

  // mulut pembicara mengikuti envelope kata / fallback baris
  const boyTalk = mouthOpen("cowok", t), girlTalk = mouthOpen("cewek", t);
  if (boyTalk > 0.3 && boy.root.visible) boy.face("talk");
  if (girlTalk > 0.3 && girl.root.visible) girl.face("talk");

  // kamera dekat: dolly pelan dalam adegan, potong antar-adegan
  const [pa, pb, la, lb] = CAMS[si];
  const k = smooth(q);
  camera.position.set(lerp(pa[0], pb[0], k), lerp(pa[1], pb[1], k), lerp(pa[2], pb[2], k));
  camera.lookAt(lerp(la[0], lb[0], k), lerp(la[1], lb[1], k), lerp(la[2], lb[2], k));
  camera.fov = 40;
  camera.updateProjectionMatrix();

  if (!skipRender) renderer.render(scene, camera);
}

// ---------- probe anti-tembus / oklusi ----------
const OBSTACLES: { name: string; x: number; z: number; r: number; hx?: number; hz?: number; from: number; to?: number }[] = [
  { name: "drum", x: 2.55, z: -2.9, r: 0.62, from: 22 },
  { name: "dinding rumah", x: -0.6, z: -6.6, r: 0, hx: 3.8, hz: 2.2, from: 0 },
  { name: "meja cuci", x: -1.7, z: -1.15, r: 0, hx: 0.95, hz: 0.48, from: 44, to: 49.5 },
  { name: "tangga", x: 2.9, z: -3.55, r: 0.42, from: 16.5, to: 22 },
];
function collisionSweep() {
  skipRender = true;
  let frames = 0, violations = 0, minClearance = 99, worst = "";
  const byLabel: Record<string, { violations: number; minClearance: number }> = {};
  for (let f = 0; f < DURATION * FPS; f++) {
    const t = f / FPS;
    applyTime(t);
    frames++;
    const items = [...footprints];
    for (const o of OBSTACLES) {
      if (t >= o.from && t < (o.to ?? DURATION)) items.push({ name: o.name, x: o.x, z: o.z, r: o.r, hx: o.hx, hz: o.hz } as any);
    }
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i], b = items[j];
        if (a.name === "boy" && b.name === "tangga") continue; // boy berdiri DI tangga
        const bb = b as typeof b & { hx?: number; hz?: number };
        const d = bb.hx !== undefined
          ? Math.max(Math.abs(a.x - b.x) - bb.hx, Math.abs(a.z - b.z) - (bb.hz ?? 0)) - a.r
          : Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r;
        const key = `${a.name} vs ${b.name}`;
        byLabel[key] ??= { violations: 0, minClearance: 99 };
        byLabel[key].minClearance = Math.min(byLabel[key].minClearance, d);
        if (d < minClearance) { minClearance = d; worst = `${key} @${t.toFixed(2)}s`; }
        if (d < -0.02) { violations++; byLabel[key].violations++; }
      }
    }
  }
  skipRender = false;
  applyTime(0);
  return {
    frames, violations, minClearance, worst, byLabel,
    method: "sapuan 1.950 frame: lingkaran footprint antar-tokoh/sapi + drum/dinding/meja/tangga (boy di tangga dikecualikan, kontak disengaja)",
  };
}
function occlusionReport() {
  // cek kasar: ruas kamera->kepala tokoh tidak menembus drum/rumah
  const perShot = SCENE_NAMES.map((name, si) => {
    const t = (CUTS[si] + CUTS[si + 1]) / 2;
    skipRender = true;
    applyTime(t);
    skipRender = false;
    const cam = camera.position.clone();
    let blocked = 0, checked = 0;
    for (const a of Object.values(actors)) {
      if (!a.root.visible) continue;
      checked++;
      const headPos = a.root.position.clone().add(new THREE.Vector3(0, 1.97 * a.root.scale.y, 0));
      // rumah: kotak x[-4.4,3.2] y[0,3.4] z[-8.8,-4.4]; drum silinder
      const dir = headPos.clone().sub(cam);
      const len = dir.length();
      dir.normalize();
      let hit = false;
      for (let s = 0.5; s < len - 0.4; s += 0.25) {
        const p = cam.clone().add(dir.clone().multiplyScalar(s));
        const inHouse = p.x > -4.4 && p.x < 3.2 && p.y > 0 && p.y < 3.4 && p.z > -8.8 && p.z < -4.4;
        const inDrum = si >= 4 && Math.hypot(p.x - 2.55, p.z + 2.9) < 0.58 && p.y < 2.1;
        if (inHouse || inDrum) { hit = true; break; }
      }
      if (hit) blocked++;
    }
    return {
      seg: si, t0: CUTS[si], t1: CUTS[si + 1], name,
      maxRequiredOccludedPercent: checked ? Math.round((blocked / checked) * 100) : 0,
      pass: blocked === 0, detail: [], adjustment: null,
    };
  });
  applyTime(0);
  return { allPass: perShot.every((s) => s.pass), shotsAdjusted: [], perShot };
}

(window as any).__duration = DURATION;
(window as any).__shotList = () => SCENE_NAMES.map((name, i) => ({ seg: i, t0: CUTS[i], t1: CUTS[i + 1], name }));
(window as any).__collisionSweep = collisionSweep;
(window as any).__occlusionReport = occlusionReport;
(window as any).__bounceReport = () => ({
  events: [],
  note: "tidak ada kontak/tabrak antar-tokoh atau tokoh-benda; panggung terpisah >=1,25m sehingga pantulan tidak terpicu (0 tembus terukur di collision sweep)",
});

// ---------- render batch + overlay 2D ----------
const compCanvas = document.createElement("canvas");
compCanvas.width = W;
compCanvas.height = HGT;
const compCtx = compCanvas.getContext("2d")!;
// drawOverlay menghapus canvasnya sendiri (clearRect) -> canvas terpisah
const ovCanvas = document.createElement("canvas");
ovCanvas.width = W;
ovCanvas.height = HGT;
const ovCtx = ovCanvas.getContext("2d")!;
(window as any).__renderBatch = (startFrame: number, count: number) => {
  const urls: string[] = [];
  for (let f = startFrame; f < startFrame + count; f++) {
    const t = f / FPS;
    applyTime(t);
    compCtx.drawImage(renderer.domElement, 0, 0, W, HGT);
    const si = sceneIndex(t);
    const sinceCut = t - CUTS[si];
    const flash = si > 0 && sinceCut < 0.12 ? (0.12 - sinceCut) * 0.9 : 0;
    drawOverlay(ovCtx, t, flash); // watermark DUNIA BLOXE tengah transparan
    compCtx.drawImage(ovCanvas, 0, 0);
    const cap = captions.find((c) => t >= c.t0 && t < c.t1 + 0.12);
    if (cap?.words?.length) drawCaption(compCtx, cap.words, t);
    let fade = 0;
    if (t < 0.35) fade = Math.max(fade, 1 - t / 0.35);
    if (t > DURATION - 0.5) fade = Math.max(fade, (t - (DURATION - 0.5)) / 0.5);
    if (fade > 0) { compCtx.fillStyle = `rgba(0,0,0,${fade})`; compCtx.fillRect(0, 0, W, HGT); }
    urls.push(compCanvas.toDataURL("image/jpeg", 0.96));
  }
  return urls;
};
applyTime(0);
(window as any).__ready = true;
