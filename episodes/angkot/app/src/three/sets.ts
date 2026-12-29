import * as THREE from "three";
import { bake, box, canvasTex, cyl, glow, mat, mesh, rnd, sky, sph, texMat, textPlane, tube } from "./util";
import { DESA_SETS } from "./desaSets";

export interface SetDef {
  scene: THREE.Scene;
  /** horizon height on screen (0 = top) and camera height for ground sets */
  hv: number;
  camH: number;
  update?: (t: number) => void;
}

function base(sunColor: string, sun: number, hemiSky: string, hemiGround: string, hemi: number, dir: [number, number, number], fog?: [string, number, number], span = 14) {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(hemiSky, hemiGround, hemi));
  const d = new THREE.DirectionalLight(sunColor, sun);
  d.position.set(...dir);
  d.target.position.set(0, 0, -7);
  d.castShadow = true;
  d.shadow.mapSize.set(2048, 2048);
  d.shadow.bias = -0.0005;
  d.shadow.normalBias = 0.02;
  Object.assign(d.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 0.5, far: 80 });
  scene.add(d, d.target);
  if (fog) scene.fog = new THREE.Fog(...fog);
  return scene;
}

function ground(scene: THREE.Scene, t: THREE.Texture | string, rough = 0.95, metal = 0) {
  const m = typeof t === "string" ? mat(t, rough) : texMat(t, rough);
  (m as THREE.MeshStandardMaterial).metalness = metal;
  const g = mesh(new THREE.PlaneGeometry(300, 300), m, 0, 0, -100, scene, false);
  g.rotation.x = -Math.PI / 2;
  return g;
}

const speckle = (bg: string, cols: string[], n: number, size: number, repeat: number, seed = 4) =>
  canvasTex(512, 512, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, 512, 512);
    const r = rnd(seed);
    for (let i = 0; i < n; i++) {
      c.fillStyle = cols[i % cols.length];
      c.beginPath();
      c.ellipse(r() * 512, r() * 512, r() * size + 1, r() * size * 0.6 + 1, r() * 3, 0, 7);
      c.fill();
    }
  }, [repeat, repeat]);

// ---------- natural props ----------
function mountains(p: THREE.Object3D, z: number, n: number, h: number, seed: number, rock = "#5d7196", y = 0, width = 150) {
  const r = rnd(seed);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  const rc = new THREE.Color(rock), sn = new THREE.Color("#e8f0ff");
  for (let i = 0; i < n; i++) {
    const hh = h * (0.55 + r() * 0.8);
    const g = new THREE.ConeGeometry(hh * 0.5, hh, 11, 9).toNonIndexed();
    const pos = g.attributes.position;
    const col: number[] = [];
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), yy = pos.getY(k), zz = pos.getZ(k);
      const nz = Math.sin(x * 2.1 + yy * 1.3 + i) * Math.cos(zz * 1.9 - yy) * hh * 0.07;
      if (yy < hh * 0.49) pos.setXYZ(k, x + nz, yy + nz * 0.6, zz + nz);
      const snow = Math.sin(x * 3 + zz * 2.3) * 0.18 + yy / hh;
      const c = snow > -0.05 ? sn : rc;
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const o = mesh(g, m, -width / 2 + (width / n) * (i + 0.5) + (r() - 0.5) * 8, y + hh / 2 - 1, z - r() * 14, p, false);
    o.userData.keep = true;
  }
}

function pine(p: THREE.Object3D, x: number, y: number, z: number, s: number) {
  cyl(0.08 * s, 0.12 * s, 0.5 * s, mat("#3b2a22"), x, y + 0.25 * s, z, p, 6);
  for (let i = 0; i < 4; i++) {
    const rr = (0.75 - i * 0.14) * s;
    mesh(new THREE.ConeGeometry(rr, 0.8 * s, 9), mat("#27496a"), x, y + (0.7 + i * 0.42) * s, z, p);
    mesh(new THREE.ConeGeometry(rr * 0.62, 0.42 * s, 9), mat("#dfeaff"), x, y + (0.92 + i * 0.42) * s, z, p);
  }
}

// ---------- chinese house ----------
function cnHouse(p: THREE.Object3D, x: number, y: number, z: number, w: number, floors: number, snow = true, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  p.add(g);
  const wall = mat("#a8341f", 0.7), trim = mat("#5c1c12"), win = mat("#ffd08a", 0.6, "#ff9a3c", 0.9), roof = mat(snow ? "#eef1fb" : "#3a3f55"), tile = mat("#4a4f6a");
  const d = w * 0.7, fh = 1.25;
  for (let f = 0; f < floors; f++) {
    const fw = w * (1 - f * 0.07), yy = f * (fh + 0.28);
    box(fw, fh, d, wall, 0, yy + fh / 2, 0, g);
    const n = Math.max(2, Math.round(fw / 0.75));
    for (let i = 0; i < n; i++) {
      const xx = -fw / 2 + (fw / n) * (i + 0.5);
      box((fw / n) * 0.66, fh * 0.56, 0.05, win, xx, yy + fh * 0.55, d / 2, g);
      box(0.035, fh * 0.56, 0.08, trim, xx, yy + fh * 0.55, d / 2, g);
      box((fw / n) * 0.66, 0.035, 0.08, trim, xx, yy + fh * 0.55, d / 2, g);
    }
    for (let i = 0; i <= n; i++) box(0.09, fh, 0.12, trim, -fw / 2 + (fw / n) * i, yy + fh / 2, d / 2 + 0.02, g);
    box(fw + 0.15, 0.1, d + 0.2, trim, 0, yy + 0.05, 0, g);
    // sloped eaves
    const e = mesh(new THREE.CylinderGeometry(0.5, 0.76, 0.3, 4, 1), tile, 0, yy + fh + 0.1, 0, g);
    e.rotation.y = Math.PI / 4;
    e.scale.set(fw * 1.4, 1, d * 1.45);
    const s = mesh(new THREE.CylinderGeometry(0.4, 0.66, 0.17, 4, 1), roof, 0, yy + fh + 0.29, 0, g);
    s.rotation.y = Math.PI / 4;
    s.scale.set(fw * 1.45, 1, d * 1.5);
  }
  const top = floors * (fh + 0.28) + 0.1;
  const r = mesh(new THREE.CylinderGeometry(0.12, 0.7, 0.6, 4, 1), roof, 0, top + 0.25, 0, g);
  r.rotation.y = Math.PI / 4;
  r.scale.set(w, 1, d);
  box(w * 0.55, 0.1, 0.14, tile, 0, top + 0.58, 0, g);
  [-1, 1].forEach((s) => box(0.3, 0.09, 0.16, tile, s * w * 0.3, top + 0.66, 0, g).rotation.z = s * 0.6);
}

function pagoda(p: THREE.Object3D, x: number, z: number, s: number) {
  for (let i = 0; i < 5; i++) cnHouse(p, x, i * 1.25 * s, z, (3.2 - i * 0.45) * s, 1, true);
}

function lantern(p: THREE.Object3D, x: number, y: number, z: number, s = 0.3, halo = true) {
  const l = sph(s, mat("#ff6a2a", 0.5, "#ff4a10", 0.9), x, y, z, p, 16);
  l.scale.y = 0.85;
  cyl(s * 0.45, s * 0.45, s * 0.22, mat("#7a2a14"), x, y + s * 0.85, z, p, 10);
  cyl(s * 0.45, s * 0.45, s * 0.22, mat("#7a2a14"), x, y - s * 0.85, z, p, 10);
  cyl(0.02, 0.02, s * 1.2, mat("#e8b040"), x, y - s * 1.5, z, p, 4);
  if (halo) {
    const g = glow("#ff8030", s * 4.5, 0.35);
    g.position.set(x, y, z);
    p.add(g);
  }
}

function barrel(p: THREE.Object3D, x: number, y: number, z: number, s = 1) {
  const b = mesh(
    new THREE.LatheGeometry([[0, 0], [0.3, 0], [0.37, 0.2], [0.39, 0.4], [0.37, 0.6], [0.3, 0.8], [0, 0.8]].map(([a, c]) => new THREE.Vector2(a * s, c * s)), 18),
    mat("#96602c", 0.7), x, y, z, p,
  );
  [0.14, 0.66].forEach((h) => {
    const r = mesh(new THREE.TorusGeometry(0.355 * s, 0.022 * s, 6, 28), mat("#3a2e28"), x, y + h * s, z, p);
    r.rotation.x = Math.PI / 2;
  });
  return b;
}

// ---------- SKY / FLIGHT ----------
function skySet(): SetDef {
  const scene = base("#ffe8d8", 1.55, "#8cacf0", "#323a66", 0.95, [6, 10, 8], ["#5c79b4", 25, 120]);
  scene.add(sky("#04123f", "#10358a", "#5c80c0", "#7c9cccdd", 90, 900, 2));
  const g = new THREE.Group();
  scene.add(g);
  const snow = ground(g as unknown as THREE.Scene, "#cfdcf5");
  snow.position.y = -13;
  mountains(g, -62, 17, 22, 3, "#5d7196", -13);
  mountains(g, -46, 9, 11, 8, "#6b7fa8", -13, 110);
  const r = rnd(21);
  for (let i = 0; i < 130; i++) {
    const x = (r() - 0.5) * 90, z = -12 - r() * 34;
    pine(g, x, -13 + Math.max(0, 3 - Math.abs(x) * 0.1) * r(), z, 1.4 + r() * 2.2);
  }
  for (let i = 0; i < 45; i++) cnHouse(g, (r() - 0.5) * 55, -13, -10 - r() * 26, 2.4 + r(), 1 + Math.floor(r() * 2));
  bake(g);
  return { scene, hv: 0.5, camH: 0 };
}

// ---------- VILLAGE (flyby) ----------
function villageSet(): SetDef {
  const scene = base("#ffd0a8", 1.3, "#9cb0ee", "#70485a", 1.0, [8, 16, 12], ["#8e9fca", 40, 140], 30);
  scene.add(sky("#153a86", "#4a74bc", "#c6b8d0", "#c3d2eecc", 70, 300, 5));
  const g = new THREE.Group();
  scene.add(g);
  ground(g as unknown as THREE.Scene, "#d8e0f4").position.y = -6.5;
  const r = rnd(12);
  for (let row = 0; row < 9; row++)
    for (let i = -7; i <= 7; i++) {
      const x = i * 4.2 + (r() - 0.5) * 1.4, z = -8 - row * 4.6 - r() * 2;
      cnHouse(g, x, -6.5 + row * 0.55, z, 3.2 + r() * 1.0, row === 0 ? 3 : 1 + Math.floor(r() * 2.4), true, (r() - 0.5) * 0.25);
      if (row > 4 && r() > 0.7) pine(g, x + 2, -6.5 + row * 0.6, z, 1.6);
    }
  mountains(g, -85, 15, 26, 6, "#63739a", -4, 170);
  bake(g);
  return { scene, hv: 0.5, camH: 0 };
}

// ---------- LANTERN STREET ----------
function lanternSet(): SetDef {
  const scene = base("#ffd2a0", 2.1, "#c8c4ff", "#c8704a", 1.25, [5, 9, 5], ["#b9a0c0", 30, 90]);
  scene.add(sky("#051240", "#12347c", "#7c86b4", "#7c94c4cc", 60, 400, 7));
  const g = new THREE.Group();
  scene.add(g);
  ground(g as unknown as THREE.Scene, speckle("#efc7a4", ["#fbe3d0", "#e3b291", "#fff1e6"], 260, 26, 40));
  const r = rnd(31);
  // cracked paving stones
  for (let i = 0; i < 90; i++) {
    const s = cyl(0.3 + r() * 0.25, 0.35 + r() * 0.25, 0.02, mat(r() > 0.5 ? "#c49070" : "#d4a482"), (r() - 0.5) * 3.6, 0.005, -2 - r() * 9, g, 5 + Math.floor(r() * 3));
    s.rotation.y = r() * 3;
    s.castShadow = false;
  }
  // street houses
  for (let i = 0; i < 7; i++) {
    cnHouse(g, -3.3, 0, -8 - i * 3.7, 3.3, 2, true, Math.PI / 2);
    cnHouse(g, 4.1, 0, -8 - i * 3.7, 3.3, 2, true, -Math.PI / 2);
  }
  // shop front left of stall shot
  cnHouse(g, -3.6, 0, -4.2, 2.8, 2, true, Math.PI / 2);
  pagoda(g, 3.2, -30, 1.5);
  mountains(g, -70, 13, 22, 14, "#5a6a98");
  for (let i = 0; i < 13; i++) {
    const z = -7.5 - i * 1.7;
    lantern(g, -2.0 + (i % 2) * 0.35, 3.75 - (i % 3) * 0.1, z, 0.25, i < 9);
    lantern(g, 0.1 + (i % 3) * 0.2, 4.0, z - 0.8, 0.25, i < 9);
    lantern(g, 2.2, 3.7, z, 0.25, i < 9);
  }
  // crowd
  for (let i = 0; i < 26; i++) {
    const x = (r() - 0.5) * 4.6, z = -12 - r() * 15;
    cyl(0.12, 0.26, 0.75, mat(["#3b2b50", "#6a2a22", "#23385a", "#8a6a3a"][i % 4]), x, 0.55, z, g, 10);
    sph(0.19, mat("#c8906a"), x, 1.1, z, g, 10);
    if (i % 3 === 0) mesh(new THREE.ConeGeometry(0.34, 0.16, 12), mat("#4a3020"), x, 1.3, z, g);
    else sph(0.2, mat("#1d120e"), x, 1.16, z - 0.04, g, 10);
  }
  // snow drifts
  for (let i = 0; i < 16; i++) sph(0.5, mat("#f7ece6"), (i % 2 ? 1 : -1) * (2.5 + r()), 0, -4 - r() * 12, g, 14).scale.y = 0.45;
  bake(g);
  return { scene, hv: 0.52, camH: 1.05 };
}

/** foreground stall used in the old man shot */
export function stallProps() {
  const g = new THREE.Group();
  const wood = mat("#7a3a1c"), bamboo = mat("#c88c4a");
  // shop facade
  box(6, 4.4, 0.3, mat("#a53a20"), 0, 2.2, -8.6, g);
  for (let i = -3; i <= 3; i++) box(0.14, 4.4, 0.18, mat("#c64a2a"), i * 0.75, 2.2, -8.38, g);
  for (let i = 0; i < 4; i++) {
    const x = -1.45 + i * 0.95;
    box(0.66, 1.0, 0.06, mat("#ffcf80", 0.7, "#d98830", 0.6), x, 3.55, -8.32, g);
    for (let k = -2; k <= 2; k++) box(0.025, 1.0, 0.08, wood, x + k * 0.13, 3.55, -8.31, g);
    for (let k = -2; k <= 2; k++) box(0.66, 0.025, 0.08, wood, x, 3.55 + k * 0.2, -8.31, g);
  }
  box(6.4, 0.22, 0.9, wood, 0, 2.75, -8.1, g);
  box(6.4, 0.1, 0.1, mat("#d0602c"), 0, 4.15, -8.2, g);
  const sign = textPlane("酒", 0.55, 0.6, "#ffe6c0", "#b0261a", "bold 420px serif");
  sign.position.set(-0.6, 2.5, -7.5);
  sign.userData.keep = true;
  g.add(sign);
  lantern(g, -1.6, 2.35, -7.2, 0.2);
  lantern(g, 0.6, 2.3, -7.4, 0.2);
  // awning with snow
  box(2.4, 0.16, 1.1, mat("#fbeee4"), 1.25, 2.55, -6.2, g).rotation.x = 0.2;
  // steamers & stove
  box(1.0, 0.75, 0.6, mat("#5a2414"), 0.95, 0.38, -6.3, g);
  box(0.4, 0.22, 0.05, mat("#ffc060", 0.5, "#ff8a20", 1.5), 0.95, 0.35, -5.98, g);
  for (let i = 0; i < 4; i++) {
    cyl(0.33, 0.33, 0.17, bamboo, 0.95, 0.87 + i * 0.19, -6.3, g, 20);
    cyl(0.345, 0.345, 0.035, wood, 0.95, 0.96 + i * 0.19, -6.3, g, 20);
  }
  // basket on pole & tipped steamer
  cyl(0.24, 0.18, 0.24, bamboo, -0.68, 0.36, -4.6, g);
  for (let i = 0; i < 9; i++) sph(0.09, mat("#5a8a30"), -0.83 + (i % 3) * 0.15, 0.5, -4.7 + Math.floor(i / 3) * 0.1, g, 8);
  [-0.2, 0.2].forEach((d) => tube([[-0.68 + d, 0.47, -4.6], [-0.68, 0.94, -4.6]], 0.008, wood, g, 3));
  tube([[-1.6, 0.92, -4.6], [0.05, 0.97, -4.6]], 0.03, wood, g);
  const tip = cyl(0.27, 0.27, 0.2, mat("#8a5a2c"), -0.35, 0.27, -4.1, g);
  tip.rotation.set(1.1, 0, 0.3);
  for (let i = 0; i < 12; i++) sph(0.035, mat("#d8d0c8"), Math.sin(i * 5) * 0.9, 0.03, -3.8 + Math.cos(i * 3) * 0.5, g, 8);
  return bake(g) as THREE.Group;
}

// ---------- EUROPEAN CITY ----------
function citySet(): SetDef {
  const scene = base("#ffd0c0", 1.3, "#b8acec", "#4a3430", 1.35, [-5, 8, 6], ["#9b84ac", 22, 85]);
  scene.add(sky("#2c2c64", "#5c4c88", "#d08c88", "#8c78b0cc", 80, 0, 9));
  const g = new THREE.Group();
  scene.add(g);
  ground(g as unknown as THREE.Scene, speckle("#211d34", ["#2b2742", "#17142a", "#34304a"], 3000, 4, 45), 0.22, 0.35);
  const winL = mat("#ffd9a0", 0.5, "#ffb050", 1.0), winD = mat("#2a2c48", 0.2, undefined, 1, 0.5), stone = mat("#e4d8c8");
  const r = rnd(44);
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const z = -7 - i * 4.4, h = 5 + r() * 2.5, x = s * 3.9;
      const col = mat((s < 0 ? ["#8a4a34", "#a8644a", "#c9c2cc", "#6e3a30"] : ["#d8d2e0", "#7a4638", "#98604a", "#5a4458"])[i % 4]);
      box(2.4, h, 4.2, col, x, h / 2, z, g);
      box(2.6, 0.2, 4.35, stone, x, h, z, g);
      box(2.55, 0.14, 4.3, stone, x, 1.5, z, g);
      const fx = x - s * 1.21;
      for (let fl = 0; fl < 4; fl++)
        for (let k = 0; k < 4; k++) {
          const wz = z - 1.55 + k * 1.02;
          const yy = 2.1 + fl * 1.05;
          if (yy > h - 0.5) continue;
          box(0.04, 0.68, 0.5, r() > 0.45 ? winL : winD, fx, yy, wz, g);
          box(0.09, 0.07, 0.66, stone, fx, yy - 0.38, wz, g);
          box(0.09, 0.09, 0.62, stone, fx, yy + 0.4, wz, g);
          box(0.06, 0.68, 0.035, stone, fx, yy, wz, g);
        }
      box(0.05, 0.95, 3.5, winL, fx, 0.7, z, g);
      for (let k = 0; k < 6; k++) box(0.1, 1.0, 0.07, mat("#1c3a34"), fx, 0.7, z - 1.75 + k * 0.7, g);
      box(0.35, 0.3, 3.9, mat("#1c3a34"), fx, 1.3, z, g);
    }
  // clock tower
  box(2, 11, 2, mat("#5a506e"), 1.2, 5.5, -55, g);
  mesh(new THREE.ConeGeometry(1.4, 3.5, 4), mat("#3a3558"), 1.2, 12.7, -55, g);
  // road marks & drain
  for (let i = 0; i < 16; i++) box(0.09, 0.005, 1.6, mat("#c8b890"), -0.9 - 0.02 * i, 0.004, -3 - i * 2.6, g);
  const drain = mesh(new THREE.RingGeometry(0.08, 0.4, 24), mat("#3a3844", 0.3), 1.15, 0.006, -3.9, g, false);
  drain.rotation.x = -Math.PI / 2;
  for (let i = -3; i <= 3; i++) box(0.04, 0.004, 0.62, mat("#0c0a12"), 1.15 + i * 0.09, 0.009, -3.9, g);
  // street lamps
  [[-2.5, -10], [2.3, -12], [-2.5, -22], [2.3, -26]].forEach(([x, z]) => {
    cyl(0.05, 0.08, 2.8, mat("#14121c"), x, 1.4, z, g);
    sph(0.16, mat("#fff0c0", 0.3, "#ffd070", 2), x, 2.9, z, g);
    const gl = glow("#ffcf80", 1.6, 0.55);
    gl.position.set(x, 2.9, z);
    g.add(gl);
  });
  // bunting
  for (let j = 0; j < 3; j++) {
    const z = -12 - j * 7;
    tube([[-3.5, 4.3, z], [0, 3.8, z], [3.5, 4.3, z]], 0.012, mat("#222"), g);
    for (let i = 0; i < 17; i++) {
      const x = -3.2 + i * 0.4;
      const f = mesh(new THREE.ConeGeometry(0.11, 0.25, 3), mat(["#b03030", "#e8e0d0", "#305090"][i % 3]), x, 3.68 + Math.pow(x / 3.5, 2) * 0.5, z, g);
      f.rotation.x = Math.PI;
    }
  }
  // parked cars
  [[2.6, -9.5, "#5a1c1c"], [-2.8, -13, "#1c2a4a"], [2.5, -19, "#2a3a30"]].forEach(([x, z, c]) => {
    const X = x as number, Z = z as number;
    box(1.1, 0.38, 2.3, mat(c as string, 0.2), X, 0.48, Z, g);
    box(1.0, 0.36, 1.2, mat(c as string, 0.2), X, 0.83, Z - 0.1, g);
    box(1.02, 0.25, 1.0, winD, X, 0.85, Z - 0.1, g);
    for (const a of [-0.55, 0.55])
      for (const b of [-0.75, 0.75]) cyl(0.24, 0.24, 0.14, mat("#0a0a0c"), X + a, 0.24, Z + b, g).rotation.z = Math.PI / 2;
    [-0.35, 0.35].forEach((a) => sph(0.07, mat("#fff4d0", 0.2, "#ffe0a0", 1.5), X + a, 0.52, Z + 1.16, g, 8));
  });
  bake(g);
  return { scene, hv: 0.55, camH: 0.95 };
}

// ---------- SHIP DECK ----------
function shipSet(): SetDef {
  const scene = base("#fff0dc", 1.3, "#d4e0f4", "#7a6a5a", 1.1, [-4, 8, 5], ["#a8b4c0", 30, 100]);
  scene.add(sky("#34465a", "#5e7082", "#929ea8", "#c4ccd4bb", 100, 0, 11));
  const g = new THREE.Group();
  scene.add(g);
  const planks = canvasTex(512, 512, (c) => {
    const r = rnd(2);
    for (let i = 0; i < 16; i++) {
      c.fillStyle = `hsl(30,${18 + r() * 8}%,${50 + r() * 12}%)`;
      c.fillRect(i * 32, 0, 32, 512);
      c.fillStyle = "#5a4634";
      c.fillRect(i * 32, 0, 2, 512);
      c.fillRect(i * 32, r() * 512, 32, 2);
    }
  }, [3, 6]);
  const deck = mesh(new THREE.PlaneGeometry(14, 28), texMat(planks), 0, 0, -11, g, false);
  deck.rotation.x = -Math.PI / 2;
  const sea = ground(g as unknown as THREE.Scene, "#64808c", 0.35);
  sea.position.y = -0.6;
  const wood = mat("#8a5a30"), white = mat("#e8e2d4"), red = mat("#9a3a28");
  // superstructure (left)
  for (let f = 0; f < 3; f++) {
    const w = 3.4 - f * 0.6, y = f * 1.0;
    box(w, 0.9, 3, white, -3.6, y + 0.45, -15, g);
    box(w + 0.3, 0.1, 3.3, red, -3.6, y + 0.95, -15, g);
    for (let i = 0; i < Math.floor(w / 0.45); i++) box(0.22, 0.38, 0.05, mat("#ffdca0", 0.4, "#ffb860", 0.9), -3.6 - w / 2 + 0.3 + i * 0.45, y + 0.48, -13.47, g);
  }
  cyl(0.4, 0.45, 1.6, mat("#282830"), -3.6, 3.7, -15, g);
  cyl(0.42, 0.42, 0.3, red, -3.6, 4.0, -15, g);
  // masts & rigging
  [[-1.5, -10], [1.6, -14]].forEach(([x, z]) => {
    cyl(0.07, 0.11, 8, wood, x, 4, z, g);
    cyl(0.04, 0.04, 2.4, wood, x, 4.6, z, g).rotation.z = Math.PI / 2;
    tube([[x, 7, z], [x - 3, 0.5, z + 1]], 0.012, mat("#3a3028"), g);
    tube([[x, 7, z], [x + 3, 0.5, z + 1]], 0.012, mat("#3a3028"), g);
  });
  tube([[0.55, 6, -8], [0.55, 2.4, -8]], 0.012, mat("#222"), g);
  sph(0.13, mat("#222"), 0.55, 2.35, -8, g);
  // railings
  for (let i = -9; i <= 9; i++) cyl(0.03, 0.03, 0.8, white, i * 0.6, 0.4, -18, g, 6);
  box(11.4, 0.08, 0.08, wood, 0, 0.82, -18, g);
  box(11.4, 0.04, 0.04, white, 0, 0.45, -18, g);
  // ventilator, crates, barrels, rope
  cyl(0.2, 0.2, 1.0, white, 2.1, 0.5, -9, g);
  const v = cyl(0.34, 0.2, 0.4, red, 2.1, 1.05, -8.85, g);
  v.rotation.x = Math.PI / 2 - 0.4;
  [[-2.1, 0.3, -6.6], [-2.5, 0.25, -5.4]].forEach(([x, y, z]) => {
    box(0.6, 0.55, 0.6, wood, x, y, z, g);
    box(0.64, 0.07, 0.64, mat("#5a3818"), x, y, z, g);
  });
  barrel(g, -2.3, 0, -9);
  barrel(g, 2.4, 0, -12);
  const rope = mesh(new THREE.TorusGeometry(0.28, 0.06, 8, 30), mat("#c8b080"), 1.4, 0.06, -7, g);
  rope.rotation.x = Math.PI / 2;
  bake(g);
  return { scene, hv: 0.55, camH: 0.95 };
}

// ---------- DESERT NIGHT ----------
function desertSet(): SetDef {
  const scene = base("#ffd0b0", 1.3, "#8ea0e8", "#a87858", 1.1, [6, 6, 5]);
  scene.add(sky("#030a30", "#0b2066", "#365494", "#6c86bccc", 110, 700, 13));
  const g = new THREE.Group();
  scene.add(g);
  const sand = canvasTex(512, 512, (c) => {
    c.fillStyle = "#d99866";
    c.fillRect(0, 0, 512, 512);
    c.lineWidth = 7;
    for (let y = 0; y < 512; y += 32) {
      for (const [col, off] of [["#e8ac78", 0], ["#c48456", 9]] as [string, number][]) {
        c.strokeStyle = col;
        c.beginPath();
        for (let x = 0; x <= 512; x += 16) c.lineTo(x, y + off + Math.sin((x / 512) * Math.PI * 4 + y) * 9);
        c.stroke();
      }
    }
  }, [60, 60]);
  ground(g as unknown as THREE.Scene, sand);
  [[-7, -30, 8, 2.4], [6, -26, 11, 3.6], [0, -45, 20, 4], [-15, -40, 12, 5]].forEach(([x, z, r, h]) => {
    const d = sph(1, mat("#a88a80"), x, -0.3, z, g, 32);
    d.scale.set(r, h, r * 0.6);
  });
  const palm = (x: number, z: number, h: number) => {
    tube([[x, 0, z], [x + 0.2, h * 0.5, z], [x + 0.1, h, z]], 0.13, mat("#5a3a28"), g);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.28;
      const l = sph(1, mat("#1f4a3a"), x + 0.1 + Math.cos(a) * 0.65, h - 0.1, z + Math.sin(a) * 0.65, g, 10);
      l.scale.set(0.8, 0.07, 0.2);
      l.rotation.set(0, -a, -0.35);
    }
  };
  palm(-4, -16, 4.3);
  palm(-3, -18, 3.6);
  palm(-5.2, -19, 3.8);
  // camels
  const camel = (x: number, z: number, s: number) => {
    const c = mat("#a86a3a");
    sph(0.55 * s, c, x, 0.75 * s, z, g).scale.set(1.4, 0.9, 0.8);
    sph(0.3 * s, c, x - 0.1 * s, 1.2 * s, z, g);
    tube([[x + 0.6 * s, 0.8 * s, z], [x + 1.0 * s, 0.9 * s, z], [x + 1.1 * s, 1.5 * s, z]], 0.13 * s, c, g);
    sph(0.2 * s, c, x + 1.2 * s, 1.55 * s, z, g).scale.x = 1.5;
    [-0.5, -0.25, 0.3, 0.55].forEach((d) => cyl(0.07 * s, 0.05 * s, 0.7 * s, c, x + d * s, 0.33 * s, z, g, 8));
  };
  camel(-3.1, -8.5, 0.9);
  camel(0.5, -13, 0.75);
  // campfire, logs, rugs
  for (let i = 0; i < 5; i++) {
    const f = mesh(new THREE.ConeGeometry(0.09, 0.45 - i * 0.04, 8), mat("#ffb030", 0.5, "#ff7a10", 2), 0.55 + Math.sin(i * 2.5) * 0.1, 0.25, -7.2 + Math.cos(i * 2.5) * 0.1, g, false);
    f.rotation.z = Math.sin(i) * 0.2;
  }
  const gl = glow("#ff9030", 2.4, 0.65);
  gl.position.set(0.55, 0.4, -7.1);
  g.add(gl);
  const fl = new THREE.PointLight("#ff8a30", 3, 6);
  fl.position.set(0.55, 0.6, -6.8);
  scene.add(fl);
  for (let i = 0; i < 4; i++) {
    const l = cyl(0.06, 0.06, 0.7, mat("#3a1c10"), 0.55, 0.07, -7.2, g, 8);
    l.rotation.set(Math.PI / 2, 0, (i * Math.PI) / 4);
  }
  box(1.1, 0.03, 0.8, mat("#7a2a30"), 1.55, 0.02, -7, g);
  box(0.9, 0.035, 0.6, mat("#b86a40"), 1.55, 0.025, -7, g);
  bake(g);
  return { scene, hv: 0.55, camH: 0.95 };
}

// ---------- SUBURB ----------
function suburbSet(): SetDef {
  const scene = base("#ffbe78", 2.8, "#c4d4ff", "#8a6a48", 1.0, [7, 6, 5]);
  scene.add(sky("#4a78c4", "#8cacdc", "#f2d6b8", "#fbe8dccc", 50, 0, 15));
  const g = new THREE.Group();
  scene.add(g);
  ground(g as unknown as THREE.Scene, speckle("#587a24", ["#6f942c", "#44621c", "#86a838"], 5000, 3, 60));
  // sidewalk
  box(60, 0.02, 3.2, mat("#c4a8a0"), 0, 0.005, -7.0, g);
  for (let i = -12; i < 12; i++) box(0.02, 0.022, 3.2, mat("#8a7470"), i * 0.9, 0.007, -7.0, g);
  const r = rnd(61);
  for (let i = 0; i < 500; i++) {
    const b = mesh(new THREE.ConeGeometry(0.015, 0.1 + r() * 0.1, 3), mat(r() > 0.5 ? "#7ea030" : "#5e8426"), (r() - 0.5) * 5, 0.06, -1.6 - r() * 2.1, g, false);
    b.rotation.z = (r() - 0.5) * 0.7;
  }
  // picket fence
  const white = mat("#f4ead8");
  for (let i = -20; i <= 20; i++) {
    box(0.09, 0.62, 0.04, white, i * 0.19, 0.32, -9.2, g);
    mesh(new THREE.ConeGeometry(0.063, 0.09, 4), white, i * 0.19, 0.675, -9.2, g).rotation.y = Math.PI / 4;
  }
  box(7.8, 0.06, 0.03, white, 0, 0.45, -9.23, g);
  box(7.8, 0.06, 0.03, white, 0, 0.18, -9.23, g);
  // house
  const siding = mat("#d8ac58"), trim = mat("#f6ecd4"), brick = mat("#9a4a30"), roof = mat("#3a2a38"), glass = mat("#5a6a80", 0.15, "#c89050", 0.35);
  const Z = -12;
  const h = new THREE.Group();
  h.scale.setScalar(1.25);
  g.add(h);
  box(6.6, 0.6, 1.8, brick, 0, 0.3, Z + 0.4, h);
  box(6.2, 2.4, 1.6, siding, 0, 1.8, Z - 0.5, h);
  for (let i = 0; i < 16; i++) box(6.22, 0.02, 0.02, mat("#b8883c"), 0, 0.7 + i * 0.14, Z + 0.31, h);
  [-2.6, -1.15, 1.15, 2.6].forEach((x) => {
    box(0.17, 2.0, 0.17, trim, x, 1.85, Z + 1.2, h);
    box(0.34, 0.65, 0.34, brick, x, 0.9, Z + 1.2, h);
  });
  box(7, 0.22, 2, trim, 0, 2.95, Z + 0.5, h);
  const pr = box(7.3, 0.12, 2.6, roof, 0, 3.45, Z + 0.2, h);
  pr.rotation.x = 0.38;
  // door
  box(0.95, 1.75, 0.06, trim, 0, 1.45, Z + 0.33, h);
  box(0.78, 1.65, 0.07, mat("#1f4a44"), 0, 1.4, Z + 0.35, h);
  [-0.18, 0, 0.18].forEach((x) => box(0.12, 0.28, 0.08, glass, x, 2.0, Z + 0.36, h));
  sph(0.05, mat("#e8b040", 0.3), 0.25, 1.35, Z + 0.42, g, 8);
  lantern(g, 0.75, 2.1, Z + 0.45, 0.1);
  [-1.95, 1.95].forEach((x) => {
    box(1.15, 1.2, 0.06, trim, x, 1.8, Z + 0.33, h);
    box(1.0, 1.05, 0.07, glass, x, 1.8, Z + 0.35, h);
    for (let k = -2; k <= 2; k++) box(0.03, 1.05, 0.09, trim, x + k * 0.2, 1.8, Z + 0.36, h);
    box(1.0, 0.04, 0.09, trim, x, 1.95, Z + 0.36, h);
  });
  // railing
  [-1.9, 1.9].forEach((x) => {
    box(1.5, 0.07, 0.07, trim, x, 1.28, Z + 1.2, h);
    for (let i = -5; i <= 5; i++) box(0.05, 0.65, 0.05, trim, x + i * 0.13, 0.95, Z + 1.2, h);
  });
  // upper gable
  box(2.6, 1.25, 1.2, siding, 0, 4.15, Z - 0.3, h);
  [-0.65, 0, 0.65].forEach((x) => {
    box(0.56, 0.65, 0.05, trim, x, 4.15, Z + 0.32, h);
    box(0.46, 0.55, 0.06, glass, x, 4.15, Z + 0.33, h);
    box(0.03, 0.55, 0.08, trim, x, 4.15, Z + 0.34, h);
  });
  const tri = new THREE.Shape();
  tri.moveTo(-1.4, 0);
  tri.lineTo(1.4, 0);
  tri.lineTo(0, 0.85);
  mesh(new THREE.ExtrudeGeometry(tri, { depth: 1.2, bevelEnabled: false }), siding, 0, 4.75, Z - 0.9, h);
  [-1, 1].forEach((s) => {
    const a = box(1.9, 0.12, 1.6, roof, s * 0.78, 5.22, Z - 0.2, h);
    a.rotation.z = -s * 0.545;
    const b = box(1.9, 0.1, 0.1, trim, s * 0.78, 5.18, Z + 0.62, h);
    b.rotation.z = -s * 0.545;
  });
  box(7, 1.0, 1.3, roof, 0, 3.55, Z - 0.7, h);
  // bushes & flowers
  for (let i = 0; i < 90; i++) {
    const x = (r() > 0.5 ? 1 : -1) * (0.8 + r() * 2.6);
    sph(0.12 + r() * 0.12, mat(r() > 0.5 ? "#3a5a1c" : "#527228"), x, 0.55 + r() * 0.2, Z + 1.6 + r() * 0.4, g, 8);
    if (i % 3 === 0) sph(0.05, mat(i % 2 ? "#e85878" : "#f4e8f0"), x, 0.85, Z + 2, g, 6);
  }
  // tree overhang (top-left)
  cyl(0.18, 0.3, 4.5, mat("#4a3020"), -3.6, 2.25, -9.5, g);
  for (let i = 0; i < 420; i++) {
    const a = r() * 6.28, rr = Math.sqrt(r()) * 1.6;
    const l = mesh(new THREE.IcosahedronGeometry(0.11 + r() * 0.1, 0), mat(["#5a6a18", "#7a8a20", "#8a6a18"][i % 3]), -2.5 + Math.cos(a) * rr, 5.0 + Math.sin(a) * rr * 0.65, -9.5 + (r() - 0.5) * 1.2, g);
    l.scale.y = 0.6;
  }
  // bicycle
  [0, 0.75].forEach((d) => mesh(new THREE.TorusGeometry(0.3, 0.025, 6, 28), mat("#222"), 1.9 + d, 0.33, -8.9, g));
  tube([[1.9, 0.33, -8.9], [2.15, 0.68, -8.9], [2.55, 0.66, -8.9], [2.25, 0.33, -8.9], [1.9, 0.33, -8.9]], 0.025, mat("#2a7a70"), g, 30);
  bake(g);
  return { scene, hv: 0.58, camH: 1.1 };
}

// ---------- CASTLE (hall & courtyard) ----------
const stoneTex = () =>
  canvasTex(512, 512, (c) => {
    const r = rnd(8);
    c.fillStyle = "#a88c6c";
    c.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 10; row++)
      for (let i = -1; i < 7; i++) {
        c.fillStyle = `hsl(36,${30 + r() * 10}%,${66 + r() * 10}%)`;
        c.fillRect(i * 80 + (row % 2) * 40 + 2, row * 51.2 + 2, 76, 47);
      }
  }, [3, 2]);
const tileTex = () =>
  canvasTex(512, 512, (c) => {
    const r = rnd(18);
    c.fillStyle = "#b09880";
    c.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        c.fillStyle = `hsl(32,${22 + r() * 8}%,${68 + r() * 9}%)`;
        c.fillRect(x * 128 + 3, y * 128 + 3, 122, 122);
      }
  }, [80, 80]);

function banner(p: THREE.Object3D, x: number, y: number, z: number, color: string, w = 0.5, h = 1.4) {
  const t = canvasTex(128, 360, (c) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(128, 0);
    c.lineTo(128, 320);
    c.lineTo(64, 360);
    c.lineTo(0, 320);
    c.fill();
    c.strokeStyle = "#e8c060";
    c.lineWidth = 10;
    c.stroke();
    c.fillStyle = "#f4ecd8";
    c.font = "bold 100px serif";
    c.textAlign = "center";
    c.fillText("🦢", 64, 170);
    c.beginPath();
    c.ellipse(64, 150, 28, 14, 0, 0, 7);
    c.fill();
    c.lineWidth = 7;
    c.strokeStyle = "#f4ecd8";
    c.beginPath();
    c.moveTo(78, 148);
    c.quadraticCurveTo(100, 120, 82, 95);
    c.moveTo(62, 162);
    c.lineTo(56, 215);
    c.stroke();
  });
  const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, side: THREE.DoubleSide, alphaTest: 0.4 });
  mesh(new THREE.PlaneGeometry(w, h), m, x, y, z, p);
  cyl(0.025, 0.025, w + 0.12, mat("#3a2010"), x, y + h / 2, z, p, 6).rotation.z = Math.PI / 2;
}
function chandelier(p: THREE.Object3D, x: number, y: number, z: number) {
  const iron = mat("#1c1612", 0.5, undefined, 1, 0.6);
  [0, 0.2].forEach((d) => {
    const t = mesh(new THREE.TorusGeometry(0.8 - d, 0.05, 8, 36), iron, x, y - d * 0.3, z, p);
    t.rotation.x = Math.PI / 2 - 0.12;
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.28;
    cyl(0.03, 0.03, 0.22, mat("#f4e8c0"), x + Math.cos(a) * 0.8, y + 0.14, z + Math.sin(a) * 0.8, p, 6);
    sph(0.045, mat("#ffd070", 0.4, "#ff9a20", 2), x + Math.cos(a) * 0.8, y + 0.29, z + Math.sin(a) * 0.8, p, 6);
    tube([[x, y + 1.2, z], [x + Math.cos(a) * 0.8, y, z + Math.sin(a) * 0.8]], 0.008, iron, p, 2);
  }
}
function archShape(w: number, h: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(-w / 2, h * 0.65);
  s.quadraticCurveTo(-w / 2, h * 0.9, 0, h);
  s.quadraticCurveTo(w / 2, h * 0.9, w / 2, h * 0.65);
  s.lineTo(w / 2, 0);
  return s;
}

function hallSet(): SetDef {
  const scene = base("#ffe0b8", 2.4, "#fff4e8", "#c89070", 2.0, [-6, 9, 4]);
  scene.add(sky("#e8c8a0", "#f4dcc0", "#e8c8a0", "#ffffff55", 10));
  const g = new THREE.Group();
  scene.add(g);
  ground(g as unknown as THREE.Scene, tileTex(), 0.55);
  box(12, 7, 0.4, texMat(stoneTex()), 0, 3.5, -15, g);
  [-3.6, 3.6].forEach((x) => box(0.4, 7, 14, mat("#d8bc94"), x, 3.5, -9, g));
  // fireplace
  mesh(new THREE.ShapeGeometry(archShape(1.6, 1.7)), mat("#2a1408"), 0, 0, -14.75, g);
  box(2.4, 0.25, 0.5, mat("#e8d8bc"), 0, 1.95, -14.7, g);
  [-1.05, 1.05].forEach((x) => box(0.3, 1.9, 0.4, mat("#e8d8bc"), x, 0.95, -14.7, g));
  for (let i = 0; i < 7; i++) mesh(new THREE.ConeGeometry(0.15, 0.55, 8), mat("#ffb040", 0.5, "#ff7a10", 1.8), -0.45 + i * 0.15, 0.35 + (i % 3) * 0.08, -14.6, g);
  const gl = glow("#ff9838", 3, 0.6);
  gl.position.set(0, 0.7, -14.4);
  g.add(gl);
  // shield
  mesh(new THREE.ShapeGeometry(archShape(0.65, 0.8)), mat("#b83020"), 0, 3.4, -14.7, g).scale.y = -1;
  // timber vaults
  const wood = mat("#8a4420");
  for (let k = 0; k < 5; k++) {
    const z = -14 + k * 2.6;
    tube([[-3.5, 3.2, z], [-2.5, 4.6, z], [0, 5.3, z], [2.5, 4.6, z], [3.5, 3.2, z]], 0.17, wood, g, 24);
    box(7, 0.18, 0.2, wood, 0, 4.55, z, g);
  }
  for (let i = -3; i <= 3; i++) box(0.12, 0.12, 14, mat("#b86a30"), i * 0.8, 5.35 - Math.abs(i) * 0.22, -9, g);
  [[-1.65, -9, "#b02c22"], [1.65, -9, "#b02c22"], [-1.55, -12.5, "#22508a"], [1.55, -12.5, "#22508a"], [-2.8, -13, "#c8781c"], [2.8, -13, "#2a6a8a"]].forEach(([x, z, c]) =>
    banner(g, x as number, 2.8, z as number, c as string, 0.65, 2),
  );
  chandelier(g, 0, 3.6, -10);
  [-2.4, 2.4].forEach((x) => {
    box(1.1, 0.08, 4, mat("#f0e4d4"), x, 0.75, -10, g);
    box(1.0, 0.7, 3.8, mat("#8a4a28"), x, 0.36, -10, g);
    for (let i = 0; i < 8; i++) sph(0.09, mat(i % 2 ? "#c83828" : "#e8b848"), x + Math.sin(i * 4) * 0.3, 0.86, -8.5 - i * 0.4, g, 8);
  });
  bake(g);
  return { scene, hv: 0.45, camH: 1.25 };
}

function castleSet(): SetDef {
  const scene = base("#ffd09a", 2.4, "#eaf0ff", "#a87858", 1.1, [5, 7, 6]);
  scene.add(sky("#6a98d8", "#a8c4e8", "#f4dcc0", "#ffffffaa", 30));
  const g = new THREE.Group();
  scene.add(g);
  ground(g as unknown as THREE.Scene, tileTex(), 0.7);
  box(12, 6, 0.5, texMat(stoneTex()), 0, 3, -10.4, g);
  // door
  const frame = archShape(2.45, 3.0);
  mesh(new THREE.ExtrudeGeometry(frame, { depth: 0.12, bevelEnabled: false }), mat("#e8d4ac"), 0, 0, -10.15, g);
  mesh(new THREE.ExtrudeGeometry(archShape(2.0, 2.7), { depth: 0.08, bevelEnabled: false }), mat("#7a4420"), 0, 0, -10.02, g);
  for (let i = -5; i <= 5; i++) box(0.022, 2.4 - Math.abs(i) * 0.1, 0.02, mat("#42220e"), i * 0.18, 1.2 - Math.abs(i) * 0.05, -9.92, g);
  const iron = mat("#241a14", 0.4, undefined, 1, 0.6);
  [0.6, 1.7].forEach((y) => [-1, 1].forEach((s) => {
    box(0.75, 0.07, 0.04, iron, s * 0.6, y, -9.9, g);
    for (let i = 0; i < 4; i++) sph(0.03, iron, s * (0.3 + i * 0.2), y, -9.86, g, 6);
  }));
  [-0.12, 0.12].forEach((x) => mesh(new THREE.TorusGeometry(0.09, 0.018, 6, 20), iron, x, 1.2, -9.88, g));
  // gallery
  const wood = mat("#7a3c1c");
  box(10, 0.3, 0.7, wood, 0, 3.55, -9.9, g);
  box(10, 0.14, 0.2, wood, 0, 4.45, -9.6, g);
  for (let i = -24; i <= 24; i++) box(0.07, 0.8, 0.07, i % 4 === 0 ? wood : mat("#a85a2c"), i * 0.17, 4.05, -9.6, g);
  const shield = (x: number, c: string) => {
    const s = mesh(new THREE.ExtrudeGeometry(archShape(0.5, 0.6), { depth: 0.08, bevelEnabled: false }), mat(c), x, 4.45, -9.45, g);
    s.scale.y = -1.1;
    mesh(new THREE.TorusGeometry(0.11, 0.03, 6, 20), mat("#f4ead0"), x, 4.18, -9.3, g);
  };
  shield(-1.7, "#2a5a98");
  shield(0, "#e8e0c8");
  shield(1.7, "#2a5a98");
  [-2.3, 2.3].forEach((x) => cyl(0.14, 0.17, 3.5, wood, x, 1.75, -9.8, g));
  chandelier(g, -0.6, 4.4, -8);
  barrel(g, -2.7, 0, -8.5);
  barrel(g, 2.9, 0, -9);
  bake(g);
  return { scene, hv: 0.5, camH: 1.15 };
}

// ---------- WESTERN ----------
function westHouse(p: THREE.Object3D, x: number, z: number, w: number, color: string, label: string, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  p.add(g);
  const paint = mat(color), trim = mat("#f4e8d0"), red = mat("#b8402c"), wood = mat("#9a5c30"), lit = mat("#ffc878", 0.6, "#e8862c", 0.8), dark = mat("#4a2414");
  box(w, 4.6, 0.6, paint, 0, 2.3, -0.9, g);
  for (let i = 0; i < 32; i++) box(w + 0.01, 0.018, 0.02, mat("#1d4a54"), 0, 0.15 + i * 0.14, -0.59, g);
  // windows & doors
  [-w * 0.31, w * 0.31].forEach((xx) => {
    box(w * 0.27, 1.25, 0.05, trim, xx, 1.25, -0.57, g);
    box(w * 0.24, 1.14, 0.06, lit, xx, 1.25, -0.56, g);
    for (let k = -1; k <= 1; k++) box(0.035, 1.14, 0.08, dark, xx + k * w * 0.06, 1.25, -0.55, g);
    box(w * 0.24, 0.04, 0.08, dark, xx, 1.45, -0.55, g);
  });
  box(w * 0.3, 1.8, 0.05, trim, 0, 1.05, -0.57, g);
  box(w * 0.26, 1.68, 0.06, lit, 0, 1.0, -0.56, g);
  [-1, 1].forEach((s) => {
    const d = box(w * 0.11, 0.95, 0.06, mat("#a8502a"), s * w * 0.07, 0.95, -0.48, g);
    d.rotation.y = s * 0.35;
    for (let i = 0; i < 6; i++) box(w * 0.1, 0.025, 0.02, dark, s * w * 0.07, 0.62 + i * 0.13, -0.43, g).rotation.y = s * 0.35;
  });
  const gl = glow("#ffd080", 0.8, 0.6);
  gl.position.set(0, 1.75, -0.4);
  g.add(gl);
  // porch
  box(w + 0.3, 0.2, 1.7, wood, 0, 0.1, 0, g);
  for (let i = -8; i <= 8; i++) box(0.025, 0.205, 1.72, dark, (i * w) / 17, 0.1, 0, g);
  [-w / 2, -w / 6, w / 6, w / 2].forEach((xx) => {
    cyl(0.055, 0.065, 2.2, trim, xx, 1.3, 0.7, g, 10);
    [-1, 1].forEach((s) => tube([[xx, 1.95, 0.7], [xx + s * 0.12, 2.25, 0.7], [xx + s * 0.38, 2.34, 0.7]], 0.028, trim, g, 8));
  });
  box(w + 0.4, 0.22, 1.9, trim, 0, 2.5, -0.05, g);
  box(w + 0.45, 0.07, 1.95, red, 0, 2.64, -0.05, g);
  // balcony
  box(w + 0.2, 0.08, 0.09, trim, 0, 3.4, 0.7, g);
  for (let i = 0; i <= Math.round(w / 0.17); i++) box(0.045, 0.7, 0.045, trim, -w / 2 + i * 0.17, 3.02, 0.7, g);
  // bunting
  for (let i = 0; i < Math.round(w / 1.05); i++) {
    const xx = -w / 2 + 0.55 + i * 1.05;
    [["#c8382c", 0.5], ["#f4ecdc", 0.35], ["#2c4c8a", 0.2]].forEach(([c, rr], k) => {
      const f = mesh(new THREE.CircleGeometry(rr as number, 20, Math.PI, Math.PI), mat(c as string), xx, 3.35, 0.77 + k * 0.006, g, false);
      f.scale.y = 0.8;
    });
  }
  // upper windows
  [-w * 0.3, 0, w * 0.3].forEach((xx) => {
    box(0.65, 0.95, 0.05, trim, xx, 3.4, -0.57, g);
    box(0.53, 0.83, 0.06, lit, xx, 3.4, -0.56, g);
    box(0.04, 0.83, 0.08, trim, xx, 3.4, -0.55, g);
  });
  // false front & sign
  box(w + 0.25, 0.2, 0.75, trim, 0, 4.15, -0.85, g);
  box(w + 0.25, 0.15, 0.75, red, 0, 4.85, -0.85, g);
  if (label) {
    const s = textPlane(label, w * 0.92, 0.5, "#a8301c", "#f4e4c0", "bold 46px Georgia, serif");
    s.position.set(0, 4.5, -0.5);
    s.userData.keep = true;
    g.add(s);
  }
  lantern(g, -w * 0.17, 1.95, -0.3, 0.07, false);
}

function westernSet(): SetDef {
  const scene = base("#ffcf98", 2.7, "#cfe0ff", "#c8784a", 1.0, [6, 9, 7], ["#d8b8a8", 35, 120]);
  scene.add(sky("#2a68c0", "#5c96d8", "#e8d0c0", "#f4dcd8aa", 35, 0, 19));
  const g = new THREE.Group();
  scene.add(g);
  const dirt = canvasTex(512, 512, (c) => {
    c.fillStyle = "#f2cc9e";
    c.fillRect(0, 0, 512, 512);
    const r = rnd(23);
    for (let i = 0; i < 260; i++) {
      c.fillStyle = ["#f8d8b0", "#e6b488", "#dca078", "#fadcb8"][i % 4];
      c.beginPath();
      c.ellipse(r() * 512, r() * 512, r() * 9 + 1, r() * 6 + 1, r() * 3, 0, 7);
      c.fill();
    }
    c.strokeStyle = "#c8905e";
    c.lineWidth = 1.5;
    for (let i = 0; i < 26; i++) {
      let x = r() * 512, y = r() * 512;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 5; k++) c.lineTo((x += (r() - 0.5) * 40), (y += r() * 20));
      c.stroke();
    }
  }, [70, 70]);
  ground(g as unknown as THREE.Scene, dirt);
  westHouse(g, -0.35, -11.5, 4.7, "#2a6a78", "SILVER SPUR SALOON");
  westHouse(g, -6, -11.2, 4, "#b8683c", "GENERAL STORE", 0.15);
  westHouse(g, 4.4, -21, 2.8, "#8a5a3a", "SHERIFF", -0.3);
  westHouse(g, 6.2, -16, 2.6, "#7a9a8a", "ASSAY OFFICE", -0.6);
  westHouse(g, 7, -30, 3.5, "#a87048", "HOTEL", -0.5);
  barrel(g, 2.45, 0, -9.3, 1);
  barrel(g, 2.85, 0, -10, 0.9);
  barrel(g, -3, 0, -9.6, 0.9);
  // water tower
  cyl(0.9, 0.9, 1.3, mat("#7a4a2a"), 6.5, 3.8, -34, g);
  mesh(new THREE.ConeGeometry(1.05, 0.7, 16), mat("#5a3420"), 6.5, 4.8, -34, g);
  [-0.6, 0.6].forEach((x) => cyl(0.08, 0.08, 3.2, mat("#5a3420"), 6.5 + x, 1.6, -34, g));
  // mesas
  [[-18, -70, 9, 6], [10, -80, 7, 9], [22, -65, 8, 7], [2, -90, 14, 5]].forEach(([x, z, r, h]) => {
    cyl(r * 0.7, r, h, mat("#b8684a"), x, h / 2, z, g, 9);
    cyl(r * 0.45, r * 0.6, h * 0.35, mat("#c87a58"), x, h * 1.15, z, g, 9);
  });
  [[3.6, -12.5], [8, -23], [-8, -18]].forEach(([x, z]) => {
    const c = mat("#4a7a48");
    cyl(0.2, 0.2, 2.6, c, x, 1.3, z, g);
    sph(0.2, c, x, 2.6, z, g);
    tube([[x, 1.2, z], [x - 0.55, 1.35, z], [x - 0.55, 2.0, z]], 0.13, c, g);
    tube([[x, 1.6, z], [x + 0.5, 1.75, z], [x + 0.5, 2.3, z]], 0.13, c, g);
  });
  const r = rnd(70);
  for (let i = 0; i < 80; i++) sph(0.015 + r() * 0.035, mat("#c89870"), (r() - 0.5) * 6, 0.01, -2 - r() * 7, g, 6).scale.y = 0.5;
  bake(g);
  return { scene, hv: 0.53, camH: 1.05 };
}

export const SETS = {
  sky: skySet,
  village: villageSet,
  lantern: lanternSet,
  city: citySet,
  ship: shipSet,
  desert: desertSet,
  suburb: suburbSet,
  hall: hallSet,
  castle: castleSet,
  western: westernSet,
  ...DESA_SETS, // kandangSapi, dapurKampung, halamanRumah, kebunCabai, sawah, warung, pasar
};
export type SetName = keyof typeof SETS;
export { barrel };
