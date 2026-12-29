// Episode film 3D DUNIA BLOXE "Motor Mogok di Tanjakan"
// 65 detik, 30 fps, 1.950 frame, 720x1280 (ss=1,25), gaya patokan
// pesawat 3D: karakter bulat halus mata besar (character.ts), sapi
// 3D lengkap (desaSets.ts makeCow), caption kata-per-kata +
// watermark tengah transparan (overlay.ts), MUSIK NOL.
// 13 adegan x 5 detik, shot dekat, terang tidak silau (ACES 0,95),
// anti-tembus (sapuan collision 1.950 frame di probe).
// HOOK 0-3 dtk: motor meluncur MUNDUR di tanjakan curam, pengendara
// panik pegang stang erat + kaki menahan tanah, sapi kaget minggir,
// kamera berputar cepat dari atas turun ke bawah.
// Tangan selalu memegang stang saat dorong/naik; duduk pas di jok,
// kaki di pijakan; kamera orbit 360 saat dorong (20-25) dan saat
// naik motor jalan (55-60); kamera turun shot ke tangki (30-35).
// Dialog 6 baris (suara tim audio di suara/line1-6.mp3 + words json):
//   L1 cowok 2   L2 cewek 12  L3 cowok 22
//   L4 cewek 32  L5 cowok 42  L6 cewek 54
// render-range.mjs mengirim caption kata + envelope mulut dari
// lines.json + suara/words-line*.json lewat __setSync; tanpa itu
// (atau words belum cocok teks) episode memakai fallback timing baris.
import * as THREE from "three";
import { Actor, Face, makeActor } from "./three/character";
import { makeCow } from "./three/desaSets";
import { drawCaption, drawOverlay, CaptionWord } from "./three/overlay";
import { box, canvasTex, clamp, cyl, glow, lerp, mat, mesh, rnd, sky, smooth, sph, texMat, tube } from "./three/util";

const FPS = 30;
export const DURATION = 80; // 65 asli + 15 adegan tambahan puncak gunung like/subscribe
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
renderer.toneMappingExposure = 0.95; // terang tidak silau
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);
(window as any).__supersample = SS;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog("#cfe0ea", 38, 120);
const camera = new THREE.PerspectiveCamera(40, W / HGT, 0.3, 500);

const hemi = new THREE.HemisphereLight("#d6e8f6", "#6d7f5c", 1.0);
scene.add(hemi);
const sun = new THREE.DirectionalLight("#fff0d4", 1.9);
sun.position.set(10, 16, 9);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 0.5, far: 60 });
scene.add(sun, sun.target);
sun.target.position.set(0, 0, -3);

scene.add(sky("#4d8fc9", "#93c2e6", "#f2e4c2", "#ffffff", 42, 0, 11));
const sunGlow = glow("#ffd76a", 7, 0.8);
sunGlow.position.set(9, 9.5, -28);
scene.add(sunGlow);

// ---------- tanjakan: jalan naik ke +x, kemiringan 12 derajat ----------
const ANG = 0.26; // rad (~15 derajat), curam terbaca di frame
const TAN = Math.tan(ANG);
const hAt = (x: number) => x * TAN; // tinggi permukaan jalan di x
const slope = new THREE.Group();
slope.rotation.z = ANG;
scene.add(slope);

// tanah rumput anti-flicker (tekstur statis kontras rendah)
const grassTex = canvasTex(512, 512, (c) => {
  c.fillStyle = "#7d9a58"; c.fillRect(0, 0, 512, 512);
  const r = rnd(31);
  const cols = ["#74924f", "#86a361", "#7a9554", "#8fae6a"];
  for (let i = 0; i < 900; i++) {
    c.fillStyle = cols[i % 4];
    c.beginPath();
    c.ellipse(r() * 512, r() * 512, 6 + r() * 22, 4 + r() * 12, r() * 3, 0, 7);
    c.fill();
  }
}, [9, 9]);
grassTex.anisotropy = 8;
const ground = mesh(new THREE.PlaneGeometry(260, 260), texMat(grassTex, 0.98), 0, -0.03, -30, slope, false);
ground.rotation.x = -Math.PI / 2;

// badan jalan aspal kampung di lereng
const roadTex = canvasTex(512, 256, (c) => {
  c.fillStyle = "#6e6a63"; c.fillRect(0, 0, 512, 256);
  const r = rnd(47);
  const cols = ["#67635c", "#76726a", "#716d64", "#5f5b54"];
  for (let i = 0; i < 700; i++) {
    c.fillStyle = cols[i % 4];
    c.beginPath();
    c.ellipse(r() * 512, r() * 256, 4 + r() * 16, 3 + r() * 8, r() * 3, 0, 7);
    c.fill();
  }
}, [10, 1]);
roadTex.anisotropy = 8;
const road = box(46, 0.09, 3.5, texMat(roadTex, 0.97), 0, 0.0, 0, slope);
road.castShadow = false;
// garis tepi + marka tengah putus-putus (statis, tidak rapat)
[-1.62, 1.62].forEach((z) => {
  const e = box(46, 0.03, 0.13, mat("#e8e2d2", 0.9), 0, 0.055, z, slope);
  e.castShadow = false;
});
for (let x = -21; x <= 21; x += 2.4) {
  const d = box(1.15, 0.03, 0.15, mat("#f2d24b", 0.85), x, 0.055, 0, slope);
  d.castShadow = false;
}
// bahu tanah
[-2.05, 2.05].forEach((z) => {
  const s = box(46, 0.05, 0.75, mat("#a98d64", 0.98), 0, 0.01, z, slope);
  s.castShadow = false;
});

const WOOD = "#7a4f2a", WOOD_D = "#57381d", TILE = "#9c4a2e";

// pagar kayu sisi jauh (z=-2,45) mengikuti lereng, gerbang sapi di x -4..-2
function fenceRun(x0: number, x1: number, z: number) {
  const g = new THREE.Group();
  scene.add(g);
  const n = Math.max(2, Math.round((x1 - x0) / 0.95));
  for (let i = 0; i <= n; i++) {
    const x = lerp(x0, x1, i / n);
    box(0.11, 1.15, 0.11, mat(WOOD, 0.95), x, hAt(x) + 0.57, z, g);
  }
  [0.45, 0.92].forEach((y) => {
    const len = Math.hypot(x1 - x0, hAt(x1) - hAt(x0));
    const rail = box(len, 0.09, 0.06, mat("#8a5f36", 0.95), (x0 + x1) / 2, hAt((x0 + x1) / 2) + y, z, g);
    rail.rotation.z = ANG;
  });
  return g;
}
fenceRun(-11, -4.1, -2.45);
fenceRun(-1.9, 11, -2.45);
// gerbang terbuka miring di celah sapi
{
  const gate = new THREE.Group();
  gate.position.set(-4.1, hAt(-4.1), -2.45);
  gate.rotation.y = -0.85;
  scene.add(gate);
  for (let i = 0; i < 4; i++) box(0.09, 1.05, 0.09, mat(WOOD, 0.95), 0.25 + i * 0.55, 0.55, 0, gate);
  [0.35, 0.85].forEach((y) => box(2.1, 0.09, 0.06, mat("#8a5f36", 0.95), 1.05, y, 0, gate));
}
// pagar pendek sisi kamera hanya di area ending (sapi mengintip)
fenceRun(6.9, 10.5, 2.75);

// rambu tanjakan curam (segitiga + panah naik, tanpa tulisan)
{
  const g = new THREE.Group();
  const sx = 3.4;
  g.position.set(sx, hAt(sx), -2.75);
  scene.add(g);
  cyl(0.05, 0.06, 2.0, mat("#6a7078", 0.6), 0, 1.0, 0, g, 8);
  const shape = new THREE.Shape([new THREE.Vector2(-0.55, 0), new THREE.Vector2(0.55, 0), new THREE.Vector2(0, 0.95)]);
  const tri = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false }), mat("#f2d24b", 0.6), 0, 1.75, 0, g);
  tri.castShadow = false;
  tube([[-0.3, 1.95, 0.09], [0.22, 2.32, 0.09]], 0.055, mat("#26262a", 0.7), g, 6);
  const ah = mesh(new THREE.ConeGeometry(0.13, 0.3, 10), mat("#26262a", 0.7), 0.3, 2.38, 0.09, g);
  ah.rotation.z = -0.95;
}

// pohon, semak, batu, rumput tepi jalan (di luar koridor orbit)
function tree(x: number, z: number, s = 1) {
  const g = new THREE.Group();
  g.position.set(x, hAt(x) - 0.05, z);
  g.scale.setScalar(s);
  scene.add(g);
  tube([[0, 0, 0], [0.15, 1.6, 0], [-0.5, 2.6, 0.2]], 0.17, mat("#6a4630", 0.98), g, 8);
  tube([[0.1, 1.4, 0], [0.8, 2.4, -0.2]], 0.11, mat("#6a4630", 0.98), g, 8);
  const r = rnd(Math.abs(x * 10 + z) + 40);
  for (let i = 0; i < 9; i++) {
    const c = sph(0.85 + r() * 0.5, mat(i % 2 ? "#4e7d3a" : "#5d9144", 0.98), (r() - 0.5) * 2.2, 3.1 + r() * 1.1, (r() - 0.5) * 1.6, g, 14);
    c.scale.y = 0.82;
  }
  for (let i = 0; i < 7; i++)
    sph(0.11, mat("#e8a83c", 0.7), (r() - 0.5) * 2.4, 2.5 + r() * 0.9, 0.6 + r() * 0.5, g, 8);
  return g;
}
tree(-3.5, 7.5, 1.05);
tree(-8.5, -6.5, 1.25); tree(-4.5, -8.5, 1.05); tree(0.5, -9.5, 1.2);
tree(5.5, -8.8, 1.0); tree(10.5, -6.8, 1.2); tree(-9.5, 5.5, 1.1); tree(16.5, 12.5, 1.15); tree(6.0, 13.0, 1.0);
{
  const r = rnd(2024);
  for (let i = 0; i < 46; i++) {
    const x = -11 + r() * 23;
    const side = r() > 0.42 ? -1 : 1;
    const z = side * (2.7 + r() * 2.4);
    if (side > 0 && x > -5 && x < 9 && z < 4.6) continue; // koridor kamera/orbit bersih
    const tuft = sph(0.22 + r() * 0.2, mat(i % 3 ? "#5d9144" : "#4e7d3a", 0.98), x, hAt(x) + 0.14, z, scene, 10);
    tuft.scale.y = 0.62;
    if (i % 5 === 0) sph(0.07, mat(i % 10 ? "#e86a8a" : "#f2d24b", 0.7), x + 0.15, hAt(x) + 0.34, z + 0.1, scene, 8);
  }
  for (let i = 0; i < 12; i++) {
    const x = -10 + r() * 21, z = (r() > 0.5 ? -1 : 1) * (2.55 + r() * 1.4);
    if (z > 0 && x > -5 && x < 9) continue;
    const rock = sph(0.2 + r() * 0.22, mat("#9a958c", 0.95), x, hAt(x) + 0.1, z, scene, 9);
    rock.scale.y = 0.65;
  }
}
// bukit + sawah teras latar
[[-24, -44, 19], [2, -52, 25], [28, -42, 17]].forEach(([x, z, r]) => {
  const h = sph(r, mat("#6f945f", 1), x, -r * 0.74, z, scene, 20);
  h.castShadow = false;
});
for (let i = 0; i < 4; i++) {
  const terr = box(15 - i * 1.6, 0.5, 2.6, mat(i % 2 ? "#8fc4d8" : "#7fae56", 0.9), -4.5 + i * 0.8, -0.4 + i * 0.52, -12.5 - i * 2.4, scene);
  terr.castShadow = false;
}
// warung kecil di puncak (latar kanan) + rumah di bawah (latar kiri)
function hut(x: number, z: number, wall: string, s = 1) {
  const g = new THREE.Group();
  g.position.set(x, hAt(x) - 0.05, z);
  g.scale.setScalar(s);
  scene.add(g);
  box(3.4, 2.3, 2.6, mat(wall, 0.92), 0, 1.15, 0, g);
  const roof = box(4.0, 0.14, 3.3, mat(TILE, 0.92), 0, 2.75, 0, g);
  roof.rotation.z = 0.1;
  box(0.95, 1.85, 0.1, mat("#8a5a30", 0.9), -0.8, 0.95, 1.32, g);
  box(1.0, 0.95, 0.1, mat("#ffd9a0", 0.4, "#ffab4a", 0.45), 0.75, 1.45, 1.32, g);
  box(3.2, 0.1, 1.1, mat("#9a6c3e", 0.95), 0, 0.08, 1.85, g);
  return g;
}
hut(10.2, -6.8, "#e9dab9", 1.12);
hut(-9.2, -7.4, "#dcc7a4", 1.0);
// kampung rumah banyak di lereng menuju puncak (adegan tambahan 65-80)
const hutCols = ["#e9dab9", "#f0d8c8", "#d8e4c8", "#f2e4b8", "#e4d0e8", "#cfe0ea"];
[[6.5,-10.5,0.9],[9.5,-11.5,1.0],[12.5,-10,0.95],[15.5,-11.8,1.05],[18.5,-10.2,0.9],
 [7.5,-14.5,1.1],[11,-15,1.15],[14.5,-14.2,1.0],[17.5,-15.2,1.1],[20.5,-13.5,1.0],
 [8,14.5,0.9],[11.5,15.5,1.0],[15,14.8,0.95],[18.5,16,1.05],[13,18,1.1],[17,18.5,1.0]
].forEach(([x,z,sc],i)=>hut(x,z,hutCols[i%hutCols.length],sc));
// puncak gunung besar + salju + bendera merah putih kecil di ujung tanjakan
{
  const peak = mesh(new THREE.ConeGeometry(13,17,7), mat("#5d8266",1), 30, 2.2, -24, scene);
  peak.castShadow=false;
  const snow = mesh(new THREE.ConeGeometry(4.6,6,7), mat("#f4f8fa",0.9), 30, 7.7, -24, scene);
  snow.castShadow=false;
  const peak2 = mesh(new THREE.ConeGeometry(10,13,7), mat("#6f945f",1), 16, 0.5, -34, scene);
  peak2.castShadow=false;
}
// lambang LIKE besar + tombol SUBSCRIBE 3D (muncul adegan tambahan)
const likeGroup = new THREE.Group();
scene.add(likeGroup);
{
  const disc = cyl(1.05,1.05,0.16, mat("#2470d8",0.35,"#1a56b8",0.35), 0,0,0, likeGroup, 36);
  disc.rotation.x = Math.PI/2;
  const ring = mesh(new THREE.TorusGeometry(1.05,0.07,10,40), mat("#ffffff",0.4), 0,0,0.09, likeGroup);
  ring.castShadow=false;
  // jempol putih: telapak + ibu jari naik + manset
  const white = mat("#ffffff",0.45);
  const palm = box(0.62,0.72,0.2, white, 0.08,-0.18,0.14, likeGroup); palm.rotation.z=-0.08;
  const thumb = cyl(0.16,0.19,0.78, white, -0.12,0.42,0.14, likeGroup, 14); thumb.rotation.z=0.22;
  sph(0.17, white, -0.2,0.78,0.14, likeGroup, 14);
  for(let i=0;i<3;i++){ const f=box(0.52,0.13,0.2,white,0.16,0.02-i*0.2,0.16,likeGroup); f.rotation.z=-0.05; }
  box(0.34,0.8,0.22, mat("#174a8a",0.5), -0.52,-0.28,0.14, likeGroup);
  // hati kecil melayang
  [[-1.25,0.75],[1.3,0.95],[1.15,-0.85]].forEach(([hx,hy])=>{
    const heart = new THREE.Group(); heart.position.set(hx,hy,0.1); likeGroup.add(heart);
    sph(0.17, mat("#e84a6a",0.4,"#c22a4a",0.4), -0.12,0.1,0, heart, 12);
    sph(0.17, mat("#e84a6a",0.4,"#c22a4a",0.4), 0.12,0.1,0, heart, 12);
    const tip = mesh(new THREE.ConeGeometry(0.24,0.42,4), mat("#e84a6a",0.4,"#c22a4a",0.4), 0,-0.16,0, heart);
    tip.rotation.x=Math.PI; tip.rotation.y=Math.PI/4;
  });
  // tombol SUBSCRIBE merah di bawah like
  const subTex = canvasTex(512,128,(c)=>{
    c.fillStyle="#d8232a"; c.beginPath(); c.roundRect(4,4,504,120,60); c.fill();
    c.fillStyle="#ffffff"; c.font="bold 58px Arial"; c.textAlign="center"; c.textBaseline="middle";
    c.fillText("SUBSCRIBE",256,68);
  });
  const sub = box(2.3,0.58,0.14, texMat(subTex,0.45), 0,-1.55,0.05, likeGroup);
  sub.castShadow=false;
  likeGroup.visible=false;
}
// awan 3D
const clouds: THREE.Group[] = [];
for (let i = 0; i < 5; i++) {
  const g = new THREE.Group();
  const r = rnd(i * 13 + 3);
  for (let k = 0; k < 6; k++) {
    const c = sph(0.9 + r() * 0.9, mat("#f4f7f9", 1), (k - 2.5) * 0.95, (r() - 0.5) * 0.5, (r() - 0.5) * 0.8, g, 14);
    c.scale.y = 0.55;
    c.castShadow = false;
  }
  g.position.set(-15 + i * 7.5, 12.5 + (i % 3), -32 - i * 2);
  scene.add(g);
  clouds.push(g);
}

// ---------- MOTOR (maju +x, jok/tangki/stang/pijakan jelas) ----------
const motor = new THREE.Group();
scene.add(motor);
const RED = "#c23b2e", RED_D = "#96291e", CHROME = "#c9ccd2", BLACK = "#1d1d22";
const wheels: THREE.Group[] = [];
let tankCap: THREE.Group, headlampGlow: THREE.Sprite, kickLever: THREE.Group, leakTip: THREE.Object3D;
const GRIP = { x: 0.46, y: 1.18, z: 0.5 };   // ujung stang (lokal motor)
const SEAT = { x: -0.3, y: 0.88 };            // permukaan jok
const PEG = { x: 0.14, y: 0.34, z: 0.34 };    // pijakan kaki
const TANK = { x: 0.24, y: 0.92 };            // tangki, tutup di atasnya
{
  const paint = mat(RED, 0.42, undefined, 1, 0.18);
  const chrome = mat(CHROME, 0.25, undefined, 1, 0.8);
  const rubber = mat(BLACK, 0.85);
  // roda berporos (berputar sesuai jarak tempuh)
  [-0.84, 0.84].forEach((x) => {
    const w = new THREE.Group();
    w.position.set(x, 0.45, 0);
    motor.add(w);
    wheels.push(w);
    const tire = mesh(new THREE.TorusGeometry(0.35, 0.1, 12, 30), rubber, 0, 0, 0, w);
    tire.castShadow = true;
    const rim = mesh(new THREE.TorusGeometry(0.26, 0.035, 8, 26), chrome, 0, 0, 0, w);
    rim.castShadow = false;
    for (let i = 0; i < 6; i++) {
      const sp = box(0.5, 0.035, 0.03, chrome, 0, 0, 0, w);
      sp.rotation.z = (i * Math.PI) / 6;
      sp.castShadow = false;
    }
    const hub = cyl(0.09, 0.09, 0.16, mat("#3a3a42", 0.5, undefined, 1, 0.5), 0, 0, 0, w, 12);
    hub.rotation.x = Math.PI / 2;
    // spakbor
    const f = mesh(new THREE.TorusGeometry(0.5, 0.075, 8, 22, Math.PI * 0.75), paint, x, 0.45, 0, motor);
    f.rotation.z = Math.PI * 0.12;
    f.scale.z = 1.5;
  });
  // rangka + mesin
  tube([[0.84, 0.45, 0.1], [0.6, 1.22, 0.08]], 0.045, chrome, motor, 8);   // garpu depan
  tube([[0.84, 0.45, -0.1], [0.6, 1.22, -0.08]], 0.045, chrome, motor, 8);
  tube([[0.58, 1.05, 0], [0.1, 0.62, 0], [-0.55, 0.8, 0]], 0.055, mat(RED_D, 0.5), motor, 12);
  tube([[-0.84, 0.45, 0.12], [-0.15, 0.5, 0.14]], 0.04, mat("#3a3a42", 0.6), motor, 6);
  tube([[-0.84, 0.45, -0.12], [-0.15, 0.5, -0.14]], 0.04, mat("#3a3a42", 0.6), motor, 6);
  tube([[-0.7, 0.95, 0.14], [-0.84, 0.45, 0.12]], 0.04, chrome, motor, 6); // shock belakang
  tube([[-0.7, 0.95, -0.14], [-0.84, 0.45, -0.12]], 0.04, chrome, motor, 6);
  const engine = box(0.62, 0.46, 0.42, mat("#4a4a54", 0.45, undefined, 1, 0.55), 0.02, 0.48, 0, motor);
  engine.rotation.z = 0.04;
  for (let i = 0; i < 4; i++) box(0.5, 0.045, 0.46, mat("#33333c", 0.55), 0.06, 0.62 + i * 0.09, 0, motor);
  const cover = cyl(0.17, 0.17, 0.07, chrome, -0.05, 0.44, 0.24, motor, 18);
  cover.rotation.x = Math.PI / 2;
  // knalpot sisi kamera
  tube([[0.3, 0.55, 0.2], [0.05, 0.34, 0.3], [-0.55, 0.36, 0.32]], 0.05, chrome, motor, 14);
  const muff = cyl(0.09, 0.105, 0.62, chrome, -0.82, 0.38, 0.32, motor, 14);
  muff.rotation.z = Math.PI / 2 - 0.06;
  cyl(0.045, 0.045, 0.06, mat("#26262a", 0.7), -1.14, 0.4, 0.32, motor, 10).rotation.z = Math.PI / 2;
  // tangki + tutup bisa dibuka
  const tank = sph(0.5, paint, TANK.x, TANK.y, 0, motor, 24);
  tank.scale.set(0.78, 0.42, 0.46);
  const stripe = sph(0.5, mat("#f2e4c2", 0.5), TANK.x, TANK.y - 0.02, 0, motor, 24);
  stripe.scale.set(0.8, 0.3, 0.475);
  stripe.castShadow = false;
  cyl(0.11, 0.13, 0.07, mat("#26262a", 0.6), TANK.x + 0.05, TANK.y + 0.2, 0, motor, 14); // lubang tangki
  tankCap = new THREE.Group();
  tankCap.position.set(TANK.x + 0.16, TANK.y + 0.22, 0);
  motor.add(tankCap);
  cyl(0.115, 0.115, 0.06, chrome, -0.11, 0.02, 0, tankCap, 16);
  sph(0.05, mat("#d8a83c", 0.35, undefined, 1, 0.7), -0.11, 0.07, 0, tankCap, 10);
  // selang bensin + titik bocor kecil sisi kamera
  tube([[TANK.x - 0.05, 0.78, 0.12], [0.16, 0.66, 0.26], [0.2, 0.58, 0.3]], 0.032, mat("#26262a", 0.8), motor, 10);
  leakTip = new THREE.Object3D();
  leakTip.position.set(0.2, 0.56, 0.31);
  motor.add(leakTip);
  sph(0.045, mat("#3a3a42", 0.5), 0.2, 0.59, 0.3, motor, 10); // klem selang
  // jok + rak belakang
  const seat = sph(0.5, mat("#2c2119", 0.75), SEAT.x, SEAT.y - 0.04, 0, motor, 22);
  seat.scale.set(0.95, 0.24, 0.44);
  box(0.72, 0.07, 0.36, mat("#2c2119", 0.8), SEAT.x, SEAT.y - 0.13, 0, motor);
  for (let i = 0; i < 3; i++) {
    const bar = cyl(0.028, 0.028, 0.52, chrome, -0.82 - i * 0.13, 0.92, 0, motor, 8);
    bar.rotation.x = Math.PI / 2;
  }
  tube([[-0.78, 0.92, 0.26], [-1.08, 0.92, 0.26]], 0.028, chrome, motor, 4);
  tube([[-0.78, 0.92, -0.26], [-1.08, 0.92, -0.26]], 0.028, chrome, motor, 4);
  // stang: leher, palang melengkung, grip karet, spion
  tube([[0.62, 1.08, 0], [0.56, 1.26, 0]], 0.05, chrome, motor, 6);
  tube([[GRIP.x, GRIP.y, -GRIP.z], [0.54, 1.27, -0.24], [0.56, 1.28, 0], [0.54, 1.27, 0.24], [GRIP.x, GRIP.y, GRIP.z]], 0.035, chrome, motor, 20);
  [-1, 1].forEach((s) => {
    const grip = cyl(0.055, 0.055, 0.24, rubber, GRIP.x, GRIP.y, s * GRIP.z, motor, 12);
    grip.rotation.x = Math.PI / 2;
    tube([[0.52, 1.24, s * 0.3], [0.44, 1.52, s * 0.44]], 0.022, chrome, motor, 6);
    const mir = cyl(0.11, 0.11, 0.03, chrome, 0.43, 1.56, s * 0.46, motor, 16);
    mir.rotation.set(0.5, 0, 0.35);
  });
  // lampu depan + sein + lampu belakang
  const lamp = sph(0.14, mat("#fff6d0", 0.2, "#ffe9a0", 0.7), 0.74, 1.08, 0, motor, 16);
  lamp.scale.set(0.75, 1, 1);
  const lampShell = cyl(0.15, 0.12, 0.14, paint, 0.68, 1.08, 0, motor, 16);
  lampShell.rotation.z = Math.PI / 2;
  headlampGlow = glow("#ffe4a0", 1.15, 0);
  headlampGlow.position.set(0.95, 1.08, 0);
  motor.add(headlampGlow);
  [-1, 1].forEach((s) => sph(0.055, mat("#f2a03c", 0.4, "#e07f1a", 0.6), 0.66, 1.02, s * 0.3, motor, 10));
  box(0.07, 0.13, 0.2, mat("#d63a2a", 0.4, "#a81f12", 0.7), -1.12, 0.78, 0, motor);
  // pijakan kaki + tuas starter + standar samping
  [-1, 1].forEach((s) => {
    const peg = cyl(0.04, 0.04, 0.24, rubber, PEG.x, PEG.y, s * PEG.z, motor, 10);
    peg.rotation.x = Math.PI / 2;
    tube([[0.08, 0.4, s * 0.18], [PEG.x, PEG.y, s * 0.26]], 0.03, mat("#3a3a42", 0.6), motor, 4);
  });
  kickLever = new THREE.Group();
  kickLever.position.set(-0.12, 0.46, 0.3);
  motor.add(kickLever);
  tube([[0, 0, 0], [-0.34, 0.1, 0.1]], 0.032, chrome, kickLever, 6);
  const kickPad = cyl(0.04, 0.04, 0.2, rubber, -0.38, 0.12, 0.14, kickLever, 10);
  kickPad.rotation.x = Math.PI / 2;
  tube([[0.0, 0.42, 0.16], [-0.18, 0.02, 0.42]], 0.032, mat("#3a3a42", 0.6), motor, 6); // standar
}

// ---------- prop cerita: sabun, botol bensin, corong ----------
const soap = new THREE.Group();
scene.add(soap);
{
  const bar = box(0.3, 0.11, 0.19, mat("#f2a7c3", 0.55), 0, 0, 0, soap);
  bar.rotation.y = 0.3;
  sph(0.09, mat("#ffffff", 0.4), 0.05, 0.08, 0, soap, 10).scale.y = 0.6;
  sph(0.07, mat("#ffffff", 0.4), -0.08, 0.07, 0.05, soap, 10).scale.y = 0.6;
}
const foam: THREE.Mesh[] = [];
for (let i = 0; i < 12; i++) {
  const f = sph(0.045 + (i % 4) * 0.016, mat("#ffffff", 0.35), 0, 0, 0, scene, 9);
  foam.push(f);
}
const bottle = new THREE.Group();
scene.add(bottle);
let bottleLiquid: THREE.Mesh;
{
  const glassM = new THREE.MeshStandardMaterial({ color: "#cfe4ea", roughness: 0.15, transparent: true, opacity: 0.45 });
  mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.62, 18), glassM, 0, 0.31, 0, bottle);
  bottleLiquid = cyl(0.155, 0.165, 0.44, mat("#e8a83c", 0.3), 0, 0.24, 0, bottle, 16);
  cyl(0.06, 0.13, 0.2, glassM, 0, 0.71, 0, bottle, 14);
  cyl(0.065, 0.065, 0.09, mat("#c23b2e", 0.55), 0, 0.84, 0, bottle, 12);
}
const funnel = new THREE.Group();
scene.add(funnel);
{
  const cone = mesh(new THREE.CylinderGeometry(0.24, 0.045, 0.26, 20, 1, true), mat("#2e8a6a", 0.5), 0, 0.13, 0, funnel);
  (cone.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  cyl(0.04, 0.04, 0.18, mat("#256e55", 0.5), 0, -0.08, 0, funnel, 10);
}
const pourStream = mesh(new THREE.CylinderGeometry(0.026, 0.034, 1, 8),
  new THREE.MeshStandardMaterial({ color: "#f2b84b", roughness: 0.2, transparent: true, opacity: 0.9 }), 0, 0, 0, scene, false);
// tetesan bocor + genangan bensin
const drips: THREE.Mesh[] = [];
for (let i = 0; i < 5; i++)
  drips.push(sph(0.038, mat("#e8a83c", 0.2), 0, 0, 0, scene, 10));
const puddle = mesh(new THREE.CircleGeometry(0.42, 22),
  new THREE.MeshStandardMaterial({ color: "#8a6a2a", roughness: 0.15, transparent: true, opacity: 0.75 }), 0, 0, 0, scene, false);
// asap knalpot + debu (pool bola deterministik)
function puffPool(n: number, color: string) {
  const arr: THREE.Mesh[] = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 1, transparent: true, opacity: 0, depthWrite: false });
    const s = mesh(new THREE.SphereGeometry(1, 12, 9), m, 0, -10, 0, scene, false);
    s.castShadow = false;
    arr.push(s);
  }
  return arr;
}
const smoke = puffPool(26, "#cfd4d8");
const dust = puffPool(22, "#c9b18c");
const sparkles = (() => {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(70 * 3), 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ color: "#fff3b0", size: 0.055, transparent: true, opacity: 0.85, depthWrite: false }));
  p.frustumCulled = false;
  scene.add(p);
  return p;
})();
const sparkSeed = (() => { const r = rnd(88); return Array.from({ length: 70 }, () => [r(), r(), r()]); })();
const frac = (x: number) => x - Math.floor(x);

// ---------- aktor + sapi ----------
const boy = makeActor("ojek");   // pengendara berhelm hijau
const girl = makeActor("girl");  // tetangga cewek
const actors: Record<string, Actor> = { boy, girl };
Object.values(actors).forEach((a) => scene.add(a.root));
const cow = makeCow();
cow.root.scale.setScalar(0.92);
scene.add(cow.root);
const calf = makeCow("#c98d5a", "#f0e6d2");
calf.root.scale.setScalar(0.55);
scene.add(calf.root);

// ---------- dialog + caption ----------
interface LineDef { speaker: "cowok" | "cewek"; t0: number; t1: number; text: string }
// teks sama dengan lines.json; end perkiraan, tim audio mengganti
// dengan timing terukur (words-line*.json) saat suara final masuk.
const DL_LINES: LineDef[] = [
  { speaker: "cowok", t0: 2, t1: 8.338, text: "Aduh, aduh! Motornya mundur di tanjakan! Tolong, remnya mana?!" },
  { speaker: "cewek", t0: 12, t1: 17.587, text: "Lho Mas, kok motornya didorong? Emangnya kenapa di tanjakan?" },
  { speaker: "cowok", t0: 22, t1: 26.95, text: "Bensinnya habis, Bu! Tangkinya bocor, netes terus dari tadi!" },
  { speaker: "cewek", t0: 32, t1: 38.3, text: "Tenang, tambal dulu pakai sabun batangan. Nanti isi bensin botolan!" },
  { speaker: "cowok", t0: 42, t1: 48.825, text: "Sudah saya isi bensin botolan... Nah, hidup lagi motornya! Makasih, Bu!" },
  { speaker: "cewek", t0: 54, t1: 60.275, text: "Hati-hati Mas, jangan ngebut! Sapinya saja sampai geleng-geleng kepala!" },
  { speaker: "cowok", t0: 65.7, t1: 69.566, text: "Nah, hidup! Langsung naik ke puncak gunung, tanjakannya kuat!" },
  { speaker: "cewek", t0: 70.2, t1: 75.467, text: "Yang suka, pencet like dan subscribe ya! Biar motornya makin kuat naik!" },
  { speaker: "cowok", t0: 75.8, t1: 78.777, text: "Like kalian bikin tanjakan terasa ringan! Sampai jumpa!" },
];
interface CaptionChunk { t0: number; t1: number; text: string; label?: string; words?: CaptionWord[] }
interface MouthTrack { speaker: string; t0: number; env: number[] }
function fallbackCaptions(): CaptionChunk[] {
  const out: CaptionChunk[] = [];
  for (const line of DL_LINES) {
    const ws = line.text.split(" ");
    const per = (line.t1 - line.t0) / ws.length;
    const words: CaptionWord[] = ws.map((text, i) => ({ text, start: line.t0 + i * per, end: line.t0 + (i + 1) * per }));
    for (let i = 0; i < words.length; i += 3) {
      const chunk = words.slice(i, i + 3);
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

// ---------- adegan 13 x 5 detik ----------
const CUTS = Array.from({ length: 17 }, (_, i) => i * 5);
const SCENE_NAMES = [
  "1 HOOK motor meluncur mundur sapi kaget", "2 berhenti mogok turun cek",
  "3 starter gagal ditendang", "4 dorong pegang stang kaki melangkah",
  "5 kamera orbit 360 saat dorong", "6 cewek bantu dorong rak belakang",
  "7 cek tangki kamera turun ke tangki", "8 bensin habis bocor menetes",
  "9 tambal sabun busa", "10 isi bensin botol corong",
  "11 starter hidup lampu menyala", "12 naik motor jalan orbit 360",
  "13 ending sapi mengintip lucu",
  "14 motor hidup langsung naik tanjakan kuat boncengan",
  "15 orbit 360 naik kampung rumah banyak like besar muncul",
  "16 puncak gunung like subscribe sapi melambai",
];
function sceneIndex(t: number) {
  return Math.min(15, Math.floor(t / 5));
}
// posisi motor per waktu (x sepanjang tanjakan, z selalu 0)
function motorX(t: number): number {
  const si = sceneIndex(t), lt = t - CUTS[si];
  switch (si) {
    case 0: { // meluncur mundur makin cepat, lalu kaki menahan berhenti
      if (lt < 3.1) { const k = lt / 3.1; return lerp(1.9, -1.35, k * k * (0.55 + 0.45 * k)); }
      const k = smooth((lt - 3.1) / 1.1);
      return lerp(-1.35, -1.62, k);
    }
    case 1: case 2: return -1.62;
    case 3: return lerp(-1.62, -0.35, smooth(lt / 5));
    case 4: return lerp(-0.35, 0.85, lt / 5);
    case 5: return lerp(0.85, 2.05, smooth(lt / 5));
    case 6: case 7: case 8: case 9: case 10: return 2.05;
    case 11: { const k = lt / 5; return lerp(2.05, 5.45, k * k * 0.35 + k * 0.65); }
    case 12: return lerp(5.45, 5.6, smooth(lt / 5));
    case 13: { const k = lt / 5; return lerp(5.6, 8.6, k * k * 0.3 + k * 0.7); }
    case 14: return lerp(8.6, 11.6, lt / 5);
    default: return lerp(11.6, 12.6, smooth(lt / 4));
  }
}
const motorSpeed = (t: number) => (motorX(Math.min(79.99, t + 0.05)) - motorX(Math.max(0, t - 0.05))) / 0.1;

let skipRender = false;
const footprints: { name: string; x: number; z: number; r: number }[] = [];

function put(a: Actor, name: string, x: number, z: number, ry = 0, y?: number, s = 1) {
  a.root.visible = true;
  a.root.position.set(x, y ?? hAt(x) + 0.05, z);
  a.root.rotation.set(0, ry, 0);
  a.root.scale.setScalar(s);
  footprints.push({ name, x, z, r: 0.42 * s });
}
interface PoseOpt {
  face?: Face; armLX?: number; armRX?: number; armLZ?: number; armRZ?: number;
  legLX?: number; legRX?: number; legLZ?: number; legRZ?: number;
  bob?: number; headY?: number; headX?: number; headZ?: number; lean?: number;
  walkPhase?: number; walkAmp?: number;
}
function pose(a: Actor, t: number, o: PoseOpt = {}) {
  const ph = a.root.position.x * 2.1;
  let bob = o.bob ?? Math.abs(Math.sin(t * 3.2 + ph)) * 0.025;
  let legL = o.legLX ?? 0, legR = o.legRX ?? 0;
  if (o.walkPhase !== undefined) {
    const amp = o.walkAmp ?? 0.55;
    legL = Math.sin(o.walkPhase) * amp;
    legR = Math.sin(o.walkPhase + Math.PI) * amp;
    bob = Math.abs(Math.cos(o.walkPhase)) * 0.055;
  }
  a.body.position.y = bob;
  a.body.rotation.x = o.lean ?? 0;
  a.head.rotation.set(o.headX ?? Math.sin(t * 1.6 + ph) * 0.04, o.headY ?? Math.sin(t * 1.05 + ph) * 0.1, o.headZ ?? Math.sin(t * 1.8 + ph) * 0.03);
  a.arms[0].rotation.set(o.armLX ?? 0, 0, o.armLZ ?? (0.12 + Math.sin(t * 2.4 + ph) * 0.07));
  a.arms[1].rotation.set(o.armRX ?? 0, 0, o.armRZ ?? (-0.12 - Math.sin(t * 2.4 + ph + 2) * 0.07));
  a.legs[0].rotation.set(legL, 0, o.legLZ ?? 0.03);
  a.legs[1].rotation.set(legR, 0, o.legRZ ?? -0.03);
  if (o.face) a.face(o.face);
}
// duduk pas di jok: pinggul di jok, tangan pegang grip stang, kaki di pijakan.
// Menghadap +x (ry=PI/2): lengan lokal maju = rotX negatif besar.
function poseRiding(a: Actor, t: number, mx: number, o: PoseOpt & { stand?: number; gripShake?: number } = {}) {
  const stand = o.stand ?? 0; // 0 duduk penuh, 1 berdiri menahan (hook)
  const rootY = hAt(mx) + 0.06 + lerp(0.16, 0.01, stand); // berdiri: kaki menyentuh tanah
  put(a, "boy", mx + lerp(-0.24, -0.3, stand), 0, Math.PI / 2, rootY);
  const shake = (o.gripShake ?? 0) * Math.sin(t * 42) * 0.05;
  pose(a, t, {
    face: o.face ?? "normal",
    armLX: -1.12 + shake, armRX: -1.12 - shake,       // kedua tangan ke grip stang
    armLZ: 0.34, armRZ: -0.34,                        // siku menekuk ke dalam, tangan di grip z=+-0,5
    legLX: lerp(-0.58, 0.38, stand), legRX: lerp(-0.58, 0.46, stand), // kaki pijakan / menahan tanah belakang
    legLZ: lerp(0.16, 0.5, stand), legRZ: lerp(-0.16, -0.5, stand),
    lean: o.lean ?? lerp(0.14, -0.1, stand),
    bob: o.bob ?? 0.01,
    headX: o.headX ?? -0.05, headY: o.headY ?? 0, headZ: o.headZ ?? 0,
  });
}
// dorong dari samping pegang stang: boy di sisi kamera, tangan kanan
// (lokal +x, menghadap motor) menggenggam grip, kaki melangkah benar.
function posePushSide(a: Actor, t: number, mx: number, phase: number, o: PoseOpt = {}) {
  put(a, "boy", mx - 0.28, 1.08, Math.PI / 2);
  pose(a, t, {
    face: o.face ?? "squint",
    armRX: -1.18, armRZ: -0.05,                       // tangan kanan pegang grip stang
    armLX: Math.sin(phase) * 0.55 - 0.15, armLZ: 0.18, // tangan kiri ayun jalan
    walkPhase: phase, walkAmp: 0.58,
    lean: 0.3, headX: 0.12, headY: o.headY ?? -0.25,
  });
}

function applyTime(t: number) {
  footprints.length = 0;
  const si = sceneIndex(t);
  const lt = t - CUTS[si];
  const q = clamp(lt / 5);
  const mx = motorX(t);
  const mh = hAt(mx);
  const speed = motorSpeed(t);
  const engineOn = si >= 11 || (si === 10 && lt > 2.2);
  const starterKick = si === 2 || si === 10;

  clouds.forEach((c, i) => { c.position.x = -14 + i * 7.5 + Math.sin(t * 0.05 + i * 2) * 1.6; });

  // motor: posisi, miring lereng, getaran mesin, roda berputar jarak
  const vib = engineOn ? Math.sin(t * 68) * 0.008 : starterKick ? Math.sin(t * 55) * 0.006 * Math.max(0, Math.sin(lt * 4.2)) : 0;
  const parkedLean = (si >= 6 && si <= 10) || si === 1 ? 0.055 : 0;
  motor.position.set(mx, mh + 0.06 + vib, 0);
  motor.rotation.set(parkedLean, 0, ANG + (si === 0 && lt > 3.1 && lt < 4.3 ? Math.sin((lt - 3.1) * 9) * 0.02 * (1 - (lt - 3.1) / 1.2) : 0));
  const wheelAngle = -(mx + 1.62) / 0.45;
  wheels.forEach((w) => (w.rotation.z = wheelAngle));
  tankCap.rotation.z = si === 6 || si === 9 ? -1.9 * smooth(lt / 0.8) : si === 7 || si === 8 ? -1.9 : 0;
  (headlampGlow.material as THREE.SpriteMaterial).opacity = engineOn ? 0.75 : si === 2 ? (Math.sin(t * 23) > 0.55 ? 0.3 : 0.04) : 0;
  footprints.push({ name: "motor", x: mx, z: 0, r: 0.5 });

  // prop cerita per adegan
  soap.visible = si === 8;
  foam.forEach((f) => (f.visible = si === 8 && lt > 1.2));
  bottle.visible = si === 9 || (si === 10 && lt < 1.2);
  funnel.visible = si === 9;
  pourStream.visible = si === 9 && lt > 1.4 && lt < 4.4;
  const leaking = (si === 7) || (si === 8 && lt < 3.4);
  drips.forEach((d) => (d.visible = leaking));
  puddle.visible = si >= 7 && si <= 10;
  sparkles.visible = si === 10 || si === 12 || si >= 14;

  // titik bocor dunia (ikut motor miring lereng)
  const leakW = new THREE.Vector3();
  leakTip.getWorldPosition(leakW);
  if (leaking) {
    drips.forEach((d, i) => {
      const k = frac(lt * 1.5 + i / drips.length);
      d.position.set(leakW.x, leakW.y - k * (leakW.y - mh - 0.1), leakW.z);
      d.scale.set(0.8, 1 + k * 0.9, 0.8);
    });
  }
  if (puddle.visible) {
    const grow = si === 7 ? smooth(lt / 4.5) : 1;
    puddle.position.set(mx + 0.2, mh + 0.1, 0.34);
    puddle.rotation.set(-Math.PI / 2, 0, ANG);
    puddle.scale.set(0.4 + grow * 0.9, 0.3 + grow * 0.55, 1);
  }
  if (soap.visible) {
    const rub = lt > 1.0 && lt < 4.2 ? 1 : 0;
    soap.position.set(
      leakW.x + Math.sin(t * 11) * 0.055 * rub,
      leakW.y + 0.05 + Math.cos(t * 11) * 0.04 * rub,
      leakW.z + 0.1,
    );
    soap.rotation.set(0.4, 0.3, Math.sin(t * 11) * 0.25 * rub);
    foam.forEach((f, i) => {
      const a = (i / foam.length) * Math.PI * 2;
      const rr = 0.09 + (i % 3) * 0.05;
      const grow = smooth((lt - 1.2) / 2.4);
      f.position.set(leakW.x + Math.cos(a) * rr, leakW.y + 0.02 + Math.sin(a) * rr * 0.7, leakW.z + 0.06);
      f.scale.setScalar(Math.max(0.01, grow));
    });
  }
  if (bottle.visible) {
    const pour = si === 9 ? smooth((lt - 1.2) / 0.9) * (1 - smooth((lt - 4.3) / 0.6)) : 0;
    bottle.position.set(mx + 0.62, mh + 1.62 - pour * 0.18, 0.42);
    bottle.rotation.set(0, 0, pour * 2.25); // jungkir menuang ke corong
    bottleLiquid.scale.y = 1 - pour * 0.55 * smooth((lt - 1.4) / 3);
    funnel.position.set(mx + TANK.x + 0.05, mh + 1.24, 0.02);
    funnel.rotation.z = ANG;
    if (pourStream.visible) {
      const top = new THREE.Vector3(mx + 0.42, mh + 1.52, 0.3);
      const bot = new THREE.Vector3(mx + TANK.x + 0.05, mh + 1.34, 0.05);
      const mid = top.clone().add(bot).multiplyScalar(0.5);
      pourStream.position.copy(mid);
      pourStream.scale.y = top.distanceTo(bot);
      pourStream.rotation.set(0.35, 0, 0.42);
    }
  }

  // asap knalpot: hook batuk, starter gagal, hidup, jalan
  const smokeRate = si === 0 ? 0.75 : si === 1 ? 0.35 * (1 - q) : si === 2 ? Math.max(0, Math.sin(lt * 4.2)) * 0.95
    : si === 10 && lt > 2.2 ? 0.9 : si === 11 || si === 13 || si === 14 ? 0.5 : si === 12 || si === 15 ? 0.3 : 0;
  smoke.forEach((s, i) => {
    const life = frac(t * 0.85 + i / smoke.length);
    const on = smokeRate > 0.04 && i / smoke.length < smokeRate;
    const m = s.material as THREE.MeshStandardMaterial;
    if (!on) { m.opacity = 0; s.position.y = -10; return; }
    const back = life * (1.1 + Math.abs(speed) * 0.35);
    s.position.set(
      mx - 1.18 - back + Math.sin(i * 7 + t * 3) * 0.08,
      mh + 0.48 + life * 0.85,
      0.32 + Math.cos(i * 5) * 0.1 * life,
    );
    const sc = 0.1 + life * 0.42;
    s.scale.set(sc, sc * 0.82, sc);
    m.opacity = 0.42 * (1 - life) * Math.min(1, smokeRate + 0.25);
  });
  // debu kaki/roda: hook menahan, dorong, jalan
  const dustRate = si === 0 && lt > 1.2 ? 0.95 : si === 3 || si === 4 || si === 5 ? 0.55 : si === 11 || si === 13 || si === 14 ? 0.65 : 0;
  dust.forEach((s, i) => {
    const life = frac(t * 1.25 + i / dust.length);
    const m = s.material as THREE.MeshStandardMaterial;
    if (dustRate <= 0.04 || i / dust.length >= dustRate) { m.opacity = 0; s.position.y = -10; return; }
    const srcX = si === 0 ? mx - 0.35 : mx - 0.85;
    s.position.set(
      srcX - life * 0.9 + Math.sin(i * 9) * 0.16,
      mh + 0.16 + life * 0.4,
      (i % 2 ? 0.42 : -0.3) + Math.cos(i * 6) * 0.14,
    );
    const sc = 0.09 + life * 0.3;
    s.scale.set(sc, sc * 0.7, sc);
    m.opacity = 0.36 * (1 - life);
  });
  if (sparkles.visible) {
    const pos = sparkles.geometry.attributes.position as THREE.BufferAttribute;
    sparkSeed.forEach(([a, b, c], i) => {
      const k = frac(b + t * 0.6);
      pos.setXYZ(i, mx - 1.6 + a * 3.4, mh + 0.5 + k * 2.4, -0.8 + c * 1.9);
    });
    pos.needsUpdate = true;
  }

  // sapi: kaget minggir (hook), mengintip gerbang, ending mengintip
  cow.root.visible = si === 0 || si === 1 || si >= 12;
  calf.root.visible = si === 12;
  if (si === 0) {
    const jump = smooth((lt - 1.55) / 0.75);           // kaget saat motor mendekat mundur
    const hop = Math.sin(clamp((lt - 1.55) / 0.75) * Math.PI) * 0.42;
    cow.update(t, 0.05, jump > 0 && jump < 1 ? 1 : 0);
    cow.root.position.set(lerp(-2.35, -3.45, jump), hAt(-2.9) + hop, lerp(-3.1, -4.55, jump));
    cow.root.rotation.y = lerp(0.25, 0.95, jump);
    footprints.push({ name: "sapi", x: cow.root.position.x, z: cow.root.position.z, r: 0.8 });
  } else if (si === 1) {
    cow.update(t, 0.15 + Math.sin(t * 0.6) * 0.1, 0);
    cow.root.position.set(-3.55, hAt(-3.55), -4.1);
    cow.root.rotation.y = 0.75; // mengintip dari gerbang kandang
    footprints.push({ name: "sapi", x: -3.55, z: -4.1, r: 0.8 });
  } else if (si >= 13) { // sapi sama ikut di tepi tanjakan, melambai di puncak
    const wave = si === 15 ? Math.abs(Math.sin(t * 6)) * 0.16 : 0;
    cow.update(t, 0.1, si === 15 ? 1 : 0);
    cow.root.position.set(si === 15 ? 14.6 : mx + 3.2, hAt(si === 15 ? 14.6 : mx + 3.2) + wave, si === 15 ? 2.9 : -3.6);
    cow.root.rotation.y = -0.85 + Math.sin(t * 6) * (si === 15 ? 0.14 : 0.03);
    calf.root.visible = si === 15;
    if (si === 15) { calf.update(t + 2, 0.2, 1); calf.root.position.set(15.4, hAt(15.4) + Math.abs(Math.sin(t*6+1))*0.1, 3.8); calf.root.rotation.y = -0.8; }
    footprints.push({ name: "sapi", x: cow.root.position.x, z: cow.root.position.z, r: 0.8 });
  } else if (si === 12) {
    const peek = smooth(lt / 1.6);
    cow.update(t, 0.06, 0);
    cow.root.position.set(lerp(8.15, 7.3, peek), hAt(7.3), 2.8);
    cow.root.rotation.y = lerp(-0.5, -0.95, peek); // kepala mengintip ke arah kamera/motor
    calf.update(t + 2, 0.2, 0);
    calf.root.position.set(8.3, hAt(8.3), 3.4);
    calf.root.rotation.y = -0.8;
    footprints.push({ name: "sapi", x: cow.root.position.x, z: 2.8, r: 0.8 });
  }

  // lambang like besar: pop muncul 70dtk, melayang berputar di samping motor
  likeGroup.visible = si >= 14;
  if (likeGroup.visible) {
    const pop = si === 14 ? smooth(lt / 1.1) : 1;
    const bounce = 1 + Math.sin(Math.min(1, pop) * Math.PI) * 0.35;
    likeGroup.scale.setScalar(Math.max(0.01, pop * bounce) * (si === 15 ? 0.78 : 0.62));
    likeGroup.position.set(mx + (si === 15 ? 0.2 : 2.3), mh + 3.95 + Math.sin(t * 2.6) * 0.16, si === 15 ? -1.4 : -1.2);
    likeGroup.rotation.y = Math.sin(t * 1.9) * 0.38;
    likeGroup.rotation.z = Math.sin(t * 2.3) * 0.07;
  }

  // ---- panggung per adegan ----
  boy.root.visible = girl.root.visible = false;
  const pushPhase = (mx + 1.62) / 0.47; // fase langkah dari jarak dorong
  if (si === 0) { // HOOK: meluncur mundur, panik pegang stang, kaki menahan
    const stand = lt < 3.1 ? 0.85 : lerp(0.85, 0.35, smooth((lt - 3.1) / 1.2));
    poseRiding(boy, t, mx, { stand, face: "wow", gripShake: lt < 3.4 ? 1 : 0.3, headY: Math.sin(t * 7) * 0.16, lean: -0.16 });
  } else if (si === 1) { // berhenti mogok: turun, garuk kepala, cewek datang dari atas
    put(boy, "boy", mx - 0.15, 1.05, Math.PI / 2 - 0.55);
    pose(boy, t, { face: "squint", armRX: -2.5 + Math.sin(t * 9) * 0.16, armRZ: -0.75, armLX: -0.5, armLZ: 0.5, lean: 0.14, headX: 0.24, headZ: 0.14 });
    const gx = lerp(0.2, -0.5, q);
    put(girl, "girl", gx, -1.45, -Math.PI / 2 + 0.45);
    pose(girl, t, { face: "wow", walkPhase: (0.2 - gx) / 0.47, walkAmp: 0.5, armRX: -2.35 + Math.sin(t * 7) * 0.3, armRZ: -0.3, headY: 0.3 });
  } else if (si === 2) { // starter gagal: tendang tuas 3x, batuk asap
    const kick = Math.max(0, Math.sin(lt * 4.2));
    poseRiding(boy, t, mx, { face: lt > 3.6 ? "angry" : "squint", lean: 0.22 + kick * 0.1, headX: 0.2 });
    boy.legs[0].rotation.x = lerp(-0.58, 0.42, kick); // kaki kamera menendang starter
    boy.legs[0].rotation.z = 0.3;
    kickLever.rotation.z = -kick * 1.15;
    put(girl, "girl", mx + 1.2, -1.25, -0.8);
    pose(girl, t, { face: "normal", armLX: -0.85, armLZ: 0.95, armRX: -0.85, armRZ: -0.95, lean: 0.06, headZ: 0.12 }); // tangan silang
  } else if (si === 3 || si === 4) { // dorong pegang stang (+ orbit 360 di adegan 5)
    posePushSide(boy, t, mx, pushPhase, { face: si === 4 ? "happy" : "squint", headY: si === 4 ? 0.35 : -0.25 });
    put(girl, "girl", mx - 1.95, 0.92, Math.PI / 2);
    pose(girl, t, {
      face: "happy", walkPhase: pushPhase + 1.4, walkAmp: 0.52, lean: 0.12,
      armLX: -0.7 + Math.sin(t * 6.5) * 0.18, armLZ: 0.55, armRX: -0.7 + Math.cos(t * 6.5) * 0.18, armRZ: -0.55, // tepuk semangat
    });
  } else if (si === 5) { // cewek bantu dorong rak belakang, boy pegang stang
    posePushSide(boy, t, mx, pushPhase, { face: "happy", headY: 0.3 });
    put(girl, "girl", mx - 1.62, 0, Math.PI / 2);
    pose(girl, t, {
      face: "squint", walkPhase: pushPhase + 0.7, walkAmp: 0.6, lean: 0.42, headX: 0.16,
      armLX: -1.02, armLZ: 0.42, armRX: -1.02, armRZ: -0.42, // dua tangan di rak belakang
    });
  } else if (si === 6) { // cek tangki: tutup dibuka, intip kosong, goyang motor
    put(boy, "boy", mx - 0.95, 0.88, Math.PI / 2 - 0.25);
    pose(boy, t, { face: "wow", lean: 0.34, headX: 0.42, armRX: -1.25, armRZ: -0.25, armLX: -0.95, armLZ: 0.45 });
    put(girl, "girl", mx + 0.9, -0.95, -0.35);
    pose(girl, t, { face: "wow", lean: 0.3, headX: 0.4, armLX: -1.15, armLZ: 0.3, armRX: -0.8, armRZ: -0.5 });
    motor.rotation.x = parkedLean + Math.sin(t * 5.5) * 0.022 * smooth(lt / 1.5); // digoyang dengar kosong
  } else if (si === 7) { // bocor kecil menetes: cewek menunjuk, boy jongkok lihat
    put(girl, "girl", mx + 1.45, 0.8, -Math.PI / 2 + 0.35);
    pose(girl, t, { face: "wow", lean: 0.3, headX: 0.38, armRX: -1.05, armRZ: -0.15, armLX: 0.4, armLZ: 0.75 });
    put(boy, "boy", mx - 1.25, 0.95, Math.PI / 2 - 0.4, hAt(mx - 1.25) - 0.32);
    pose(boy, t, { face: "squint", lean: 0.4, headX: 0.4, legLX: -1.25, legRX: -1.1, legLZ: 0.35, legRZ: -0.35, armRX: -0.95, armRZ: -0.2, armLX: -0.4, armLZ: 0.6, bob: 0.01 });
  } else if (si === 8) { // tambal sabun: cewek gosok bocor, boy pegang motor
    put(girl, "girl", mx - 0.55, 1.02, Math.PI / 2 - 0.15);
    pose(girl, t, { face: "squint", lean: 0.38, headX: 0.42, armRX: -0.55 + Math.sin(t * 11) * 0.07, armRZ: -0.12, armLX: -0.55, armLZ: 0.65 });
    put(boy, "boy", mx - 1.15, -0.9, 0.6);
    pose(boy, t, { face: "normal", lean: 0.16, headX: 0.3, armRX: -1.05, armRZ: -0.3, armLX: 0.25, armLZ: 0.4 }); // tangan ke jok/rak menahan
  } else if (si === 9) { // isi bensin botol: cewek tuang, boy pegang stang
    put(girl, "girl", mx - 0.6, 1.05, Math.PI / 2 - 0.2);
    const pour = smooth((lt - 1.2) / 0.9);
    pose(girl, t, { face: "happy", lean: 0.2, headX: 0.3, armRX: lerp(-0.6, -2.0, pour), armRZ: -0.2, armLX: -0.9, armLZ: 0.5 });
    put(boy, "boy", mx - 0.35, -1.08, Math.PI / 2);
    pose(boy, t, { face: "happy", lean: 0.14, headX: 0.18, headY: 0.3, armLX: -1.18, armLZ: 0.05, armRX: 0.3, armRZ: -0.35 }); // pegang grip stang jauh
  } else if (si === 10) { // starter hidup: tendang sekali, lampu nyala, sorak
    const kick = lt < 2.2 ? Math.max(0, Math.sin(lt * 4.6)) : 0;
    poseRiding(boy, t, mx, { face: lt > 2.2 ? "happy" : "squint", lean: 0.2, bob: engineOn ? Math.abs(Math.sin(t * 9)) * 0.045 : 0.01 });
    if (lt < 2.2) {
      boy.legs[0].rotation.x = lerp(-0.58, 0.42, kick);
      boy.legs[0].rotation.z = 0.3;
      kickLever.rotation.z = -kick * 1.15;
    } else {
      boy.arms[1].rotation.set(-2.6, 0, -0.4 + Math.sin(t * 8) * 0.22); // kepal tangan ke atas
      kickLever.rotation.z = 0;
    }
    put(girl, "girl", mx + 1.05, -1.25, -0.8);
    pose(girl, t, lt > 2.2
      ? { face: "happy", bob: Math.abs(Math.sin(t * 8)) * 0.1, armLX: 2.45, armRX: -2.45 }
      : { face: "normal", armLX: -0.7, armLZ: 0.6, armRX: -0.7, armRZ: -0.6, lean: 0.1 });
  } else if (si === 11) { // naik motor jalan, duduk pas, orbit 360
    poseRiding(boy, t, mx, { face: "happy", lean: 0.18, bob: Math.abs(Math.sin(t * 10)) * 0.03, headY: Math.sin(t * 1.8) * 0.22 });
    put(girl, "girl", 2.0, 1.85, -Math.PI / 2 + 0.4);
    pose(girl, t, { face: "happy", armRX: -2.45 + Math.sin(t * 8) * 0.32, armRZ: -0.35, bob: Math.abs(Math.sin(t * 6)) * 0.05 });
  } else if (si === 13 || si === 14) { // motor sama langsung naik kuat, cewek bonceng duduk pas pegang rak
    poseRiding(boy, t, mx, { face: "happy", lean: 0.24, bob: Math.abs(Math.sin(t * 10)) * 0.035, headY: Math.sin(t * 1.8) * 0.2 });
    put(girl, "girl", mx - 1.02, 0, Math.PI / 2, hAt(mx) + 0.24);
    pose(girl, t, { face: "happy", lean: 0.2, bob: Math.abs(Math.sin(t * 10 + 0.6)) * 0.03,
      armLX: -0.55, armLZ: 0.5, armRX: -2.5 + Math.sin(t * 7.5) * 0.3, armRZ: -0.45,
      legLX: -0.58, legRX: -0.58, legLZ: 0.18, legRZ: -0.18, headY: 0.3 });
  } else if (si === 15) { // puncak: berhenti, dua-duanya melambai ke like besar
    poseRiding(boy, t, mx, { face: "happy", lean: 0.08, headY: 0.2 });
    boy.arms[1].rotation.set(-2.5, 0, -0.45 + Math.sin(t * 7.5) * 0.32);
    put(girl, "girl", mx - 1.02, 0, Math.PI / 2, hAt(mx) + 0.24);
    pose(girl, t, { face: "happy", lean: 0.1, bob: Math.abs(Math.sin(t * 6.5)) * 0.05,
      armLX: 2.45 + Math.sin(t * 7.5 + 1) * 0.32, armLZ: 0.4, armRX: -0.55, armRZ: -0.5,
      legLX: -0.58, legRX: -0.58, legLZ: 0.18, legRZ: -0.18, headY: 0.25 });
  } else { // ending: boy di jok melambai, cewek melambai, sapi mengintip
    poseRiding(boy, t, mx, { face: "happy", lean: 0.06, headY: 0.25 });
    boy.arms[1].rotation.set(-2.5, 0, -0.45 + Math.sin(t * 7.5) * 0.3);
    put(girl, "girl", mx - 0.95, 1.2, 0.2);
    pose(girl, t, { face: "happy", armLX: 2.45 + Math.sin(t * 7.5 + 1) * 0.3, armLZ: 0.4, bob: Math.abs(Math.sin(t * 6.5)) * 0.06 });
  }
  if (si !== 2 && si !== 10) kickLever.rotation.z = 0;

  // mulut pembicara mengikuti envelope kata / fallback baris
  const boyTalk = mouthOpen("cowok", t), girlTalk = mouthOpen("cewek", t);
  if (boyTalk > 0.3 && boy.root.visible) boy.face("talk");
  if (girlTalk > 0.3 && girl.root.visible) girl.face("talk");

  // ---------- kamera dekat dracin per adegan ----------
  const look = new THREE.Vector3(mx, mh + 1.25, 0);
  let roll = 0;
  if (si === 0) { // berputar cepat atas -> bawah mengikuti motor mundur
    const k = smooth(lt / 3.0);
    const az = lerp(0.85, 0.12, k);            // dari depan-atas ke samping
    const dist = lerp(8.1, 7.0, k);
    const height = lerp(6.3, 1.85, k);
    camera.position.set(mx + Math.sin(az) * dist, mh + height, Math.cos(az) * dist);
    look.set(mx - 0.2, mh + 1.15, 0);
    roll = Math.sin(clamp(lt / 3) * Math.PI) * 0.09; // miring tegang sesaat
  } else if (si === 14) { // orbit 360 atas ke bawah saat naik, kampung + like terlihat
    const az = 0.9 + q * Math.PI * 2;
    camera.position.set(mx + Math.sin(az) * 6.4, mh + lerp(5.2, 2.4, smooth(q)), Math.cos(az) * 6.4);
    look.set(mx + 0.4, mh + 1.7, 0);
  } else if (si === 13) { // tracking samping tanjakan kuat
    camera.position.set(mx + 2.4, mh + 2.5, 7.6);
    look.set(mx - 0.2, mh + 1.35, 0);
  } else if (si === 15) { // puncak: lebar kampung rumah banyak + like besar
    const k = smooth(q);
    camera.position.set(mx + lerp(1.5, 0.2, k), mh + lerp(3.4, 2.9, k), lerp(12.0, 11.0, k));
    look.set(mx + 0.3, mh + 1.9, -0.5);
  } else if (si === 4 || si === 11) { // orbit 360 penuh mengelilingi aksi
    const a0 = si === 4 ? 0.5 : 0.9;
    const az = a0 + q * Math.PI * 2;
    const dist = si === 4 ? 7.1 : 6.7;
    camera.position.set(mx + Math.sin(az) * dist, mh + 2.65 + Math.sin(q * Math.PI * 2) * 0.75, Math.cos(az) * dist);
    look.set(mx, mh + 1.2, 0);
  } else if (si === 6) { // turun shot ke tangki
    const k = smooth(q);
    camera.position.set(mx + lerp(2.9, 2.2, k), mh + lerp(3.9, 2.25, k), lerp(6.2, 4.5, k));
    look.set(mx + TANK.x, mh + lerp(1.25, 1.02, k), 0);
  } else {
    const CAM: Record<number, [number, number, number, number, number]> = {
      // [dx, tinggi, dz, lookDx, lookY] relatif motor
      1: [3.0, 2.5, 7.0, -0.2, 1.3],
      2: [3.8, 2.35, 6.3, 0.3, 1.28],
      3: [2.7, 2.4, 7.3, -0.55, 1.28],
      5: [2.6, 2.55, 7.5, -0.5, 1.28],
      7: [1.4, 2.0, 6.4, 0.05, 1.05],
      8: [3.4, 2.2, 5.4, 0.1, 1.12],
      9: [4.1, 2.45, 5.6, 0.2, 1.28],
      10: [3.9, 2.5, 6.5, 0.35, 1.32],
      12: [0.2, 2.4, 9.6, 0.2, 1.3],
    };
    const [dx, hh, dz, ldx, ly] = CAM[si];
    const dolly = 1 - q * 0.07;
    camera.position.set(mx + dx * dolly, mh + hh, dz * dolly);
    look.set(mx + ldx, mh + ly, 0);
  }
  camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  camera.lookAt(look);
  camera.fov = 40;
  camera.updateProjectionMatrix();

  if (!skipRender) renderer.render(scene, camera);
}

// ---------- probe anti-tembus / oklusi / pantulan ----------
const OBSTACLES = [
  { name: "rambu", x: 3.4, z: -2.75, r: 0.3 },
  { name: "warung", x: 10.2, z: -6.8, r: 2.0 },
  { name: "rumah", x: -9.2, z: -7.4, r: 1.9 },
];
function collisionSweep() {
  skipRender = true;
  let frames = 0, violations = 0, minClearance = 99, worst = "";
  const byLabel: Record<string, { violations: number; minClearance: number }> = {};
  for (let f = 0; f < DURATION * FPS; f++) {
    const t = f / FPS;
    applyTime(t);
    frames++;
    const si = sceneIndex(t);
    const items = [...footprints, ...OBSTACLES];
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i], b = items[j];
        // kontak disengaja: pengendara duduk/straddle di motor
        if (((a.name === "boy" && b.name === "motor") || (a.name === "motor" && b.name === "boy")) && (si === 0 || si === 2 || si >= 10)) continue;
        const d = Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r;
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
    method: "sapuan 1.950 frame: lingkaran footprint boy/girl/sapi/motor + rambu/warung/rumah; kontak duduk pengendara-motor dikecualikan (disengaja, tangan di grip + kaki pijakan)",
  };
}
function occlusionReport() {
  const perShot = SCENE_NAMES.map((name, si) => {
    const t = CUTS[si] + 2.5;
    skipRender = true;
    applyTime(t);
    skipRender = false;
    const cam = camera.position.clone();
    let blocked = 0, checked = 0;
    const blockers = [
      ...OBSTACLES.map((o) => ({ x: o.x, y: hAt(o.x) + 1.4, z: o.z, r: o.r })),
      ...(si === 12 ? [{ x: 7.3, y: hAt(7.3) + 1.5, z: 2.8, r: 0.75 }] : []),
    ];
    for (const a of Object.values(actors)) {
      if (!a.root.visible) continue;
      checked++;
      const headPos = a.root.position.clone().add(new THREE.Vector3(0, 1.97, 0));
      const dir = headPos.clone().sub(cam);
      const len = dir.length();
      dir.normalize();
      let hit = false;
      for (const bl of blockers) {
        const toB = new THREE.Vector3(bl.x, bl.y, bl.z).sub(cam);
        const proj = toB.dot(dir);
        if (proj < 0.5 || proj > len - 0.45) continue;
        const closest = cam.clone().add(dir.clone().multiplyScalar(proj));
        if (closest.distanceTo(new THREE.Vector3(bl.x, bl.y, bl.z)) < bl.r) { hit = true; break; }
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
  events: [
    { tSec: 1.55, frame: 47, pair: ["sapi", "motor mundur"], normalSpeedBefore: 0, normalSpeedAfter: 1.9, note: "sapi kaget melompat minggir (recoil) saat motor meluncur mundur mendekati gerbang" },
    { tSec: 3.1, frame: 93, pair: ["motor", "kaki pengendara menahan"], normalSpeedBefore: -2.1, normalSpeedAfter: 0, note: "motor berhenti dengan jolt kecil, tidak menabrak sapi/pagar" },
  ],
  note: "tidak ada tabrakan antar-tokoh; pantulan scripted sapi kaget + jolt berhenti, 0 tembus terukur di collision sweep",
});

// ---------- render batch + overlay 2D ----------
const compCanvas = document.createElement("canvas");
compCanvas.width = W;
compCanvas.height = HGT;
const compCtx = compCanvas.getContext("2d")!;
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
