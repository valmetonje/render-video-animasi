import * as THREE from "three";
import type { SetDef } from "./sets";
import { bake, box, canvasTex, cyl, glow, mat, mesh, rnd, sky, sph, texMat, textPlane, tube } from "./util";

/**
 * Latar desa Indonesia + sapi 3D, gaya sama dengan sets.ts bawaan
 * (MeshStandardMaterial matte, langit dome, bayangan directional 2048,
 * bake() untuk geometri statis). Skala mengikuti karakter H=2.55:
 * dinding rumah >= 3.2, pintu >= 2.4. Tanah memakai tekstur canvas statis
 * ber-anisotropy agar pixel jalan/tanah stabil (tidak kedap-kedip).
 * Pakai lewat SETS (sudah digabung di sets.ts) atau DESA_SETS langsung.
 */

// ---------- fondasi (cermin base()/ground() di sets.ts, mandiri agar tak sirkular) ----------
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

function ground(p: THREE.Object3D, t: THREE.Texture | string, rough = 0.95) {
  const m = typeof t === "string" ? mat(t, rough) : texMat(t, rough);
  const g = mesh(new THREE.PlaneGeometry(300, 300), m, 0, 0, -100, p, false);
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

const planks = (bg: string, line: string, repeat: [number, number]) =>
  canvasTex(512, 512, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, 512, 512);
    const r = rnd(21);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.08})`;
      c.fillRect(0, i * 64, 512, 64);
      c.fillStyle = line;
      c.fillRect(0, i * 64, 512, 3);
      for (let k = 0; k < 14; k++) {
        c.strokeStyle = `rgba(60,35,15,${0.12 + r() * 0.15})`;
        c.beginPath();
        const y = i * 64 + 6 + r() * 52;
        c.moveTo(0, y);
        c.bezierCurveTo(170, y + r() * 6 - 3, 340, y + r() * 6 - 3, 512, y);
        c.stroke();
      }
    }
  }, repeat);

const stripes = (a: string, b: string) =>
  canvasTex(256, 256, (c) => {
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? a : b;
      c.fillRect(i * 32, 0, 32, 256);
    }
  }, [3, 1]);

const WOOD = "#7a4f2a";
const WOOD_D = "#57381d";
const TILE = "#9c4a2e";

// ---------- potongan bangunan / alam ----------
/** Atap pelana genteng: dua bidang miring + bubungan. y = tinggi dinding. */
function gableRoof(p: THREE.Object3D, x: number, y: number, z: number, w: number, d: number, h = 1.4, color = TILE) {
  const m = mat(color, 0.9);
  const slope = Math.hypot(w / 2 + 0.45, h);
  const ang = Math.atan2(h, w / 2 + 0.45);
  [-1, 1].forEach((s) => {
    const r = box(slope, 0.12, d + 0.8, m, x + (s * (w / 4 + 0.1)), y + h / 2, z, p);
    r.rotation.z = -s * ang;
  });
  const ridge = cyl(0.11, 0.11, d + 0.85, mat("#7e3a22", 0.9), x, y + h + 0.03, z, p, 10);
  ridge.rotation.x = Math.PI / 2;
  // lisplang segitiga depan-belakang
  [-1, 1].forEach((s) => {
    const shape = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
    mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false }), mat("#e8dcc4", 0.9), x, y, z + s * (d / 2) - 0.05, p);
  });
}

/** Rumah kampung: dinding plester/kayu, pintu, jendela menyala, teras. Menghadap +z. */
function kampungHouse(p: THREE.Object3D, x: number, z: number, w = 6.4, wall = "#e6d7b8", ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  p.add(g);
  const d = 4.6, wh = 3.3;
  box(w, wh, d, mat(wall, 0.9), 0, wh / 2, 0, g);
  box(w + 0.25, 0.35, d + 0.25, mat("#b09a76", 0.95), 0, 0.17, 0, g); // pondasi
  gableRoof(g, 0, wh, 0, w, d, 1.7);
  // pintu + kusen
  box(1.15, 2.45, 0.1, mat(WOOD_D), -w / 4, 1.22, d / 2 + 0.03, g);
  box(0.95, 2.28, 0.12, texMat(planks("#8a5a30", "#5f3c1c", [1, 2])), -w / 4, 1.14, d / 2 + 0.05, g);
  sph(0.055, mat("#d8a83c", 0.35, undefined, 1, 0.7), -w / 4 + 0.34, 1.15, d / 2 + 0.14, g, 10);
  // jendela berkisi dengan kaca hangat
  [w / 4.2, -w / 2 + 0.85].forEach((wx) => {
    box(1.25, 1.35, 0.1, mat(WOOD_D), wx, 1.95, d / 2 + 0.03, g);
    box(1.08, 1.18, 0.08, mat("#ffd9a0", 0.35, "#ffab4a", 0.55), wx, 1.95, d / 2 + 0.06, g);
    box(0.05, 1.18, 0.1, mat(WOOD_D), wx, 1.95, d / 2 + 0.08, g);
    box(1.08, 0.05, 0.1, mat(WOOD_D), wx, 1.95, d / 2 + 0.08, g);
    box(1.4, 0.09, 0.28, mat(WOOD), wx, 1.22, d / 2 + 0.12, g);
  });
  // teras: lantai, tiang, atap seng miring
  box(w * 0.92, 0.16, 1.7, mat("#c4ad84", 0.95), 0, 0.08, d / 2 + 0.85, g);
  [-1, 1].forEach((s) => cyl(0.07, 0.08, 2.55, mat(WOOD_D), s * (w / 2 - 0.45), 1.35, d / 2 + 1.55, g, 8));
  const porch = box(w * 0.98, 0.08, 2.0, mat("#8d9299", 0.55, undefined, 1, 0.35), 0, 2.72, d / 2 + 0.85, g);
  porch.rotation.x = 0.16;
  // lampu teras
  sph(0.11, mat("#ffe2ae", 0.4, "#ffb84d", 1.4), w / 4.2, 2.78, d / 2 + 0.35, g, 12);
  const gl = glow("#ffb84d", 1.1, 0.35);
  gl.position.set(w / 4.2, 2.78, d / 2 + 0.45);
  g.add(gl);
  return g;
}

function tree(p: THREE.Object3D, x: number, z: number, s = 1, leaf = "#3f7d33") {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  p.add(g);
  tube([[0, 0, 0], [0.12 * s, 1.5 * s, 0], [0.05 * s, 2.6 * s, 0.1 * s]], 0.17 * s, mat("#5a3d24", 0.95), g);
  const r = rnd(Math.floor(x * 10 + z * 7 + 40));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + r();
    const b = sph((0.95 + r() * 0.55) * s, mat(i % 2 ? leaf : "#4c8f3c", 0.95), Math.cos(a) * 0.95 * s, (3.1 + r() * 0.9) * s, Math.sin(a) * 0.95 * s, g, 14);
    b.scale.y = 0.82;
  }
  sph(1.25 * s, mat(leaf, 0.95), 0, 3.75 * s, 0, g, 16).scale.y = 0.85;
  return g;
}

function banana(p: THREE.Object3D, x: number, z: number, s = 1) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  p.add(g);
  cyl(0.11 * s, 0.16 * s, 2.3 * s, mat("#6d9a4a", 0.9), 0, 1.15 * s, 0, g, 8);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const leaf = sph(1, mat(i % 2 ? "#4e9a3f" : "#5cab4a", 0.9), Math.cos(a) * 0.95 * s, 2.55 * s, Math.sin(a) * 0.95 * s, g, 10);
    leaf.scale.set(1.25 * s, 0.07 * s, 0.34 * s);
    leaf.rotation.y = -a;
    leaf.rotation.z = Math.cos(a) * -0.42;
    leaf.rotation.x = Math.sin(a) * 0.42;
  }
  // jantung pisang + sisir buah
  sph(0.16 * s, mat("#7e2f4d", 0.7), 0.35 * s, 1.95 * s, 0.2 * s, g, 10).scale.y = 1.5;
  for (let i = 0; i < 6; i++) {
    const b = cyl(0.045 * s, 0.06 * s, 0.34 * s, mat("#e8c84a", 0.7), 0.3 * s + (i % 3) * 0.1 * s, 2.18 * s - Math.floor(i / 3) * 0.16 * s, 0.18 * s, g, 6);
    b.rotation.z = 0.5;
  }
  return g;
}

/** Pagar kayu/bambu lurus dari (x0,z0) ke (x1,z1). */
function fence(p: THREE.Object3D, x0: number, z0: number, x1: number, z1: number, h = 1.05, color = WOOD) {
  const g = new THREE.Group();
  p.add(g);
  const len = Math.hypot(x1 - x0, z1 - z0);
  const ang = Math.atan2(z1 - z0, x1 - x0);
  const n = Math.max(2, Math.round(len / 1.15));
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    cyl(0.055, 0.065, h + 0.12, mat(WOOD_D, 0.95), x0 + (x1 - x0) * k, (h + 0.12) / 2, z0 + (z1 - z0) * k, g, 7);
  }
  [0.38, 0.78].forEach((yy) => {
    const rail = box(len, 0.09, 0.05, mat(color, 0.95), (x0 + x1) / 2, yy * h + 0.12, (z0 + z1) / 2, g);
    rail.rotation.y = -ang;
  });
  return g;
}

function crate(p: THREE.Object3D, x: number, y: number, z: number, fill: string, s = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  p.add(g);
  box(0.78 * s, 0.42 * s, 0.58 * s, texMat(planks("#a97c46", "#77552c", [1, 1])), 0, 0.21 * s, 0, g);
  const r = rnd(Math.floor(x * 13 + z * 17 + 9));
  for (let i = 0; i < 9; i++)
    sph(0.11 * s, mat(fill, 0.65), (r() - 0.5) * 0.52 * s, 0.46 * s + r() * 0.07 * s, (r() - 0.5) * 0.34 * s, g, 10);
  return g;
}

function basket(p: THREE.Object3D, x: number, z: number, fill: string, s = 1) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  p.add(g);
  cyl(0.42 * s, 0.3 * s, 0.45 * s, mat("#b58a4e", 0.95), 0, 0.22 * s, 0, g, 12);
  const rim = mesh(new THREE.TorusGeometry(0.42 * s, 0.045 * s, 8, 20), mat("#966f38", 0.95), 0, 0.45 * s, 0, g);
  rim.rotation.x = Math.PI / 2;
  const r = rnd(Math.floor(x * 7 + z * 11 + 31));
  for (let i = 0; i < 8; i++)
    sph(0.12 * s, mat(fill, 0.6), (r() - 0.5) * 0.5 * s, 0.5 * s + r() * 0.08 * s, (r() - 0.5) * 0.5 * s, g, 10);
  return g;
}

function hills(p: THREE.Object3D, z: number, color = "#4a7d4e") {
  const r = rnd(77);
  for (let i = 0; i < 7; i++) {
    const h = 7 + r() * 8;
    const m = mesh(new THREE.ConeGeometry(h * 0.95, h, 9), mat(i % 2 ? color : "#3d6e46", 1), -52 + i * 17 + r() * 6, h / 2 - 1.2, z - r() * 16, p, false);
    m.userData.keep = true;
  }
}

function lampPost(p: THREE.Object3D, x: number, z: number) {
  cyl(0.06, 0.08, 3.4, mat("#4a4a52", 0.6, undefined, 1, 0.4), x, 1.7, z, p, 8);
  tube([[x, 3.35, z], [x + 0.45, 3.55, z], [x + 0.8, 3.5, z]], 0.04, mat("#4a4a52", 0.6), p);
  sph(0.14, mat("#ffe6b0", 0.4, "#ffc25e", 1.5), x + 0.82, 3.42, z, p, 12);
  const gl = glow("#ffc25e", 1.6, 0.4);
  gl.position.set(x + 0.82, 3.42, z);
  p.add(gl);
}

// ---------- sapi 3D lengkap ----------
export interface CowRig {
  root: THREE.Group;
  head: THREE.Group;
  tail: THREE.Group;
  ears: THREE.Group[];
  /** t detik; graze 0..1 kepala turun makan; walk 0..1 ayun kaki */
  update: (t: number, graze?: number, walk?: number) => void;
}

/** Sapi menghadap +z, tinggi punggung ~1.75 (di bawah karakter 2.55). */
export function makeCow(baseColor = "#f0e6d2", patchColor = "#8a5a34"): CowRig {
  const root = new THREE.Group();
  const hide = mat(baseColor, 0.85);
  const patch = mat(patchColor, 0.85);
  const pink = mat("#d99a8e", 0.7);

  const body = sph(1, hide, 0, 1.28, 0, root, 24);
  body.scale.set(0.58, 0.52, 1.02);
  const belly = sph(1, hide, 0, 1.12, -0.08, root, 20);
  belly.scale.set(0.55, 0.48, 0.92);
  // corak belang menempel di sisi badan
  const spots: [number, number, number, number][] = [
    [0.5, 1.45, 0.35, 0.34], [0.52, 1.15, -0.45, 0.42], [-0.5, 1.5, -0.2, 0.38],
    [-0.52, 1.12, 0.5, 0.3], [0.3, 1.72, -0.55, 0.3], [-0.28, 1.7, 0.55, 0.26],
  ];
  spots.forEach(([x, y, z, s]) => {
    const sp = sph(s, patch, x, y, z, root, 14);
    sp.scale.set(0.32, 0.85, 1.15);
  });
  // punuk + leher gelambir
  sph(0.34, hide, 0, 1.78, 0.62, root, 16).scale.set(0.8, 0.75, 1);
  const dewlap = sph(0.3, hide, 0, 0.98, 0.78, root, 14);
  dewlap.scale.set(0.45, 1.05, 0.7);

  // kaki berporos di bahu/pinggul agar bisa melangkah
  const legs: THREE.Group[] = [];
  [[-0.34, 0.62], [0.34, 0.62], [-0.36, -0.66], [0.36, -0.66]].forEach(([x, z], i) => {
    const leg = new THREE.Group();
    leg.position.set(x, 1.02, z);
    root.add(leg);
    cyl(0.13, 0.095, 0.62, i % 2 ? hide : patch, 0, -0.3, 0, leg, 10);
    cyl(0.085, 0.075, 0.42, hide, 0, -0.78, 0, leg, 10);
    const hoof = box(0.17, 0.13, 0.24, mat("#3a2c22", 0.8), 0, -1.0, 0.03, leg);
    hoof.rotation.x = 0.04;
    legs.push(leg);
  });
  // ambing
  const udder = sph(0.3, pink, 0, 0.72, -0.62, root, 16);
  udder.scale.set(0.85, 0.8, 1);
  [[-0.12, -0.52], [0.12, -0.52], [-0.12, -0.74], [0.12, -0.74]].forEach(([x, z]) =>
    cyl(0.035, 0.05, 0.16, pink, x, 0.46, z, root, 8));

  // kepala berporos di leher
  const head = new THREE.Group();
  head.position.set(0, 1.52, 0.95);
  root.add(head);
  const skull = sph(0.42, hide, 0, 0.08, 0.18, head, 22);
  skull.scale.set(0.78, 0.92, 1.05);
  const forehead = sph(0.3, patch, 0, 0.34, 0.28, head, 16);
  forehead.scale.set(0.85, 0.6, 0.9);
  const muzzle = sph(0.3, pink, 0, -0.14, 0.55, head, 18);
  muzzle.scale.set(0.92, 0.72, 0.85);
  [-1, 1].forEach((s) => {
    sph(0.055, mat("#6e3a34", 0.6), s * 0.13, -0.1, 0.79, head, 10).scale.z = 0.5; // lubang hidung
    const eye = sph(0.085, mat("#241812", 0.35), s * 0.27, 0.16, 0.44, head, 14);
    eye.scale.set(0.75, 1, 0.75);
    sph(0.028, mat("#ffffff", 0.3, "#ffffff", 0.6), s * 0.3, 0.21, 0.5, head, 8); // kilau mata
    // bulu mata
    const lash = box(0.16, 0.03, 0.03, mat("#241812"), s * 0.28, 0.26, 0.46, head);
    lash.rotation.z = s * -0.35;
  });
  box(0.3, 0.035, 0.03, mat("#8a554c", 0.7), 0, -0.3, 0.76, head); // garis mulut
  // tanduk melengkung
  [-1, 1].forEach((s) => {
    tube(
      [[s * 0.24, 0.42, 0.14], [s * 0.48, 0.52, 0.12], [s * 0.62, 0.78, 0.16], [s * 0.6, 1.0, 0.24]],
      0.055, mat("#e3d3ae", 0.55), head, 12,
    );
  });
  // telinga berporos (bisa berkibas)
  const ears: THREE.Group[] = [-1, 1].map((s) => {
    const ear = new THREE.Group();
    ear.position.set(s * 0.3, 0.3, 0.1);
    head.add(ear);
    const e = sph(0.2, hide, s * 0.22, -0.04, 0, ear, 14);
    e.scale.set(1.25, 0.42, 0.72);
    e.rotation.z = s * -0.35;
    const inner = sph(0.13, pink, s * 0.24, -0.02, 0.05, ear, 12);
    inner.scale.set(1.2, 0.35, 0.6);
    inner.rotation.z = s * -0.35;
    return ear;
  });
  // kalung lonceng
  const collar = mesh(new THREE.TorusGeometry(0.4, 0.05, 8, 24), mat("#b03a2e", 0.7), 0, -0.32, 0.02, head);
  collar.rotation.x = Math.PI / 2 - 0.35;
  sph(0.09, mat("#e8b83c", 0.3, "#c8901e", 0.35, 0.8), 0, -0.72, 0.2, head, 12);

  // ekor berporos di pangkal
  const tail = new THREE.Group();
  tail.position.set(0, 1.62, -0.98);
  root.add(tail);
  tube([[0, 0, 0], [0.05, -0.45, -0.14], [0.02, -0.9, -0.2]], 0.045, hide, tail, 10);
  const tuft = sph(0.13, patch, 0.02, -1.02, -0.21, tail, 12);
  tuft.scale.set(0.75, 1.6, 0.75);

  const update = (t: number, graze = 0, walk = 0) => {
    tail.rotation.z = Math.sin(t * 2.3) * 0.45;
    tail.rotation.x = Math.sin(t * 1.7 + 1) * 0.12;
    ears.forEach((ear, i) => {
      const flick = Math.max(0, Math.sin(t * 0.9 + i * 2.6)) ** 12;
      ear.rotation.z = (i ? -1 : 1) * flick * 0.55;
    });
    head.rotation.x = graze * 0.92 + Math.sin(t * 1.4) * 0.035 + (graze > 0.5 ? Math.sin(t * 2.6) * 0.05 : 0);
    head.rotation.y = Math.sin(t * 0.55) * 0.14 * (1 - graze);
    const breath = 1 + Math.sin(t * 1.8) * 0.014;
    body.scale.set(0.58 * breath, 0.52 * breath, 1.02);
    legs.forEach((leg, i) => {
      leg.rotation.x = walk * Math.sin(t * 5.2 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.42;
    });
    root.position.y = walk * Math.abs(Math.sin(t * 5.2)) * 0.045;
  };
  return { root, head, tail, ears, update };
}

// ---------- 7 latar desa ----------
function kandangSapiSet(): SetDef {
  const scene = base("#ffe3b0", 2.1, "#bcd8f5", "#7a6a4a", 0.95, [9, 15, 10], ["#cfe0ee", 45, 150]);
  scene.add(sky("#3f7fc4", "#8fc0e8", "#f2e2c0", "#ffffffcc", 45, 0, 8));
  const g = new THREE.Group();
  scene.add(g);
  ground(g, speckle("#9a7c50", ["#8a6c42", "#ac8c5c", "#7d9a52", "#c2a468"], 2600, 7, 26, 5));
  // naungan kandang: tiang + atap genteng miring
  [[-3.6, -6.4], [3.6, -6.4], [-3.6, -2.6], [3.6, -2.6]].forEach(([x, z]) =>
    cyl(0.11, 0.13, 3.5, mat(WOOD_D, 0.95), x, 1.75, z, g, 8));
  const roof = box(8.6, 0.14, 5.2, mat(TILE, 0.9), 0, 3.72, -4.5, g);
  roof.rotation.x = 0.13;
  box(8.6, 0.16, 0.16, mat(WOOD_D), 0, 3.42, -2.15, g);
  // pagar keliling + gerbang terbuka
  fence(g, -4.6, -7.2, 4.6, -7.2, 1.15);
  fence(g, -4.6, -7.2, -4.6, -0.6, 1.15);
  fence(g, 4.6, -7.2, 4.6, -0.6, 1.15);
  fence(g, -4.6, -0.6, -1.1, -0.6, 1.15);
  fence(g, 2.2, -0.6, 4.6, -0.6, 1.15);
  const gate = new THREE.Group();
  gate.position.set(-1.1, 0, -0.6);
  gate.rotation.y = -0.7;
  g.add(gate);
  fence(gate, 0, 0, 3.1, 0, 1.1, "#8a5f36");
  // palung pakan + rumput, ember air, bal jerami, tumpukan kotoran kering
  box(3.4, 0.5, 0.8, texMat(planks("#8a5f36", "#65431f", [2, 1])), 0, 0.42, -6.2, g);
  const feed = sph(1, mat("#6da544", 0.95), 0, 0.72, -6.2, g, 14);
  feed.scale.set(1.55, 0.32, 0.36);
  cyl(0.34, 0.27, 0.5, mat("#3f6d9e", 0.6), 2.9, 0.25, -1.6, g, 14);
  cyl(0.31, 0.31, 0.05, mat("#7fc4e8", 0.25), 2.9, 0.48, -1.6, g, 14);
  [[-3.4, -1.5], [-2.7, -1.9], [3.8, -5.6]].forEach(([x, z]) => {
    const bale = cyl(0.55, 0.55, 0.9, mat("#d9b45e", 0.95), x, 0.55, z, g, 14);
    bale.rotation.z = Math.PI / 2;
  });
  banana(g, -6.4, -7.5, 1.15);
  banana(g, 6.6, -8.2, 1.3);
  tree(g, 7.6, -4.5, 1.1);
  hills(g, -58);
  bake(g);
  const cow = makeCow();
  cow.root.position.set(0.9, 0, -4.3);
  cow.root.rotation.y = 0.5;
  scene.add(cow.root);
  const calf = makeCow("#c98d5a", "#f0e6d2");
  calf.root.position.set(-2.5, 0, -3.4);
  calf.root.rotation.y = -0.9;
  calf.root.scale.setScalar(0.62);
  scene.add(calf.root);
  return {
    scene, hv: 0.53, camH: 1.05,
    update: (t) => { cow.update(t, 0.75 + Math.sin(t * 0.35) * 0.25); calf.update(t + 2.4, 0.15); },
  };
}

function dapurKampungSet(): SetDef {
  const scene = base("#ffd9a8", 1.5, "#ffe8cc", "#6a4a34", 0.75, [7, 12, 9], undefined, 12);
  scene.background = new THREE.Color("#3a2c22");
  const g = new THREE.Group();
  scene.add(g);
  // lantai tegel + dinding anyaman bambu/plester
  const floor = box(17, 0.12, 15, texMat(speckle("#b59a72", ["#a68a62", "#c6ab80", "#96794f"], 1400, 9, 7, 9)), 0, -0.06, -3.5, g);
  floor.receiveShadow = true;
  box(17, 5.6, 0.3, texMat(planks("#cbb58e", "#a98f66", [6, 2])), 0, 2.8, -9.2, g);
  box(0.3, 5.6, 15, mat("#bfa67e", 0.95), -8.2, 2.8, -3.5, g);
  box(0.3, 5.6, 15, mat("#bfa67e", 0.95), 8.2, 2.8, -3.5, g);
  // balok plafon
  for (let i = 0; i < 5; i++) box(16.4, 0.22, 0.3, mat(WOOD_D, 0.95), 0, 5.25, -8.4 + i * 2.6, g);
  // jendela cahaya pagi di dinding belakang
  box(2.3, 2.2, 0.14, mat(WOOD_D), -3.6, 3.2, -9.0, g);
  box(2.05, 1.95, 0.1, mat("#ffe9bb", 0.4, "#ffd27a", 0.9), -3.6, 3.2, -8.98, g);
  box(0.07, 1.95, 0.12, mat(WOOD_D), -3.6, 3.2, -8.95, g);
  box(2.05, 0.07, 0.12, mat(WOOD_D), -3.6, 3.2, -8.95, g);
  const sunGlow = glow("#ffd27a", 4.2, 0.35);
  sunGlow.position.set(-3.6, 3.2, -8.6);
  g.add(sunGlow);
  // tungku tanah + api + panci + ketel
  box(2.6, 1.05, 1.7, mat("#8a6a4e", 0.98), 2.6, 0.52, -7.6, g);
  box(0.95, 0.62, 0.14, mat("#241812", 1), 2.6, 0.42, -6.72, g);
  const fireMat = mat("#ff8a2e", 0.5, "#ff6a12", 2.2);
  const flames: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const f = mesh(new THREE.ConeGeometry(0.17 - i * 0.02, 0.62, 8), i % 2 ? fireMat : mat("#ffc23e", 0.5, "#ffaa1e", 2.4), 2.32 + i * 0.15, 0.42, -6.66, g, false);
    flames.push(f);
  }
  const fireLight = new THREE.PointLight("#ff9a3c", 14, 9, 1.8);
  fireLight.position.set(2.6, 0.9, -6.2);
  scene.add(fireLight);
  cyl(0.52, 0.44, 0.55, mat("#3c3c44", 0.45, undefined, 1, 0.55), 2.05, 1.34, -7.75, g, 18); // panci
  cyl(0.54, 0.54, 0.07, mat("#55555f", 0.4, undefined, 1, 0.6), 2.05, 1.64, -7.75, g, 18);
  sph(0.09, mat("#22222a"), 2.05, 1.73, -7.75, g, 10);
  const kettle = sph(0.42, mat("#6a6a74", 0.35, undefined, 1, 0.7), 3.35, 1.36, -7.5, g, 18);
  kettle.scale.y = 0.88;
  tube([[3.6, 1.42, -7.5], [3.95, 1.62, -7.5], [4.05, 1.85, -7.5]], 0.07, mat("#6a6a74", 0.35, undefined, 1, 0.7), g);
  // kayu bakar + gentong air + gayung
  for (let i = 0; i < 6; i++) {
    const log = cyl(0.09, 0.1, 1.15, mat("#6a4526", 0.95), 4.6 + (i % 3) * 0.2, 0.12 + Math.floor(i / 3) * 0.19, -7.4, g, 8);
    log.rotation.z = Math.PI / 2;
    log.rotation.y = 0.25;
  }
  cyl(0.62, 0.48, 1.25, mat("#9a5a3a", 0.9), -6.3, 0.62, -7.3, g, 16);
  cyl(0.56, 0.56, 0.06, mat("#6fb6d8", 0.2), -6.3, 1.22, -7.3, g, 16);
  sph(0.17, mat("#c9853e", 0.7), -5.85, 1.3, -7.05, g, 12).scale.y = 0.55;
  // rak piring + piring/mangkuk warna, gantungan cabai & bawang
  [2.5, 3.35].forEach((y) => box(4.6, 0.09, 0.62, mat(WOOD), 2.4, y, -8.75, g));
  const dishCols = ["#e8e2d2", "#7fb2d9", "#e88a6a", "#8fc47a", "#e8c84a", "#d97fa8"];
  for (let i = 0; i < 6; i++) {
    const plate = cyl(0.3, 0.2, 0.07, mat(dishCols[i], 0.45), 0.6 + i * 0.72, 2.6, -8.75, g, 16);
    plate.rotation.x = -0.5;
    cyl(0.2, 0.13, 0.16, mat(dishCols[(i + 3) % 6], 0.45), 0.75 + i * 0.7, 3.47, -8.75, g, 14);
  }
  const r = rnd(55);
  [[-0.6, "#c22e22"], [0.15, "#e8dcc0"], [5.6, "#c22e22"]].forEach(([x, col]) => {
    cyl(0.02, 0.02, 1.15, mat("#8a7a5a"), x as number, 4.35, -8.8, g, 6);
    for (let i = 0; i < 9; i++)
      sph(0.075, mat(col as string, 0.55), (x as number) + (r() - 0.5) * 0.16, 4.75 - i * 0.11, -8.78, g, 8).scale.y = 1.5;
  });
  // meja makan + bangku + tudung saji + teko & gelas
  box(3.1, 0.12, 1.5, texMat(planks("#96683a", "#6e4a24", [2, 1])), -1.6, 1.02, -4.6, g);
  [[-3.0, -5.2], [-0.2, -5.2], [-3.0, -4.0], [-0.2, -4.0]].forEach(([x, z]) =>
    box(0.14, 1.0, 0.14, mat(WOOD_D), x, 0.5, z, g));
  [-2.6, -0.7].forEach((x) => {
    box(0.85, 0.09, 0.42, mat(WOOD), x, 0.55, -3.45, g);
    box(0.1, 0.52, 0.36, mat(WOOD_D), x - 0.32, 0.26, -3.45, g);
    box(0.1, 0.52, 0.36, mat(WOOD_D), x + 0.32, 0.26, -3.45, g);
  });
  const cover = sph(0.62, mat("#d96a8a", 0.6), -2.3, 1.1, -4.6, g, 18);
  cover.scale.set(1.25, 0.62, 0.95);
  sph(0.07, mat("#f2d24b", 0.5), -2.3, 1.52, -4.6, g, 10);
  cyl(0.2, 0.26, 0.42, mat("#4a7d9e", 0.4), -0.75, 1.3, -4.75, g, 14);
  [-1.15, -0.45].forEach((x) => cyl(0.09, 0.075, 0.2, mat("#cfe8f2", 0.25), x, 1.18, -4.3, g, 12));
  // lampu gantung bohlam
  cyl(0.02, 0.02, 1.0, mat("#2a2a2a"), 0.4, 4.85, -5.2, g, 6);
  sph(0.17, mat("#ffe6b0", 0.4, "#ffc25e", 1.8), 0.4, 4.28, -5.2, g, 14);
  const lampGlow = glow("#ffc25e", 2.4, 0.45);
  lampGlow.position.set(0.4, 4.28, -5.2);
  g.add(lampGlow);
  const lampLight = new THREE.PointLight("#ffd9a0", 10, 13, 1.7);
  lampLight.position.set(0.4, 4.2, -5.2);
  scene.add(lampLight);
  basket(g, 5.9, -4.2, "#c22e22", 1.1);
  crate(g, -6.1, 0, -4.4, "#7fae4c");
  bake(g);
  return {
    scene, hv: 0.5, camH: 1.1,
    update: (t) => {
      flames.forEach((f, i) => { f.scale.y = 1 + Math.sin(t * 11 + i * 1.7) * 0.28; });
      fireLight.intensity = 14 + Math.sin(t * 9.3) * 3.2;
    },
  };
}

function halamanRumahSet(): SetDef {
  const scene = base("#ffe0ac", 2.15, "#bcd8f5", "#6f7a4a", 0.95, [10, 15, 11], ["#d4e4f0", 48, 155]);
  scene.add(sky("#3f7fc4", "#93c2e8", "#f4e4c2", "#ffffffcc", 42, 0, 11));
  const g = new THREE.Group();
  scene.add(g);
  ground(g, speckle("#6f9a48", ["#5f8a3c", "#7fa855", "#8fae58", "#a8a05e"], 3200, 6, 30, 13));
  kampungHouse(g, -0.6, -8.6, 7.2);
  // jalan tanah ke gerbang (tekstur statis, stabil)
  const path = box(1.9, 0.05, 9.5, texMat(speckle("#b59a6e", ["#a68a5e", "#c6ab80", "#96794f"], 1600, 8, 5, 17)), -1.9, 0.025, -1.6, g);
  path.receiveShadow = true;
  for (let i = 0; i < 6; i++) {
    const stone = cyl(0.42, 0.48, 0.09, mat("#9a968c", 0.95), -1.9 + (i % 2 ? 0.28 : -0.28), 0.06, -5.4 + i * 1.45, g, 9);
    stone.scale.z = 0.8;
  }
  // pagar halaman + gerbang bambu
  fence(g, -7.5, -0.4, -3.1, -0.4, 0.95, "#a97c46");
  fence(g, -0.7, -0.4, 7.5, -0.4, 0.95, "#a97c46");
  fence(g, -7.5, -0.4, -7.5, -9.5, 0.95, "#a97c46");
  fence(g, 7.5, -0.4, 7.5, -9.5, 0.95, "#a97c46");
  const gate = new THREE.Group();
  gate.position.set(-3.1, 0, -0.4);
  gate.rotation.y = 0.55;
  g.add(gate);
  fence(gate, 0, 0, 2.3, 0, 0.92, "#b58a4e");
  // pohon mangga + ayunan ban, jemuran, sumur, pot bunga, ayam
  tree(g, 4.9, -6.2, 1.25);
  cyl(0.025, 0.025, 1.7, mat("#8a7a5a"), 4.05, 2.5, -5.1, g, 6);
  const tyre = mesh(new THREE.TorusGeometry(0.34, 0.11, 10, 22), mat("#2e2e34", 0.85), 4.05, 1.55, -5.1, g);
  tyre.rotation.x = Math.PI / 2;
  [[-6.2, -3.4], [-3.4, -3.4]].forEach(([x, z]) => cyl(0.05, 0.06, 2.3, mat(WOOD_D), x, 1.15, z, g, 7));
  tube([[-6.2, 2.28, -3.4], [-4.8, 2.12, -3.4], [-3.4, 2.28, -3.4]], 0.018, mat("#e8e2d2"), g, 12);
  const clothCols = ["#d96a8a", "#5a9ec4", "#f2d24b", "#7fc47a"];
  clothCols.forEach((col, i) => {
    const cloth = box(0.58, 0.78, 0.035, mat(col, 0.9), -5.85 + i * 0.68, 1.78, -3.4, g);
    cloth.rotation.z = (i % 2 ? 1 : -1) * 0.045;
  });
  cyl(0.72, 0.78, 0.95, mat("#a89a86", 0.95), 6.3, 0.47, -2.2, g, 16);
  cyl(0.6, 0.6, 0.06, mat("#4a7d9e", 0.25), 6.3, 0.92, -2.2, g, 16);
  [[5.55, -2.2], [7.05, -2.2]].forEach(([x, z]) => cyl(0.06, 0.07, 2.1, mat(WOOD_D), x, 1.05, z, g, 7));
  const wellRoof = box(2.0, 0.09, 1.5, mat(TILE, 0.9), 6.3, 2.2, -2.2, g);
  wellRoof.rotation.z = 0.1;
  cyl(0.2, 0.16, 0.34, mat("#3f6d9e", 0.6), 6.3, 1.32, -2.2, g, 12);
  const flowerCols = ["#e85a7a", "#f2a03c", "#d94f4f", "#f2d24b", "#b47fd9"];
  flowerCols.forEach((col, i) => {
    const x = -5.6 + i * 0.85;
    cyl(0.24, 0.18, 0.42, mat("#b05a38", 0.9), x, 0.21, -5.15, g, 12);
    sph(0.3, mat("#4c8f3c", 0.95), x, 0.62, -5.15, g, 12).scale.y = 0.8;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + i;
      sph(0.075, mat(col, 0.6), x + Math.cos(a) * 0.24, 0.78, -5.15 + Math.sin(a) * 0.24, g, 8);
    }
  });
  // ayam kampung sederhana (statis di bake; gerak dari director bila perlu)
  [[2.6, -2.6, 0.7], [3.3, -3.3, -0.5], [-4.6, -1.7, 1.9]].forEach(([x, z, ry]) => {
    const hen = new THREE.Group();
    hen.position.set(x, 0, z);
    hen.rotation.y = ry;
    g.add(hen);
    sph(0.3, mat("#c47a3e", 0.9), 0, 0.42, 0, hen, 14).scale.set(0.85, 0.9, 1.15);
    sph(0.17, mat("#d98e4e", 0.9), 0, 0.78, 0.3, hen, 12);
    mesh(new THREE.ConeGeometry(0.07, 0.2, 8), mat("#e8a83c", 0.7), 0, 0.76, 0.5, hen).rotation.x = Math.PI / 2;
    sph(0.09, mat("#c22e22", 0.7), 0, 0.97, 0.28, hen, 8).scale.set(0.5, 1, 1.1);
    const tailF = box(0.3, 0.42, 0.06, mat("#7a4a26", 0.9), 0, 0.68, -0.36, hen);
    tailF.rotation.x = -0.6;
    [-0.1, 0.1].forEach((lx) => cyl(0.02, 0.02, 0.3, mat("#e8a83c"), lx, 0.15, 0.05, hen, 6));
  });
  banana(g, -7.0, -8.6, 1.2);
  hills(g, -60);
  lampPost(g, -3.6, 0.6);
  bake(g);
  return { scene, hv: 0.53, camH: 1.05 };
}

function kebunCabaiSet(): SetDef {
  const scene = base("#ffe6b4", 2.2, "#bcd8f5", "#6f7a4a", 0.95, [10, 16, 10], ["#d8e8f2", 50, 160]);
  scene.add(sky("#3a7cc0", "#8fc0e8", "#f4e8c8", "#ffffffcc", 40, 0, 14));
  const g = new THREE.Group();
  scene.add(g);
  ground(g, speckle("#7a5c38", ["#6a4e2e", "#8a6c44", "#5f7a3e"], 2400, 7, 28, 19));
  const r = rnd(23);
  // bedengan memanjang + tanaman cabai berajir bambu
  for (let row = 0; row < 5; row++) {
    const x = -6.4 + row * 3.2;
    const bed = box(1.7, 0.42, 15, texMat(speckle("#6a4a2a", ["#5a3e22", "#7d5a36"], 900, 8, 4, 20 + row)), x, 0.21, -7.5, g);
    bed.receiveShadow = true;
    for (let i = 0; i < 8; i++) {
      const z = -1.6 - i * 1.75;
      const px = x + (r() - 0.5) * 0.5;
      cyl(0.035, 0.045, 1.7, mat("#b58a4e", 0.9), px + 0.24, 1.15, z, g, 6); // ajir
      tube([[px, 0.42, z], [px + 0.06, 0.95, z], [px - 0.04, 1.35, z]], 0.045, mat("#4a6e32", 0.9), g, 8);
      for (let k = 0; k < 5; k++) {
        const a = r() * Math.PI * 2;
        const leafBall = sph(0.34 + r() * 0.16, mat(k % 2 ? "#3f7d33" : "#4c8f3c", 0.95), px + Math.cos(a) * 0.3, 1.05 + r() * 0.55, z + Math.sin(a) * 0.3, g, 10);
        leafBall.scale.y = 0.8;
      }
      for (let k = 0; k < 7; k++) {
        const a = r() * Math.PI * 2;
        const chili = mesh(new THREE.ConeGeometry(0.045, 0.3, 7), mat(k % 3 ? "#c22e22" : "#e86a2e", 0.55), px + Math.cos(a) * 0.42, 0.95 + r() * 0.6, z + Math.sin(a) * 0.42, g);
        chili.rotation.set(r() * 0.9 - 0.45, 0, r() * 0.9 - 0.45 + Math.PI);
      }
    }
  }
  // saung bambu + keranjang panen + ember & gembor
  [[5.9, -8.6], [8.3, -8.6], [5.9, -6.2], [8.3, -6.2]].forEach(([x, z]) =>
    cyl(0.07, 0.08, 2.5, mat("#a97c46", 0.9), x, 1.25, z, g, 7));
  const saungRoof = box(3.4, 0.1, 3.4, mat("#c2a35e", 0.95), 7.1, 2.72, -7.4, g);
  saungRoof.rotation.z = 0.14;
  box(2.5, 0.12, 1.9, texMat(planks("#a97c46", "#77552c", [2, 1])), 7.1, 0.72, -7.4, g);
  basket(g, 6.2, -5.3, "#c22e22", 1.25);
  basket(g, 5.2, -4.5, "#e86a2e", 1.05);
  cyl(0.3, 0.24, 0.46, mat("#c23b2e", 0.6), -2.2, 0.23, -1.1, g, 14);
  const can = cyl(0.26, 0.3, 0.5, mat("#5a8a4a", 0.55), 1.9, 0.25, -0.9, g, 14);
  can.rotation.z = 0.06;
  tube([[2.12, 0.38, -0.9], [2.55, 0.55, -0.9], [2.85, 0.5, -0.9]], 0.05, mat("#5a8a4a", 0.55), g);
  banana(g, -8.6, -10.5, 1.35);
  tree(g, 9.2, -11, 1.2);
  hills(g, -58);
  bake(g);
  return { scene, hv: 0.53, camH: 1.05 };
}

function sawahSet(): SetDef {
  const scene = base("#ffdf9e", 2.1, "#b8d4f2", "#5f7a4a", 0.95, [11, 15, 9], ["#d8e6ee", 55, 170]);
  scene.add(sky("#3a7cc0", "#93c2e8", "#f6e3ba", "#ffffffcc", 38, 0, 16));
  const g = new THREE.Group();
  scene.add(g);
  ground(g, speckle("#5f8a44", ["#4f7a38", "#6f9a52"], 1800, 7, 26, 27));
  const r = rnd(29);
  // petak sawah berteras: air memantul lembut + pematang + bibit padi
  const waterMat = new THREE.MeshStandardMaterial({ color: "#8fc8de", roughness: 0.18, metalness: 0.25 });
  for (let tier = 0; tier < 4; tier++) {
    const z = -4.2 - tier * 4.6;
    const y = tier * 0.34;
    const w = 21 - tier * 1.6;
    box(w, 0.34, 4.3, mat("#6a8a4c", 0.95), (tier % 2 ? 0.9 : -0.9), y + 0.17, z, g);
    const water = mesh(new THREE.PlaneGeometry(w - 0.7, 3.7), waterMat, (tier % 2 ? 0.9 : -0.9), y + 0.36, z, g, false);
    water.rotation.x = -Math.PI / 2;
    water.receiveShadow = true;
    for (let i = 0; i < 130; i++) {
      const sx = (tier % 2 ? 0.9 : -0.9) + (r() - 0.5) * (w - 1.6);
      const sz = z + (r() - 0.5) * 3.2;
      const sprout = mesh(new THREE.ConeGeometry(0.09, 0.52 + tier * 0.14, 6), mat(i % 3 ? "#5cab4a" : "#7fc45e", 0.9), sx, y + 0.6 + tier * 0.07, sz, g, false);
      sprout.rotation.z = (r() - 0.5) * 0.35;
    }
  }
  // pematang jalan tengah + saluran irigasi
  box(0.85, 0.3, 19, texMat(speckle("#8a6c44", ["#7a5c38", "#9a7c50"], 1000, 7, 6, 31)), 0, 0.32, -9.5, g);
  const channel = box(0.7, 0.1, 19, mat("#6fb6d8", 0.2), 1.05, 0.3, -9.5, g);
  channel.receiveShadow = true;
  // orang-orangan sawah
  cyl(0.05, 0.06, 2.7, mat("#8a6c44"), -3.6, 1.65, -6.4, g, 7);
  const armBar = cyl(0.04, 0.04, 2.1, mat("#8a6c44"), -3.6, 2.55, -6.4, g, 7);
  armBar.rotation.z = Math.PI / 2 - 0.14;
  box(0.85, 1.15, 0.3, mat("#c45a3a", 0.95), -3.6, 2.05, -6.4, g);
  sph(0.3, mat("#e8dcc0", 0.9), -3.6, 3.05, -6.4, g, 12);
  mesh(new THREE.ConeGeometry(0.62, 0.34, 14), mat("#d9b45e", 0.95), -3.6, 3.38, -6.4, g);
  // gubuk sawah + pohon kelapa miring
  [[5.6, -11.6], [8.0, -11.6], [5.6, -9.4], [8.0, -9.4]].forEach(([x, z]) =>
    cyl(0.07, 0.08, 2.4, mat(WOOD_D), x, 1.9, z, g, 7));
  const hutRoof = box(3.6, 0.11, 3.4, mat("#c2a35e", 0.95), 6.8, 3.35, -10.5, g);
  hutRoof.rotation.x = 0.16;
  box(2.6, 0.12, 2.0, texMat(planks("#a97c46", "#77552c", [2, 1])), 6.8, 1.45, -10.5, g);
  tube([[-7.8, 0, -9.5], [-7.3, 2.6, -9.7], [-6.5, 4.9, -9.9]], 0.16, mat("#8a7a5e", 0.95), g, 10);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const frond = sph(1, mat("#3f8a3c", 0.95), -6.5 + Math.cos(a) * 1.35, 5.25, -9.9 + Math.sin(a) * 1.35, g, 10);
    frond.scale.set(1.7, 0.06, 0.4);
    frond.rotation.y = -a;
    frond.rotation.z = Math.cos(a) * -0.5;
    frond.rotation.x = Math.sin(a) * 0.5;
  }
  for (let i = 0; i < 4; i++) sph(0.17, mat("#6a8a3e", 0.8), -6.65 + (i % 2) * 0.32, 4.78, -10.05 + Math.floor(i / 2) * 0.32, g, 10);
  hills(g, -62, "#527f52");
  bake(g);
  return { scene, hv: 0.52, camH: 1.1 };
}

function warungSet(): SetDef {
  const scene = base("#ffd9a0", 2.0, "#f2d8b8", "#7a5c42", 0.9, [9, 14, 11], ["#ecdcc2", 46, 150]);
  scene.add(sky("#4a86c4", "#a8cbe8", "#f6dfba", "#ffffffcc", 36, 0, 18));
  const g = new THREE.Group();
  scene.add(g);
  ground(g, speckle("#a8906c", ["#98805e", "#b8a07a", "#8a7a5e"], 2400, 7, 26, 33));
  // badan warung + atap + papan nama
  box(7.6, 3.5, 4.4, texMat(planks("#c8a878", "#a98a5c", [4, 2])), 0, 1.75, -8.4, g);
  gableRoof(g, 0, 3.5, -8.4, 7.6, 4.4, 1.6);
  const sign = textPlane("WARUNG MAKMUR", 4.6, 0.85, "#ffffff", "#b03a2e", "bold 84px Georgia, serif");
  sign.position.set(0, 3.95, -6.05);
  g.add(sign);
  // bukaan depan: meja counter, rak belakang penuh toples & botol
  box(6.6, 2.5, 0.16, mat("#4a3421", 0.95), 0, 1.85, -6.18, g);
  box(6.9, 1.12, 1.05, texMat(planks("#96683a", "#6e4a24", [3, 1])), 0, 0.56, -5.55, g);
  box(7.1, 0.1, 1.2, mat(WOOD_D), 0, 1.16, -5.55, g);
  [1.75, 2.5].forEach((y) => box(6.2, 0.08, 0.5, mat(WOOD), 0, y, -6.02, g));
  const jarCols = ["#e8a83c", "#c22e22", "#7fc47a", "#e8dcc0", "#d96a8a", "#5a9ec4", "#f2d24b"];
  const r = rnd(37);
  [1.75, 2.5].forEach((y, shelf) => {
    for (let i = 0; i < 11; i++) {
      const x = -2.85 + i * 0.57;
      if ((i + shelf) % 3 === 2) {
        cyl(0.11, 0.13, 0.52, mat(jarCols[(i + shelf * 3) % 7], 0.35), x, y + 0.3, -6.02, g, 10);
        cyl(0.05, 0.05, 0.14, mat("#c22e22", 0.5), x, y + 0.62, -6.02, g, 8);
      } else {
        cyl(0.19, 0.19, 0.42, mat("#e8f0f2", 0.25), x, y + 0.25, -6.02, g, 12);
        cyl(0.16, 0.16, 0.3, mat(jarCols[(i * 2 + shelf) % 7], 0.7), x, y + 0.2, -6.02, g, 12);
        cyl(0.2, 0.2, 0.07, mat("#c23b2e", 0.5), x, y + 0.49, -6.02, g, 12);
      }
    }
  });
  // etalase kaca gorengan di counter + termos + gelas kopi
  box(2.0, 0.85, 0.75, new THREE.MeshStandardMaterial({ color: "#cfe8f2", transparent: true, opacity: 0.32, roughness: 0.15 }), -1.9, 1.66, -5.55, g);
  box(2.05, 0.07, 0.8, mat("#8d9299", 0.5, undefined, 1, 0.4), -1.9, 2.12, -5.55, g);
  for (let i = 0; i < 8; i++)
    sph(0.14, mat(i % 2 ? "#d98e3e" : "#c47a2e", 0.8), -2.65 + (i % 4) * 0.48, 1.38 + Math.floor(i / 4) * 0.3, -5.55 + (r() - 0.5) * 0.3, g, 10).scale.y = 0.72;
  cyl(0.24, 0.28, 0.72, mat("#c23b2e", 0.45), 1.5, 1.58, -5.6, g, 14);
  [2.15, 2.6].forEach((x) => cyl(0.1, 0.08, 0.2, mat("#5a3a22", 0.4), x, 1.32, -5.35, g, 12));
  // gantungan sachet kopi renteng
  [-3.3, 3.3].forEach((x) => {
    for (let i = 0; i < 5; i++) {
      const pack = box(0.3, 0.4, 0.04, mat(jarCols[i % 7], 0.6), x + (i % 2 ? 0.09 : -0.09), 2.95 - i * 0.42, -6.0, g);
      pack.rotation.z = (i % 2 ? 1 : -1) * 0.08;
    }
  });
  // bangku panjang + meja kecil + lampu bohlam gantung
  box(5.6, 0.11, 0.55, mat(WOOD), 0, 0.62, -4.15, g);
  [-2.5, 0, 2.5].forEach((x) => box(0.14, 0.6, 0.45, mat(WOOD_D), x, 0.3, -4.15, g));
  box(1.5, 0.1, 1.0, mat(WOOD), 3.9, 0.92, -3.6, g);
  [[3.3, -4.0], [4.5, -4.0], [3.3, -3.2], [4.5, -3.2]].forEach(([x, z]) => box(0.11, 0.9, 0.11, mat(WOOD_D), x, 0.45, z, g));
  cyl(0.02, 0.02, 0.8, mat("#2a2a2a"), 0, 3.3, -5.2, g, 6);
  sph(0.16, mat("#ffe6b0", 0.4, "#ffc25e", 1.7), 0, 2.82, -5.2, g, 14);
  const gl = glow("#ffc25e", 2.2, 0.42);
  gl.position.set(0, 2.82, -5.2);
  g.add(gl);
  const lamp = new THREE.PointLight("#ffd9a0", 9, 12, 1.7);
  lamp.position.set(0, 2.8, -5.0);
  scene.add(lamp);
  crate(g, -4.6, 0, -4.6, "#e8862e");
  crate(g, -4.6, 0.46, -4.6, "#7fc47a", 0.92);
  basket(g, 4.9, -5.0, "#c22e22", 1.1);
  banana(g, -6.8, -7.6, 1.2);
  tree(g, 7.0, -6.4, 1.05);
  lampPost(g, -5.4, -1.2);
  bake(g);
  return { scene, hv: 0.53, camH: 1.05 };
}

function pasarSet(): SetDef {
  const scene = base("#ffe2ae", 2.1, "#bcd8f5", "#7a6a4e", 0.95, [10, 15, 10], ["#dbe8f0", 48, 155]);
  scene.add(sky("#3f7fc4", "#93c2e8", "#f4e4c2", "#ffffffcc", 40, 0, 22));
  const g = new THREE.Group();
  scene.add(g);
  ground(g, speckle("#b09a76", ["#9e8864", "#c0aa84", "#8a7a5e"], 2600, 7, 26, 39));
  const stallCols: [string, string, string][] = [
    ["#c23b2e", "#f2e6d2", "#e8862e"], ["#2e7d5a", "#f2e6d2", "#7fc47a"],
    ["#2e5a9e", "#f2e6d2", "#c22e22"], ["#e8a83c", "#b03a2e", "#8a5a9e"],
    ["#7a4a9e", "#f2e6d2", "#f2d24b"],
  ];
  const stall = (x: number, z: number, ry: number, i: number) => {
    const s = new THREE.Group();
    s.position.set(x, 0, z);
    s.rotation.y = ry;
    g.add(s);
    const [awningA, awningB, produce] = stallCols[i % stallCols.length];
    [[-1.7, -1.1], [1.7, -1.1], [-1.7, 1.1], [1.7, 1.1]].forEach(([px, pz]) =>
      cyl(0.06, 0.07, 2.9, mat(WOOD_D, 0.95), px, 1.45, pz, s, 7));
    const awn = box(4.1, 0.09, 3.1, texMat(stripes(awningA, awningB), 0.9), 0, 3.05, 0, s);
    awn.rotation.x = 0.17;
    box(3.7, 0.14, 2.2, texMat(planks("#a97c46", "#77552c", [3, 1])), 0, 1.02, 0.25, s);
    [[-1.65, -0.7], [1.65, -0.7], [-1.65, 1.2], [1.65, 1.2]].forEach(([px, pz]) =>
      box(0.13, 1.0, 0.13, mat(WOOD_D), px, 0.5, pz, s));
    crate(s, -1.15, 1.09, 0.35, produce, 1.05);
    crate(s, 0.05, 1.09, 0.2, stallCols[(i + 2) % 5][2], 1.05);
    basket(s, 1.25, 0.45, stallCols[(i + 1) % 5][2], 1.0);
    basket(s, -1.5, 1.85, produce, 1.15);
    crate(s, 1.45, 0, 1.8, stallCols[(i + 3) % 5][2]);
    // timbangan gantung sederhana
    cyl(0.02, 0.02, 0.75, mat("#55555f", 0.5, undefined, 1, 0.5), 1.55, 2.55, 1.05, s, 6);
    cyl(0.3, 0.22, 0.09, mat("#b8b8c0", 0.35, undefined, 1, 0.7), 1.55, 2.14, 1.05, s, 14);
  };
  stall(-4.6, -6.6, 0.16, 0);
  stall(0.2, -8.2, 0, 1);
  stall(4.9, -6.6, -0.16, 2);
  stall(-6.9, -11.5, 0.3, 3);
  stall(6.9, -11.5, -0.3, 4);
  // payung pasar besar + bendera segitiga renteng
  const umb = mesh(new THREE.ConeGeometry(1.9, 0.65, 12), texMat(stripes("#e86a2e", "#f2e6d2"), 0.9), -2.6, 3.15, -3.4, g);
  umb.rotation.z = 0.08;
  cyl(0.045, 0.055, 3.1, mat(WOOD_D), -2.72, 1.55, -3.4, g, 7);
  basket(g, -2.6, -3.2, "#7fc47a", 1.3);
  basket(g, -1.5, -2.7, "#e8862e", 1.1);
  const flagCols = ["#c23b2e", "#f2d24b", "#2e7d5a", "#2e5a9e", "#d96a8a"];
  tube([[-6.5, 4.6, -5.2], [0, 4.05, -5.6], [6.5, 4.6, -5.2]], 0.02, mat("#e8e2d2"), g, 20);
  for (let i = 0; i < 13; i++) {
    const k = i / 12;
    const x = -6.5 + k * 13;
    const y = 4.6 - Math.sin(k * Math.PI) * 0.55;
    const flag = mesh(new THREE.ConeGeometry(0.24, 0.55, 3), mat(flagCols[i % 5], 0.85), x, y - 0.3, -5.2 - Math.sin(k * Math.PI) * 0.4, g, false);
    flag.rotation.x = Math.PI;
    flag.scale.z = 0.25;
  }
  tree(g, -9.0, -8.5, 1.3);
  tree(g, 9.2, -8.0, 1.15);
  lampPost(g, 5.8, -2.0);
  hills(g, -60);
  bake(g);
  return { scene, hv: 0.53, camH: 1.05 };
}

export const DESA_SETS = {
  kandangSapi: kandangSapiSet,
  dapurKampung: dapurKampungSet,
  halamanRumah: halamanRumahSet,
  kebunCabai: kebunCabaiSet,
  sawah: sawahSet,
  warung: warungSet,
  pasar: pasarSet,
};
export type DesaSetName = keyof typeof DESA_SETS;
