// Katalog bis + truk lucu ala Indonesia (gaya sendiri, terinspirasi
// truk/bis warna-warni, BUKAN aset game BUSSID): livery gambar kartun
// lucu (sapi senyum, cabai, matahari, pelangi), tulisan lucu orisinal,
// lampu variasi warna-warni. Bisa dinaiki: pintu berporos bisa dibuka,
// jok sopir, setir berporos, pedal. Maju = +x, tanah y=0.
import * as THREE from "three";
import { box, canvasTex, cyl, mat, mesh, sph, texMat, tube } from "./util";

export interface VehicleRig {
  root: THREE.Group;
  wheels: THREE.Group[];
  door: THREE.Group;
  steering: THREE.Group;
  seatPos: THREE.Vector3;   // posisi duduk sopir (lokal)
  pedalPos: THREE.Vector3;  // pedal gas (lokal)
  update: (speed: number, doorOpen: number, t: number) => void;
}

function liveryTex(judul: string, sub: string, bg: string) {
  return canvasTex(1024, 512, (c) => {
    c.fillStyle = bg; c.fillRect(0, 0, 1024, 512);
    // pelangi miring
    const cols = ["#e84a6a", "#f28c3c", "#f2d24b", "#5dbb63", "#3c9be8", "#8a5fd6"];
    cols.forEach((col, i) => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, 512 - i * 34); c.lineTo(1024, 300 - i * 34);
      c.lineTo(1024, 334 - i * 34); c.lineTo(0, 546 - i * 34);
      c.fill();
    });
    // matahari senyum
    c.fillStyle = "#ffd23c";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      c.save(); c.translate(150, 140); c.rotate(a);
      c.fillRect(78, -13, 46, 26); c.restore();
    }
    c.beginPath(); c.arc(150, 140, 82, 0, 7); c.fill();
    c.fillStyle = "#333";
    c.beginPath(); c.arc(122, 125, 10, 0, 7); c.arc(178, 125, 10, 0, 7); c.fill();
    c.strokeStyle = "#333"; c.lineWidth = 9; c.lineCap = "round";
    c.beginPath(); c.arc(150, 150, 38, 0.25, Math.PI - 0.25); c.stroke();
    c.fillStyle = "#ff9db0";
    c.beginPath(); c.arc(98, 162, 17, 0, 7); c.arc(202, 162, 17, 0, 7); c.fill();
    // sapi kartun lucu
    c.fillStyle = "#ffffff";
    c.beginPath(); c.ellipse(760, 205, 150, 105, 0, 0, 7); c.fill();
    c.fillStyle = "#8a5a34";
    c.beginPath(); c.ellipse(700, 160, 52, 38, 0.5, 0, 7); c.fill();
    c.beginPath(); c.ellipse(835, 245, 44, 32, -0.4, 0, 7); c.fill();
    c.fillStyle = "#ffffff";
    c.beginPath(); c.ellipse(760, 150, 92, 78, 0, 0, 7); c.fill();
    c.fillStyle = "#f2b8c6";
    c.beginPath(); c.ellipse(760, 205, 62, 40, 0, 0, 7); c.fill();
    c.fillStyle = "#c26a82";
    c.beginPath(); c.ellipse(738, 205, 10, 14, 0, 0, 7); c.ellipse(782, 205, 10, 14, 0, 0, 7); c.fill();
    c.fillStyle = "#222";
    c.beginPath(); c.arc(725, 135, 13, 0, 7); c.arc(795, 135, 13, 0, 7); c.fill();
    c.fillStyle = "#fff";
    c.beginPath(); c.arc(729, 130, 5, 0, 7); c.arc(799, 130, 5, 0, 7); c.fill();
    c.strokeStyle = "#e8d9b0"; c.lineWidth = 15;
    c.beginPath(); c.arc(672, 105, 30, 2.6, 4.4); c.stroke();
    c.beginPath(); c.arc(848, 105, 30, -1.3, 0.55); c.stroke();
    c.fillStyle = "#f2d24b";
    c.beginPath(); c.arc(760, 262, 20, 0, 7); c.fill();
    // cabai merah
    [[420, 330], [490, 365], [555, 330]].forEach(([x, y], i) => {
      c.save(); c.translate(x, y); c.rotate(-0.5 + i * 0.35);
      c.fillStyle = "#d8232a";
      c.beginPath(); c.ellipse(0, 0, 26, 72, 0.35, 0, 7); c.fill();
      c.fillStyle = "#2e8a3c"; c.fillRect(-8, -88, 17, 30);
      c.restore();
    });
    // tulisan lucu orisinal
    c.textAlign = "center";
    c.font = "900 92px Arial";
    c.lineWidth = 16; c.strokeStyle = "#5a2a12"; c.strokeText(judul, 512, 105);
    c.fillStyle = "#ffffff"; c.fillText(judul, 512, 105);
    c.font = "800 44px Arial";
    c.lineWidth = 10; c.strokeText(sub, 512, 462);
    c.fillStyle = "#fff6d0"; c.fillText(sub, 512, 462);
  });
}

function wheel(r: number) {
  const w = new THREE.Group();
  const tire = mesh(new THREE.TorusGeometry(r * 0.72, r * 0.3, 12, 28), mat("#1d1d22", 0.85), 0, 0, 0, w);
  tire.castShadow = true;
  cyl(r * 0.52, r * 0.52, r * 0.42, mat("#e8e2d2", 0.5), 0, 0, 0, w, 20).rotation.x = Math.PI / 2;
  cyl(r * 0.2, r * 0.2, r * 0.5, mat("#c23b2e", 0.45), 0, 0, 0, w, 14).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const b = sph(r * 0.07, mat("#33333c", 0.5), Math.cos(i * 1.047) * r * 0.36, Math.sin(i * 1.047) * r * 0.36, r * 0.24, w, 8);
    b.castShadow = false;
  }
  return w;
}

const LAMPU = ["#ff4a6a", "#ffb03c", "#f2d24b", "#5dbb63", "#3cc8e8", "#b06ae8"];
function lampuVariasi(parent: THREE.Group, x: number, y: number, z0: number, z1: number, n: number, t: number) {
  for (let i = 0; i < n; i++) {
    const col = LAMPU[i % LAMPU.length];
    const s = sph(0.075, mat(col, 0.3, col, 1.6), x, y, z0 + (z1 - z0) * (n === 1 ? 0 : i / (n - 1)), parent, 10);
    s.castShadow = false;
    s.userData.lampu = i;
  }
}
function blinkLampu(root: THREE.Group, t: number) {
  root.traverse((o) => {
    if (o.userData.lampu !== undefined) {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = 0.7 + (Math.sin(t * 7 + o.userData.lampu * 1.7) > 0 ? 1.5 : 0.25);
    }
  });
}

function cabInterior(root: THREE.Group, seat: THREE.Vector3, steer: THREE.Vector3) {
  // jok sopir + sandaran, dashboard, setir berporos, pedal
  box(0.62, 0.16, 0.62, mat("#3a4a6a", 0.8), seat.x, seat.y - 0.08, seat.z, root);
  const back = box(0.16, 0.85, 0.62, mat("#3a4a6a", 0.8), seat.x - 0.36, seat.y + 0.38, seat.z, root);
  back.rotation.z = 0.12;
  box(0.4, 0.34, 1.9, mat("#2c2c34", 0.7), steer.x + 0.42, steer.y - 0.12, 0, root); // dashboard
  const steering = new THREE.Group();
  steering.position.copy(steer);
  root.add(steering);
  const rim = mesh(new THREE.TorusGeometry(0.34, 0.045, 10, 28), mat("#1d1d22", 0.6), 0, 0, 0, steering);
  rim.rotation.y = Math.PI / 2;
  box(0.05, 0.06, 0.62, mat("#1d1d22", 0.6), 0, 0, 0, steering);
  tube([[steer.x, steer.y, steer.z], [steer.x + 0.42, steer.y - 0.22, steer.z]], 0.045, mat("#3a3a42", 0.5), root, 6);
  const pedal = new THREE.Vector3(steer.x + 0.48, 0.42, seat.z + 0.14);
  const pd = box(0.3, 0.05, 0.16, mat("#26262a", 0.7), pedal.x, pedal.y, pedal.z, root);
  pd.rotation.z = -0.6;
  const pd2 = box(0.3, 0.05, 0.16, mat("#26262a", 0.7), pedal.x, pedal.y, seat.z - 0.16, root);
  pd2.rotation.z = -0.6;
  return { steering, pedal };
}

export function makeBusLucu(): VehicleRig {
  const root = new THREE.Group();
  const bodyM = mat("#2e9be8", 0.42);
  const body = box(7.6, 2.5, 2.5, bodyM, 0, 2.05, 0, root);
  body.castShadow = true;
  const roof = box(7.7, 0.32, 2.56, mat("#f2f6f8", 0.5), 0, 3.42, 0, root);
  roof.castShadow = true;
  box(1.6, 0.28, 1.4, mat("#d8dee2", 0.6), -0.6, 3.72, 0, root); // AC atap
  // livery lucu dua sisi + belakang
  const liv = texMat(liveryTex("SAPI SENYUM", "JANGAN LUPA SENYUM YA!", "#2e9be8"), 0.45);
  [1.26, -1.26].forEach((z) => {
    const p = box(6.4, 1.55, 0.04, liv, -0.35, 1.72, z, root);
    p.castShadow = false;
    if (z < 0) p.rotation.y = Math.PI;
  });
  const back = box(0.04, 1.9, 2.3, texMat(liveryTex("HATI-HATI", "SAMPAI JUMPA DI DESA", "#e86a3c"), 0.45), -3.82, 2.0, 0, root);
  back.castShadow = false;
  // jendela samping + kaca depan
  const glass = new THREE.MeshStandardMaterial({ color: "#bfe2f2", roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.72 });
  [1.26, -1.26].forEach((z) => {
    for (let i = 0; i < 6; i++) box(0.92, 0.78, 0.04, glass, -2.9 + i * 1.12, 2.78, z, root).castShadow = false;
  });
  const shield = box(0.05, 1.25, 2.2, glass, 3.82, 2.62, 0, root);
  shield.rotation.z = -0.1; shield.castShadow = false;
  box(0.06, 0.5, 2.3, mat("#174a8a", 0.5), 3.82, 1.72, 0, root); // panel depan
  // pintu depan sisi kamera berporos di engsel depan
  const door = new THREE.Group();
  door.position.set(3.35, 0, 1.27);
  root.add(door);
  box(0.95, 2.25, 0.07, mat("#f2b84b", 0.45), -0.48, 1.95, 0, door);
  box(0.78, 0.85, 0.09, glass, -0.48, 2.62, 0, door).castShadow = false;
  sph(0.06, mat("#33333c", 0.5), -0.88, 1.95, 0.08, door, 10);
  box(1.0, 0.16, 0.5, mat("#8a8f96", 0.7), 2.9, 0.62, 1.35, root); // tangga pintu
  // lampu: depan, variasi atap + samping bawah
  [-0.82, 0.82].forEach((z) => {
    const h = cyl(0.21, 0.21, 0.1, mat("#fff6d0", 0.25, "#ffe9a0", 1.2), 3.86, 1.55, z, root, 18);
    h.rotation.z = Math.PI / 2;
    sph(0.1, mat("#f28c3c", 0.4, "#e07f1a", 0.9), 3.86, 1.55, z * 1.32, root, 10);
  });
  lampuVariasi(root, 3.7, 3.62, -1.05, 1.05, 7, 0);
  lampuVariasi(root, -3.86, 3.3, -1.0, 1.0, 6, 0);
  box(0.24, 0.42, 2.56, mat("#3a3a42", 0.6), 3.88, 0.78, 0, root); // bemper
  box(0.24, 0.42, 2.56, mat("#3a3a42", 0.6), -3.88, 0.78, 0, root);
  [-1, 1].forEach((s) => { // spion
    tube([[3.7, 2.9, s * 1.2], [3.95, 3.05, s * 1.5]], 0.035, mat("#26262a", 0.6), root, 6);
    box(0.07, 0.42, 0.24, mat("#26262a", 0.5), 3.98, 2.92, s * 1.52, root);
  });
  const wheels: THREE.Group[] = [];
  [[2.55, 1.18], [2.55, -1.18], [-2.45, 1.18], [-2.45, -1.18]].forEach(([x, z]) => {
    const w = wheel(0.56); w.position.set(x, 0.56, z); root.add(w); wheels.push(w);
    const f = mesh(new THREE.TorusGeometry(0.68, 0.09, 8, 20, Math.PI), bodyM, x, 0.6, z * 1.06, root);
    f.castShadow = false;
  });
  const seatPos = new THREE.Vector3(2.95, 1.62, 0.58);
  const { steering, pedal } = cabInterior(root, seatPos, new THREE.Vector3(3.42, 2.05, 0.58));
  // bangku penumpang terlihat dari jendela
  for (let i = 0; i < 4; i++) [-0.62, 0.62].forEach((z) => {
    box(0.6, 0.14, 0.95, mat("#e86a8a", 0.8), 1.4 - i * 1.25, 1.55, z, root);
    box(0.14, 0.8, 0.95, mat("#e86a8a", 0.8), 1.08 - i * 1.25, 1.95, z, root);
  });
  let dist = 0;
  return {
    root, wheels, door, steering, seatPos, pedalPos: pedal,
    update(speed, doorOpen, t) {
      dist += speed / 30;
      wheels.forEach((w) => (w.rotation.z = -dist / 0.56));
      door.rotation.y = -doorOpen * 1.85;
      steering.rotation.x = Math.sin(t * 0.9) * 0.35 * Math.min(1, Math.abs(speed));
      root.position.y = Math.abs(speed) > 0.05 ? Math.sin(t * 22) * 0.012 : 0;
      blinkLampu(root, t);
    },
  };
}

export function makeTrukLucu(): VehicleRig {
  const root = new THREE.Group();
  const cabM = mat("#e84a3c", 0.42);
  // kabin depan
  box(1.9, 1.85, 2.3, cabM, 2.55, 1.85, 0, root);
  box(2.0, 0.3, 2.36, mat("#f2f6f8", 0.5), 2.55, 2.92, 0, root);
  const glass = new THREE.MeshStandardMaterial({ color: "#bfe2f2", roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.72 });
  const shield = box(0.05, 0.95, 2.0, glass, 3.52, 2.32, 0, root);
  shield.rotation.z = -0.12; shield.castShadow = false;
  [1.16, -1.16].forEach((z) => box(1.15, 0.8, 0.04, glass, 2.75, 2.35, z, root).castShadow = false);
  box(0.5, 0.55, 2.2, mat("#f2b84b", 0.5), 3.55, 1.18, 0, root); // moncong bawah
  box(0.24, 0.4, 2.4, mat("#3a3a42", 0.6), 3.85, 0.72, 0, root);
  [-0.8, 0.8].forEach((z) => {
    const h = cyl(0.2, 0.2, 0.1, mat("#fff6d0", 0.25, "#ffe9a0", 1.2), 3.82, 1.32, z, root, 18);
    h.rotation.z = Math.PI / 2;
  });
  lampuVariasi(root, 3.45, 3.22, -0.95, 0.95, 6, 0);
  [-1, 1].forEach((s) => {
    tube([[3.35, 2.6, s * 1.12], [3.6, 2.78, s * 1.42]], 0.035, mat("#26262a", 0.6), root, 6);
    box(0.07, 0.4, 0.22, mat("#26262a", 0.5), 3.63, 2.65, s * 1.45, root);
  });
  // pintu kabin sisi kamera berporos
  const door = new THREE.Group();
  door.position.set(3.28, 0, 1.17);
  root.add(door);
  box(1.25, 1.8, 0.07, mat("#f28c3c", 0.45), -0.63, 1.85, 0, door);
  box(1.05, 0.75, 0.09, glass, -0.63, 2.35, 0, door).castShadow = false;
  sph(0.06, mat("#33333c", 0.5), -1.18, 1.8, 0.08, door, 10);
  box(0.9, 0.14, 0.44, mat("#8a8f96", 0.7), 2.65, 0.62, 1.28, root);
  // bak belakang livery lucu + terpal + muatan
  const liv = texMat(liveryTex("CABAI NGEBUT", "MUATAN SENYUM DARI DESA", "#2e8a6a"), 0.45);
  box(4.6, 2.15, 2.45, mat("#256e55", 0.55), -1.15, 2.15, 0, root);
  [1.24, -1.24].forEach((z) => {
    const p = box(4.55, 2.05, 0.04, liv, -1.15, 2.15, z, root);
    p.castShadow = false;
    if (z < 0) p.rotation.y = Math.PI;
  });
  const back = box(0.04, 2.05, 2.35, texMat(liveryTex("JANGAN NGEBUT", "KELUARGA MENUNGGU DI RUMAH", "#8a5fd6"), 0.45), -3.47, 2.15, 0, root);
  back.castShadow = false;
  const terpal = box(4.7, 0.34, 2.55, mat("#f28c3c", 0.7), -1.15, 3.4, 0, root);
  terpal.rotation.z = 0.02;
  for (let i = 0; i < 7; i++) // karung + cabai di atas bak
    sph(0.34, mat(i % 2 ? "#e8d9b0" : "#d8232a", 0.8), -2.9 + i * 0.58, 3.62, (i % 3 - 1) * 0.55, root, 12).scale.y = 0.75;
  lampuVariasi(root, -3.5, 3.35, -1.0, 1.0, 6, 0);
  box(0.22, 0.4, 2.45, mat("#3a3a42", 0.6), -3.55, 0.75, 0, root);
  // sasis + knalpot tegak variasi
  box(7.2, 0.3, 1.7, mat("#33333c", 0.65), 0, 0.88, 0, root);
  tube([[1.45, 0.9, -1.05], [1.45, 3.1, -1.05]], 0.09, mat("#c9ccd2", 0.3, undefined, 1, 0.7), root, 10);
  const wheels: THREE.Group[] = [];
  [[2.6, 1.12], [2.6, -1.12], [-2.3, 1.12], [-2.3, -1.12]].forEach(([x, z]) => {
    const w = wheel(0.54); w.position.set(x, 0.54, z); root.add(w); wheels.push(w);
  });
  const seatPos = new THREE.Vector3(2.5, 1.5, 0.55);
  const { steering, pedal } = cabInterior(root, seatPos, new THREE.Vector3(3.05, 1.95, 0.55));
  let dist = 0;
  return {
    root, wheels, door, steering, seatPos, pedalPos: pedal,
    update(speed, doorOpen, t) {
      dist += speed / 30;
      wheels.forEach((w) => (w.rotation.z = -dist / 0.54));
      door.rotation.y = -doorOpen * 1.8;
      steering.rotation.x = Math.sin(t * 0.9 + 1) * 0.35 * Math.min(1, Math.abs(speed));
      root.position.y = Math.abs(speed) > 0.05 ? Math.sin(t * 20 + 1) * 0.013 : 0;
      blinkLampu(root, t);
    },
  };
}
