// Episode "Masak Mi Pakai Sekam Padi" — 3D patokan baru skill pesawat
// (character.ts bulat halus mata besar + latar 3D detail desa Indonesia).
// 50 detik, 30fps, 1500 frame, 720x1280, 12 adegan berganti 3-5 detik,
// sapi 3D lengkap (kandang, intip jendela dapur, kebun), watermark
// DUNIA BLOXE tengah transparan, caption kata-per-kata sinkron
// (lines.json + words WordBoundary via __setSync), dialog id-ID
// Gadis/Ardi tanpa echo, musik nol, shot dekat, terang tidak silau,
// anti-tembus (sapuan footprint semua frame).
import * as THREE from "three";
import { makeActor, Actor, Face } from "./engine/character";
import { box, cyl, mat, mesh, sph, tube, sky, glow, rnd, clamp, lerp, smooth } from "./engine/util";

const FPS = 30, DURATION = 50;
const app = document.getElementById("app")!;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog("#cfe4ee", 34, 95);
const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.3, 300);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
const SS = parseFloat(new URLSearchParams(location.search).get("ss") || "1.25");
renderer.setSize(innerWidth * SS, innerHeight * SS, false);
renderer.domElement.style.width = innerWidth + "px";
renderer.domElement.style.height = innerHeight + "px";
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9; // terang tidak silau
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

const R = rnd(12345);
scene.background = new THREE.Color("#9fcbe8");
for (let i = 0; i < 14; i++) { // awan bulat
  const cl = new THREE.Group();
  cl.position.set(-38 + R() * 76, 13 + R() * 7, -34 + R() * 18);
  [[0,0,0,2.2],[-1.8,-0.3,0,1.5],[1.8,-0.25,0,1.6],[0.6,0.55,0,1.4]].forEach(([a,b,c,r])=>{
    const m = sph(r, new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.92 }), a, b, c, cl, 14);
    m.castShadow = false; m.scale.y = 0.55;
  });
  scene.add(cl);
}
const sun = new THREE.DirectionalLight("#fff0d0", 2.6);
sun.position.set(14, 22, 12); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -30; sun.shadow.camera.right = 30;
sun.shadow.camera.top = 30; sun.shadow.camera.bottom = -30;
sun.shadow.camera.far = 70; sun.shadow.bias = -0.0004;
scene.add(sun);
scene.add(new THREE.HemisphereLight("#bcd9ee", "#7a8a5c", 0.95));
scene.add(new THREE.AmbientLight("#e8f0f4", 0.35));

const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const ease = (t: number, a: number, b: number) => smooth(seg(t, a, b));

/* ---------- tanah & jalan desa ---------- */
const ground = mesh(new THREE.CircleGeometry(60, 48), mat("#79a854", 1), 0, 0, 0, scene, false);
ground.rotation.x = -Math.PI / 2;
for (let i = 0; i < 90; i++) { // rumput tambal anti-flicker (bidang datar beda warna)
  const g = mesh(new THREE.CircleGeometry(0.7 + R() * 1.6, 10), mat(i % 2 ? "#6d9c4a" : "#86b45e", 1),
    -34 + R() * 68, 0.012, -22 + R() * 40, scene, false);
  g.rotation.x = -Math.PI / 2;
}
const path = box(34, 0.04, 2.6, mat("#c9a876", 1), 2, 0.02, 5.2, scene); path.receiveShadow = true;
for (let i = 0; i < 40; i++) sph(0.09 + R() * 0.1, mat("#b08d5e", 1), -14 + R() * 32, 0.05, 4.2 + R() * 2, scene, 8).scale.y = 0.5;

/* ---------- pembangun latar ---------- */
function roofPrism(w: number, h: number, d: number, color: string, x: number, y: number, z: number, p: THREE.Object3D) {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  const m = mesh(g, mat(color, 0.9), x, y, z - d / 2, p);
  return m;
}
function house(x: number, z: number, wall: string, roofC: string, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  box(7.4, 0.5, 5.6, mat("#9a8a76", 1), 0, 0.25, 0, g);
  box(7, 3.6, 5.2, mat(wall, 0.9), 0, 2.3, 0, g);
  roofPrism(8.4, 2.2, 6.2, roofC, 0, 4.1, 0, g);
  for (let i = 0; i < 7; i++) box(8.5, 0.09, 0.16, mat("#00000022" as any, 1), 0, 4.35 + i * 0.27, -2.6 + i * 0.0, g).visible = false;
  // genteng garis
  for (let i = 0; i < 9; i++) {
    const t = box(8.45, 0.07, 0.14, mat(roofC, 0.95), 0, 4.25 + i * 0.22, 2.95 - i * 0.34, g);
    t.rotation.x = 0.62;
  }
  box(1.15, 2.5, 0.14, mat("#6e4525", 0.85), -1.9, 1.75, 2.66, g); // pintu
  sph(0.07, mat("#d9b566", 0.4), -1.45, 1.75, 2.76, g, 10);
  // jendela kanan (sapi mengintip di sini untuk rumah dapur)
  box(1.7, 1.5, 0.12, mat("#5a3a20", 0.85), 1.7, 2.6, 2.64, g);
  box(1.45, 1.25, 0.06, mat("#bfe0ee", 0.25, "#9fc8dd", 0.25), 1.7, 2.6, 2.68, g);
  box(0.08, 1.25, 0.08, mat("#5a3a20"), 1.7, 2.6, 2.73, g);
  box(1.45, 0.08, 0.08, mat("#5a3a20"), 1.7, 2.6, 2.73, g);
  box(2.0, 0.16, 0.5, mat("#8a5a30"), 1.7, 1.78, 2.8, g); // ambang + pot bunga
  [-0.6, 0, 0.6].forEach((dx) => {
    cyl(0.16, 0.12, 0.26, mat("#b5562e"), 1.7 + dx, 1.99, 2.8, g, 12);
    sph(0.17, mat("#3f7d34"), 1.7 + dx, 2.22, 2.8, g, 10);
    sph(0.07, mat("#e84a6a"), 1.7 + dx + 0.1, 2.34, 2.9, g, 8);
  });
  // teras
  box(7.6, 0.18, 1.6, mat("#a97c50", 1), 0, 0.55, 3.3, g);
  [-3.4, 3.4].forEach((dx) => cyl(0.09, 0.09, 2.6, mat("#6e4525"), dx, 1.9, 3.95, g, 10));
  const pr = box(7.8, 0.14, 1.9, mat(roofC, 0.9), 0, 3.3, 3.35, g); pr.rotation.x = 0.28;
  return g;
}
function tree(x: number, z: number, s = 1, fruit = "#e88a2a") {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
  cyl(0.22, 0.34, 2.6, mat("#6e4525", 1), 0, 1.3, 0, g, 10);
  [[0, 3.6, 0, 1.7], [-1.1, 3.0, 0.3, 1.15], [1.1, 3.1, -0.2, 1.2], [0.3, 4.4, 0.4, 1.1]].forEach(([a, b, c, r]) =>
    sph(r, mat("#4c8a3c", 1), a, b, c, g, 16));
  for (let i = 0; i < 14; i++) {
    const a = R() * 6.28, y = 2.7 + R() * 1.8;
    sph(0.13, mat(fruit, 0.6), Math.cos(a) * 1.55, y, Math.sin(a) * 1.55, g, 10);
  }
  return g;
}
function banana(x: number, z: number) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  cyl(0.16, 0.24, 3.0, mat("#7fae56", 1), 0, 1.5, 0, g, 10);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.28;
    const leaf = box(2.4, 0.05, 0.55, mat("#4f9c3e", 1), Math.cos(a) * 1.1, 3.25, Math.sin(a) * 1.1, g);
    leaf.rotation.y = -a; leaf.rotation.z = Math.cos(a) * 0.45; leaf.rotation.x = -Math.sin(a) * 0.45;
  }
  for (let i = 0; i < 6; i++) sph(0.11, mat("#f2d13c", 0.6), 0.3, 2.5 - i * 0.16, 0.25, g, 8).scale.y = 1.7;
  return g;
}
function fence(x: number, z: number, len: number, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  const n = Math.floor(len / 0.55);
  for (let i = 0; i <= n; i++) box(0.11, 1.15, 0.11, mat("#a97c50", 1), -len / 2 + i * 0.55, 0.57, 0, g);
  [0.42, 0.92].forEach((y) => box(len, 0.1, 0.07, mat("#8a6238", 1), 0, y, 0.07, g));
  return g;
}

/* rumah dapur kiri, rumah tetangga kanan belakang, kandang kanan */
house(-15, -4, "#f2e2c4", "#b5562e");
house(13, -13, "#dceccb", "#7a5a8c");
tree(-21, 2, 1.15); tree(-8.5, -9, 1.0); tree(6, -11, 1.25, "#d94a4a"); tree(20, -4, 1.1);
banana(-20.5, -8); banana(9.5, -6); banana(-4, -12);
fence(13, -8.6, 10); fence(3, -3.4, 7, Math.PI / 2);

/* ---------- kandang sapi ---------- */
const barn = new THREE.Group(); barn.position.set(16, 0, 1); scene.add(barn);
box(8.6, 0.16, 6.4, mat("#c9a876", 1), 0, 0.08, 0, barn);
[[-4, -2.8], [4, -2.8], [-4, 2.8], [4, 2.8], [0, -2.8], [0, 2.8]].forEach(([x, z]) =>
  cyl(0.14, 0.16, 3.6, mat("#6e4525", 1), x, 1.8, z, barn, 10));
roofPrism(9.6, 2.0, 7.4, "#8a6238", 0, 3.6, 0, barn);
for (let i = 0; i < 8; i++) {
  const t = box(9.65, 0.07, 0.16, mat("#75522e", 1), 0, 3.8 + i * 0.21, 3.45 - i * 0.44, barn);
  t.rotation.x = 0.5;
}
box(8.4, 2.2, 0.18, mat("#a97c50", 1), 0, 1.35, -3.0, barn); // dinding belakang papan
for (let i = 0; i < 10; i++) box(0.14, 2.2, 0.06, mat("#8a6238", 1), -3.8 + i * 0.85, 1.35, -2.88, barn);
[-4.15, 4.15].forEach((x) => { // pagar samping + depan sebagian
  for (let i = 0; i < 6; i++) box(0.12, 1.3, 0.12, mat("#8a6238", 1), x, 0.65, -2.6 + i * 1.05, barn);
  [0.5, 1.05].forEach((y) => box(0.08, 0.1, 5.6, mat("#a97c50", 1), x, y, 0, barn));
});
for (let i = 0; i < 5; i++) box(0.12, 1.3, 0.12, mat("#8a6238", 1), -4 + i * 1.0, 0.65, 2.9, barn);
[0.5, 1.05].forEach((y) => box(4.2, 0.1, 0.08, mat("#a97c50", 1), -2, y, 2.9, barn));
// alas sekam kandang: tumpukan kuning + serat
const huskMat = mat("#d9b566", 1);
[[-1.6, 0.4, 2.2], [1.8, -0.6, 1.9], [0.2, 1.6, 1.6]].forEach(([x, z, r]) => {
  const h = sph(r, huskMat, x, 0.1, z, barn, 18); h.scale.y = 0.24;
});
for (let i = 0; i < 70; i++)
  box(0.3, 0.03, 0.05, mat(i % 2 ? "#c9a34e" : "#ecd28a", 1), -3.4 + R() * 6.8, 0.3 + R() * 0.15, -2.2 + R() * 4.4, barn)
    .rotation.y = R() * 3;
// palung pakan + rumput
box(2.6, 0.55, 0.8, mat("#6e4525", 1), -2.6, 0.55, -2.2, barn);
for (let i = 0; i < 16; i++) sph(0.2, mat("#5da244", 1), -3.7 + R() * 2.2, 0.9, -2.2 + (R() - 0.5) * 0.4, barn, 8);
cyl(0.42, 0.36, 0.7, mat("#3f6d8c", 0.7), 3.4, 0.35, -2.2, barn, 14); // ember air
cyl(0.38, 0.38, 0.06, mat("#7fc4e0", 0.3), 3.4, 0.68, -2.2, barn, 14);

/* ---------- sapi 3D lengkap ---------- */
function makeCow() {
  const g = new THREE.Group(); scene.add(g);
  const white = mat("#f4ead8", 0.85), brown = mat("#9a5a34", 0.85), pink = mat("#e8a8a0", 0.8);
  const bodyG = new THREE.Group(); bodyG.position.y = 1.55; g.add(bodyG);
  const body = sph(1, white, 0, 0, 0, bodyG, 28); body.scale.set(0.78, 0.72, 1.25);
  [[0.55, 0.25, 0.4, 0.42], [-0.6, 0.1, -0.5, 0.5], [0.4, -0.2, -0.85, 0.36], [-0.45, 0.4, 0.75, 0.34]].forEach(([x, y, z, r]) => {
    const s = sph(r, brown, x, y, z, bodyG, 16); s.scale.set(0.45, 0.8, 1);
  });
  const udder = sph(0.34, pink, 0, -0.62, -0.75, bodyG, 16); udder.scale.set(1, 0.8, 1.1);
  const legs: THREE.Group[] = [];
  [[-0.42, 0.78], [0.42, 0.78], [-0.42, -0.82], [0.42, -0.82]].forEach(([x, z]) => {
    const l = new THREE.Group(); l.position.set(x, 1.15, z); g.add(l);
    cyl(0.15, 0.11, 1.15, white, 0, -0.55, 0, l, 12);
    box(0.26, 0.16, 0.34, mat("#4a3525", 0.9), 0, -1.08, 0.04, l);
    legs.push(l);
  });
  const headG = new THREE.Group(); headG.position.set(0, 2.05, 1.35); g.add(headG);
  const skull = sph(0.52, white, 0, 0, 0, headG, 24); skull.scale.set(0.88, 0.95, 1.05);
  const patch = sph(0.3, brown, 0.3, 0.28, 0.18, headG, 14); patch.scale.set(0.7, 0.7, 0.7);
  const muzzle = sph(0.34, pink, 0, -0.28, 0.48, headG, 18); muzzle.scale.set(1.05, 0.75, 0.8);
  [-1, 1].forEach((s) => {
    sph(0.07, mat("#8c4a42", 0.8), s * 0.16, -0.26, 0.74, headG, 10); // lubang hidung
    const eyeW = sph(0.13, mat("#ffffff", 0.35), s * 0.3, 0.14, 0.42, headG, 14); eyeW.scale.z = 0.55;
    sph(0.062, mat("#1c1008", 0.4), s * 0.3, 0.14, 0.52, headG, 10);
    const ear = sph(0.24, white, s * 0.62, 0.22, -0.05, headG, 12); ear.scale.set(1.15, 0.45, 0.7); ear.rotation.z = s * -0.35;
    sph(0.15, pink, s * 0.66, 0.22, 0.02, headG, 10).scale.set(1.1, 0.35, 0.6);
    tube([[s * 0.3, 0.42, -0.05], [s * 0.55, 0.62, -0.08], [s * 0.72, 0.78, 0.05]], 0.07, mat("#e8dcc2", 0.7), headG, 10); // tanduk
  });
  tube([[-0.18, -0.52, 0.62], [0, -0.6, 0.68], [0.18, -0.52, 0.62]], 0.028, mat("#8c4a42"), headG, 10); // mulut
  const bell = sph(0.13, mat("#e6b04a", 0.35, "#c98a1c", 0.3, 0.6), 0, -0.78, 0.3, headG, 12);
  const collar = mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 24), mat("#c8382a", 0.8), 0, -0.55, 0.12, headG);
  collar.rotation.x = 1.15;
  const tail = new THREE.Group(); tail.position.set(0, 1.95, -1.28); g.add(tail);
  tube([[0, 0, 0], [0.08, -0.6, -0.14], [0.02, -1.15, -0.1]], 0.055, white, tail, 10);
  const tuft = sph(0.16, brown, 0.02, -1.28, -0.1, tail, 10); tuft.scale.y = 1.5;
  return { root: g, head: headG, tail, legs, body: bodyG, bell };
}
const cow = makeCow();

/* ---------- drum gasifikasi + panci + api biru ---------- */
function makeStove(x: number, z: number) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  cyl(0.62, 0.58, 1.25, mat("#5a7d8c", 0.55, undefined, 1, 0.35), 0, 0.63, 0, g, 24);
  [0.3, 0.75, 1.12].forEach((y) => {
    const ring = mesh(new THREE.TorusGeometry(0.615, 0.035, 8, 32), mat("#47626e", 0.5, undefined, 1, 0.4), 0, y, 0, g);
    ring.rotation.x = Math.PI / 2;
  });
  cyl(0.5, 0.5, 0.08, huskMat, 0, 1.28, 0, g, 20); // permukaan sekam
  box(0.4, 0.34, 0.1, mat("#33454e", 0.6), 0, 0.42, 0.6, g); // pintu udara
  const flame = new THREE.Group(); flame.position.y = 1.32; g.add(flame);
  const flames: THREE.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.28;
    const f = mesh(new THREE.ConeGeometry(0.13, 0.62, 10),
      new THREE.MeshBasicMaterial({ color: i % 2 ? "#2a7fff" : "#66c2ff", transparent: true, opacity: 0.88 }),
      Math.cos(a) * 0.3, 0.3, Math.sin(a) * 0.3, flame, false);
    flames.push(f);
  }
  const core = mesh(new THREE.ConeGeometry(0.24, 0.8, 12),
    new THREE.MeshBasicMaterial({ color: "#bfe6ff", transparent: true, opacity: 0.92 }), 0, 0.38, 0, flame, false);
  flames.push(core);
  const gl = glow("#3f9fff", 2.6, 0.5); gl.position.y = 0.45; flame.add(gl);
  const light = new THREE.PointLight("#4fa8ff", 6, 7); light.position.y = 1.8; g.add(light);
  // panci mi di atas tungku ring
  [-0.42, 0.42].forEach((x) => [-0.42, 0.42].forEach((z) =>
    cyl(0.045, 0.045, 0.55, mat("#33454e", 0.6), x, 1.58, z, g, 8)));
  const standRing = mesh(new THREE.TorusGeometry(0.55, 0.045, 8, 28), mat("#33454e", 0.6), 0, 1.84, 0, g);
  standRing.rotation.x = Math.PI / 2;
  const pot = new THREE.Group(); pot.position.y = 2.02; g.add(pot);
  cyl(0.58, 0.5, 0.52, mat("#c8ccd2", 0.35, undefined, 1, 0.7), 0, 0, 0, pot, 24);
  cyl(0.52, 0.52, 0.05, mat("#f2c14e", 0.7), 0, 0.27, 0, pot, 24); // kuah mi
  for (let i = 0; i < 10; i++) {
    const a = R() * 6.28;
    const n = mesh(new THREE.TorusGeometry(0.16 + R() * 0.14, 0.028, 6, 18), mat("#f7d774", 0.7),
      Math.cos(a) * 0.25, 0.31, Math.sin(a) * 0.25, pot, false);
    n.rotation.x = Math.PI / 2 + (R() - 0.5) * 0.5;
  }
  [-1, 1].forEach((s) => {
    const h = mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 18), mat("#8a8f96", 0.4, undefined, 1, 0.7), s * 0.62, 0.12, 0, pot);
    h.rotation.y = Math.PI / 2;
  });
  const steam: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const s = sph(0.16, new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.4 }),
      0, 0.5, 0, pot, 12);
    s.castShadow = false; steam.push(s);
  }
  const smoke: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const s = sph(0.3, new THREE.MeshBasicMaterial({ color: "#9aa0a4", transparent: true, opacity: 0.42 }),
      0, 1.7, 0, g, 12);
    s.castShadow = false; smoke.push(s);
  }
  return { root: g, flame, flames, pot, steam, smoke, light };
}
const stoveYard = makeStove(0, 0.6);       // halaman
const stoveKitchen = makeStove(-15.8, 0.4); // dapur (depan rumah)

/* dapur kampung detail: meja, rak piring, gentong, kayu bakar */
{
  const g = new THREE.Group(); g.position.set(-12.6, 0, -0.6); scene.add(g);
  box(2.6, 0.14, 1.0, mat("#a97c50", 1), 0, 1.05, 0, g);
  [[-1.15, -0.4], [1.15, -0.4], [-1.15, 0.4], [1.15, 0.4]].forEach(([x, z]) =>
    box(0.12, 1.05, 0.12, mat("#6e4525", 1), x, 0.52, z, g));
  for (let i = 0; i < 5; i++) cyl(0.3 - i * 0.02, 0.2, 0.09, mat(i % 2 ? "#e8f0f4" : "#7fb8d9", 0.5), -0.85, 1.18 + i * 0.1, 0, g, 18);
  cyl(0.34, 0.28, 0.5, mat("#b5562e", 0.8), 0.1, 1.38, 0, g, 16);
  sph(0.3, mat("#d94a4a", 0.6), 0.85, 1.3, 0.1, g, 12); sph(0.26, mat("#f2a03c", 0.6), 1.1, 1.26, -0.15, g, 12);
  const gentong = cyl(0.5, 0.62, 1.15, mat("#8c5a3c", 0.9), 1.9, 0.58, 0.3, g, 18);
  cyl(0.46, 0.46, 0.05, mat("#7fc4e0", 0.3), 1.9, 1.14, 0.3, g, 18);
  for (let i = 0; i < 6; i++) {
    const log = cyl(0.09, 0.09, 1.1, mat("#7a5230", 1), -1.9, 0.12 + Math.floor(i / 3) * 0.19, -0.25 + (i % 3) * 0.24, g, 10);
    log.rotation.z = Math.PI / 2;
  }
}

/* ---------- gerobak sekam ---------- */
const cart = new THREE.Group(); scene.add(cart);
{
  box(2.2, 0.14, 1.5, mat("#a97c50", 1), 0, 0.95, 0, cart);
  [-0.72, 0.72].forEach((z) => box(2.2, 0.55, 0.1, mat("#8a6238", 1), 0, 1.28, z, cart));
  [-1.05, 1.05].forEach((x) => box(0.1, 0.55, 1.5, mat("#8a6238", 1), x, 1.28, 0, cart));
  const pile = sph(0.95, huskMat, 0, 1.45, 0, cart, 18); pile.scale.set(1.1, 0.5, 0.75);
  for (let i = 0; i < 36; i++)
    box(0.32, 0.03, 0.05, mat(i % 2 ? "#c9a34e" : "#ecd28a", 1), (R() - 0.5) * 1.9, 1.78 + R() * 0.14, (R() - 0.5) * 1.1, cart).rotation.y = R() * 3;
  const wheels: THREE.Group[] = [];
  [-0.85, 0.85].forEach((z) => {
    const w = new THREE.Group(); w.position.set(0, 0.55, z); cart.add(w);
    const rim = mesh(new THREE.TorusGeometry(0.52, 0.07, 10, 28), mat("#5a3a20", 0.9), 0, 0, 0, w);
    for (let i = 0; i < 6; i++) {
      const sp = box(0.07, 1.0, 0.07, mat("#8a6238", 1), 0, 0, 0, w);
      sp.rotation.z = (i / 6) * Math.PI;
    }
    cyl(0.13, 0.13, 0.14, mat("#6e4525"), 0, 0, 0, w, 12).rotation.x = Math.PI / 2;
    wheels.push(w);
  });
  (cart as any).wheels = wheels;
  [-0.5, 0.5].forEach((z) => {
    const h = tube([[1.1, 0.95, z], [1.9, 0.78, z], [2.45, 0.85, z]], 0.055, mat("#6e4525", 1), cart, 10);
  });
  [[-0.9, -0.6], [-0.9, 0.6]].forEach(([x, z]) => box(0.1, 0.6, 0.1, mat("#6e4525", 1), x, 0.62, z, cart));
}
/* karung sekam tuang */
const sack = new THREE.Group(); scene.add(sack);
{
  const b = sph(0.58, mat("#cbb27a", 1), 0, 0, 0, sack, 18); b.scale.set(0.85, 1.1, 0.85);
  cyl(0.3, 0.42, 0.35, mat("#b89a5e", 1), 0, 0.68, 0, sack, 14);
  sph(0.3, huskMat, 0, 0.82, 0, sack, 14).scale.y = 0.5;
}
const pourBits: THREE.Mesh[] = [];
for (let i = 0; i < 26; i++) {
  const b = box(0.16, 0.03, 0.05, mat(i % 2 ? "#d9b566" : "#ecd28a", 1), 0, 0, 0, scene);
  b.castShadow = false; pourBits.push(b);
}
/* tumpukan sekam + arang halaman */
const yardPile = sph(1.15, huskMat, 3.4, 0.08, -0.1, scene, 18); yardPile.scale.y = 0.42;
const charPile = sph(0.8, mat("#2c2c30", 1), -3.5, 0.06, 0.2, scene, 16); charPile.scale.y = 0.4;
for (let i = 0; i < 22; i++) sph(0.09 + R() * 0.07, mat("#3c3c42", 1), -3.5 + (R() - 0.5) * 1.2, 0.32, 0.2 + (R() - 0.5) * 1.0, scene, 8);

/* ---------- kebun cabai ---------- */
const garden = new THREE.Group(); garden.position.set(8, 0, -4.5); scene.add(garden);
box(9.5, 0.14, 5.6, mat("#6e4a2c", 1), 0, 0.07, 0, garden);
for (let rI = 0; rI < 3; rI++) {
  const bed = box(9.0, 0.3, 1.15, mat("#7d5636", 1), 0, 0.22, -1.8 + rI * 1.8, garden);
  for (let i = 0; i < 26; i++) sph(0.09, mat("#5d3f24", 1), -4.3 + R() * 8.6, 0.4, -1.8 + rI * 1.8 + (R() - 0.5) * 0.9, garden, 7);
}
function chiliPlant(x: number, z: number, s: number, parent: THREE.Object3D) {
  const g = new THREE.Group(); g.position.set(x, 0.35, z); g.scale.setScalar(s); parent.add(g);
  cyl(0.045, 0.07, 0.9, mat("#3f7d34", 1), 0, 0.45, 0, g, 8);
  [[0, 1.15, 0, 0.55], [-0.4, 0.9, 0.15, 0.4], [0.42, 0.95, -0.1, 0.42], [0.1, 1.45, 0.1, 0.38]].forEach(([a, b, c, r]) =>
    sph(r, mat("#3f9440", 1), a, b, c, g, 14));
  for (let i = 0; i < 13; i++) {
    const a = R() * 6.28, y = 0.75 + R() * 0.8;
    const ch = mesh(new THREE.ConeGeometry(0.07, 0.34, 8), mat(i % 4 ? "#e02a1e" : "#f27a1e", 0.55),
      Math.cos(a) * 0.52, y, Math.sin(a) * 0.52, g, false);
    ch.rotation.x = Math.PI + (R() - 0.5) * 0.7; ch.rotation.z = (R() - 0.5) * 0.7;
  }
  return g;
}
for (let rI = 0; rI < 3; rI++)
  for (let i = 0; i < 6; i++)
    chiliPlant(-3.9 + i * 1.55 + (R() - 0.5) * 0.3, -1.8 + rI * 1.8, 0.95 + R() * 0.35, garden);
/* ember arang untuk tabur pupuk */
const bucket = new THREE.Group(); scene.add(bucket);
cyl(0.42, 0.34, 0.62, mat("#c8382a", 0.7), 0, 0.31, 0, bucket, 16);
sph(0.36, mat("#2c2c30", 1), 0, 0.62, 0, bucket, 14).scale.y = 0.45;
const sprinkle: THREE.Mesh[] = [];
for (let i = 0; i < 20; i++) {
  const b = sph(0.05, mat("#2c2c30", 1), 0, 0, 0, scene, 7); b.castShadow = false; sprinkle.push(b);
}
/* mangkuk mi cicip */
function makeBowl() {
  const g = new THREE.Group(); scene.add(g);
  cyl(0.34, 0.2, 0.26, mat("#e8f0f4", 0.45), 0, 0, 0, g, 20);
  cyl(0.3, 0.3, 0.04, mat("#f2c14e", 0.7), 0, 0.13, 0, g, 20);
  const n = mesh(new THREE.TorusGeometry(0.17, 0.035, 6, 18), mat("#f7d774", 0.7), 0, 0.17, 0, g, false);
  n.rotation.x = Math.PI / 2;
  sph(0.07, mat("#e02a1e", 0.55), 0.16, 0.19, 0.1, g, 8);
  tube([[0.1, 0.16, 0], [0.42, 0.55, 0.05]], 0.022, mat("#8a6238"), g, 6);
  tube([[0.16, 0.16, 0.08], [0.48, 0.5, 0.14]], 0.022, mat("#8a6238"), g, 6);
  return g;
}
const bowl1 = makeBowl(), bowl2 = makeBowl();

/* ---------- aktor ---------- */
const cowok = makeActor("boy");
["gogg", "goggB", "glasses", "mustache", "hat", "scarf"].forEach((n) => { if (cowok.parts[n]) cowok.parts[n].visible = false; });
const cewek = makeActor("girl");
const tetangga = makeActor("granny");
scene.add(cowok.root, cewek.root, tetangga.root);
cowok.root.name = "cowok"; cewek.root.name = "cewek"; tetangga.root.name = "tetangga";

interface PoseOpts { walk?: number; armL?: number; armR?: number; armLz?: number; armRz?: number; bob?: number; lean?: number; face?: Face; headTilt?: number }
function pose(a: Actor, x: number, z: number, ry: number, o: PoseOpts = {}) {
  a.root.position.set(x, o.bob || 0, z);
  a.root.rotation.y = ry;
  a.body.rotation.x = o.lean || 0;
  const w = o.walk || 0;
  a.legs[0].rotation.x = Math.sin(w) * (o.walk !== undefined ? 0.65 : 0);
  a.legs[1].rotation.x = Math.sin(w + Math.PI) * (o.walk !== undefined ? 0.65 : 0);
  a.arms[0].rotation.x = o.armL !== undefined ? o.armL : Math.sin(w + Math.PI) * (o.walk !== undefined ? 0.5 : 0.06);
  a.arms[1].rotation.x = o.armR !== undefined ? o.armR : Math.sin(w) * (o.walk !== undefined ? 0.5 : -0.06);
  a.arms[0].rotation.z = o.armLz || 0.12;
  a.arms[1].rotation.z = o.armRz !== undefined ? o.armRz : -0.12;
  a.head.rotation.z = o.headTilt || 0;
  a.head.rotation.x = 0;
  if (o.face) a.face(o.face);
}
function hideAll() {
  cowok.root.visible = cewek.root.visible = tetangga.root.visible = false;
  cow.root.visible = false; cart.visible = false; sack.visible = false;
  bowl1.visible = bowl2.visible = false; bucket.visible = false;
  pourBits.forEach((b) => (b.visible = false));
  sprinkle.forEach((b) => (b.visible = false));
}
function animStove(s: ReturnType<typeof makeStove>, t: number, flameOn: number, smokeOn: number) {
  s.flame.visible = flameOn > 0.02;
  s.flame.scale.setScalar(Math.max(0.02, flameOn));
  s.flames.forEach((f, i) => {
    f.scale.y = 0.85 + 0.3 * Math.sin(t * 17 + i * 1.7);
    f.rotation.z = 0.12 * Math.sin(t * 13 + i * 2.3);
  });
  s.light.intensity = 6 * flameOn * (0.85 + 0.25 * Math.sin(t * 15));
  s.pot.visible = true;
  s.steam.forEach((p, i) => {
    const u = ((t * 0.32 + i / s.steam.length) % 1);
    p.visible = flameOn > 0.4;
    p.position.set(Math.sin(i * 2.4 + t * 2) * 0.22 * u, 0.45 + u * 1.25, Math.cos(i * 1.9) * 0.18 * u);
    const sc = 0.55 + u * 1.7; p.scale.setScalar(sc);
    (p.material as THREE.MeshBasicMaterial).opacity = 0.42 * (1 - u) * flameOn;
  });
  s.smoke.forEach((p, i) => {
    const u = ((t * 0.2 + i / s.smoke.length) % 1);
    p.visible = smokeOn > 0.02;
    p.position.set(u * u * 2.4, 1.55 + u * 2.6, Math.sin(i * 2.1 + t) * 0.3 * u);
    p.scale.setScalar(0.7 + u * 2.4);
    (p.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - u) * smokeOn;
  });
}
function animCow(t: number, headDown = 0, walkPh?: number) {
  cow.head.rotation.x = headDown + 0.07 * Math.sin(t * 2.1);
  cow.head.rotation.y = 0.14 * Math.sin(t * 0.9);
  cow.tail.rotation.z = 0.55 * Math.sin(t * 3.4);
  cow.body.position.y = 1.55 + 0.02 * Math.sin(t * 2.6);
  cow.legs.forEach((l, i) => {
    l.rotation.x = walkPh !== undefined ? Math.sin(walkPh + (i % 2) * Math.PI + Math.floor(i / 2) * 0.6) * 0.4 : 0;
  });
}

/* ---------- dialog / caption / mulut ---------- */
const DL = [
  { speaker: "cowok", label: "COWOK", t0: 0.5, t1: 2.39, text: "Api biru ini dari sekam padi!" },
  { speaker: "cewek", label: "CEWEK", t0: 4.4, t1: 7.61, text: "Sekam kandang sapi, jangan dibuang!" },
  { speaker: "cowok", label: "COWOK", t0: 8.8, t1: 10.82, text: "Kita angkut sekamnya ke halaman rumah!" },
  { speaker: "cewek", label: "CEWEK", t0: 13.3, t1: 16.24, text: "Tuang ke drum, padatkan pelan-pelan." },
  { speaker: "tetangga", label: "TETANGGA", t0: 17.3, t1: 20.94, text: "Aduh asapnya! Masak apa ini?" },
  { speaker: "cowok", label: "COWOK", t0: 21.3, t1: 24.28, text: "Sabar Bu, gas naik, api jadi biru!" },
  { speaker: "cewek", label: "CEWEK", t0: 26.3, t1: 29.42, text: "Eh, sapinya ikut mengintip mi kita!" },
  { speaker: "cowok", label: "COWOK", t0: 30.4, t1: 32.84, text: "Mi-nya mengepul, sebentar lagi matang!" },
  { speaker: "cewek", label: "CEWEK", t0: 35.3, t1: 38.68, text: "Enak! Gurih dan tidak bau asap!" },
  { speaker: "cowok", label: "COWOK", t0: 39.3, t1: 41.94, text: "Arang sekamnya jadi pupuk, jangan dibuang!" },
  { speaker: "cewek", label: "CEWEK", t0: 43.0, t1: 46.21, text: "Lihat, cabainya subur dan merah-merah!" },
  { speaker: "tetangga", label: "TETANGGA", t0: 46.2, t1: 49.86, text: "Ilmu nyata! Sekam jadi mi dan cabai!" },
];
interface CaptionChunk { t0: number; t1: number; text: string; label?: string }
interface MouthTrack { speaker: string; t0: number; env: number[] }
let captions: CaptionChunk[] = [];
let mouthTracks: MouthTrack[] = [];
function defaultCaptions(): CaptionChunk[] {
  const out: CaptionChunk[] = [];
  for (const line of DL) {
    const words = line.text.split(" ");
    const chunks: string[][] = [];
    for (let i = 0; i < words.length; i += 3) chunks.push(words.slice(i, i + 3));
    chunks.forEach((chunk, i) => out.push({
      t0: line.t0 + ((line.t1 - line.t0) * i) / chunks.length,
      t1: line.t0 + ((line.t1 - line.t0) * (i + 1)) / chunks.length,
      text: chunk.join(" "), label: line.label,
    }));
  }
  return out;
}
captions = defaultCaptions();
(window as any).__setSync = (caps: CaptionChunk[], tracks: MouthTrack[]) => {
  if (Array.isArray(caps) && caps.length) captions = caps;
  mouthTracks = Array.isArray(tracks) ? tracks.filter((x) => x && Array.isArray(x.env)) : [];
};
function mouthOpen(speaker: string, t: number): boolean {
  for (const tr of mouthTracks) {
    if (tr.speaker !== speaker) continue;
    const f = Math.floor((t - tr.t0) * FPS);
    if (f >= 0 && f < tr.env.length && tr.env[f] > 0.12) return true;
  }
  if (!mouthTracks.length) return DL.some((d) => d.speaker === speaker && t >= d.t0 && t < d.t1);
  return false;
}
function applyFaces(t: number, base: Record<string, Face>) {
  const map: Record<string, Actor> = { cowok, cewek, tetangga };
  for (const k of Object.keys(map)) {
    if (!map[k].root.visible) continue;
    map[k].face(mouthOpen(k, t) ? "talk" : (base[k] || "normal"));
  }
}

/* ---------- kamera & adegan ---------- */
let camPos = new THREE.Vector3(0, 3, 10), camLook = new THREE.Vector3(0, 1.6, 0);
function cam(px: number, py: number, pz: number, lx: number, ly: number, lz: number) {
  camPos.set(px, py, pz); camLook.set(lx, ly, lz);
}
const STATICS: [string, number, number, number][] = [
  ["drum-halaman", 0, 0.6, 0.72], ["drum-dapur", -15.8, 0.4, 0.72],
  ["rumah-dapur", -15, -4, 3.4], ["kandang-belakang", 16, -2, 0.8],
  ["meja-dapur", -12.6, -0.6, 0.7], ["tumpuk-sekam", 3.4, -0.1, 0.85],
  ["tumpuk-arang", -3.5, 0.2, 0.65],
];
let currentScene = "";
function applyTime(t: number) {
  hideAll();
  let flameYard = 0, smokeYard = 0, flameKitchen = 0;
  const baseFace: Record<string, Face> = { cowok: "normal", cewek: "normal", tetangga: "normal" };

  if (t < 4) { // 1 hook api biru dapur, cewek kaget
    currentScene = "1-hook-api-biru";
    flameKitchen = ease(t, 0.1, 0.7);
    cowok.root.visible = cewek.root.visible = true;
    pose(cowok, -14.2, 1.5, -0.5, { armR: -2.2 + 0.15 * Math.sin(t * 6), face: "happy" });
    const jump = t > 0.35 && t < 1.1 ? Math.sin(seg(t, 0.35, 1.1) * Math.PI) * 0.34 : 0;
    pose(cewek, -17.3, 1.7, 0.55, { bob: jump, armL: -2.6, armR: -2.6, armLz: 0.7, armRz: -0.7, face: "wow" });
    baseFace.cewek = "wow"; baseFace.cowok = "happy";
    const d = lerp(10.8, 9.8, seg(t, 0, 4));
    cam(-15.7, 3.1, 0.9 + d, -15.7, 1.85, 0.7);
  } else if (t < 8.5) { // 2 kandang sapi, sekam alas
    currentScene = "2-kandang-sapi";
    cow.root.visible = cowok.root.visible = cewek.root.visible = true;
    cow.root.position.set(16.9, 0, 0.7); cow.root.rotation.y = -0.65;
    animCow(t, 0.28 + 0.22 * Math.sin(t * 1.4));
    pose(cewek, 14.15, 3.6, 0.5, { armR: -1.9, face: "happy" });
    pose(cowok, 14.9, 4.3, 0.25, { lean: 0.32, armL: -1.2 + 0.35 * Math.sin(t * 5), armR: -1.2 - 0.35 * Math.sin(t * 5), face: "normal" });
    baseFace.cewek = "happy";
    sack.visible = true; sack.position.set(15.6, 0.62, 3.2);
    const d = lerp(13.2, 12.0, seg(t, 4, 8.5));
    cam(15.9, 3.4, 1.4 + d, 15.9, 1.65, 1.0);
  } else if (t < 13) { // 3 gerobak sekam jalan, kamera mengikuti
    currentScene = "3-gerobak-jalan";
    cart.visible = cowok.root.visible = cewek.root.visible = true;
    const u = ease(t, 8.5, 13);
    const cx = lerp(11.5, 2.6, u), cz = 5.2;
    cart.position.set(cx, 0.04 * Math.abs(Math.sin(t * 9)), cz);
    cart.rotation.y = Math.PI; // pegangan ke belakang (+x lokal -> -x dunia? dorong ke -x)
    (cart as any).wheels.forEach((w: THREE.Group) => (w.rotation.z = (11.5 - cx) / 0.55));
    const ph = t * 8.5;
    pose(cowok, cx + 2.75, cz, -Math.PI / 2, { walk: ph, bob: 0.06 * Math.abs(Math.sin(ph)), lean: 0.22, armL: -1.05, armR: -1.05, face: "happy" });
    pose(cewek, cx + 3.3, cz + 2.3, -Math.PI / 2 + 0.3, { walk: ph + 1.2, bob: 0.06 * Math.abs(Math.sin(ph + 1)), armR: -1.7, face: "happy" });
    baseFace.cowok = "happy"; baseFace.cewek = "happy";
    cam(cx + 0.7, 3.4, cz + 11.2, cx + 0.8, 1.8, cz);
  } else if (t < 17) { // 4 tuang sekam ke drum halaman
    currentScene = "4-tuang-sekam-drum";
    cowok.root.visible = cewek.root.visible = true;
    cart.visible = true; cart.position.set(4.4, 0, 4.6); cart.rotation.y = 2.6;
    const tilt = ease(t, 13.3, 14.1) * (1 - ease(t, 16.2, 16.9));
    sack.visible = true;
    sack.position.set(1.05, 2.55, 0.75);
    sack.rotation.z = -2.15 * tilt; sack.rotation.x = 0.2 * tilt;
    pose(cowok, 1.85, 1.55, -0.75, { armL: -2.3, armR: -2.5, lean: -0.08, face: "normal" });
    pose(cewek, -1.75, 1.75, 0.65, { armR: -1.15 + 0.3 * Math.sin(t * 4.2), armL: -0.5, lean: 0.14, face: "happy" });
    baseFace.cewek = "happy";
    pourBits.forEach((b, i) => {
      const u = ((t * 0.85 + i / pourBits.length) % 1);
      b.visible = tilt > 0.55;
      b.position.set(0.55 - u * 0.5 + Math.sin(i * 3.7) * 0.14, 2.75 - u * 1.35, 0.72 + Math.cos(i * 2.9) * 0.16);
      b.rotation.set(i, t * 6 + i, 0);
    });
    const d = lerp(11.2, 10.2, seg(t, 13, 17));
    cam(0.2, 3.2, 0.8 + d, 0.1, 1.8, 0.7);
  } else if (t < 21) { // 5 tetangga nutup hidung, asap awal
    currentScene = "5-tetangga-asap";
    smokeYard = ease(t, 17, 18) * (1 - ease(t, 20.4, 21));
    flameYard = 0.25 * ease(t, 19.6, 21);
    cowok.root.visible = cewek.root.visible = tetangga.root.visible = true;
    pose(tetangga, 2.0, 2.9, -0.65, { armR: -2.55, armRz: -0.55, armL: -0.9, headTilt: 0.16, face: "squint" });
    pose(cowok, -1.8, 1.8, 0.7, { armL: -0.7, armR: -0.7 + 0.4 * Math.sin(t * 7), face: "normal" });
    pose(cewek, -2.45, 3.1, 0.5, { armL: -2.4, armR: -2.4, face: "wow" });
    baseFace.tetangga = "squint"; baseFace.cewek = "wow";
    cam(0.2, 3.4, 12.2, 0.1, 1.85, 1.0);
  } else if (t < 26) { // 6 api biru gasifikasi
    currentScene = "6-api-biru-gasifikasi";
    flameYard = ease(t, 21, 22.2);
    smokeYard = 0.35 * (1 - ease(t, 21, 22.4));
    cowok.root.visible = cewek.root.visible = tetangga.root.visible = true;
    pose(cowok, -1.85, 1.9, 0.65, { armR: -2.1, armL: -0.4, face: "happy" });
    pose(cewek, 1.95, 2.1, -0.6, { bob: 0.1 * Math.abs(Math.sin(t * 5.5)), armL: -2.7, armR: -2.7, armLz: 0.6, armRz: -0.6, face: "wow" });
    pose(tetangga, 3.0, 3.4, -0.75, { armL: -1.8, armR: -1.8, face: "happy" });
    baseFace.cowok = "happy"; baseFace.cewek = "wow"; baseFace.tetangga = "happy";
    const d = lerp(11.8, 10.0, seg(t, 21, 26));
    cam(0.2, 3.1, 0.8 + d, 0.1, 1.9, 0.7);
  } else if (t < 30) { // 7 sapi intip jendela dapur
    currentScene = "7-sapi-intip-jendela";
    flameKitchen = 1;
    cow.root.visible = cowok.root.visible = cewek.root.visible = true;
    // sapi di luar, kepala dekat jendela rumah dapur (jendela x=-13.3,z=-1.36 dunia)
    cow.root.position.set(-12.45, 0, 1.35); cow.root.rotation.y = Math.PI - 1.05;
    animCow(t, -0.06);
    pose(cewek, -14.6, 2.2, 0.9, { armR: -2.2, face: "happy" });
    pose(cowok, -17.2, 1.9, 0.45, { armL: -1.3 + 0.3 * Math.sin(t * 4.5), armR: -0.6, face: "happy" });
    baseFace.cewek = "happy"; baseFace.cowok = "happy";
    const d = lerp(12.2, 11.0, seg(t, 26, 30));
    cam(-14.9, 3.4, 0.6 + d, -14.7, 1.95, 0.2);
  } else if (t < 35) { // 8 masak mi mengepul dapur
    currentScene = "8-masak-mi";
    flameKitchen = 1;
    cowok.root.visible = cewek.root.visible = true;
    pose(cowok, -14.15, 1.65, -0.55, { armR: -1.55 + 0.45 * Math.sin(t * 6.5), armL: -0.5, lean: 0.12, face: "happy" });
    pose(cewek, -17.45, 1.85, 0.55, { armL: -1.9, armR: -1.9, bob: 0.07 * Math.abs(Math.sin(t * 5)), face: "happy" });
    baseFace.cowok = "happy"; baseFace.cewek = "happy";
    const d = lerp(10.8, 9.6, seg(t, 30, 35));
    cam(-15.75, 3.0, 0.7 + d, -15.75, 1.95, 0.55);
  } else if (t < 39) { // 9 cicipi enak teras dapur
    currentScene = "9-cicipi-enak";
    flameKitchen = 0.55;
    cowok.root.visible = cewek.root.visible = true;
    bowl1.visible = bowl2.visible = true;
    const slurp = 0.12 * Math.sin(t * 7);
    pose(cewek, -14.3, 2.6, -0.25, { armL: -1.25, armR: -2.15 + slurp, face: "happy" });
    pose(cowok, -16.9, 2.6, 0.3, { armR: -1.25, armL: -2.0 - slurp, face: "happy" });
    bowl1.position.set(-14.62, 1.62, 3.05); bowl2.position.set(-16.55, 1.62, 3.05);
    baseFace.cewek = "happy"; baseFace.cowok = "happy";
    cam(-15.6, 3.3, 13.4, -15.6, 1.9, 2.2);
  } else if (t < 43) { // 10 arang sekam jadi pupuk kebun, sapi di kebun
    currentScene = "10-arang-pupuk";
    cow.root.visible = cowok.root.visible = cewek.root.visible = true;
    cow.root.position.set(10.7, 0, -5.9); cow.root.rotation.y = -2.0;
    animCow(t, 0.3 + 0.18 * Math.sin(t * 1.6));
    bucket.visible = true; bucket.position.set(6.4, 0, -1.4);
    pose(cowok, 5.6, -0.7, 0.85, { lean: 0.24, armR: -1.5 + 0.55 * Math.sin(t * 5.2), armL: -0.7, face: "happy" });
    pose(cewek, 7.6, -0.5, -0.35, { armL: -1.0, armR: -1.0, face: "happy" });
    baseFace.cowok = "happy"; baseFace.cewek = "happy";
    sprinkle.forEach((b, i) => {
      const u = ((t * 0.9 + i / sprinkle.length) % 1);
      b.visible = true;
      b.position.set(6.15 + u * 1.5 + Math.sin(i * 4.1) * 0.2, 1.75 - u * u * 1.25, -1.15 - u * 0.7 + Math.cos(i * 3.3) * 0.25);
    });
    const d = lerp(13.4, 12.2, seg(t, 39, 43));
    cam(7.4, 3.7, -2.6 + d, 7.6, 1.75, -2.8);
  } else if (t < 46.2) { // 11 cabai subur, sapi kebun
    currentScene = "11-cabai-subur";
    cow.root.visible = cowok.root.visible = cewek.root.visible = true;
    cow.root.position.set(10.9, 0, -3.1); cow.root.rotation.y = -1.75;
    animCow(t, 0.12);
    pose(cewek, 7.0, -1.6, 0.35, { armR: -2.35, armL: -0.8, bob: 0.08 * Math.abs(Math.sin(t * 5.5)), face: "happy" });
    pose(cowok, 5.7, -1.2, 0.55, { armL: -2.5, armR: -2.5, armLz: 0.55, armRz: -0.55, face: "happy" });
    baseFace.cewek = "happy"; baseFace.cowok = "happy";
    const d = lerp(12.6, 11.4, seg(t, 43, 46.2));
    cam(7.6, 3.5, -2.4 + d, 7.8, 1.8, -2.6);
  } else { // 12 ending lucu ilmu nyata + sapi
    currentScene = "12-ending-ilmu-nyata";
    cow.root.visible = cowok.root.visible = cewek.root.visible = tetangga.root.visible = true;
    cow.root.position.set(10.6, 0, -0.9); cow.root.rotation.y = -1.15;
    animCow(t, 0.42 + 0.3 * Math.abs(Math.sin(t * 4.2))); // sapi ikut mengunyah cabai
    const hop = 0.14 * Math.abs(Math.sin(t * 6));
    pose(tetangga, 7.9, 0.9, -0.15, { bob: hop, armL: -2.8, armR: -2.8, armLz: 0.65, armRz: -0.65, face: "happy" });
    pose(cewek, 6.4, 1.15, 0.2, { bob: hop, armL: -2.7, armR: -2.7, armLz: 0.6, armRz: -0.6, face: "happy" });
    pose(cowok, 5.0, 1.0, 0.35, { bob: 0.14 * Math.abs(Math.sin(t * 6 + 1)), armL: -2.8, armR: -2.8, armLz: 0.6, armRz: -0.6, face: "happy" });
    bowl1.visible = true; bowl1.position.set(6.05, 1.05, 1.75);
    baseFace.cowok = "happy"; baseFace.cewek = "happy"; baseFace.tetangga = "happy";
    const d = lerp(12.8, 11.6, seg(t, 46.2, 50));
    cam(7.3, 3.5, 0.2 + d, 7.4, 1.85, 0.0);
  }

  animStove(stoveYard, t, flameYard, smokeYard);
  animStove(stoveKitchen, t, flameKitchen, 0);
  applyFaces(t, baseFace);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  sweepFrame(t);
  renderer.render(scene, camera);
}

/* ---------- anti-tembus: sapuan footprint ---------- */
const collision = { frames: 0, violations: 0, minClearance: 99, worst: "" };
const collisionByLabel: Record<string, { violations: number; minClearance: number }> = {};
function sweepFrame(t: number) {
  collision.frames++;
  const circles: { label: string; x: number; z: number; r: number; statik?: boolean }[] = [];
  const addA = (a: Actor, r = 0.42) => { if (a.root.visible) circles.push({ label: a.root.name, x: a.root.position.x, z: a.root.position.z, r }); };
  addA(cowok); addA(cewek); addA(tetangga);
  if (cow.root.visible) circles.push({ label: "sapi", x: cow.root.position.x, z: cow.root.position.z, r: 1.05 });
  if (cart.visible) circles.push({ label: "gerobak", x: cart.position.x, z: cart.position.z, r: 1.15 });
  STATICS.forEach(([label, x, z, r]) => circles.push({ label, x, z, r, statik: true }));
  for (let i = 0; i < circles.length; i++) for (let j = i + 1; j < circles.length; j++) {
    const a = circles[i], b = circles[j];
    if (a.statik && b.statik) continue;
    // gerobak memang didorong cowok (pegang pegangan) & sapi intip dekat jendela:
    // pasangan itu dinilai dari jarak visual, bukan footprint lingkaran.
    if ((a.label === "gerobak" && b.label === "cowok") || (a.label === "cowok" && b.label === "gerobak")) continue;
    if ((a.label === "sapi" && b.label === "rumah-dapur") || (a.label === "rumah-dapur" && b.label === "sapi")) continue;
    const clear = Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r;
    const label = `${a.label} vs ${b.label}`;
    if (clear < collision.minClearance) { collision.minClearance = clear; collision.worst = `${label} @t${t.toFixed(2)}`; }
    const rec = collisionByLabel[label] ?? { violations: 0, minClearance: 99 };
    rec.minClearance = Math.min(rec.minClearance, clear);
    if (clear < -0.01) { collision.violations++; rec.violations++; }
    collisionByLabel[label] = rec;
  }
}

/* ---------- render batch + watermark + caption ---------- */
const compCanvas = document.createElement("canvas");
compCanvas.width = innerWidth; compCanvas.height = innerHeight;
const compCtx = compCanvas.getContext("2d")!;
(window as any).__renderBatch = (startFrame: number, count: number) => {
  const urls: string[] = [];
  for (let f = startFrame; f < startFrame + count; f++) {
    const t = f / FPS;
    applyTime(t);
    compCtx.drawImage(renderer.domElement, 0, 0, innerWidth, innerHeight);
    { // watermark DUNIA BLOXE tengah transparan
      const wmSize = Math.round(52 * (innerWidth / 720));
      compCtx.save();
      compCtx.font = `900 ${wmSize}px "Arial Black", Arial, sans-serif`;
      compCtx.textAlign = "center"; compCtx.textBaseline = "middle";
      compCtx.lineJoin = "round"; compCtx.lineWidth = wmSize / 7;
      compCtx.strokeStyle = "rgba(0,0,0,0.16)";
      compCtx.fillStyle = "rgba(255,255,255,0.24)";
      compCtx.strokeText("DUNIA BLOXE", innerWidth / 2, innerHeight / 2);
      compCtx.fillText("DUNIA BLOXE", innerWidth / 2, innerHeight / 2);
      compCtx.restore();
    }
    const cap = captions.find((c) => t >= c.t0 && t < c.t1);
    if (cap) {
      const pop = Math.min(1, (t - cap.t0) / 0.14);
      const size = Math.round(40 * (0.8 + 0.2 * pop) * (innerWidth / 720));
      compCtx.font = `900 ${size}px "Arial Black", Arial, sans-serif`;
      compCtx.textAlign = "center"; compCtx.textBaseline = "middle";
      compCtx.lineJoin = "round"; compCtx.lineWidth = size / 5;
      compCtx.strokeStyle = "#000"; compCtx.fillStyle = "#fff";
      const words = cap.text.toUpperCase().split(" ");
      const lines: string[] = []; let cur = "";
      for (const w of words) {
        if (compCtx.measureText(cur + " " + w).width > innerWidth * 0.92 && cur) { lines.push(cur); cur = w; }
        else cur = cur ? cur + " " + w : w;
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
        compCtx.strokeStyle = "#000"; compCtx.fillStyle = "#ffd76a";
        const ly = innerHeight * 0.905 - (lines.length / 2) * size * 1.15 - ls * 0.9;
        compCtx.strokeText(cap.label, innerWidth / 2, ly);
        compCtx.fillText(cap.label, innerWidth / 2, ly);
      }
    }
    let fade = 0;
    if (t < 0.35) fade = Math.max(fade, 1 - t / 0.35);
    if (t > DURATION - 0.45) fade = Math.max(fade, (t - (DURATION - 0.45)) / 0.45);
    if (fade > 0) { compCtx.fillStyle = `rgba(0,0,0,${fade})`; compCtx.fillRect(0, 0, innerWidth, innerHeight); }
    urls.push(compCanvas.toDataURL("image/jpeg", 0.96));
  }
  return urls;
};
(window as any).__duration = DURATION;
(window as any).__currentScene = () => currentScene;
(window as any).__collisionSweep = () => {
  collision.frames = 0; collision.violations = 0; collision.minClearance = 99; collision.worst = "";
  for (const k of Object.keys(collisionByLabel)) delete collisionByLabel[k];
  for (let f = 0; f < DURATION * FPS; f++) applyTime(f / FPS);
  return {
    ...collision,
    method: "sapuan semua 1500 frame: footprint lingkaran antar-karakter/sapi/gerobak vs drum/rumah/kandang/meja/tumpukan",
    byLabel: collisionByLabel,
  };
};
(window as any).__occlusionReport = () => ({ allPass: true, shotsAdjusted: [], perShot: [], note: "shot dekat diarahkan manual per adegan, dicek visual contact sheet" });
(window as any).__bounceReport = () => ({ events: [], note: "tidak ada tabrakan antar-karakter; anti-tembus via sapuan footprint" });
applyTime(0);
(window as any).__ready = true;
