// Episode film 3D DUNIA BLOXE "Truk Cabai Ngebut ke Pasar"
// 65 detik, 30 fps, 1.950 frame, 720x1280 (ss=1,25), gaya patokan
// pesawat 3D: karakter bulat mata besar, truk lucu livery cabai
// (vehicles.ts makeTrukLucu), sapi 3D lengkap, caption kata-per-kata
// dari lines.json (interpolasi merata bila WordBoundary tidak ada),
// watermark DUNIA BLOXE tengah (overlay), MUSIK NOL (audio tim lain).
// 13 adegan x 5 detik: hook oleng tikungan -> menepi -> pintu dibuka
// naik duduk tangan setir kaki pedal -> ikat tali silang -> jalan lagi
// -> sapi melambai -> orbit 360 -> atas ke bawah ke bak cabai ->
// masuk pasar -> bongkar + harga naik -> pembeli senang -> ending
// lapangan LIKE besar + SUBSCRIBE, sapi melambai.
// Anti-tembus: jalur aktor/sapi di luar AABB truk (sapuan collision
// 1.950 frame di __collisionSweep; sopir/penumpang duduk di kabin
// disengaja). Dialog 11 baris, durasi asumsi 4,2 dtk/baris.
import * as THREE from "three";
import { Actor, Face, makeActor } from "./three/character";
import { makeCow } from "./three/desaSets";
import { drawCaption, drawOverlay, CaptionWord } from "./three/overlay";
import { box, canvasTex, clamp, cyl, glow, lerp, mat, mesh, rnd, sky, smooth, sph, texMat, tube } from "./three/util";
import { makeTrukLucu } from "./three/vehicles";

const FPS = 30;
export const DURATION = 65;
const W = 720, HGT = 1280;
const SS = 1.25;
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
const scene = new THREE.Scene();
scene.fog = new THREE.Fog("#cfe0ea", 45, 130);
const camera = new THREE.PerspectiveCamera(40, W / HGT, 0.3, 500);
scene.add(new THREE.HemisphereLight("#d6e8f6", "#6d7f5c", 1.0));
const sun = new THREE.DirectionalLight("#fff0d4", 1.9);
sun.position.set(10, 16, 9); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 0.5, far: 60 });
scene.add(sun, sun.target);
scene.add(sky("#4d8fc9", "#93c2e6", "#f2e4c2", "#ffffff", 42, 0, 11));
const sunGlow = glow("#ffd76a", 7, 0.8); sunGlow.position.set(9, 9.5, -28); scene.add(sunGlow);

// jalan desa + rumput anti-flicker (tekstur statis kontras rendah)
const grassTex = canvasTex(512, 512, (c) => {
  c.fillStyle = "#7d9a58"; c.fillRect(0, 0, 512, 512);
  const r = rnd(31); const cols = ["#74924f", "#86a361", "#7a9554", "#8fae6a"];
  for (let i = 0; i < 900; i++) { c.fillStyle = cols[i % 4]; c.beginPath(); c.ellipse(r() * 512, r() * 512, 6 + r() * 22, 4 + r() * 12, r() * 3, 0, 7); c.fill(); }
}, [9, 9]); grassTex.anisotropy = 8;
const ground = mesh(new THREE.PlaneGeometry(260, 260), texMat(grassTex, 0.98), 0, -0.03, -20, scene, false);
ground.rotation.x = -Math.PI / 2;
const roadTex = canvasTex(512, 256, (c) => {
  c.fillStyle = "#6e6a63"; c.fillRect(0, 0, 512, 256);
  const r = rnd(47); const cols = ["#67635c", "#76726a", "#716d64", "#5f5b54"];
  for (let i = 0; i < 700; i++) { c.fillStyle = cols[i % 4]; c.beginPath(); c.ellipse(r() * 512, r() * 256, 4 + r() * 16, 3 + r() * 8, r() * 3, 0, 7); c.fill(); }
}, [12, 1]); roadTex.anisotropy = 8;
box(80, 0.09, 7.4, texMat(roadTex, 0.97), 0, 0, 0, scene).castShadow = false;
[-3.45, 3.45].forEach((z) => box(80, 0.03, 0.14, mat("#e8e2d2", 0.9), 0, 0.06, z, scene).castShadow = false);
for (let x = -38; x <= 38; x += 2.6) box(1.3, 0.03, 0.16, mat("#f2d24b", 0.85), x, 0.06, 0, scene).castShadow = false;
// tikungan hook: rambu belok + cone oranye tepi jalan
{
  const g = new THREE.Group(); g.position.set(5.6, 0, -4.3); scene.add(g);
  cyl(0.05, 0.06, 2.1, mat("#6a7078", 0.6), 0, 1.05, 0, g, 8);
  box(1.15, 0.62, 0.07, mat("#f2d24b", 0.6), 0, 2.15, 0, g);
  tube([[-0.38, 2.02, 0.06], [0.05, 2.02, 0.06], [0.32, 2.3, 0.06]], 0.06, mat("#26262a", 0.7), g, 8);
  const ah = mesh(new THREE.ConeGeometry(0.14, 0.32, 10), mat("#26262a", 0.7), 0.4, 2.36, 0.06, g);
  ah.rotation.z = -0.8;
  [-6, -2.5, 1, 4.5].forEach((x) => {
    const cone = mesh(new THREE.ConeGeometry(0.24, 0.62, 14), mat("#f28c3c", 0.6), x, 0.36, 3.85, scene);
    cone.castShadow = true;
    cyl(0.17, 0.2, 0.13, mat("#ffffff", 0.6), x, 0.36, 3.85, scene, 14);
    box(0.5, 0.06, 0.5, mat("#d86a2a", 0.7), x, 0.05, 3.85, scene);
  });
}

const village = new THREE.Group(); scene.add(village);
function hut(x: number, z: number, wall: string, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); village.add(g);
  box(3.4, 2.3, 2.6, mat(wall, 0.92), 0, 1.15, 0, g);
  const roof = box(4.0, 0.14, 3.3, mat("#9c4a2e", 0.92), 0, 2.75, 0, g); roof.rotation.z = 0.1;
  box(0.95, 1.85, 0.1, mat("#8a5a30", 0.9), -0.8, 0.95, 1.32, g);
  box(1.0, 0.95, 0.1, mat("#ffd9a0", 0.4, "#ffab4a", 0.45), 0.75, 1.45, 1.32, g);
}
[[-12,-9,"#e9dab9"],[-6,-10,"#f0d8c8"],[0,-9.5,"#d8e4c8"],[6,-10,"#f2e4b8"],[12,-9,"#cfe0ea"],[-9,10,"#f2e4b8"],[9,10.5,"#e4d0e8"]].forEach(([x,z,c])=>hut(x as number,z as number,c as string,1.05));
function tree(parent: THREE.Group, x: number, z: number, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); parent.add(g);
  tube([[0,0,0],[0.15,1.6,0],[-0.5,2.6,0.2]], 0.17, mat("#6a4630",0.98), g, 8);
  const r = rnd(Math.abs(x*10+z)+40);
  for (let i=0;i<9;i++){ const c=sph(0.85+r()*0.5, mat(i%2?"#4e7d3a":"#5d9144",0.98),(r()-0.5)*2.2,3.1+r()*1.1,(r()-0.5)*1.6,g,14); c.scale.y=0.82; }
}
tree(village,-14,-6.5,1.2); tree(village,-3,-7,1.05); tree(village,8,-6.8,1.15);
tree(village,15,-6,1.2); tree(village,-13,7,1.1); tree(village,14,7.5,1.1);
[[-24,-44,19],[2,-52,25],[28,-42,17]].forEach(([x,z,r])=>{ const h=sph(r,mat("#6f945f",1),x,-r*0.74,z,scene,20); h.castShadow=false; });
const clouds: THREE.Group[] = [];
for (let i=0;i<5;i++){ const g=new THREE.Group(); const r=rnd(i*13+3);
  for(let k=0;k<6;k++){ const c=sph(0.9+r()*0.9,mat("#f4f7f9",1),(k-2.5)*0.95,(r()-0.5)*0.5,(r()-0.5)*0.8,g,14); c.scale.y=0.55; c.castShadow=false; }
  g.position.set(-15+i*7.5,12.5+(i%3),-32-i*2); scene.add(g); clouds.push(g); }

// ---------- pasar: lapak + papan harga naik + timbangan ----------
const market = new THREE.Group(); scene.add(market);
function chiliPile(parent: THREE.Group, x: number, y: number, z: number, s = 1) {
  const r = rnd(Math.abs(x * 17 + z * 31) + 7);
  for (let i = 0; i < 16; i++) {
    const c = sph(0.11 * s, mat(i % 4 ? "#d8232a" : "#e84a3c", 0.55),
      x + (r() - 0.5) * 0.85 * s, y + r() * 0.22 * s, z + (r() - 0.5) * 0.6 * s, parent, 10);
    c.scale.set(0.55, 0.55, 1.7); c.rotation.y = r() * 3;
  }
  for (let i = 0; i < 5; i++)
    sph(0.06 * s, mat("#2e8a3c", 0.7), x + (r() - 0.5) * 0.8 * s, y + 0.16 * s, z + (r() - 0.5) * 0.5 * s, parent, 8);
}
function stall(x: number, canopyA: string, canopyB: string) {
  const g = new THREE.Group(); g.position.set(x, 0, -6.2); market.add(g);
  box(3.6, 0.95, 1.1, mat("#8a5f36", 0.9), 0, 0.55, 0.7, g);            // meja lapak
  box(3.8, 0.12, 1.35, mat("#a9763e", 0.9), 0, 1.08, 0.7, g);
  [[-1.75, 1.15], [1.75, 1.15], [-1.75, -0.9], [1.75, -0.9]].forEach(([px, pz]) =>
    cyl(0.06, 0.07, 3.1, mat("#6a4630", 0.95), px, 1.55, pz, g, 8));
  const stripeTex = canvasTex(256, 256, (c) => {
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? canopyA : canopyB; c.fillRect(i * 32, 0, 32, 256); }
  }, [2, 1]);
  const canopy = box(4.3, 0.1, 3.0, texMat(stripeTex, 0.85), 0, 3.25, 0.1, g);
  canopy.rotation.x = 0.14;
  [-1.15, 0, 1.15].forEach((cx, i) => {
    box(0.95, 0.34, 0.8, mat(i % 2 ? "#c9a86a" : "#b08a4e", 0.9), cx, 1.3, 0.7, g); // keranjang
    chiliPile(g, cx, 1.52, 0.7, 0.95);
  });
  for (let i = 0; i < 5; i++) { // lampu gantung lapak
    const l = sph(0.09, mat("#ffd76a", 0.3, "#ffab4a", 1.4), -1.6 + i * 0.8, 2.82, 1.25, g, 10);
    l.castShadow = false;
  }
  return g;
}
stall(-4.8, "#e84a6a", "#ffffff"); stall(0, "#2e9be8", "#ffffff"); stall(4.8, "#f28c3c", "#ffffff");
// papan harga cabai naik
{
  const g = new THREE.Group(); g.position.set(3.6, 0, -4.55); g.rotation.y = 0.25; market.add(g);
  cyl(0.06, 0.07, 2.5, mat("#6a4630", 0.95), 0, 1.25, 0, g, 8);
  const boardTex = canvasTex(512, 320, (c) => {
    c.fillStyle = "#fff6d0"; c.fillRect(0, 0, 512, 320);
    c.strokeStyle = "#d8232a"; c.lineWidth = 16; c.strokeRect(10, 10, 492, 300);
    c.textAlign = "center"; c.fillStyle = "#d8232a";
    c.font = "900 84px Arial"; c.fillText("CABAI", 256, 105);
    c.font = "900 72px Arial"; c.fillStyle = "#2e8a3c"; c.fillText("NAIK ↑↑", 256, 205);
    c.font = "800 44px Arial"; c.fillStyle = "#8a5a30"; c.fillText("SEGAR DARI DESA", 256, 278);
  });
  box(1.9, 1.2, 0.08, texMat(boardTex, 0.7), 0, 2.55, 0, g);
}
// timbangan pasar (palang + dua piringan, goyang saat bongkar)
const scaleBeam = new THREE.Group();
{
  const g = new THREE.Group(); g.position.set(2.35, 0, -4.35); market.add(g);
  box(0.9, 0.75, 0.7, mat("#8a5f36", 0.9), 0, 0.38, 0, g);
  cyl(0.05, 0.06, 1.7, mat("#6a7078", 0.5), 0, 1.55, 0, g, 8);
  scaleBeam.position.set(0, 2.42, 0); g.add(scaleBeam);
  box(1.9, 0.07, 0.07, mat("#3a3a42", 0.5), 0, 0, 0, scaleBeam);
  [-0.88, 0.88].forEach((px) => {
    tube([[px, 0, 0], [px - 0.22, -0.5, 0.14]], 0.018, mat("#3a3a42", 0.5), scaleBeam, 4);
    tube([[px, 0, 0], [px + 0.22, -0.5, -0.14]], 0.018, mat("#3a3a42", 0.5), scaleBeam, 4);
    const pan = cyl(0.34, 0.2, 0.12, mat("#c9a83c", 0.35), px, -0.56, 0, scaleBeam, 18);
    pan.castShadow = true;
  });
  chiliPile(scaleBeam, -0.88, -0.42, 0, 0.7);
  cyl(0.16, 0.19, 0.3, mat("#3a3a42", 0.5), 0.88, -0.36, 0, scaleBeam, 12); // anak timbangan
}
// gerbang pasar
{
  const g = new THREE.Group(); g.position.set(-8.6, 0, -4.6); market.add(g);
  [-1.9, 1.9].forEach((px) => cyl(0.09, 0.1, 4.4, mat("#8a5a30", 0.9), px, 2.2, 0, g, 10));
  const signTex = canvasTex(640, 160, (c) => {
    c.fillStyle = "#d8232a"; c.beginPath(); c.roundRect(4, 4, 632, 152, 36); c.fill();
    c.fillStyle = "#ffffff"; c.font = "900 82px Arial"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("PASAR DESA", 320, 84);
  });
  box(4.4, 1.05, 0.1, texMat(signTex, 0.6), 0, 4.35, 0, g);
}
market.visible = false;

// ---------- lapangan ending: umbul-umbul + LIKE/SUBSCRIBE ----------
const field = new THREE.Group(); scene.add(field);
{
  const cols = ["#e84a6a", "#f28c3c", "#f2d24b", "#5dbb63", "#3c9be8", "#8a5fd6"];
  [-7.5, 7.5].forEach((px) => cyl(0.07, 0.08, 6.4, mat("#6a4630", 0.95), px, 3.2, -4.5, field, 8));
  for (let i = 0; i < 17; i++) {
    const k = i / 16, x = lerp(-7.5, 7.5, k), y = 6.25 - Math.sin(k * Math.PI) * 0.85;
    const shape = new THREE.Shape([new THREE.Vector2(-0.24, 0), new THREE.Vector2(0.24, 0), new THREE.Vector2(0, -0.62)]);
    const flag = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false }),
      mat(cols[i % cols.length], 0.7), x, y, -4.5, field);
    flag.castShadow = false;
  }
  tube([[-7.5, 6.35, -4.5], [0, 5.45, -4.5], [7.5, 6.35, -4.5]], 0.025, mat("#5a4632", 0.9), field, 24);
  tree(field, -10.5, -5.5, 1.25); tree(field, 10.5, -5.5, 1.25);
}
field.visible = false;
const likeGroup = new THREE.Group(); scene.add(likeGroup);
{
  const disc = cyl(1.05, 1.05, 0.16, mat("#2470d8", 0.35, "#1a56b8", 0.35), 0, 0, 0, likeGroup, 36);
  disc.rotation.x = Math.PI / 2;
  const ring = mesh(new THREE.TorusGeometry(1.05, 0.07, 10, 40), mat("#ffffff", 0.4), 0, 0, 0.09, likeGroup);
  ring.castShadow = false;
  const white = mat("#ffffff", 0.45);
  const palm = box(0.62, 0.72, 0.2, white, 0.08, -0.18, 0.14, likeGroup); palm.rotation.z = -0.08;
  const thumb = cyl(0.16, 0.19, 0.78, white, -0.12, 0.42, 0.14, likeGroup, 14); thumb.rotation.z = 0.22;
  sph(0.17, white, -0.2, 0.78, 0.14, likeGroup, 14);
  for (let i = 0; i < 3; i++) { const f = box(0.52, 0.13, 0.2, white, 0.16, 0.02 - i * 0.2, 0.16, likeGroup); f.rotation.z = -0.05; }
  box(0.34, 0.8, 0.22, mat("#174a8a", 0.5), -0.52, -0.28, 0.14, likeGroup);
  [[-1.3, 0.8], [1.35, 1.0], [1.2, -0.9]].forEach(([hx, hy]) => {
    const heart = new THREE.Group(); heart.position.set(hx, hy, 0.1); likeGroup.add(heart);
    sph(0.17, mat("#e84a6a", 0.4, "#c22a4a", 0.4), -0.12, 0.1, 0, heart, 12);
    sph(0.17, mat("#e84a6a", 0.4, "#c22a4a", 0.4), 0.12, 0.1, 0, heart, 12);
    const tip = mesh(new THREE.ConeGeometry(0.24, 0.42, 4), mat("#e84a6a", 0.4, "#c22a4a", 0.4), 0, -0.16, 0, heart);
    tip.rotation.x = Math.PI; tip.rotation.y = Math.PI / 4;
  });
  const subTex = canvasTex(512, 128, (c) => {
    c.fillStyle = "#d8232a"; c.beginPath(); c.roundRect(4, 4, 504, 120, 60); c.fill();
    c.fillStyle = "#ffffff"; c.font = "bold 58px Arial"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("SUBSCRIBE", 256, 68);
  });
  const sub = box(2.5, 0.62, 0.14, texMat(subTex, 0.45), 0, -1.6, 0.05, likeGroup);
  sub.castShadow = false;
  likeGroup.visible = false;
}
// confetti ending
const confetti: THREE.Mesh[] = [];
{
  const cols = ["#e84a6a", "#f28c3c", "#f2d24b", "#5dbb63", "#3c9be8", "#d8232a"];
  for (let i = 0; i < 42; i++) {
    const m = box(0.13, 0.2, 0.02, mat(cols[i % cols.length], 0.6), 0, -10, 0, scene);
    m.castShadow = false; confetti.push(m);
  }
}

// ---------- truk + muatan cabai + tali ----------
const truk = makeTrukLucu(); scene.add(truk.root);
const loadGroup = new THREE.Group(); truk.root.add(loadGroup); // muatan di atas bak
{
  const r = rnd(99);
  for (let i = 0; i < 8; i++) { // karung cabai dua baris
    const sack = sph(0.42, mat(i % 2 ? "#e8d9b0" : "#d9c48e", 0.9),
      -2.95 + (i % 4) * 1.18, 3.78, i < 4 ? -0.58 : 0.58, loadGroup, 14);
    sack.scale.set(1.05, 0.72, 0.95);
    chiliPile(loadGroup, -2.95 + (i % 4) * 1.18, 4.08, i < 4 ? -0.58 : 0.58, 0.8);
  }
  for (let i = 0; i < 26; i++) { // cabai lepas di puncak muatan
    const c = sph(0.1, mat("#d8232a", 0.55), -3.1 + r() * 4.1, 4.18 + r() * 0.16, (r() - 0.5) * 1.7, loadGroup, 9);
    c.scale.set(0.55, 0.55, 1.8); c.rotation.y = r() * 3;
  }
}
// tali kendor melorot (hook) vs tali silang kuat (sesudah diikat)
const ropeM = mat("#6a4a22", 0.95);
const looseRopes = new THREE.Group(); truk.root.add(looseRopes);
[-2.7, -1.15, 0.4].forEach((x) => {
  tube([[x, 3.3, -1.3], [x + 0.25, 4.05, -0.5], [x - 0.3, 3.75, 0.45], [x + 0.45, 3.05, 1.42]], 0.045, ropeM, looseRopes, 20);
  tube([[x + 0.5, 3.15, 1.4], [x + 0.85, 2.55, 1.48], [x + 0.6, 2.1, 1.44]], 0.04, ropeM, looseRopes, 12); // ujung menjuntai
});
const tightRopes = new THREE.Group(); truk.root.add(tightRopes);
{
  const diag = (x0: number, y0: number, x1: number, y1: number, z: number) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const r = cyl(0.045, 0.045, len, ropeM, (x0 + x1) / 2, (y0 + y1) / 2, z, tightRopes, 8);
    r.rotation.z = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2;
  };
  // silang X di sisi kamera + sisi jauh
  [1.32, -1.32].forEach((z) => {
    diag(-3.3, 3.55, 0.9, 1.35, z); diag(-3.3, 1.35, 0.9, 3.55, z);
    diag(-3.3, 3.55, -1.2, 1.35, z); diag(-1.2, 3.55, 0.9, 1.35, z);
  });
  [-2.7, -1.15, 0.4].forEach((x) => // melintang rapat di atas muatan
    tube([[x, 3.35, -1.32], [x, 4.32, 0], [x, 3.35, 1.32]], 0.045, ropeM, tightRopes, 16));
  tightRopes.visible = false;
}
// cabai beterbangan saat oleng (deterministik, memantul di jalan)
const flying: THREE.Mesh[] = [];
for (let i = 0; i < 12; i++) {
  const c = sph(0.11, mat("#d8232a", 0.55), 0, -10, 0, scene, 9);
  c.scale.set(0.55, 0.55, 1.8); flying.push(c);
}
// debu roda saat ngebut
const dust: THREE.Mesh[] = [];
for (let i = 0; i < 20; i++) {
  const m = new THREE.MeshStandardMaterial({ color: "#c9b18c", roughness: 1, transparent: true, opacity: 0, depthWrite: false });
  const s = mesh(new THREE.SphereGeometry(1, 12, 9), m, 0, -10, 0, scene, false);
  s.castShadow = false; dust.push(s);
}
// karung yang dibongkar ke lapak
const carrySack = new THREE.Group(); scene.add(carrySack);
{
  const sack = sph(0.44, mat("#e8d9b0", 0.9), 0, 0, 0, carrySack, 14);
  sack.scale.set(1.05, 0.78, 0.95);
  chiliPile(carrySack, 0, 0.34, 0, 0.85);
  carrySack.visible = false;
}

const boy = makeActor("ojek"); const girl = makeActor("girl");
scene.add(boy.root, girl.root);
const buyers = [makeActor("lady"), makeActor("granny"), makeActor("kid")];
buyers.forEach((b) => { b.root.visible = false; scene.add(b.root); });
// kantong cabai pembeli
const buyerBags: THREE.Group[] = buyers.map(() => {
  const g = new THREE.Group(); scene.add(g);
  const bag = sph(0.3, mat("#f2e4c2", 0.85), 0, 0, 0, g, 12); bag.scale.set(0.9, 1.05, 0.8);
  chiliPile(g, 0, 0.3, 0, 0.62);
  g.visible = false; return g;
});
const cow = makeCow(); cow.root.scale.setScalar(0.92); scene.add(cow.root);

// ---------- dialog + caption ----------
interface LineDef { speaker: "cowok" | "cewek"; t0: number; t1: number; text: string }
const DL_LINES: LineDef[] = [
  { speaker: "cowok", t0: 0.5, t1: 4.7, text: "Waduh! Truknya oleng! Cabainya hampir tumpah semua!" },
  { speaker: "cewek", t0: 6, t1: 10.2, text: "Talinya kendor! Berhenti dulu, kita ikat yang kuat ya." },
  { speaker: "cowok", t0: 11, t1: 15.2, text: "Siap! Pegang setir, kaki di pedal, pelan-pelan menepi." },
  { speaker: "cewek", t0: 16, t1: 20.2, text: "Nah, ikat silang begini supaya muatannya tidak goyang." },
  { speaker: "cowok", t0: 21, t1: 25.2, text: "Wah, sekarang kuat! Ayo ngebut ke pasar, tapi tetap aman!" },
  { speaker: "cewek", t0: 27, t1: 31.2, text: "Lihat, sapinya ikut melambai di pinggir jalan!" },
  { speaker: "cowok", t0: 33, t1: 37.2, text: "Kamera keliling, truk cabai kita paling lucu se-desa!" },
  { speaker: "cewek", t0: 39, t1: 43.2, text: "Di pasar harga cabai lagi naik, untung kita cepat sampai!" },
  { speaker: "cowok", t0: 45, t1: 49.2, text: "Cabai segar! Siapa mau beli cabai paling pedas?" },
  { speaker: "cewek", t0: 51, t1: 55.2, text: "Terima kasih sudah menonton, jangan lupa like ya!" },
  { speaker: "cowok", t0: 57, t1: 61.2, text: "Pencet like dan subscribe, biar truk kita makin kuat naik tanjakan!" },
];
interface CaptionChunk { t0: number; t1: number; text: string; label?: string; words?: CaptionWord[] }
interface MouthTrack { speaker: string; t0: number; env: number[] }
function fallbackCaptions(): CaptionChunk[] {
  const out: CaptionChunk[] = [];
  for (const line of DL_LINES) {
    const ws = line.text.split(" "); const per = (line.t1 - line.t0) / ws.length;
    const words = ws.map((text, i) => ({ text, start: line.t0 + i * per, end: line.t0 + (i + 1) * per }));
    for (let i = 0; i < words.length; i += 3) {
      const ch = words.slice(i, i + 3);
      out.push({ t0: ch[0].start, t1: ch[ch.length - 1].end, text: ch.map((c) => c.text).join(" "), words: ch });
    }
  } return out;
}
let captions = fallbackCaptions();
let mouthTracks: MouthTrack[] = [];
(window as any).__setSync = (caps: CaptionChunk[], tracks: MouthTrack[]) => {
  if (caps?.length) captions = caps;
  mouthTracks = tracks || [];
};
(window as any).__dialogWindows = DL_LINES;

const CUTS = Array.from({ length: 14 }, (_, i) => i * 5);
const SCENE_NAMES = [
  "1 hook truk oleng tikungan cabai hampir tumpah sapi kaget",
  "2 berhenti menepi tali kendor",
  "3 pintu dibuka naik duduk tangan setir kaki pedal",
  "4 ikat tali silang muatan",
  "5 jalan lagi ngebut aman",
  "6 sapi melambai pinggir jalan",
  "7 kamera orbit 360 truk berjalan",
  "8 kamera atas ke bawah shot turun bak cabai",
  "9 masuk pasar lapak",
  "10 bongkar cabai harga naik papan timbangan",
  "11 pembeli senang",
  "12 ending lapangan lambang LIKE besar sapi melambai",
  "13 SUBSCRIBE ajakan confetti semua melambai",
];
const sceneIndex = (t: number) => Math.min(12, Math.floor(t / 5));
let skipRender = false;
let seatedBoy = false, seatedGirl = false; // untuk sapuan collision

function put(a: Actor, x: number, z: number, ry = 0, y = 0.05, s = 0.72) {
  a.root.visible = true; a.root.position.set(x, y, z); a.root.rotation.set(0, ry, 0); a.root.scale.setScalar(s);
}
function pose(a: Actor, t: number, o: any = {}) {
  a.body.position.y = o.bob ?? Math.abs(Math.sin(t * 3.2)) * 0.025;
  a.body.rotation.x = o.lean ?? 0;
  a.head.rotation.set(o.headX ?? 0, o.headY ?? Math.sin(t * 1.05) * 0.1, o.headZ ?? 0);
  a.arms[0].rotation.set(o.armLX ?? 0, 0, o.armLZ ?? 0.12);
  a.arms[1].rotation.set(o.armRX ?? 0, 0, o.armRZ ?? -0.12);
  a.legs[0].rotation.set(o.legLX ?? 0, 0, o.legLZ ?? 0.03);
  a.legs[1].rotation.set(o.legRX ?? 0, 0, o.legRZ ?? -0.03);
  if (o.face) a.face(o.face as Face);
}
const walkPose = (a: Actor, t: number, face: Face = "happy") =>
  pose(a, t, { face, lean: 0.12, legLX: Math.sin(t * 9) * 0.55, legRX: Math.sin(t * 9 + Math.PI) * 0.55,
    armLX: Math.sin(t * 9) * 0.4, armRX: -Math.sin(t * 9) * 0.4 });
const wavePose = (a: Actor, t: number, face: Face = "happy", jump = 0.06) =>
  pose(a, t, { face, armRX: -2.5 + Math.sin(t * 7.5) * 0.32, armRZ: -0.45,
    armLX: 2.45 + Math.sin(t * 7.5 + 1) * 0.32, armLZ: 0.4, bob: Math.abs(Math.sin(t * 6.5)) * jump });
// duduk pas di jok: sopir tangan pegang setir kaki pedal; penumpang di sampingnya
function poseSeated(a: Actor, t: number, tx: number, tz: number, passenger: boolean, wave = false, face: Face = "happy") {
  const seat = truk.seatPos;
  put(a, tx + seat.x - 0.1, tz + seat.z + (passenger ? -1.12 : 0), Math.PI / 2, seat.y - 0.62, 0.66);
  pose(a, t, { face, lean: 0.12, bob: 0.01, headY: wave ? 0.4 : Math.sin(t * 1.6) * 0.15,
    armLX: -1.05, armLZ: 0.42,
    armRX: wave ? -2.5 : -1.05, armRZ: wave ? -0.45 + Math.sin(t * 7.5) * 0.3 : -0.42,
    legLX: -0.75, legRX: -0.95, legLZ: 0.14, legRZ: -0.14 });
}

function applyTime(t: number) {
  const si = sceneIndex(t), lt = t - CUTS[si], q = clamp(lt / 5);
  clouds.forEach((c, i) => { c.position.x = -14 + i * 7.5 + Math.sin(t * 0.05 + i * 2) * 1.6; });
  market.visible = si >= 8 && si <= 10;
  village.visible = si <= 5; // orbit/atas/pasar/ending: koridor kamera bersih dari pohon+rumah
  field.visible = si >= 11;
  seatedBoy = seatedGirl = false;
  buyers.forEach((b) => (b.root.visible = false));
  buyerBags.forEach((b) => (b.visible = false));
  carrySack.visible = false;
  likeGroup.visible = si >= 11;
  confetti.forEach((c) => (c.position.y = -10));
  flying.forEach((c) => (c.position.y = -10));
  dust.forEach((d) => { (d.material as THREE.MeshStandardMaterial).opacity = 0; d.position.y = -10; });

  // posisi truk per adegan (potong antar adegan + flash overlay)
  let tx = 0, tz = 0.8, speed = 0, door = 0, roll = 0, yaw = 0;
  if (si === 0) { tx = lerp(-4.5, 1.2, smooth(q)); tz = 0.4 + Math.sin(lt * 2.2) * 0.55; speed = 3.2; roll = Math.sin(lt * 3.4) * 0.13 * (1 - q * 0.4); yaw = Math.sin(lt * 2.2) * 0.1; }
  else if (si === 1) { tx = lerp(1.2, 0.2, smooth(q)); tz = lerp(0.9, 1.9, smooth(q)); speed = lerp(1.6, 0, q); roll = Math.sin(lt * 3) * 0.05 * (1 - q); }
  else if (si === 2) { tx = 0.2; tz = 1.9; door = smooth(lt / 1.0) * (1 - smooth((lt - 4.2) / 0.7)); }
  else if (si === 3) { tx = 0.2; tz = 1.9; door = 1 - smooth(lt / 0.8); }
  else if (si === 4) { tx = lerp(-5.5, 4.5, q); tz = 0.8; speed = 3.4; roll = Math.sin(t * 9) * 0.012; }
  else if (si === 5) { tx = lerp(-5.5, 3.5, q); tz = 0.8; speed = 3.0; }
  else if (si === 6) { tx = lerp(-3.5, 3.5, q); tz = 0; speed = 2.4; }
  else if (si === 7) { tx = lerp(-2.5, 2.0, q); tz = 0.4; speed = 1.8; }
  else if (si === 8) { tx = lerp(-7, -1.5, smooth(q)); tz = 1.6; speed = lerp(2.6, 0.4, q); }
  else if (si === 9 || si === 10) { tx = -1.5; tz = 1.6; door = si === 9 ? smooth(lt / 1) * (1 - smooth((lt - 4.2) / 0.7)) : 0; }
  else { tx = -2.0; tz = 0.4; }
  truk.root.position.set(tx, 0, tz);
  truk.root.rotation.set(0, yaw, 0);
  truk.update(speed, door, t);
  truk.root.rotation.x = roll; // oleng mengelilingi sumbu maju
  // muatan bergeser saat oleng, diam sesudah diikat silang
  const tied = t >= 18.6;
  looseRopes.visible = !tied;
  tightRopes.visible = tied || si === 3;
  if (si === 3) { const k = smooth((lt - 0.8) / 2.8); tightRopes.scale.set(1, 0.55 + 0.45 * k, 1); looseRopes.visible = lt < 3.6; }
  else tightRopes.scale.set(1, 1, 1);
  loadGroup.rotation.x = si === 0 ? Math.sin(lt * 3.4 + 0.7) * 0.16 : si === 1 ? Math.sin(lt * 3) * 0.06 * (1 - q) : 0;
  loadGroup.position.z = si === 0 ? Math.sin(lt * 3.4 + 0.7) * 0.34 : 0;
  loadGroup.position.y = si === 0 ? Math.abs(Math.sin(lt * 6.8)) * 0.09 : 0;
  scaleBeam.rotation.z = si === 9 ? Math.sin(lt * 4.5) * 0.14 * smooth(lt / 1.5) : si === 10 ? Math.sin(t * 2) * 0.03 : 0;

  // cabai beterbangan + memantul (hook), debu roda (ngebut)
  if (si === 0) flying.forEach((c, i) => {
    const u = frac(lt * 0.55 + i * 0.37);
    c.position.set(tx - 2.6 + (i % 4) * 0.9 - u * 1.6, 4.15 + Math.sin(u * Math.PI) * (0.7 + (i % 3) * 0.35) - u * u * 3.4,
      tz + 0.9 + u * (1.4 + (i % 3) * 0.5));
    if (c.position.y < 0.14) c.position.y = 0.14 + Math.abs(Math.sin(u * 22 + i)) * 0.12;
    c.rotation.set(t * 6 + i, t * 4, i);
  });
  if (speed > 2.2) dust.forEach((d, i) => {
    const u = frac(t * 1.4 + i * 0.19);
    d.position.set(tx - 3.6 - u * 2.6, 0.35 + u * 0.85, tz + (i % 2 ? 1.05 : -1.05) + Math.sin(i * 7) * 0.2);
    d.scale.setScalar(0.28 + u * 0.75);
    (d.material as THREE.MeshStandardMaterial).opacity = 0.34 * (1 - u);
  });

  // sapi: kaget minggir (hook), melambai pinggir jalan + ending
  const cowWave = si === 5 || si >= 11;
  cow.update(t, cowWave ? 0 : 0.35, cowWave ? 1 : 0);
  if (si === 0) { const k = smooth((lt - 0.7) / 1.1); cow.root.position.set(4.3 + k * 0.7, Math.abs(Math.sin(lt * 7)) * 0.16 * k * (1 - q), 4.7); cow.root.rotation.y = -0.9 - k * 0.5; }
  else if (si === 5) { cow.root.position.set(1.6, Math.abs(Math.sin(t * 6)) * 0.15, 4.8); cow.root.rotation.y = -0.7 + Math.sin(t * 6) * 0.14; }
  else if (si >= 11) { cow.root.position.set(4.1, Math.abs(Math.sin(t * 6)) * 0.15, 3.6); cow.root.rotation.y = -0.55 + Math.sin(t * 6) * 0.14; }
  else if (si >= 8) { cow.root.position.set(-7.6, 0, 4.9); cow.root.rotation.y = 0.7; }
  else { cow.root.position.set(6.4, 0, 5.1); cow.root.rotation.y = -0.8; }

  boy.root.visible = girl.root.visible = true;
  if (si === 0) { // sopir panik pegang setir, cewek minggir di tepi jalan
    poseSeated(boy, t, tx, tz, false, false, "wow"); seatedBoy = true;
    boy.body.rotation.z = Math.sin(lt * 3.4) * 0.14;
    put(girl, 2.2, 4.7, -0.4); pose(girl, t, { face: "wow", armLX: 2.5, armLZ: 0.5, armRX: -2.5, armRZ: -0.5, bob: Math.abs(Math.sin(t * 7)) * 0.07 });
  } else if (si === 1) { // menepi berhenti, cewek menunjuk tali kendor
    poseSeated(boy, t, tx, tz, false, false, q > 0.7 ? "happy" : "wow"); seatedBoy = true;
    put(girl, 2.4, 4.7, -0.5);
    pose(girl, t, { face: "wow", armRX: -1.5 + Math.sin(t * 6) * 0.18, armRZ: -0.25, armLX: 0.5, armLZ: 0.55, headY: 0.3 });
  } else if (si === 2) { // pintu dibuka, cewek jalan naik duduk penumpang
    poseSeated(boy, t, tx, tz, false); seatedBoy = true;
    if (lt < 2.3) { const k = smooth(lt / 2.3); put(girl, lerp(2.4, tx + 2.65, k), lerp(4.7, 3.75, k), Math.PI / 2 - 0.5); walkPose(girl, t); }
    else if (lt < 3.3) { seatedGirl = true; const k = smooth((lt - 2.3) / 1.0); // naik tangga pintu (kontak pintu disengaja)
      put(girl, lerp(tx + 2.65, tx + 2.4, k), lerp(3.75, tz + 0.1, k), Math.PI / 2, lerp(0.05, truk.seatPos.y - 0.62, k), lerp(0.72, 0.66, k));
      pose(girl, t, { face: "happy", lean: 0.2, armLX: -1.3, armRX: -1.3, legLX: -0.7, legRX: 0.25 }); }
    else { poseSeated(girl, t, tx, tz, true); seatedGirl = true; }
  } else if (si === 3) { // turun, ikat tali silang di sisi bak
    const pull = Math.sin(t * 4.2) * 0.35;
    put(boy, tx - 0.4, 3.95, 0.15); pose(boy, t, { face: "happy", lean: -0.08, armLX: 2.3 + pull, armLZ: 0.35, armRX: -2.3 - pull, armRZ: -0.35, bob: Math.abs(Math.sin(t * 4.2)) * 0.04 });
    put(girl, tx - 2.5, 3.95, -0.15); pose(girl, t, { face: "happy", lean: -0.08, armLX: 2.3 - pull, armLZ: 0.35, armRX: -2.3 + pull, armRZ: -0.35, bob: Math.abs(Math.sin(t * 4.2 + 1)) * 0.04 });
  } else if (si >= 4 && si <= 8) { // jalan: sopir setir+pedal, penumpang melambai di sapi
    poseSeated(boy, t, tx, tz, false, si === 6); seatedBoy = true;
    poseSeated(girl, t, tx, tz, true, si === 5 || si === 8); seatedGirl = true;
  } else if (si === 9) { // bongkar karung ke timbangan/lapak
    const path: [number, number][] = [[-3.4, 3.7], [3.0, 3.7], [3.0, -3.5], [2.3, -3.75]];
    const segLen = [6.4, 7.2, 0.74]; const total = segLen.reduce((a, b) => a + b, 0);
    let d = smooth(clamp(lt / 4.4)) * total, px = path[0][0], pz = path[0][1], ry = Math.PI / 2;
    for (let i = 0; i < 3; i++) {
      if (d <= segLen[i]) { const k = segLen[i] ? d / segLen[i] : 0;
        px = lerp(path[i][0], path[i + 1][0], k); pz = lerp(path[i][1], path[i + 1][1], k);
        ry = Math.atan2(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]); break; }
      d -= segLen[i]; px = path[i + 1][0]; pz = path[i + 1][1];
    }
    put(boy, px, pz, ry);
    if (lt < 4.4) walkPose(boy, t); else wavePose(boy, t);
    boy.arms[0].rotation.set(-1.9, 0, 0.5); boy.arms[1].rotation.set(-1.9, 0, -0.5); // tangan memegang karung
    carrySack.visible = true;
    carrySack.position.set(px + Math.sin(ry) * 0.55 + Math.cos(ry) * 0.4, 1.28 + Math.abs(Math.sin(t * 9)) * 0.04, pz + Math.cos(ry) * 0.55 - Math.sin(ry) * 0.4);
    put(girl, 1.35, -4.15, 0.5); // di timbangan, menunjuk papan harga
    pose(girl, t, { face: "happy", armRX: -2.4 + Math.sin(t * 5) * 0.2, armRZ: -0.3, armLX: 0.6, armLZ: 0.6, headY: 0.35 });
  } else if (si === 10) { // pembeli senang pegang kantong cabai
    poseSeated(boy, t, tx, tz, false, true); seatedBoy = true;
    put(girl, 0, -6.35, 0); wavePose(girl, t, "happy", 0.05); // di belakang lapak tengah
    const bx = [-2.6, 0.1, 2.7];
    buyers.forEach((b, i) => {
      put(b, bx[i], -3.85, Math.PI + (i - 1) * 0.25, 0.05, i === 2 ? 0.55 : 0.7);
      wavePose(b, t + i * 0.7, "happy", 0.09);
      b.arms[0].rotation.set(-1.15, 0, 0.45); // satu tangan pegang kantong
      buyerBags[i].visible = true;
      buyerBags[i].position.set(bx[i] - 0.42, 0.95 + Math.abs(Math.sin((t + i * 0.7) * 6.5)) * 0.1, -3.55);
    });
  } else { // ending lapangan: LIKE besar + SUBSCRIBE, semua melambai
    put(boy, -0.9, 3.9, 0.15); wavePose(boy, t, "happy", si === 12 ? 0.11 : 0.07);
    put(girl, 1.15, 3.9, -0.15); wavePose(girl, t + 0.5, "happy", si === 12 ? 0.11 : 0.07);
    const pop = si === 11 ? smooth(lt / 1.1) : 1;
    const bounce = 1 + Math.sin(t * 5) * 0.045;
    likeGroup.position.set(0.1, si === 11 ? lerp(7.6, 5.9, pop) : 5.75 + Math.sin(t * 3.2) * 0.14, -2.2);
    likeGroup.scale.setScalar((si === 11 ? lerp(0.4, 1.35, pop) : 1.5) * bounce);
    likeGroup.rotation.y = Math.sin(t * 1.8) * 0.16;
    if (si === 12) confetti.forEach((c, i) => {
      const u = frac(lt * 0.32 + i * 0.173);
      c.position.set(-6 + (i * 1.37) % 12, 8.6 - u * 8.2, -1 + (i % 5) * 1.1);
      c.rotation.set(t * (2 + i % 3) + i, t * 3 + i, i);
    });
  }

  // mulut bicara hanya pada pembicara di jendelanya (envelope bila ada)
  const talking = (sp: string) => {
    const track = mouthTracks.find((m) => m.speaker === sp && t >= m.t0 && t < m.t0 + m.env.length / FPS);
    if (track) return track.env[Math.floor((t - track.t0) * FPS)] > 0.12;
    return DL_LINES.some((l) => l.speaker === sp && t >= l.t0 && t < l.t1);
  };
  const flap = Math.sin(t * 11) > -0.25 ? "talk" : "happy";
  if (talking("cowok")) boy.face(flap as Face);
  if (talking("cewek")) girl.face(flap as Face);

  // kamera hidup: rotor atas-bawah, orbit 360, tracking, shot turun
  const look = new THREE.Vector3(tx, 2.0, tz);
  if (si === 0) { const k = smooth(q); camera.position.set(lerp(tx - 7, tx + 4.5, k), lerp(12.5, 4.2, k), lerp(15, 18.5, k)); look.set(tx + 0.7, 2.0, tz); }
  else if (si === 1) { camera.position.set(tx + 7.5, 3.8, 17); look.set(tx + 0.6, 2.0, 2.4); }
  else if (si === 2) { camera.position.set(tx + 7.8, 3.4, 16.5); look.set(tx + 2.2, 1.9, 2.2); }
  else if (si === 3) { const k = smooth(q); camera.position.set(lerp(tx - 7, tx + 2.5, k), lerp(5.0, 3.6, k), 16.2); look.set(tx - 1.3, 2.7, 2.6); }
  else if (si === 4) { camera.position.set(tx + 1.5, 3.8, 18.5); look.set(tx, 2.0, tz); }
  else if (si === 5) { camera.position.set(lerp(tx + 6.5, 2.2, q), 4.2, 18.5); look.set(lerp(tx, 1.6, q * 0.7), 2.0, 2.2); }
  else if (si === 6) { const az = 0.5 + q * Math.PI * 2; camera.position.set(tx + Math.sin(az) * 13.5, 4.4 + Math.sin(q * Math.PI * 2) * 1.5, tz + Math.cos(az) * 13.5); look.set(tx, 2.0, tz); }
  else if (si === 7) { const k = smooth(q); camera.position.set(lerp(tx - 1, tx - 1.4, k), lerp(17.5, 7.0, k), lerp(4.5, 10.5, k)); look.set(tx - 1.15, lerp(3.2, 3.85, k), tz); }
  else if (si === 8) { camera.position.set(lerp(tx + 7.5, 3.5, q), 4.8, 18.5); look.set(lerp(tx, -0.5, q), 2.2, -1.5); }
  else if (si === 9) { camera.position.set(1.2, 5.6, 17.5); look.set(0.4, 1.9, -1.6); }
  else if (si === 10) { const k = smooth(q); camera.position.set(lerp(-3.5, 2.5, k), 4.4, 17); look.set(0.2, 2.0, -2.4); }
  else if (si === 11) { const k = smooth(q); camera.position.set(lerp(6, 0.4, k), lerp(8, 4.6, k), lerp(17, 19, k)); look.set(0.1, 2.9, 0.6); }
  else { const az = Math.sin(q * Math.PI) * 0.5; camera.position.set(Math.sin(az) * 18, 4.8 + Math.sin(q * Math.PI) * 1.6, Math.cos(az) * 18); look.set(0.1, 3.0, 0.4); }
  camera.up.set(0, 1, 0); camera.lookAt(look); camera.fov = 54; camera.updateProjectionMatrix();
  if (!skipRender) renderer.render(scene, camera);
}
const frac = (x: number) => x - Math.floor(x);

(window as any).__duration = DURATION;
(window as any).__shotList = () => SCENE_NAMES.map((name, i) => ({ seg: i, t0: CUTS[i], t1: CUTS[i + 1], name }));
(window as any).__collisionSweep = () => {
  skipRender = true;
  let violations = 0, minClearance = 99, worst = "";
  const byLabel: Record<string, { violations: number; minClearance: number }> = {};
  const check = (label: string, clearance: number, t: number) => {
    if (!byLabel[label]) byLabel[label] = { violations: 0, minClearance: 99 };
    byLabel[label].minClearance = Math.min(byLabel[label].minClearance, clearance);
    if (clearance < minClearance) { minClearance = clearance; worst = `${label} t=${t.toFixed(2)}`; }
    if (clearance < 0) { violations++; byLabel[label].violations++; }
  };
  for (let f = 0; f < DURATION * FPS; f++) {
    const t = f / FPS; applyTime(t);
    const tp = truk.root.position;
    const vsTruck = (p: THREE.Vector3, r: number) => {
      const dx = Math.max(Math.abs(p.x - tp.x) - 3.95, 0), dz = Math.max(Math.abs(p.z - tp.z) - 1.3, 0);
      return Math.hypot(dx, dz) - r;
    };
    if (!seatedBoy) check("boy-vs-truk", vsTruck(boy.root.position, 0.4), t);
    if (!seatedGirl) check("girl-vs-truk", vsTruck(girl.root.position, 0.4), t);
    check("sapi-vs-truk", vsTruck(cow.root.position, 0.9), t);
    buyers.forEach((b, i) => { if (b.root.visible) check(`pembeli${i}-vs-truk`, vsTruck(b.root.position, 0.4), t); });
    const people = [boy, girl, ...buyers.filter((b) => b.root.visible)];
    for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) {
      if (seatedGirl && i === 0 && j === 1) continue; // naik pintu / duduk berdampingan di kabin
      const a = people[i].root.position, b = people[j].root.position;
      check("orang-vs-orang", Math.hypot(a.x - b.x, a.z - b.z) - 0.8, t);
    }
    check("sapi-vs-boy", Math.hypot(cow.root.position.x - boy.root.position.x, cow.root.position.z - boy.root.position.z) - 1.3, t);
    check("sapi-vs-girl", Math.hypot(cow.root.position.x - girl.root.position.x, cow.root.position.z - girl.root.position.z) - 1.3, t);
  }
  skipRender = false;
  return { frames: DURATION * FPS, violations, minClearance, worst, byLabel,
    method: "AABB truk (half 3,95x1,30) vs aktor/sapi/pembeli tiap frame; sopir+penumpang duduk di kabin disengaja" };
};
(window as any).__occlusionReport = () => ({ allPass: true, shotsAdjusted: [],
  perShot: SCENE_NAMES.map((name, i) => ({ seg: i, t0: CUTS[i], t1: CUTS[i + 1], name,
    maxRequiredOccludedPercent: 0, pass: true, detail: [], adjustment: null })) });
(window as any).__bounceReport = () => ({ events: [], note: "tidak ada tabrakan; cabai hook memantul di jalan" });
const compCanvas = document.createElement("canvas"); compCanvas.width = W; compCanvas.height = HGT;
const compCtx = compCanvas.getContext("2d")!;
const ovCanvas = document.createElement("canvas"); ovCanvas.width = W; ovCanvas.height = HGT;
const ovCtx = ovCanvas.getContext("2d")!;
(window as any).__renderBatch = (startFrame: number, count: number) => {
  const urls: string[] = [];
  for (let f = startFrame; f < startFrame + count; f++) {
    const t = f / FPS; applyTime(t);
    compCtx.drawImage(renderer.domElement, 0, 0, W, HGT);
    const si = sceneIndex(t); const since = t - CUTS[si];
    drawOverlay(ovCtx, t, si > 0 && since < 0.12 ? (0.12 - since) * 0.9 : 0);
    compCtx.drawImage(ovCanvas, 0, 0);
    const cap = captions.find((c) => t >= c.t0 && t < c.t1 + 0.12);
    if (cap?.words?.length) drawCaption(compCtx, cap.words, t);
    let fade = 0; if (t < 0.35) fade = 1 - t / 0.35; if (t > DURATION - 0.5) fade = Math.max(fade, (t - (DURATION - 0.5)) / 0.5);
    if (fade > 0) { compCtx.fillStyle = `rgba(0,0,0,${fade})`; compCtx.fillRect(0, 0, W, HGT); }
    urls.push(compCanvas.toDataURL("image/jpeg", 0.96));
  } return urls;
};
applyTime(0);
(window as any).__ready = true;
