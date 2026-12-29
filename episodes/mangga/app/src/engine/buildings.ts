// Builder latar prosedural skala benar untuk film 3D cel/toon (patokan Lawu).
//
// Skala terkunci terhadap karakter tinggi ±1,85 (kepala besar manis):
// - tinggi dinding bangunan/ruang utama >= 2,2x karakter (>= 4,07; dipakai 4,2+)
// - tinggi pintu 2,2 (>= 1,15x karakter), lebar 1,12
// - jendela proporsional (sill ±1,1, tinggi 1,45-1,9 tergantung kind)
//
// buildBackground(entryOrId) membangun salah satu dari 100 entri
// BACKGROUND_CATALOG (backgroundCatalog.ts): eksterior = tanah/jalan/air +
// bangunan skala benar (fondasi, dinding ber-lubang pintu/jendela asli, atap
// bervariasi, teras) + properti khas kind; interior = lantai + dinding
// belakang/samping terbuka ke kamera + perabot khas. Pintu & jendela
// interaktif (engsel/geser) dengan collider lingkaran tanah ala render.ts:
// collider pintu adalah objek yang sama di array colliders, radiusnya
// menyusut saat pintu dibuka sehingga celah pintu benar-benar bebas dilewati.
// Deterministik dari seed entri (PRNG sendiri, tanpa Math.random bebas).
import * as THREE from 'three';
import { addInkOutline, makeCelMaterial } from './celMaterials';
import {
  BackgroundEntry,
  BackgroundKind,
  getBackgroundById,
} from './backgroundCatalog';

export const CHARACTER_HEIGHT = 1.85;
export const MIN_WALL_HEIGHT = CHARACTER_HEIGHT * 2.2; // 4,07
export const DOOR_HEIGHT = 2.2; // >= 1,15 x 1,85 = 2,13
export const DOOR_WIDTH = 1.12;

export interface Collider { x: number; z: number; r: number }
export interface SpawnPoint { x: number; z: number; ry: number }

export interface InteractiveDoor {
  group: THREE.Group;
  kind: 'hinge' | 'slide';
  /** 0 tertutup .. 1 terbuka penuh. Menggerakkan daun + collider. */
  setOpen(t: number): void;
  /** Posisi gagang saat ini di dunia (untuk tangan karakter / kamera). */
  handleWorldPos(): THREE.Vector3;
  /** Collider tanah saat tertutup; objek sama dengan yang ada di
   *  BuiltBackground.colliders, radius menyusut saat pintu dibuka. */
  collider: Collider;
  /** Celah pintu (pusat + radius bebas) yang terbuka saat setOpen(1). */
  opening: Collider;
  openAmount: number;
  width: number;
  height: number;
}

export interface InteractiveWindow {
  group: THREE.Group;
  kind: 'hinge' | 'slide';
  setOpen(t: number): void;
  handleWorldPos(): THREE.Vector3;
  /** Collider tanah di bawah jendela; menyusut saat dibuka (untuk melongok). */
  collider: Collider;
  openAmount: number;
  width: number;
  height: number;
  sillHeight: number;
}

export interface BuiltBackground {
  entry: BackgroundEntry;
  group: THREE.Group;
  doors: InteractiveDoor[];
  windows: InteractiveWindow[];
  colliders: Collider[];
  /** Titik muncul karakter di luar/depan latar, menghadap bangunan. */
  spawn: SpawnPoint;
  /** Titik muncul di dalam bangunan/ruang (eksterior: di dalam bangunan utama). */
  interiorSpawn?: SpawnPoint;
  description: string;
  metrics: {
    characterHeight: number;
    wallHeight: number;
    doorHeight: number;
    doorWidth: number;
    meshCount: number;
  };
}

// ---------------------------------------------------------------- PRNG
function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- konteks
interface Ctx {
  entry: BackgroundEntry;
  rng: () => number;
  group: THREE.Group;
  doors: InteractiveDoor[];
  windows: InteractiveWindow[];
  colliders: Collider[];
  wallHeight: number;
}
function rand(ctx: Ctx, min: number, max: number): number {
  return min + ctx.rng() * (max - min);
}
function pick<T>(ctx: Ctx, arr: readonly T[]): T {
  return arr[Math.floor(ctx.rng() * arr.length) % arr.length];
}
function addCollider(ctx: Ctx, x: number, z: number, r: number): Collider {
  const c: Collider = { x, z, r };
  ctx.colliders.push(c);
  return c;
}

// ---------------------------------------------------------------- material & mesh
const matCache = new Map<string, THREE.MeshToonMaterial>();
function mat(color: string, emissive = '', emissiveIntensity = 0, opacity = 1): THREE.MeshToonMaterial {
  const key = `${color}|${emissive}|${emissiveIntensity}|${opacity}`;
  let m = matCache.get(key);
  if (!m) {
    m = makeCelMaterial(color, {
      emissive: emissive || undefined,
      emissiveIntensity,
      transparent: opacity < 1,
      opacity,
      side: opacity < 1 ? THREE.DoubleSide : THREE.FrontSide,
    });
    matCache.set(key, m);
  }
  return m;
}
function glassMat(ctx: Ctx): THREE.MeshToonMaterial {
  const t = ctx.entry.time;
  if (t === 'malam') return mat('#ffd98a', '#ffb84d', 0.85, 0.92);
  if (t === 'senja') return mat('#ffc98a', '#ff9d4d', 0.45, 0.9);
  return mat('#bfe3f2', '#7fb8d8', 0.18, 0.82);
}

interface BoxOpts {
  ry?: number; rx?: number; rz?: number;
  outline?: boolean; shadow?: boolean;
  emissive?: string; emissiveIntensity?: number; opacity?: number;
}
function ink(mesh: THREE.Mesh, maxDim: number, minDim: number): void {
  if (minDim < 0.07 || maxDim > 17) return;
  const thickness = Math.min(1.09, Math.max(1.012, 1 + 0.09 / Math.max(0.3, maxDim)));
  addInkOutline(mesh, thickness);
}
function box(
  parent: THREE.Object3D, w: number, h: number, d: number, color: string,
  x: number, y: number, z: number, opts: BoxOpts = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    mat(color, opts.emissive, opts.emissiveIntensity, opts.opacity ?? 1),
  );
  mesh.position.set(x, y, z);
  mesh.rotation.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
  mesh.castShadow = opts.shadow !== false;
  mesh.receiveShadow = true;
  if (opts.outline !== false) ink(mesh, Math.max(w, h, d), Math.min(w, h, d));
  parent.add(mesh);
  return mesh;
}
function cyl(
  parent: THREE.Object3D, rTop: number, rBot: number, h: number, color: string,
  x: number, y: number, z: number,
  opts: BoxOpts & { seg?: number } = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(rTop, rBot, h, opts.seg ?? 12),
    mat(color, opts.emissive, opts.emissiveIntensity, opts.opacity ?? 1),
  );
  mesh.position.set(x, y, z);
  mesh.rotation.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
  mesh.castShadow = opts.shadow !== false;
  mesh.receiveShadow = true;
  if (opts.outline !== false) ink(mesh, Math.max(h, rBot * 2), Math.min(h, rBot * 2));
  parent.add(mesh);
  return mesh;
}
function cone(
  parent: THREE.Object3D, r: number, h: number, color: string,
  x: number, y: number, z: number, opts: BoxOpts & { seg?: number } = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.ConeGeometry(r, h, opts.seg ?? 10),
    mat(color, opts.emissive, opts.emissiveIntensity, opts.opacity ?? 1),
  );
  mesh.position.set(x, y, z);
  mesh.rotation.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
  mesh.castShadow = opts.shadow !== false;
  mesh.receiveShadow = true;
  if (opts.outline !== false) ink(mesh, Math.max(h, r * 2), Math.min(h, r * 2));
  parent.add(mesh);
  return mesh;
}
function sphere(
  parent: THREE.Object3D, r: number, color: string,
  x: number, y: number, z: number, opts: BoxOpts & { sy?: number } = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(r, 14, 10),
    mat(color, opts.emissive, opts.emissiveIntensity, opts.opacity ?? 1),
  );
  mesh.position.set(x, y, z);
  mesh.scale.y = opts.sy ?? 1;
  mesh.castShadow = opts.shadow !== false;
  mesh.receiveShadow = true;
  if (opts.outline !== false) ink(mesh, r * 2, r * 2);
  parent.add(mesh);
  return mesh;
}
function torus(
  parent: THREE.Object3D, r: number, tube: number, color: string,
  x: number, y: number, z: number, opts: BoxOpts = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.TorusGeometry(r, tube, 8, 18),
    mat(color, opts.emissive, opts.emissiveIntensity, opts.opacity ?? 1),
  );
  mesh.position.set(x, y, z);
  mesh.rotation.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
  mesh.castShadow = opts.shadow !== false;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Prisma atap pelana: bubungan sepanjang sumbu X. */
function prismRoof(
  parent: THREE.Object3D, w: number, h: number, d: number, color: string,
  x: number, y: number, z: number,
): THREE.Mesh {
  const hw = w / 2, hd = d / 2;
  const A = [-hw, 0, -hd], B = [hw, 0, -hd], C = [hw, 0, hd], D = [-hw, 0, hd];
  const E = [-hw, h, 0], F = [hw, h, 0];
  const tris = [
    ...D, ...C, ...F, ...D, ...F, ...E, // lereng depan
    ...B, ...A, ...E, ...B, ...E, ...F, // lereng belakang
    ...A, ...D, ...E, // segitiga kiri
    ...C, ...B, ...F, // segitiga kanan
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// ---------------------------------------------------------------- pintu & jendela interaktif
const DOOR_COLORS = ['#7c4a2d', '#5d7a4a', '#3e6b8a', '#9d4a3f', '#6b4e8a', '#2d6a4f'];

function makeDoor(
  ctx: Ctx, parent: THREE.Object3D, x: number, baseY: number, z: number, ry: number,
  kind: 'hinge' | 'slide', leafColor: string,
): InteractiveDoor {
  const W = DOOR_WIDTH, H = DOOR_HEIGHT;
  const group = new THREE.Group();
  group.position.set(x, baseY, z);
  group.rotation.y = ry;
  parent.add(group);
  const trim = ctx.entry.palette.trim;
  // kusen + ambang
  box(group, 0.16, H + 0.12, 0.34, trim, -(W / 2 + 0.08), (H + 0.12) / 2, 0);
  box(group, 0.16, H + 0.12, 0.34, trim, W / 2 + 0.08, (H + 0.12) / 2, 0);
  box(group, W + 0.48, 0.18, 0.36, trim, 0, H + 0.16, 0);
  box(group, W + 0.4, 0.08, 0.7, '#9a8c7a', 0, 0.04, 0.12, { outline: false });

  const leaf = new THREE.Group();
  let handle: THREE.Mesh;
  if (kind === 'hinge') {
    leaf.position.set(-W / 2, 0, 0);
    box(leaf, W, H, 0.1, leafColor, W / 2, H / 2, 0);
    box(leaf, W - 0.34, H * 0.34, 0.05, trim, W / 2, H * 0.72, 0.07, { outline: false });
    box(leaf, W - 0.34, H * 0.3, 0.05, trim, W / 2, H * 0.26, 0.07, { outline: false });
    const glass = box(leaf, W - 0.5, H * 0.24, 0.04, '#bfe3f2', W / 2, H * 0.72, 0.1,
      { outline: false, shadow: false, opacity: 0.85, emissive: '#7fb8d8', emissiveIntensity: 0.15 });
    glass.material = glassMat(ctx);
    handle = sphere(leaf, 0.085, '#e9c46a', W - 0.2, 1.05, 0.16);
    cyl(leaf, 0.035, 0.035, 0.16, '#8a6d3b', W - 0.2, 1.05, 0.07, { rx: Math.PI / 2, outline: false });
  } else {
    leaf.position.set(0, 0, 0.14);
    box(leaf, W, H, 0.09, leafColor, 0, H / 2, 0);
    box(leaf, W - 0.3, H * 0.4, 0.04, '#bfe3f2', 0, H * 0.68, 0.06,
      { outline: false, shadow: false, opacity: 0.85 }).material = glassMat(ctx);
    box(leaf, W - 0.34, H * 0.26, 0.05, trim, 0, H * 0.22, 0.06, { outline: false });
    handle = box(leaf, 0.07, 0.42, 0.07, '#e9c46a', W / 2 - 0.16, 1.05, 0.12);
    box(group, W * 2 + 0.3, 0.09, 0.12, '#5a5a5a', W * 0.45, H + 0.34, 0.14, { outline: false }); // rel geser
  }
  group.add(leaf);

  group.updateWorldMatrix(true, true);
  const world = new THREE.Vector3();
  group.getWorldPosition(world);
  const collider = addCollider(ctx, world.x, world.z, 0.62);
  const door: InteractiveDoor = {
    group, kind, collider,
    opening: { x: world.x, z: world.z, r: 0.62 },
    openAmount: 0, width: W, height: H,
    setOpen(t: number) {
      const c = Math.min(1, Math.max(0, t));
      door.openAmount = c;
      if (kind === 'hinge') leaf.rotation.y = -c * 1.9; // membuka ke depan (+z lokal)
      else leaf.position.x = c * W * 0.92; // geser menyamping di rel
      // celah bebas dilewati setelah terbuka > 65%: collider dicabut dari
      // array (radius kecil pun tetap mendorong karakter sejauh r + 0,36)
      collider.r = 0.02 + 0.6 * Math.max(0, 1 - c / 0.65);
      const idx = ctx.colliders.indexOf(collider);
      if (c > 0.65 && idx >= 0) ctx.colliders.splice(idx, 1);
      else if (c <= 0.65 && idx < 0) ctx.colliders.push(collider);
    },
    handleWorldPos() {
      handle.updateWorldMatrix(true, false);
      return handle.getWorldPosition(new THREE.Vector3());
    },
  };
  ctx.doors.push(door);
  return door;
}

function makeWindow(
  ctx: Ctx, parent: THREE.Object3D, x: number, sillY: number, z: number, ry: number,
  kind: 'hinge' | 'slide', w: number, h: number, opts: { curtain?: boolean; flowerBox?: boolean } = {},
): InteractiveWindow {
  const group = new THREE.Group();
  group.position.set(x, sillY, z);
  group.rotation.y = ry;
  parent.add(group);
  const trim = ctx.entry.palette.trim;
  box(group, 0.14, h + 0.1, 0.3, trim, -(w / 2 + 0.07), h / 2, 0);
  box(group, 0.14, h + 0.1, 0.3, trim, w / 2 + 0.07, h / 2, 0);
  box(group, w + 0.42, 0.15, 0.34, trim, 0, h + 0.1, 0);
  box(group, w + 0.46, 0.12, 0.44, trim, 0, -0.06, 0.05); // ambang jendela
  if (opts.flowerBox) {
    box(group, w * 0.9, 0.22, 0.3, '#7c4a2d', 0, -0.24, 0.22);
    for (let i = 0; i < 5; i++) {
      sphere(group, 0.11, pick(ctx, ['#e76f51', '#f4d35e', '#ef476f', '#ffffff']),
        -w * 0.36 + i * w * 0.18, -0.08, 0.24, { outline: false });
    }
  }
  const leaf = new THREE.Group();
  let handle: THREE.Mesh;
  const buildLeaf = (cx: number) => {
    const glass = box(leaf, w - 0.08, h - 0.08, 0.045, '#bfe3f2', cx, h / 2, 0,
      { outline: false, shadow: false, opacity: 0.85 });
    glass.material = glassMat(ctx);
    box(leaf, 0.07, h, 0.08, trim, cx, h / 2, 0.03, { outline: false }); // palang tengah
    box(leaf, w, 0.07, 0.08, trim, cx, h / 2, 0.03, { outline: false });
    box(leaf, w, 0.09, 0.09, trim, cx, 0.045, 0.02, { outline: false });
    box(leaf, w, 0.09, 0.09, trim, cx, h - 0.045, 0.02, { outline: false });
    if (opts.curtain) {
      const cCol = pick(ctx, ['#ef476f', '#ffd166', '#06d6a0', '#f4f1de']);
      box(leaf, w * 0.24, h * 0.92, 0.04, cCol, cx - w * 0.36, h / 2, -0.07, { outline: false });
      box(leaf, w * 0.24, h * 0.92, 0.04, cCol, cx + w * 0.36, h / 2, -0.07, { outline: false });
    }
  };
  if (kind === 'hinge') {
    leaf.position.set(-w / 2, 0, 0);
    buildLeaf(w / 2);
    handle = sphere(leaf, 0.07, '#e9c46a', w - 0.14, h * 0.48, 0.13);
  } else {
    leaf.position.set(0, 0, 0.1);
    buildLeaf(0);
    handle = box(leaf, 0.06, 0.34, 0.06, '#e9c46a', w / 2 - 0.13, h * 0.48, 0.1);
    box(group, w * 2, 0.07, 0.1, '#5a5a5a', w * 0.45, h + 0.24, 0.1, { outline: false });
  }
  group.add(leaf);

  group.updateWorldMatrix(true, true);
  const world = new THREE.Vector3();
  group.getWorldPosition(world);
  const collider = addCollider(ctx, world.x, world.z, 0.34);
  const win: InteractiveWindow = {
    group, kind, collider, openAmount: 0, width: w, height: h, sillHeight: sillY,
    setOpen(t: number) {
      const c = Math.min(1, Math.max(0, t));
      win.openAmount = c;
      if (kind === 'hinge') leaf.rotation.y = -c * 1.25; // membuka keluar, bisa melongok
      else leaf.position.x = c * w * 0.85;
      collider.r = 0.02 + 0.32 * Math.max(0, 1 - c / 0.65);
      const idx = ctx.colliders.indexOf(collider);
      if (c > 0.65 && idx >= 0) ctx.colliders.splice(idx, 1);
      else if (c <= 0.65 && idx < 0) ctx.colliders.push(collider);
    },
    handleWorldPos() {
      handle.updateWorldMatrix(true, false);
      return handle.getWorldPosition(new THREE.Vector3());
    },
  };
  ctx.windows.push(win);
  return win;
}

// ---------------------------------------------------------------- dinding ber-lubang & atap
interface Opening { x: number; w: number; y0: number; y1: number }
/** Dinding bidang XY (menghadap +z) dengan lubang pintu/jendela sungguhan. */
function wallWithOpenings(
  parent: THREE.Object3D, width: number, height: number, thick: number,
  color: string, openings: Opening[], z: number, baseY = 0,
): void {
  const sorted = [...openings].sort((a, b) => a.x - b.x);
  let cursor = -width / 2;
  for (const o of sorted) {
    const left = o.x - o.w / 2, right = o.x + o.w / 2;
    if (left > cursor + 0.02) {
      box(parent, left - cursor, height, thick, color, (cursor + left) / 2, baseY + height / 2, z);
    }
    if (o.y0 > 0.02) box(parent, o.w, o.y0, thick, color, o.x, baseY + o.y0 / 2, z);
    if (o.y1 < height - 0.02) {
      box(parent, o.w, height - o.y1, thick, color, o.x, baseY + (o.y1 + height) / 2, z);
    }
    cursor = Math.max(cursor, right);
  }
  if (cursor < width / 2 - 0.02) {
    box(parent, width / 2 - cursor, height, thick, color, (cursor + width / 2) / 2, baseY + height / 2, z);
  }
}

function buildRoof(
  ctx: Ctx, parent: THREE.Object3D, w: number, d: number, wallTopY: number,
  roofStyle = ctx.entry.roofStyle, palette = ctx.entry.palette,
): void {
  const y = wallTopY;
  switch (roofStyle) {
    case 'pelana': {
      const rh = 1.55 + w * 0.07;
      prismRoof(parent, w + 1.0, rh, d + 1.0, palette.roof, 0, y, 0);
      box(parent, w + 1.05, 0.16, 0.3, palette.trim, 0, y + rh + 0.02, 0, { outline: false });
      break;
    }
    case 'limasan':
    case 'joglo': {
      const tiers = roofStyle === 'joglo'
        ? [{ s: 1.0, h: 1.5 }, { s: 0.58, h: 1.7 }]
        : [{ s: 1.0, h: 2.1 }];
      let ty = y;
      for (const tier of tiers) {
        const rw = (w + 1.0) * tier.s, rd = (d + 1.0) * tier.s;
        const pyr = cyl(parent, 0.32, 1, tier.h, palette.roof, 0, ty + tier.h / 2, 0,
          { seg: 4, ry: Math.PI / 4, outline: false });
        pyr.scale.set(rw / Math.SQRT2, 1, rd / Math.SQRT2);
        ty += tier.h * 0.82;
      }
      sphere(parent, 0.22, palette.trim, 0, ty + 0.35, 0);
      break;
    }
    case 'datar': {
      box(parent, w + 0.6, 0.3, d + 0.6, palette.roof, 0, y + 0.15, 0);
      const ph = 0.5, pt = 0.18;
      box(parent, w + 0.6, ph, pt, palette.wall, 0, y + 0.3 + ph / 2, (d + 0.6) / 2 - pt / 2);
      box(parent, w + 0.6, ph, pt, palette.wall, 0, y + 0.3 + ph / 2, -(d + 0.6) / 2 + pt / 2);
      box(parent, pt, ph, d + 0.6, palette.wall, (w + 0.6) / 2 - pt / 2, y + 0.3 + ph / 2, 0);
      box(parent, pt, ph, d + 0.6, palette.wall, -(w + 0.6) / 2 + pt / 2, y + 0.3 + ph / 2, 0);
      if (ctx.rng() < 0.6) cyl(parent, 0.55, 0.55, 1.0, '#5a7a8a', w * 0.3, y + 0.8, -d * 0.25); // tandon air
      break;
    }
    case 'miring': {
      const slab = box(parent, w + 1.0, 0.16, d + 1.6, palette.roof, 0, y + 0.72, 0.25, { rx: 0.3 });
      slab.castShadow = true;
      box(parent, w + 1.0, 0.34, 0.1, palette.trim, 0, y + 0.18, d / 2 + 0.95, { outline: false });
      break;
    }
    case 'kerucut': {
      const r = Math.max(w, d) * 0.66;
      cone(parent, r, 2.9, palette.roof, 0, y + 1.45, 0, { seg: 12 });
      sphere(parent, 0.24, palette.trim, 0, y + 3.05, 0);
      break;
    }
    case 'melengkung': {
      const R = (d + 0.9) / 2;
      const geo = new THREE.CylinderGeometry(R, R, w + 0.9, 16, 1, true, 0, Math.PI);
      const shell = new THREE.Mesh(geo, new THREE.MeshToonMaterial({
        color: palette.roof, side: THREE.DoubleSide,
      }));
      shell.rotation.z = Math.PI / 2;
      shell.scale.y = 1; // sumbu silinder jadi X setelah rotasi z
      shell.position.set(0, y, 0);
      shell.castShadow = true;
      shell.receiveShadow = true;
      // pipihkan kubah: skala pada sumbu dunia Y lewat grup pembungkus
      const wrap = new THREE.Group();
      wrap.scale.y = 0.58;
      wrap.position.y = y * (1 - 0.58);
      wrap.add(shell);
      parent.add(wrap);
      for (const sx of [-1, 1]) {
        const cap = new THREE.Mesh(
          new THREE.CircleGeometry(R, 16, 0, Math.PI), mat(palette.wall));
        cap.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
        cap.scale.y = 0.58;
        cap.position.set(sx * (w / 2), y, 0);
        cap.castShadow = true;
        parent.add(cap);
      }
      break;
    }
    case 'tanpa':
      break;
  }
}

// ---------------------------------------------------------------- bangunan eksterior skala benar
interface BuildingSize { w: number; d: number; wallH: number; porch: boolean; sign: boolean }
const BUILDING_SIZES: Partial<Record<BackgroundKind, BuildingSize>> = {
  kantor_desa: { w: 12, d: 6.5, wallH: 4.5, porch: true, sign: true },
  kantor: { w: 12, d: 6.5, wallH: 4.5, porch: true, sign: true },
  balai_desa: { w: 12, d: 7, wallH: 4.6, porch: true, sign: true },
  sekolah: { w: 15, d: 7, wallH: 4.6, porch: true, sign: true },
  puskesmas: { w: 12, d: 6.5, wallH: 4.5, porch: true, sign: true },
  musholla: { w: 10, d: 7, wallH: 4.6, porch: true, sign: false },
  pasar: { w: 13, d: 6, wallH: 4.4, porch: true, sign: true },
  warung: { w: 8.5, d: 5.5, wallH: 4.25, porch: true, sign: true },
  toko: { w: 9, d: 6, wallH: 4.35, porch: true, sign: true },
  bengkel: { w: 11, d: 7, wallH: 4.6, porch: false, sign: true },
  terminal: { w: 15, d: 7, wallH: 4.8, porch: true, sign: true },
  stasiun: { w: 14, d: 6.5, wallH: 4.6, porch: true, sign: true },
  rumah: { w: 9, d: 6, wallH: 4.25, porch: true, sign: false },
  rumah_panggung: { w: 8.5, d: 6, wallH: 4.25, porch: true, sign: false },
  pos_ronda: { w: 6.5, d: 5, wallH: 4.2, porch: true, sign: false },
  perpustakaan: { w: 10, d: 6, wallH: 4.4, porch: true, sign: true },
  pelabuhan: { w: 11, d: 6.5, wallH: 4.5, porch: true, sign: true },
  dermaga: { w: 7, d: 5, wallH: 4.2, porch: true, sign: false },
  kapal: { w: 8, d: 5, wallH: 4.2, porch: false, sign: false },
  yacht: { w: 7.5, d: 4.6, wallH: 4.2, porch: false, sign: false },
  pesiar: { w: 13, d: 6, wallH: 4.6, porch: false, sign: true },
};
const DEFAULT_SIZE: BuildingSize = { w: 8, d: 5.5, wallH: 4.25, porch: true, sign: false };

interface BuiltBuilding { group: THREE.Group; w: number; d: number; wallH: number; frontZ: number; doorXs: number[] }

/** Bangunan utama: fondasi, dinding depan ber-lubang asli, pintu/jendela
 *  interaktif sesuai katalog, atap, teras, papan nama polos (tanpa tulisan),
 *  interior sederhana terlihat dari pintu, collider perimeter bercelah pintu. */
function buildBuilding(
  ctx: Ctx, cx: number, cz: number,
  opts: { size?: BuildingSize; stiltH?: number; baseY?: number } = {},
): BuiltBuilding {
  const entry = ctx.entry;
  const size = opts.size ?? BUILDING_SIZES[entry.kind] ?? DEFAULT_SIZE;
  const stiltH = opts.stiltH ?? 0;
  const baseY = (opts.baseY ?? 0) + stiltH;
  const w = Math.min(16.5, Math.max(size.w, entry.windows * 1.85 + 2.6, entry.doors * 2.7 + 2.2));
  const d = size.d;
  const wallH = Math.max(MIN_WALL_HEIGHT + 0.1, size.wallH);
  ctx.wallHeight = Math.max(ctx.wallHeight, wallH);
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  ctx.group.add(g);
  const pal = entry.palette;
  const frontZ = d / 2;

  // fondasi / lantai / tiang panggung
  if (stiltH > 0) {
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) {
      cyl(g, 0.16, 0.2, stiltH, '#6b4a2f', sx * (w / 2 - 0.5), stiltH / 2, sz * (d / 2 - 0.5));
      addCollider(ctx, cx + sx * (w / 2 - 0.5), cz + sz * (d / 2 - 0.5), 0.34);
    }
    box(g, w + 0.5, 0.22, d + 0.5, '#8a6243', 0, stiltH - 0.11, 0);
  } else {
    box(g, w + 0.7, 0.42, d + 0.7, '#9a8c7a', 0, baseY + 0.21, 0); // fondasi batu
    box(g, w - 0.2, 0.1, d - 0.2, '#c9a87c', 0, baseY + 0.45, 0, { outline: false }); // lantai dalam
  }
  const floorY = baseY + (stiltH > 0 ? 0 : 0.42);

  // posisi pintu
  const doorXs: number[] = [];
  if (entry.doors === 1) {
    const centerKinds: BackgroundKind[] = ['kantor_desa', 'kantor', 'balai_desa', 'sekolah',
      'puskesmas', 'musholla', 'warung', 'toko', 'terminal', 'stasiun', 'pasar', 'bengkel'];
    doorXs.push(centerKinds.includes(entry.kind) ? 0 : -w * 0.22);
  } else {
    for (let i = 0; i < entry.doors; i++) {
      doorXs.push(-w / 2 + 1.7 + (i * (w - 3.4)) / Math.max(1, entry.doors - 1));
    }
  }

  // ukuran & posisi jendela: depan sebanyak muat, sisanya di dinding samping
  const etalase = entry.kind === 'toko' || entry.kind === 'warung';
  const winW = etalase ? 1.7 : entry.kind === 'sekolah' ? 1.35 : 1.2;
  const winH = etalase ? 1.9 : entry.kind === 'sekolah' ? 1.8 : 1.5;
  const sill = etalase ? 0.72 : 1.12;
  const frontCapacity = Math.max(1, Math.floor((w - 2.6) / (winW + 0.85)));
  const frontWins = Math.min(entry.windows, frontCapacity);
  const winXs: number[] = [];
  {
    // jarak pusat minimum keras: jendela tidak boleh menimpa kusen pintu
    const minDoorDist = (winW + DOOR_WIDTH) / 2 + 0.42;
    const candidates: number[] = [];
    for (let x = -w / 2 + 1.15; x <= w / 2 - 1.15; x += 0.3) {
      if (doorXs.every((dx) => Math.abs(x - dx) >= minDoorDist)) candidates.push(x);
    }
    for (let n = 0; n < frontWins && candidates.length; n++) {
      let best = candidates[0], bestScore = -1;
      for (const c of candidates) {
        const score = Math.min(
          ...doorXs.map((dx) => Math.abs(c - dx)),
          ...winXs.map((wx) => Math.abs(c - wx)),
          3,
        );
        if (score > bestScore) { bestScore = score; best = c; }
      }
      winXs.push(best);
      for (let i = candidates.length - 1; i >= 0; i--) {
        if (Math.abs(candidates[i] - best) < winW + 0.45) candidates.splice(i, 1);
      }
    }
    winXs.sort((a, b) => a - b);
  }
  const sideWins = entry.windows - winXs.length;

  // dinding: belakang & samping solid, depan ber-lubang
  const thick = 0.26;
  box(g, w, wallH, thick, pal.wall, 0, floorY + wallH / 2, -frontZ + thick / 2);
  box(g, thick, wallH, d, pal.wall, -w / 2 + thick / 2, floorY + wallH / 2, 0);
  box(g, thick, wallH, d, pal.wall, w / 2 - thick / 2, floorY + wallH / 2, 0);
  const openings: Opening[] = [
    ...doorXs.map((x) => ({ x, w: DOOR_WIDTH + 0.06, y0: 0, y1: DOOR_HEIGHT + 0.04 })),
    ...winXs.map((x) => ({ x, w: winW + 0.06, y0: sill, y1: sill + winH })),
  ];
  wallWithOpenings(g, w, wallH, thick, pal.wall, openings, frontZ - thick / 2, floorY);
  // lisplang / ring balok trim di puncak dinding
  box(g, w + 0.24, 0.24, d + 0.24, pal.trim, 0, floorY + wallH - 0.05, 0, { outline: false });

  // pintu & jendela interaktif (jenis engsel/geser bergilir deterministik)
  const doorColor = pick(ctx, DOOR_COLORS);
  doorXs.forEach((x, i) => {
    const kind = (entry.seed + i) % 3 === 2 ? 'slide' : 'hinge';
    makeDoor(ctx, g, x, floorY, frontZ, 0, kind, doorColor);
    // tangga masuk
    const steps = stiltH > 0 ? 5 : 2;
    for (let s = 0; s < steps; s++) {
      box(g, 1.7, 0.16, 0.42, stiltH > 0 ? '#8a6243' : '#9a8c7a',
        x, floorY - 0.12 - s * ((floorY) / steps), frontZ + 0.35 + s * 0.4, { outline: false });
    }
  });
  winXs.forEach((x, i) => {
    const kind = (entry.seed + i) % 3 === 1 ? 'slide' : 'hinge';
    makeWindow(ctx, g, x, floorY + sill, frontZ, 0, kind, winW, winH,
      { curtain: entry.kind === 'rumah' || entry.kind === 'rumah_panggung', flowerBox: ctx.rng() < 0.45 });
  });
  const sideSlots: [number, number][] = [[1, -d / 3], [-1, -d / 3], [1, d / 3], [-1, d / 3], [1, 0], [-1, 0]];
  for (let i = 0; i < sideWins; i++) {
    const [side, zPos] = sideSlots[i % sideSlots.length];
    // panel gelap di balik kaca samping agar terbaca sebagai bukaan
    box(g, 0.08, winH, winW, '#263238', side * (w / 2 - 0.02), floorY + sill + winH / 2, zPos, { outline: false });
    makeWindow(ctx, g, side * (w / 2 + 0.02), floorY + sill, zPos, side * Math.PI / 2,
      i % 2 ? 'slide' : 'hinge', winW, winH, {});
  }

  buildRoof(ctx, g, w, d, floorY + wallH);

  // teras: lantai, tiang, atap miring kecil
  if (size.porch) {
    const pz = frontZ + 0.95;
    box(g, w * 0.92, 0.24, 1.9, '#b09a7d', 0, Math.max(0.12, floorY - 0.18), pz, { outline: false });
    const postXs = [-w * 0.42, w * 0.42];
    if (w > 11) postXs.push(-w * 0.14, w * 0.14);
    for (const px of postXs) {
      if (doorXs.some((dx) => Math.abs(px - dx) < 1.0)) continue;
      cyl(g, 0.11, 0.13, floorY + wallH - 0.55, pal.trim, px, (floorY + wallH - 0.55) / 2, frontZ + 1.7);
      addCollider(ctx, cx + px, cz + frontZ + 1.7, 0.3);
    }
    box(g, w * 0.96, 0.14, 2.3, pal.roof, 0, floorY + wallH - 0.62, frontZ + 0.95, { rx: 0.22 });
  }

  // papan nama polos bergaris abstrak (tanpa tulisan terbaca)
  if (size.sign) {
    const sx = doorXs[0];
    box(g, 3.0, 0.62, 0.12, pal.trim, sx, floorY + DOOR_HEIGHT + 0.85, frontZ + 0.14);
    box(g, 2.2, 0.16, 0.05, pal.roof, sx, floorY + DOOR_HEIGHT + 0.95, frontZ + 0.22, { outline: false });
    box(g, 1.5, 0.13, 0.05, pal.roof, sx, floorY + DOOR_HEIGHT + 0.72, frontZ + 0.22, { outline: false });
  }

  // interior sederhana terlihat lewat pintu/jendela terbuka
  box(g, 1.8, 0.12, 0.9, '#8a6243', w * 0.22, floorY + 0.85, -0.4);
  box(g, 0.12, 0.85, 0.12, '#6b4a2f', w * 0.22 - 0.75, floorY + 0.42, -0.4);
  box(g, 0.12, 0.85, 0.12, '#6b4a2f', w * 0.22 + 0.75, floorY + 0.42, -0.4);
  sphere(g, 0.17, '#ffd98a', 0, floorY + wallH - 0.75, 0,
    { emissive: '#ffb84d', emissiveIntensity: entry.time === 'malam' ? 1.2 : 0.35, outline: false });
  cyl(g, 0.03, 0.03, 0.7, '#444444', 0, floorY + wallH - 0.35, 0, { outline: false });

  // collider perimeter: celah hanya di pintu (ditutup collider pintu saat tertutup)
  const step = 0.85;
  for (let x = -w / 2; x <= w / 2 + 0.01; x += step) {
    if (!doorXs.some((dx) => Math.abs(x - dx) < 1.18)) {
      addCollider(ctx, cx + x, cz + frontZ, 0.45);
    }
    addCollider(ctx, cx + x, cz - frontZ, 0.45);
  }
  for (let z = -frontZ + step; z <= frontZ - step + 0.01; z += step) {
    addCollider(ctx, cx - w / 2, cz + z, 0.45);
    addCollider(ctx, cx + w / 2, cz + z, 0.45);
  }
  return { group: g, w, d, wallH, frontZ, doorXs };
}

/** Rumah/bangunan latar dekoratif sederhana (jalan kota/desa), skala sama. */
function buildSideHouse(ctx: Ctx, cx: number, cz: number, wallColor: string, roofColor: string, tall = 0): void {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  ctx.group.add(g);
  const w = rand(ctx, 6.5, 8), d = 5.5, wallH = 4.3 + tall;
  box(g, w, wallH, d, wallColor, 0, wallH / 2, 0);
  buildRoof(ctx, g, w, d, wallH,
    tall > 1 ? 'datar' : pick(ctx, ['pelana', 'limasan'] as const),
    { ...ctx.entry.palette, roof: roofColor, wall: wallColor });
  // pintu + jendela permukaan (dekoratif, bukan interaktif)
  box(g, DOOR_WIDTH, DOOR_HEIGHT, 0.1, pick(ctx, DOOR_COLORS), -w * 0.22, DOOR_HEIGHT / 2, d / 2 + 0.03);
  const rows = tall > 1 ? 2 : 1;
  for (let r = 0; r < rows; r++) {
    for (const wx of [-w * 0.32, 0, w * 0.32]) {
      if (r === 0 && Math.abs(wx + w * 0.22) < 1.2) continue;
      const glass = box(g, 1.1, 1.4, 0.08, '#bfe3f2', wx, 1.85 + r * 2.6, d / 2 + 0.03,
        { outline: false, shadow: false, opacity: 0.9 });
      glass.material = glassMat(ctx);
      box(g, 1.3, 0.12, 0.12, '#ffffff', wx, 2.62 + r * 2.6, d / 2 + 0.04, { outline: false });
    }
  }
  for (let x = -w / 2; x <= w / 2; x += 0.9) {
    addCollider(ctx, cx + x, cz + d / 2, 0.45);
    addCollider(ctx, cx + x, cz - d / 2, 0.45);
  }
  addCollider(ctx, cx - w / 2, cz, 0.6);
  addCollider(ctx, cx + w / 2, cz, 0.6);
}

// ---------------------------------------------------------------- properti eksterior
type PropFn = (ctx: Ctx, x: number, z: number, ry: number) => void;

function tree(ctx: Ctx, x: number, z: number, pine = false): void {
  const g = new THREE.Group(); g.position.set(x, 0, z); ctx.group.add(g);
  const s = rand(ctx, 0.9, 1.35);
  cyl(g, 0.16 * s, 0.24 * s, 1.9 * s, '#6b4a2f', 0, 0.95 * s, 0);
  if (pine) {
    const greens = ['#2d6a4f', '#40916c', '#1b4332'];
    for (let i = 0; i < 3; i++) {
      cone(g, (1.45 - i * 0.34) * s, 1.9 * s, greens[i % 3], 0, (2.1 + i * 1.05) * s, 0, { seg: 9 });
    }
  } else {
    const greens = ['#588157', '#74a662', '#3a7d44', '#95b873'];
    sphere(g, 1.35 * s, pick(ctx, greens), 0, 3.0 * s, 0, { sy: 0.92 });
    sphere(g, 0.95 * s, pick(ctx, greens), 0.85 * s, 2.5 * s, 0.3 * s);
    sphere(g, 0.85 * s, pick(ctx, greens), -0.8 * s, 2.65 * s, -0.25 * s);
  }
  addCollider(ctx, x, z, 0.42);
}
function bench(ctx: Ctx, x: number, z: number, ry: number): void {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; ctx.group.add(g);
  box(g, 1.9, 0.12, 0.55, '#8a6243', 0, 0.55, 0);
  box(g, 1.9, 0.5, 0.1, '#8a6243', 0, 0.95, -0.26, { rx: -0.16 });
  box(g, 0.12, 0.55, 0.5, '#5d4037', -0.8, 0.27, 0);
  box(g, 0.12, 0.55, 0.5, '#5d4037', 0.8, 0.27, 0);
  addCollider(ctx, x, z, 0.62);
}
function lampPost(ctx: Ctx, x: number, z: number): void {
  const g = new THREE.Group(); g.position.set(x, 0, z); ctx.group.add(g);
  cyl(g, 0.07, 0.1, 3.4, '#3a444e', 0, 1.7, 0);
  const glow = ctx.entry.time === 'malam' || ctx.entry.time === 'senja';
  sphere(g, 0.24, '#ffd98a', 0, 3.55, 0,
    { emissive: '#ffb84d', emissiveIntensity: glow ? 1.4 : 0.25, outline: false });
  cone(g, 0.42, 0.3, '#2d6a4f', 0, 3.85, 0, { seg: 9 });
  addCollider(ctx, x, z, 0.3);
}
function crate(ctx: Ctx, x: number, z: number, ry: number, y = 0): void {
  box(ctx.group, 0.85, 0.85, 0.85, pick(ctx, ['#b08968', '#a98467', '#c9a87c']), x, y + 0.43, z, { ry });
  box(ctx.group, 0.9, 0.1, 0.9, '#7c5a3a', x, y + 0.85, z, { ry, outline: false });
}
function vehicle(ctx: Ctx, x: number, z: number, ry: number, kind: 'mobil' | 'bus' | 'ambulans'): void {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; ctx.group.add(g);
  const bus = kind === 'bus';
  const L = bus ? 7.2 : 3.9, W = bus ? 2.3 : 1.85, H = bus ? 2.5 : 1.15;
  const bodyCol = kind === 'ambulans' ? '#ffffff'
    : pick(ctx, ['#e63946', '#457b9d', '#f4a261', '#2a9d8f', '#e9c46a', '#6d6875']);
  box(g, L, H, W, bodyCol, 0, 0.55 + H / 2, 0);
  if (bus) {
    const glass = box(g, L - 0.7, 0.85, W + 0.06, '#bfe3f2', 0, 2.15, 0,
      { outline: false, shadow: false, opacity: 0.9 });
    glass.material = glassMat(ctx);
    box(g, L, 0.35, W + 0.04, '#f8f9fa', 0, 0.95, 0, { outline: false });
  } else {
    const cab = box(g, L * 0.52, 0.85, W - 0.25, bodyCol, -0.15, 0.55 + H + 0.4, 0);
    cab.castShadow = true;
    const glass = box(g, L * 0.46, 0.6, W - 0.16, '#bfe3f2', -0.15, 0.55 + H + 0.42, 0,
      { outline: false, shadow: false, opacity: 0.9 });
    glass.material = glassMat(ctx);
    if (kind === 'ambulans') {
      box(g, 0.55, 0.18, 0.06, '#e63946', 0.9, 1.25, W / 2 + 0.03, { outline: false });
      box(g, 0.18, 0.55, 0.06, '#e63946', 0.9, 1.25, W / 2 + 0.03, { outline: false });
    }
  }
  for (const wx of [-L / 2 + 0.85, L / 2 - 0.85]) for (const wz of [-W / 2, W / 2]) {
    cyl(g, bus ? 0.52 : 0.42, bus ? 0.52 : 0.42, 0.3, '#22262b', wx, bus ? 0.52 : 0.42, wz,
      { rx: Math.PI / 2 });
    cyl(g, 0.2, 0.2, 0.32, '#ced4da', wx, bus ? 0.52 : 0.42, wz, { rx: Math.PI / 2, outline: false });
  }
  sphere(g, 0.13, '#fff3b0', L / 2 + 0.02, 0.95, -W / 2 + 0.35,
    { emissive: '#ffd166', emissiveIntensity: ctx.entry.time === 'malam' ? 1.2 : 0.3, outline: false });
  sphere(g, 0.13, '#fff3b0', L / 2 + 0.02, 0.95, W / 2 - 0.35,
    { emissive: '#ffd166', emissiveIntensity: ctx.entry.time === 'malam' ? 1.2 : 0.3, outline: false });
  addCollider(ctx, x, z, bus ? 2.6 : 1.7);
  if (bus) { addCollider(ctx, x - 2.4, z, 1.5); addCollider(ctx, x + 2.4, z, 1.5); }
}
function motorbike(ctx: Ctx, x: number, z: number, ry: number): void {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; ctx.group.add(g);
  const col = pick(ctx, ['#e63946', '#22262b', '#457b9d', '#f4a261']);
  box(g, 1.5, 0.42, 0.42, col, 0, 0.72, 0, { rz: 0.06 });
  box(g, 0.85, 0.16, 0.4, '#22262b', -0.3, 1.02, 0);
  cyl(g, 0.05, 0.05, 0.8, '#6c757d', 0.72, 1.05, 0, { rz: -0.5, outline: false });
  box(g, 0.08, 0.08, 0.72, '#22262b', 0.9, 1.38, 0, { outline: false });
  for (const wx of [-0.78, 0.82]) {
    torus(g, 0.36, 0.11, '#22262b', wx, 0.4, 0);
    cyl(g, 0.09, 0.09, 0.14, '#ced4da', wx, 0.4, 0, { rx: Math.PI / 2, outline: false });
  }
  addCollider(ctx, x, z, 0.75);
}
function bicycle(ctx: Ctx, x: number, z: number, ry: number): void {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; ctx.group.add(g);
  const col = pick(ctx, ['#2a9d8f', '#e76f51', '#457b9d']);
  for (const wx of [-0.62, 0.62]) torus(g, 0.4, 0.045, '#333a42', wx, 0.42, 0);
  cyl(g, 0.04, 0.04, 1.15, col, 0, 0.78, 0, { rz: Math.PI / 2 - 0.18, outline: false });
  cyl(g, 0.04, 0.04, 0.75, col, -0.42, 0.72, 0, { rz: 0.5, outline: false });
  box(g, 0.42, 0.09, 0.3, '#6b4a2f', -0.48, 1.12, 0, { outline: false });
  box(g, 0.07, 0.07, 0.62, '#333a42', 0.66, 1.18, 0, { outline: false });
  box(g, 0.5, 0.36, 0.42, '#c9a87c', 0.78, 0.82, 0); // keranjang
  addCollider(ctx, x, z, 0.6);
}
function stall(ctx: Ctx, x: number, z: number, ry: number): void {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; ctx.group.add(g);
  box(g, 2.6, 0.14, 1.3, '#8a6243', 0, 0.95, 0);
  for (const px of [-1.15, 1.15]) for (const pz of [-0.5, 0.5]) {
    cyl(g, 0.06, 0.06, 2.5, '#6b4a2f', px, 1.25, pz, { outline: false });
  }
  const stripeA = pick(ctx, ['#e76f51', '#2a9d8f', '#e9c46a', '#ef476f']);
  for (let i = 0; i < 5; i++) {
    box(g, 0.62, 0.08, 1.9, i % 2 ? '#f8f5ee' : stripeA, -1.24 + i * 0.62, 2.62, 0.08,
      { rx: 0.24, outline: false });
  }
  const goods = ['#e63946', '#f4a261', '#e9c46a', '#74a662', '#ef476f', '#ffffff'];
  for (let i = 0; i < 7; i++) {
    sphere(g, rand(ctx, 0.14, 0.22), pick(ctx, goods), -1.05 + i * 0.35, 1.16, rand(ctx, -0.35, 0.35),
      { outline: false });
  }
  box(g, 0.8, 0.6, 0.8, '#b08968', -0.8, 0.3, 0.85);
  box(g, 0.8, 0.6, 0.8, '#a98467', 0.85, 0.3, 0.85);
  addCollider(ctx, x, z, 1.25);
}
function boat(ctx: Ctx, x: number, z: number, ry: number, big = false): void {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; ctx.group.add(g);
  const L = big ? 8.5 : 4.6, W = big ? 2.8 : 1.7;
  const hullCol = pick(ctx, ['#2a9d8f', '#e76f51', '#457b9d', '#f4f1de']);
  box(g, L * 0.78, 0.95, W, hullCol, -L * 0.08, 0.62, 0);
  const bow = cone(g, W / 2, L * 0.34, hullCol, L * 0.42, 0.62, 0, { rz: -Math.PI / 2, seg: 4 });
  bow.scale.z = 0.62;
  box(g, L * 0.8, 0.14, W + 0.18, '#8a6243', -L * 0.06, 1.16, 0, { outline: false });
  box(g, L * 0.3, 1.15, W * 0.72, '#f8f5ee', -L * 0.18, 1.8, 0); // kabin kecil
  const glass = box(g, L * 0.3, 0.45, W * 0.74, '#bfe3f2', -L * 0.18, 2.05, 0,
    { outline: false, shadow: false, opacity: 0.9 });
  glass.material = glassMat(ctx);
  cyl(g, 0.06, 0.08, big ? 4.6 : 3.4, '#6b4a2f', L * 0.18, 2.6, 0, { outline: false });
  sphere(g, 0.15, '#ffd98a', L * 0.18, big ? 4.95 : 4.35, 0,
    { emissive: '#ffb84d', emissiveIntensity: 0.9, outline: false });
  torus(g, 0.34, 0.11, '#e63946', -L * 0.18, 1.75, W * 0.42);
  addCollider(ctx, x, z, big ? 2.8 : 1.8);
}

const EXTERIOR_PROPS: Record<string, PropFn> = {
  pohon: (c, x, z) => tree(c, x, z),
  pinus: (c, x, z) => tree(c, x, z, true),
  pohon_kelapa: (c, x, z) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); c.group.add(g);
    let px = 0;
    for (let i = 0; i < 4; i++) {
      cyl(g, 0.14, 0.18, 1.3, '#8a7a5c', px, 0.65 + i * 1.2, 0, { rz: -0.13 });
      px += 0.17;
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const frond = cone(g, 0.32, 2.3, '#40916c', px + Math.cos(a) * 0.95, 5.25, Math.sin(a) * 0.95,
        { seg: 6, outline: false });
      frond.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15);
      frond.scale.z = 0.35;
    }
    sphere(g, 0.2, '#6b4a2f', px, 4.95, 0.18);
    sphere(g, 0.18, '#6b4a2f', px + 0.2, 4.9, -0.12);
    addCollider(c, x, z, 0.4);
  },
  bambu: (c, x, z) => {
    for (let i = 0; i < 9; i++) {
      const bx = x + rand(c, -0.9, 0.9), bz = z + rand(c, -0.9, 0.9), h = rand(c, 4.2, 6.2);
      cyl(c.group, 0.06, 0.09, h, pick(c, ['#74a662', '#95b873', '#588157']), bx, h / 2, bz, { outline: false });
      sphere(c.group, 0.5, '#588157', bx, h - 0.4, bz, { sy: 1.5, outline: false });
    }
    addCollider(c, x, z, 0.8);
  },
  semak: (c, x, z) => {
    sphere(c.group, rand(c, 0.55, 0.85), pick(c, ['#588157', '#74a662']), x, 0.55, z, { sy: 0.75 });
    addCollider(c, x, z, 0.55);
  },
  bangku: (c, x, z, ry) => bench(c, x, z, ry),
  lampu: (c, x, z) => lampPost(c, x, z),
  pagar: (c, x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g);
    for (let i = 0; i < 6; i++) {
      box(g, 0.14, 1.05, 0.08, '#f3e5cf', -2.2 + i * 0.88, 0.52, 0, { outline: false });
      cone(g, 0.13, 0.24, '#f3e5cf', -2.2 + i * 0.88, 1.16, 0, { seg: 4, outline: false });
    }
    box(g, 4.8, 0.12, 0.06, '#e5d5b8', 0, 0.78, -0.05, { outline: false });
    box(g, 4.8, 0.12, 0.06, '#e5d5b8', 0, 0.35, -0.05, { outline: false });
    addCollider(c, x, z, 0.8);
  },
  pot_bunga: (c, x, z) => {
    cyl(c.group, 0.34, 0.26, 0.55, '#c1666b', x, 0.28, z);
    sphere(c.group, 0.42, '#588157', x, 0.78, z, { sy: 0.8 });
    for (let i = 0; i < 5; i++) {
      sphere(c.group, 0.11, pick(c, ['#ef476f', '#ffd166', '#ffffff']),
        x + rand(c, -0.32, 0.32), rand(c, 0.85, 1.1), z + rand(c, -0.32, 0.32), { outline: false });
    }
    addCollider(c, x, z, 0.42);
  },
  sepeda: (c, x, z, ry) => bicycle(c, x, z, ry),
  motor: (c, x, z, ry) => motorbike(c, x, z, ry),
  mobil: (c, x, z, ry) => vehicle(c, x, z, ry, 'mobil'),
  bus: (c, x, z, ry) => vehicle(c, x, z, ry, 'bus'),
  ambulans: (c, x, z, ry) => vehicle(c, x, z, ry, 'ambulans'),
  gerobak: (c, x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g);
    box(g, 1.9, 0.5, 1.15, '#a98467', 0, 0.85, 0);
    box(g, 1.7, 0.35, 0.95, pick(c, ['#74a662', '#e9c46a', '#c9a87c']), 0, 1.22, 0);
    for (const wz of [-0.62, 0.62]) torus(g, 0.42, 0.09, '#5d4037', -0.25, 0.45, wz);
    cyl(g, 0.045, 0.045, 1.3, '#6b4a2f', 1.35, 0.7, -0.4, { rz: 1.15, outline: false });
    cyl(g, 0.045, 0.045, 1.3, '#6b4a2f', 1.35, 0.7, 0.4, { rz: 1.15, outline: false });
    addCollider(c, x, z, 0.95);
  },
  peti: (c, x, z, ry) => { crate(c, x, z, ry); crate(c, x + 0.95, z + 0.2, ry + 0.3); crate(c, x + 0.4, z, ry + 0.15, 0.9); addCollider(c, x + 0.4, z, 1.0); },
  karung: (c, x, z) => {
    for (let i = 0; i < 3; i++) {
      sphere(c.group, 0.5, pick(c, ['#d8c9a3', '#c9b48a', '#e5d5b8']),
        x + (i % 2) * 0.85, 0.42 + Math.floor(i / 2) * 0.7, z + (i === 2 ? 0.2 : 0), { sy: 0.85 });
    }
    addCollider(c, x + 0.4, z, 0.85);
  },
  drum: (c, x, z) => {
    cyl(c.group, 0.42, 0.42, 1.1, pick(c, ['#457b9d', '#6c757d', '#e76f51']), x, 0.55, z);
    cyl(c.group, 0.42, 0.42, 1.1, '#6c757d', x + 0.95, 0.55, z + 0.25);
    addCollider(c, x + 0.45, z, 0.85);
  },
  ban: (c, x, z) => {
    for (let i = 0; i < 3; i++) torus(c.group, 0.42, 0.17, '#22262b', x, 0.22 + i * 0.36, z, { rx: Math.PI / 2 });
    addCollider(c, x, z, 0.6);
  },
  jemuran: (c, x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g);
    cyl(g, 0.06, 0.06, 2.2, '#6b4a2f', -1.7, 1.1, 0, { outline: false });
    cyl(g, 0.06, 0.06, 2.2, '#6b4a2f', 1.7, 1.1, 0, { outline: false });
    cyl(g, 0.02, 0.02, 3.4, '#eeeeee', 0, 2.12, 0, { rz: Math.PI / 2, outline: false });
    const cloth = ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#f8f5ee'];
    for (let i = 0; i < 4; i++) {
      box(g, 0.72, rand(c, 0.75, 1.05), 0.05, cloth[i % cloth.length], -1.25 + i * 0.85, 1.62, 0,
        { outline: false, rz: rand(c, -0.05, 0.05) });
    }
    addCollider(c, x - 1.7, z, 0.28); addCollider(c, x + 1.7, z, 0.28);
  },
  sumur: (c, x, z) => {
    cyl(c.group, 0.85, 0.95, 0.95, '#8d99ae', x, 0.48, z, { seg: 12 });
    cyl(c.group, 0.68, 0.68, 0.1, '#264653', x, 0.92, z, { outline: false });
    cyl(c.group, 0.07, 0.07, 2.3, '#6b4a2f', x - 0.95, 1.15, z, { outline: false });
    cyl(c.group, 0.07, 0.07, 2.3, '#6b4a2f', x + 0.95, 1.15, z, { outline: false });
    prismRoof(c.group, 2.5, 0.8, 1.7, '#a44a3f', x, 2.3, z);
    cyl(c.group, 0.3, 0.24, 0.45, '#457b9d', x + 1.25, 0.23, z + 0.5);
    addCollider(c, x, z, 1.0);
  },
  papan_pengumuman: (c, x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g);
    cyl(g, 0.07, 0.07, 2.0, '#6b4a2f', -0.85, 1.0, 0, { outline: false });
    cyl(g, 0.07, 0.07, 2.0, '#6b4a2f', 0.85, 1.0, 0, { outline: false });
    box(g, 2.1, 1.25, 0.1, '#8a6243', 0, 1.75, 0);
    for (let i = 0; i < 4; i++) {
      box(g, 0.42, 0.55, 0.04, '#ffffff', -0.72 + i * 0.48, 1.78, 0.08,
        { outline: false, rz: rand(c, -0.07, 0.07) });
    }
    prismRoof(g, 2.5, 0.45, 0.8, '#7c4a2d', 0, 2.42, 0);
    addCollider(c, x, z, 0.65);
  },
  kotak_pos: (c, x, z) => {
    box(c.group, 0.65, 1.05, 0.65, '#e76f51', x, 0.95, z);
    box(c.group, 0.45, 0.09, 0.05, '#5d4037', x, 1.28, z + 0.34, { outline: false });
    cyl(c.group, 0.07, 0.07, 0.5, '#5d4037', x, 0.25, z, { outline: false });
    addCollider(c, x, z, 0.45);
  },
  kentongan: (c, x, z) => {
    cyl(c.group, 0.07, 0.07, 2.6, '#6b4a2f', x - 0.55, 1.3, z, { outline: false });
    cyl(c.group, 0.07, 0.07, 2.6, '#6b4a2f', x + 0.55, 1.3, z, { outline: false });
    box(c.group, 1.4, 0.12, 0.12, '#6b4a2f', x, 2.62, z, { outline: false });
    cyl(c.group, 0.17, 0.2, 1.15, '#a98467', x, 1.85, z);
    addCollider(c, x, z, 0.45);
  },
  tempat_wudhu: (c, x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g);
    box(g, 3.2, 0.85, 0.7, '#b7e4c7', 0, 0.43, 0);
    box(g, 3.2, 0.12, 0.85, '#74c69d', 0, 0.92, 0, { outline: false });
    for (let i = 0; i < 4; i++) {
      cyl(g, 0.04, 0.04, 0.4, '#8d99ae', -1.2 + i * 0.8, 1.15, -0.18, { outline: false });
      sphere(g, 0.07, '#457b9d', -1.2 + i * 0.8, 1.38, -0.18, { outline: false });
    }
    addCollider(c, x, z, 1.15);
  },
  tiang_bendera_polos: (c, x, z) => {
    cyl(c.group, 0.05, 0.07, 6.4, '#ced4da', x, 3.2, z, { outline: false });
    cyl(c.group, 0.5, 0.65, 0.5, '#9a8c7a', x, 0.25, z);
    sphere(c.group, 0.12, '#e9c46a', x, 6.5, z, { outline: false });
    addCollider(c, x, z, 0.45);
  },
  etalase_luar: (c, x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g);
    box(g, 1.9, 0.85, 0.75, '#8a6243', 0, 0.43, 0);
    const glass = box(g, 1.8, 0.75, 0.68, '#bfe3f2', 0, 1.25, 0,
      { outline: false, shadow: false, opacity: 0.55 });
    glass.material = glassMat(c);
    for (let i = 0; i < 5; i++) {
      sphere(g, 0.15, pick(c, ['#e9c46a', '#e76f51', '#74a662']), -0.65 + i * 0.33, 1.05, 0, { outline: false });
    }
    addCollider(c, x, z, 0.85);
  },
  manekin: (c, x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g);
    cyl(g, 0.05, 0.05, 0.9, '#6c757d', 0, 0.45, 0, { outline: false });
    cone(g, 0.5, 1.25, pick(c, ['#ef476f', '#4cc9f0', '#ffd166']), 0, 1.15, 0, { seg: 12 });
    cyl(g, 0.26, 0.34, 0.7, pick(c, ['#ef476f', '#06d6a0', '#f8f5ee']), 0, 1.95, 0);
    sphere(g, 0.21, '#f1c6a5', 0, 2.55, 0);
    addCollider(c, x, z, 0.45);
  },
  ember_bunga: (c, x, z) => {
    cyl(c.group, 0.36, 0.28, 0.6, '#457b9d', x, 0.3, z);
    for (let i = 0; i < 6; i++) {
      sphere(c.group, 0.15, pick(c, ['#ef476f', '#ffd166', '#ffffff', '#e76f51']),
        x + rand(c, -0.3, 0.3), rand(c, 0.75, 1.05), z + rand(c, -0.3, 0.3), { outline: false });
    }
    addCollider(c, x, z, 0.45);
  },
  ember: (c, x, z) => {
    cyl(c.group, 0.34, 0.26, 0.55, pick(c, ['#457b9d', '#e76f51', '#6c757d']), x, 0.28, z);
    addCollider(c, x, z, 0.4);
  },
  jaring: (c, x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g);
    cyl(g, 0.06, 0.06, 2.6, '#6b4a2f', -1.8, 1.3, 0, { outline: false });
    cyl(g, 0.06, 0.06, 2.6, '#6b4a2f', 1.8, 1.3, 0, { outline: false });
    box(g, 3.6, 1.9, 0.04, '#d8f3dc', 0, 1.55, 0, { outline: false, shadow: false, opacity: 0.45 });
    for (let i = 0; i < 6; i++) {
      box(g, 0.035, 1.9, 0.035, '#8a9a8a', -1.5 + i * 0.6, 1.55, 0.03, { outline: false });
    }
    addCollider(c, x, z, 0.5);
  },
  tangga: (c, x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g);
    for (let i = 0; i < 5; i++) box(g, 1.1, 0.12, 0.4, '#8a6243', 0, 0.18 + i * 0.3, -i * 0.38, { outline: false });
    addCollider(c, x, z, 0.55);
  },
  kayu_bakar: (c, x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) {
      cyl(g, 0.14, 0.14, 1.5, pick(c, ['#7c5a3a', '#8a6243', '#6b4a2f']),
        -0.45 + i * 0.3 + row * 0.15, 0.16 + row * 0.27, 0, { rx: Math.PI / 2, outline: false });
    }
    addCollider(c, x, z, 0.7);
  },
  orang_orangan: (c, x, z) => {
    cyl(c.group, 0.06, 0.06, 2.6, '#6b4a2f', x, 1.3, z, { outline: false });
    box(c.group, 1.7, 0.09, 0.09, '#6b4a2f', x, 2.05, z, { outline: false });
    box(c.group, 0.75, 1.0, 0.3, pick(c, ['#e76f51', '#457b9d', '#e9c46a']), x, 1.65, z);
    sphere(c.group, 0.3, '#e5d5b8', x, 2.5, z);
    cone(c.group, 0.55, 0.35, '#e9c46a', x, 2.82, z, { seg: 10 });
    addCollider(c, x, z, 0.4);
  },
  batu: (c, x, z) => {
    for (let i = 0; i < 3; i++) {
      const r = rand(c, 0.4, 0.85);
      const rock = sphere(c.group, r, pick(c, ['#8d99ae', '#6c757d', '#9a8c7a']),
        x + rand(c, -0.8, 0.8), r * 0.45, z + rand(c, -0.6, 0.6), { sy: 0.7 });
      rock.rotation.y = rand(c, 0, 3);
    }
    addCollider(c, x, z, 0.8);
  },
  api_unggun: (c, x, z) => {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      cyl(c.group, 0.09, 0.11, 1.1, '#5d4037', x + Math.cos(a) * 0.45, 0.22, z + Math.sin(a) * 0.45,
        { rz: Math.cos(a) * 0.9, rx: -Math.sin(a) * 0.9, outline: false });
      sphere(c.group, 0.22, '#8d99ae', x + Math.cos(a) * 0.95, 0.16, z + Math.sin(a) * 0.95, { sy: 0.7 });
    }
    cone(c.group, 0.42, 1.05, '#f4842c', x, 0.85, z,
      { seg: 8, emissive: '#ff7b1c', emissiveIntensity: 1.1, outline: false });
    cone(c.group, 0.24, 0.7, '#ffd166', x, 0.8, z,
      { seg: 8, emissive: '#ffb703', emissiveIntensity: 1.3, outline: false });
    addCollider(c, x, z, 0.95);
  },
  lapak: (c, x, z, ry) => stall(c, x, z, ry),
  payung_pasar: (c, x, z) => {
    cyl(c.group, 0.06, 0.06, 2.7, '#6b4a2f', x, 1.35, z, { outline: false });
    cone(c.group, 1.9, 0.75, pick(c, ['#e76f51', '#2a9d8f', '#e9c46a']), x, 2.95, z, { seg: 10 });
    addCollider(c, x, z, 0.4);
  },
  lampu_gantung: (c, x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g);
    cyl(g, 0.07, 0.07, 3.6, '#5d4037', -3.4, 1.8, 0, { outline: false });
    cyl(g, 0.07, 0.07, 3.6, '#5d4037', 3.4, 1.8, 0, { outline: false });
    for (let i = 0; i <= 10; i++) {
      const t = i / 10, sag = Math.sin(t * Math.PI) * -0.55;
      sphere(g, 0.13, pick(c, ['#ffd166', '#ef476f', '#4cc9f0', '#06d6a0']),
        -3.4 + t * 6.8, 3.55 + sag, 0,
        { emissive: '#ffb84d', emissiveIntensity: 0.9, outline: false });
    }
    addCollider(c, x - 3.4, z, 0.3); addCollider(c, x + 3.4, z, 0.3);
  },
  meja_luar: (c, x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g);
    box(g, 1.5, 0.1, 0.95, '#a98467', 0, 0.82, 0);
    for (const px of [-0.62, 0.62]) box(g, 0.1, 0.82, 0.8, '#7c5a3a', px, 0.41, 0, { outline: false });
    box(g, 1.5, 0.1, 0.38, '#8a6243', 0, 0.48, 0.78);
    box(g, 1.5, 0.1, 0.38, '#8a6243', 0, 0.48, -0.78);
    cyl(g, 0.09, 0.07, 0.16, '#ffffff', -0.35, 0.95, 0.1, { outline: false });
    cyl(g, 0.09, 0.07, 0.16, '#ffffff', 0.4, 0.95, -0.15, { outline: false });
    addCollider(c, x, z, 0.9);
  },
  perahu: (c, x, z, ry) => boat(c, x, z, ry),
  kapal_feri: (c, x, z, ry) => boat(c, x, z, ry, true),
  pelampung: (c, x, z) => {
    torus(c.group, 0.42, 0.14, '#e63946', x, 1.05, z);
    cyl(c.group, 0.06, 0.06, 1.5, '#6b4a2f', x, 0.75, z - 0.1, { outline: false });
    addCollider(c, x, z, 0.4);
  },
  kursi_santai: (c, x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g);
    box(g, 0.75, 0.12, 1.7, '#f8f5ee', 0, 0.45, 0.25);
    box(g, 0.75, 0.12, 0.95, pick(c, ['#4cc9f0', '#ffd166', '#ef476f']), 0, 0.78, -0.72, { rx: -0.72 });
    box(g, 0.7, 0.42, 0.12, '#ced4da', 0, 0.21, 0.95, { outline: false });
    box(g, 0.7, 0.42, 0.12, '#ced4da', 0, 0.21, -0.35, { outline: false });
    addCollider(c, x, z, 0.7);
  },
  payung_pantai: (c, x, z) => {
    cyl(c.group, 0.05, 0.05, 2.6, '#f8f5ee', x, 1.3, z, { rz: 0.12, outline: false });
    cone(c.group, 1.7, 0.65, pick(c, ['#ef476f', '#ffd166', '#4cc9f0']), x + 0.32, 2.75, z, { seg: 10 });
    addCollider(c, x, z, 0.35);
  },
  gawang: (c, x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g);
    cyl(g, 0.07, 0.07, 2.3, '#f8f9fa', -2.2, 1.15, 0, { outline: false });
    cyl(g, 0.07, 0.07, 2.3, '#f8f9fa', 2.2, 1.15, 0, { outline: false });
    cyl(g, 0.07, 0.07, 4.5, '#f8f9fa', 0, 2.32, 0, { rz: Math.PI / 2, outline: false });
    box(g, 4.4, 2.2, 0.04, '#ffffff', 0, 1.12, -0.75, { outline: false, shadow: false, opacity: 0.3 });
    sphere(g, 0.34, '#ffffff', 1.2, 0.34, 1.3);
    addCollider(c, x - 2.2, z, 0.3); addCollider(c, x + 2.2, z, 0.3);
  },
  air_mancur: (c, x, z) => {
    cyl(c.group, 1.9, 2.1, 0.75, '#8d99ae', x, 0.38, z, { seg: 14 });
    cyl(c.group, 1.65, 1.65, 0.14, '#4cc9f0', x, 0.72, z, { seg: 14, outline: false, opacity: 0.9 });
    cyl(c.group, 0.22, 0.34, 1.5, '#adb5bd', x, 1.35, z);
    cyl(c.group, 0.85, 0.55, 0.3, '#adb5bd', x, 2.15, z, { seg: 12 });
    cone(c.group, 0.4, 1.0, '#caf0f8', x, 2.85, z,
      { seg: 10, outline: false, opacity: 0.75, emissive: '#90e0ef', emissiveIntensity: 0.3 });
    addCollider(c, x, z, 2.15);
  },
  halte: (c, x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g);
    for (const px of [-1.9, 1.9]) cyl(g, 0.08, 0.08, 2.7, '#3a444e', px, 1.35, -0.55, { outline: false });
    box(g, 4.5, 0.14, 1.7, '#457b9d', 0, 2.82, 0, { rx: 0.1 });
    const glass = box(g, 4.2, 1.7, 0.06, '#bfe3f2', 0, 1.45, -0.62,
      { outline: false, shadow: false, opacity: 0.5 });
    glass.material = glassMat(c);
    box(g, 3.6, 0.12, 0.5, '#8a6243', 0, 0.6, -0.25);
    addCollider(c, x, z, 1.1);
  },
  tiang_listrik: (c, x, z) => {
    cyl(c.group, 0.11, 0.15, 6.8, '#6b5a4a', x, 3.4, z, { outline: false });
    box(c.group, 1.9, 0.14, 0.14, '#6b5a4a', x, 6.25, z, { outline: false });
    for (const dx of [-0.8, 0, 0.8]) sphere(c.group, 0.11, '#ced4da', x + dx, 6.45, z, { outline: false });
    addCollider(c, x, z, 0.35);
  },
};

/** Sebar properti katalog di sisi & depan bangunan, menjauhi jalur pintu. */
function placeExteriorProps(
  ctx: Ctx, props: string[], buildingHalfW: number, frontZ: number, centerX = 0,
): void {
  props.forEach((name, i) => {
    const fn = EXTERIOR_PROPS[name];
    if (!fn) return;
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    let x: number, z: number;
    if (name === 'pohon' || name === 'pinus' || name === 'pohon_kelapa' || name === 'tiang_listrik') {
      x = centerX + side * rand(ctx, buildingHalfW + 2.2, buildingHalfW + 5.2);
      z = frontZ + rand(ctx, -3.5, 4.5);
    } else if (row === 0) {
      x = centerX + side * rand(ctx, buildingHalfW * 0.55, buildingHalfW * 0.85);
      z = frontZ + rand(ctx, 2.6, 3.6);
    } else {
      x = centerX + side * rand(ctx, 3.6, 7.5);
      z = frontZ + rand(ctx, 3.8, 6.8);
    }
    fn(ctx, x, z, rand(ctx, -0.5, 0.5) + (side < 0 ? 0.35 : -0.35));
  });
}

// ---------------------------------------------------------------- perabot interior
function chairAt(ctx: Ctx, x: number, z: number, ry: number, color = '#8a6243'): void {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; ctx.group.add(g);
  box(g, 0.62, 0.09, 0.58, color, 0, 0.55, 0);
  box(g, 0.62, 0.75, 0.09, color, 0, 0.98, -0.26);
  for (const px of [-0.25, 0.25]) for (const pz of [-0.22, 0.22]) {
    box(g, 0.08, 0.55, 0.08, '#5d4037', px, 0.27, pz, { outline: false });
  }
  addCollider(ctx, x, z, 0.42);
}
function tableAt(
  ctx: Ctx, x: number, z: number, ry: number, w = 1.9, d = 1.0, color = '#a98467',
): THREE.Group {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; ctx.group.add(g);
  box(g, w, 0.11, d, color, 0, 0.92, 0);
  for (const px of [-w / 2 + 0.14, w / 2 - 0.14]) for (const pz of [-d / 2 + 0.12, d / 2 - 0.12]) {
    box(g, 0.1, 0.92, 0.1, '#6b4a2f', px, 0.46, pz, { outline: false });
  }
  addCollider(ctx, x, z, Math.max(w, d) * 0.52);
  return g;
}
function shelfAt(ctx: Ctx, x: number, z: number, ry: number, fill: 'buku' | 'barang' | 'obat' | 'piring'): void {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; ctx.group.add(g);
  const W = 1.9, H = 2.7;
  box(g, 0.1, H, 0.5, '#7c5a3a', -W / 2, H / 2, 0);
  box(g, 0.1, H, 0.5, '#7c5a3a', W / 2, H / 2, 0);
  box(g, W + 0.1, 0.1, 0.52, '#7c5a3a', 0, H, 0);
  const cols = ['#e63946', '#457b9d', '#e9c46a', '#74a662', '#ef476f', '#f4f1de', '#2a9d8f'];
  for (let s = 0; s < 4; s++) {
    const y = 0.35 + s * 0.62;
    box(g, W, 0.08, 0.48, '#8a6243', 0, y, 0, { outline: false });
    for (let i = 0; i < 6; i++) {
      const ix = -W / 2 + 0.22 + i * 0.29;
      if (fill === 'buku') {
        box(g, 0.17, rand(ctx, 0.38, 0.5), 0.34, pick(ctx, cols), ix, y + 0.28, 0,
          { outline: false, rz: ctx.rng() < 0.15 ? 0.14 : 0 });
      } else if (fill === 'obat') {
        cyl(g, 0.09, 0.09, rand(ctx, 0.28, 0.42), pick(ctx, cols), ix, y + 0.22, 0, { outline: false });
      } else if (fill === 'piring') {
        cyl(g, 0.15, 0.11, 0.07, '#ffffff', ix, y + 0.1, 0, { outline: false });
        cyl(g, 0.13, 0.1, 0.07, '#e3f2fd', ix, y + 0.19, 0, { outline: false });
      } else {
        box(g, 0.24, rand(ctx, 0.3, 0.48), 0.36, pick(ctx, cols), ix, y + 0.26, 0, { outline: false });
      }
    }
  }
  addCollider(ctx, x, z, 0.95);
}
function bedAt(ctx: Ctx, x: number, z: number, ry: number, big = false, bunk = false): void {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; ctx.group.add(g);
  const W = big ? 2.1 : 1.35, L = 3.1;
  const blanket = pick(ctx, ['#4cc9f0', '#ef476f', '#ffd166', '#06d6a0', '#f4842c']);
  const level = (y: number) => {
    box(g, W, 0.32, L, '#8a6243', 0, y + 0.35, 0);
    box(g, W - 0.14, 0.26, L - 0.14, '#f8f5ee', 0, y + 0.62, 0);
    box(g, W - 0.1, 0.16, L * 0.62, blanket, 0, y + 0.72, L * 0.16);
    box(g, W * 0.55, 0.2, 0.62, '#ffffff', 0, y + 0.8, -L / 2 + 0.5);
  };
  level(0);
  box(g, W, 1.15, 0.12, '#7c5a3a', 0, 0.75, -L / 2);
  if (bunk) {
    level(1.65);
    for (const px of [-W / 2 + 0.08, W / 2 - 0.08]) for (const pz of [-L / 2 + 0.08, L / 2 - 0.08]) {
      box(g, 0.11, 2.9, 0.11, '#6b4a2f', px, 1.45, pz, { outline: false });
    }
    for (let i = 0; i < 4; i++) box(g, 0.55, 0.07, 0.07, '#8a6243', W / 2 + 0.05, 0.45 + i * 0.5, L / 2 - 0.3, { outline: false });
  }
  addCollider(ctx, x, z, 1.35);
}
function sofaAt(ctx: Ctx, x: number, z: number, ry: number): void {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; ctx.group.add(g);
  const col = pick(ctx, ['#2a9d8f', '#e76f51', '#457b9d', '#9d6b9e', '#c1666b']);
  box(g, 2.6, 0.62, 1.05, col, 0, 0.48, 0);
  box(g, 2.6, 0.95, 0.3, col, 0, 1.05, -0.42);
  box(g, 0.34, 0.85, 1.05, col, -1.3, 0.75, 0);
  box(g, 0.34, 0.85, 1.05, col, 1.3, 0.75, 0);
  box(g, 0.62, 0.5, 0.18, '#ffd166', -0.62, 0.92, -0.2, { rz: 0.12 });
  box(g, 0.62, 0.5, 0.18, '#f8f5ee', 0.62, 0.92, -0.2, { rz: -0.1 });
  addCollider(ctx, x, z, 1.3);
}
function wardrobeAt(ctx: Ctx, x: number, z: number, ry: number, color = '#7c5a3a'): void {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; ctx.group.add(g);
  box(g, 1.8, 2.85, 0.65, color, 0, 1.43, 0);
  box(g, 0.05, 2.5, 0.05, '#5d4037', 0, 1.4, 0.34, { outline: false });
  sphere(g, 0.06, '#e9c46a', -0.14, 1.4, 0.38, { outline: false });
  sphere(g, 0.06, '#e9c46a', 0.14, 1.4, 0.38, { outline: false });
  box(g, 1.95, 0.14, 0.75, '#5d4037', 0, 2.92, 0, { outline: false });
  addCollider(ctx, x, z, 0.95);
}
function counterAt(ctx: Ctx, x: number, z: number, ry: number, glassTop = true): void {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; ctx.group.add(g);
  box(g, 2.6, 1.0, 0.95, '#8a6243', 0, 0.5, 0);
  box(g, 2.7, 0.1, 1.05, '#6b4a2f', 0, 1.05, 0, { outline: false });
  if (glassTop) {
    const glass = box(g, 2.4, 0.72, 0.8, '#bfe3f2', 0, 1.48, 0,
      { outline: false, shadow: false, opacity: 0.45 });
    glass.material = glassMat(ctx);
    for (let i = 0; i < 6; i++) {
      sphere(g, 0.16, pick(ctx, ['#e9c46a', '#e76f51', '#74a662', '#ffffff']),
        -1.0 + i * 0.4, 1.28, rand(ctx, -0.2, 0.2), { outline: false });
    }
  }
  addCollider(ctx, x, z, 1.25);
}

type FurnitureFn = (ctx: Ctx, x: number, z: number, ry: number) => void;
const FURNITURE: Record<string, FurnitureFn> = {
  meja: (c, x, z, ry) => { const g = tableAt(c, x, z, ry); chairAt(c, x + Math.sin(ry) * 0.95, z + Math.cos(ry) * 0.95, ry + Math.PI); box(g, 0.5, 0.08, 0.36, '#e63946', -0.4, 1.02, 0, { outline: false, ry: 0.3 }); cyl(g, 0.09, 0.07, 0.16, '#ffffff', 0.45, 1.05, 0.15, { outline: false }); },
  meja_besar: (c, x, z, ry) => { const g = tableAt(c, x, z, ry, 2.7, 1.3, '#7c5a3a'); chairAt(c, x, z + 1.15, Math.PI, '#5d4037'); box(g, 0.7, 0.05, 0.5, '#ffffff', -0.5, 1.0, 0, { outline: false }); box(g, 0.45, 0.3, 0.06, '#264653', 0.75, 1.18, -0.3, { outline: false, rx: -0.2 }); },
  meja_panjang: (c, x, z, ry) => { tableAt(c, x, z, ry, 3.6, 1.4, '#7c5a3a'); for (const dx of [-1.3, 0, 1.3]) { chairAt(c, x + dx, z + 1.2, Math.PI); chairAt(c, x + dx, z - 1.2, 0); } },
  meja_guru: (c, x, z, ry) => { const g = tableAt(c, x, z, ry, 2.0, 1.0, '#7c5a3a'); chairAt(c, x, z - 0.95, 0); box(g, 0.55, 0.12, 0.4, '#457b9d', -0.45, 1.04, 0, { outline: false }); sphere(g, 0.14, '#e63946', 0.55, 1.1, 0.1, { outline: false }); },
  meja_dokter: (c, x, z, ry) => { const g = tableAt(c, x, z, ry, 2.2, 1.1, '#e8f6f3'); chairAt(c, x - 0.4, z - 1.0, 0, '#117a65'); chairAt(c, x + 0.5, z + 1.05, Math.PI, '#117a65'); box(g, 0.6, 0.04, 0.45, '#ffffff', 0, 1.0, 0, { outline: false }); cyl(g, 0.05, 0.09, 0.55, '#8d99ae', -0.85, 1.25, -0.3, { outline: false }); sphere(g, 0.13, '#ffd98a', -0.85, 1.58, -0.3, { emissive: '#ffb84d', emissiveIntensity: 0.8, outline: false }); },
  meja_belajar: (c, x, z, ry) => { const g = tableAt(c, x, z, ry, 1.6, 0.85); chairAt(c, x, z + 0.85, Math.PI); box(g, 0.55, 0.06, 0.4, '#ffffff', 0, 1.0, 0, { outline: false }); cyl(g, 0.16, 0.2, 0.35, '#ffd166', -0.6, 1.15, -0.2, { outline: false }); },
  meja_rias: (c, x, z, ry) => { const g = tableAt(c, x, z, ry, 1.7, 0.8, '#c9a0a8'); box(g, 0.95, 1.15, 0.07, '#8a6243', 0, 1.75, -0.32); const m = box(g, 0.8, 1.0, 0.04, '#caf0f8', 0, 1.75, -0.27, { outline: false, shadow: false, opacity: 0.9 }); m.material = glassMat(c); chairAt(c, x, z + 0.85, Math.PI, '#c9a0a8'); },
  meja_kerja: (c, x, z, ry) => { const g = tableAt(c, x, z, ry, 2.6, 1.1, '#6c757d'); box(g, 0.7, 0.45, 0.5, '#e63946', -0.8, 1.2, 0); box(g, 0.5, 0.3, 0.4, '#343a40', 0.7, 1.13, 0.1); for (let i = 0; i < 4; i++) cyl(g, 0.035, 0.035, 0.55, '#ced4da', -0.1 + i * 0.18, 1.02, -0.3, { rz: Math.PI / 2, outline: false }); },
  meja_lab: (c, x, z, ry) => { const g = tableAt(c, x, z, ry, 2.8, 1.2, '#e3f2fd'); for (let i = 0; i < 4; i++) { cone(g, 0.14, 0.34, pick(c, ['#4cc9f0', '#06d6a0', '#ef476f', '#ffd166']), -1.0 + i * 0.55, 1.15, rand(c, -0.3, 0.3), { seg: 9, outline: false, opacity: 0.85 }); } box(g, 0.3, 0.55, 0.3, '#343a40', 1.05, 1.25, 0); cyl(g, 0.06, 0.06, 0.6, '#6c757d', 1.05, 1.6, 0, { rz: 0.5, outline: false }); },
  meja_kasir: (c, x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g); box(g, 1.9, 1.05, 0.9, '#7c5a3a', 0, 0.53, 0); box(g, 0.62, 0.42, 0.5, '#343a40', -0.45, 1.32, 0); box(g, 0.52, 0.38, 0.05, '#90e0ef', -0.45, 1.55, 0.24, { outline: false, emissive: '#4cc9f0', emissiveIntensity: 0.4 }); sphere(g, 0.16, '#ffd166', 0.55, 1.22, 0.1, { outline: false }); addCollider(c, x, z, 1.0); },
  kursi: (c, x, z, ry) => chairAt(c, x, z, ry),
  bangku: (c, x, z, ry) => bench(c, x, z, ry),
  sofa: (c, x, z, ry) => sofaAt(c, x, z, ry),
  lemari: (c, x, z, ry) => wardrobeAt(c, x, z, ry),
  lemari_arsip: (c, x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g); box(g, 1.5, 2.5, 0.6, '#8d99ae', 0, 1.25, 0); for (let i = 0; i < 4; i++) { box(g, 1.3, 0.06, 0.05, '#5a6572', 0, 0.55 + i * 0.58, 0.32, { outline: false }); box(g, 0.4, 0.07, 0.05, '#343a40', 0, 0.72 + i * 0.58, 0.34, { outline: false }); } addCollider(c, x, z, 0.85); },
  lemari_obat: (c, x, z, ry) => shelfAt(c, x, z, ry, 'obat'),
  rak_buku: (c, x, z, ry) => shelfAt(c, x, z, ry, 'buku'),
  rak_kitab: (c, x, z, ry) => shelfAt(c, x, z, ry, 'buku'),
  rak_barang: (c, x, z, ry) => shelfAt(c, x, z, ry, 'barang'),
  rak_obat: (c, x, z, ry) => shelfAt(c, x, z, ry, 'obat'),
  rak_piring: (c, x, z, ry) => shelfAt(c, x, z, ry, 'piring'),
  rak_alat: (c, x, z, ry) => shelfAt(c, x, z, ry, 'barang'),
  rak_pakaian: (c, x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g); cyl(g, 0.05, 0.05, 2.5, '#8d99ae', 0, 2.15, 0, { rz: Math.PI / 2, outline: false }); for (const px of [-1.2, 1.2]) cyl(g, 0.05, 0.05, 2.15, '#8d99ae', px, 1.08, 0, { outline: false }); const cols = ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#f4842c', '#9d6b9e']; for (let i = 0; i < 6; i++) box(g, 0.34, rand(c, 1.0, 1.45), 0.14, cols[i], -1.0 + i * 0.4, 1.45, 0, { outline: false }); addCollider(c, x, z, 1.1); },
  etalase: (c, x, z, ry) => counterAt(c, x, z, ry, true),
  ranjang: (c, x, z, ry) => bedAt(c, x, z, ry),
  ranjang_besar: (c, x, z, ry) => bedAt(c, x, z, ry, true),
  ranjang_susun: (c, x, z, ry) => bedAt(c, x, z, ry, false, true),
  ranjang_periksa: (c, x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g); box(g, 1.05, 0.28, 2.9, '#d5dbdb', 0, 0.85, 0); box(g, 0.95, 0.14, 2.75, '#ffffff', 0, 1.05, 0); box(g, 0.6, 0.18, 0.55, '#e8f6f3', 0, 1.18, -1.05); for (const px of [-0.42, 0.42]) for (const pz of [-1.3, 1.3]) box(g, 0.09, 0.85, 0.09, '#8d99ae', px, 0.43, pz, { outline: false }); box(g, 0.08, 2.3, 0.08, '#8d99ae', -0.62, 1.15, -1.35, { outline: false }); box(g, 0.05, 1.7, 1.5, '#a8dadc', -0.62, 1.35, -0.55, { outline: false, opacity: 0.75 }); addCollider(c, x, z, 1.25); },
  kompor: (c, x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g); box(g, 1.15, 1.05, 0.95, '#343a40', 0, 0.53, 0); for (const px of [-0.28, 0.28]) for (const pz of [-0.22, 0.22]) cyl(g, 0.17, 0.17, 0.06, '#111417', px, 1.09, pz, { outline: false }); cyl(g, 0.3, 0.26, 0.34, '#adb5bd', -0.28, 1.3, -0.22); cyl(g, 0.32, 0.32, 0.07, '#6c757d', -0.28, 1.5, -0.22, { outline: false }); box(g, 0.85, 0.55, 0.05, '#111417', 0, 0.5, 0.49, { outline: false }); addCollider(c, x, z, 0.75); },
  kompor_besar: (c, x, z, ry) => { FURNITURE.kompor(c, x, z, ry); cyl(c.group, 0.55, 0.48, 0.7, '#8d99ae', x + 1.15, 0.85, z); box(c.group, 0.9, 0.5, 0.9, '#6c757d', x + 1.15, 0.25, z); addCollider(c, x + 1.15, z, 0.65); },
  panci: (c, x, z) => { box(c.group, 0.85, 0.55, 0.85, '#6c757d', x, 0.28, z); cyl(c.group, 0.52, 0.45, 0.65, '#adb5bd', x, 0.9, z); cyl(c.group, 0.54, 0.54, 0.08, '#8d99ae', x, 1.26, z, { outline: false }); sphere(c.group, 0.09, '#343a40', x, 1.38, z, { outline: false }); addCollider(c, x, z, 0.65); },
  kulkas: (c, x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g); box(g, 1.15, 2.55, 0.95, '#e9ecef', 0, 1.28, 0); box(g, 1.15, 0.05, 0.05, '#adb5bd', 0, 1.85, 0.49, { outline: false }); box(g, 0.07, 0.7, 0.07, '#8d99ae', 0.45, 1.45, 0.52, { outline: false }); addCollider(c, x, z, 0.75); },
  wastafel: (c, x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g); box(g, 1.5, 0.95, 0.8, '#d5dbdb', 0, 0.48, 0); box(g, 1.35, 0.16, 0.68, '#ffffff', 0, 1.02, 0); box(g, 1.05, 0.1, 0.45, '#a8dadc', 0, 1.08, 0.02, { outline: false }); cyl(g, 0.045, 0.045, 0.45, '#8d99ae', 0, 1.3, -0.28, { outline: false }); cyl(g, 0.04, 0.04, 0.4, '#8d99ae', 0, 1.5, -0.1, { rx: Math.PI / 2, outline: false }); addCollider(c, x, z, 0.8); },
  papan_tulis: (c, x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g); box(g, 3.7, 1.75, 0.1, '#7c5a3a', 0, 2.15, 0); box(g, 3.45, 1.5, 0.06, '#1f4d3a', 0, 2.15, 0.05, { outline: false }); box(g, 3.7, 0.09, 0.22, '#8a6243', 0, 1.24, 0.1, { outline: false }); box(g, 0.22, 0.05, 0.05, '#ffffff', -1.2, 1.32, 0.12, { outline: false }); box(g, 0.3, 0.09, 0.12, '#5d4037', 1.25, 1.34, 0.12, { outline: false }); addCollider(c, x, z, 0.7); },
  televisi: (c, x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g); box(g, 2.2, 0.65, 0.6, '#7c5a3a', 0, 0.33, 0); box(g, 2.3, 1.35, 0.1, '#14181d', 0, 1.55, 0); box(g, 2.1, 1.15, 0.05, '#264653', 0, 1.55, 0.06, { outline: false, emissive: '#2a6b8a', emissiveIntensity: 0.55 }); sphere(g, 0.3, '#ffd166', -0.6, 1.8, 0.1, { outline: false, emissive: '#ffb703', emissiveIntensity: 0.7 }); cone(g, 0.45, 0.7, '#74a662', 0.55, 1.35, 0.1, { seg: 8, outline: false }); addCollider(c, x, z, 1.0); },
  kipas: (c, x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g); cyl(g, 0.42, 0.5, 0.12, '#457b9d', 0, 0.06, 0); cyl(g, 0.06, 0.06, 1.7, '#8d99ae', 0, 0.95, 0, { outline: false }); torus(g, 0.62, 0.05, '#ced4da', 0, 2.05, 0.1); for (let i = 0; i < 3; i++) { const b = box(g, 0.24, 0.52, 0.04, '#90e0ef', 0, 2.05, 0.1, { outline: false }); b.rotation.z = (i / 3) * Math.PI * 2; b.position.x = Math.sin(b.rotation.z) * -0.26; b.position.y = 2.05 + Math.cos(b.rotation.z) * 0.26; } addCollider(c, x, z, 0.55); },
  mainan: (c, x, z) => { const cols = ['#e63946', '#ffd166', '#06d6a0', '#4cc9f0']; for (let i = 0; i < 5; i++) box(c.group, 0.42, 0.42, 0.42, cols[i % 4], x + rand(c, -0.6, 0.6), 0.21 + (i > 3 ? 0.42 : 0), z + rand(c, -0.5, 0.5), { ry: rand(c, 0, 1) }); sphere(c.group, 0.34, '#ef476f', x + 0.85, 0.34, z + 0.3); addCollider(c, x, z, 0.8); },
  cermin: (c, x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g); box(g, 1.05, 2.3, 0.09, '#8a6243', 0, 1.35, 0); const m = box(g, 0.88, 2.12, 0.05, '#caf0f8', 0, 1.35, 0.05, { outline: false, shadow: false, opacity: 0.95 }); m.material = glassMat(c); addCollider(c, x, z, 0.5); },
  bak_mandi: (c, x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; c.group.add(g); box(g, 2.5, 0.95, 1.35, '#e9ecef', 0, 0.48, 0); box(g, 2.25, 0.14, 1.1, '#4cc9f0', 0, 0.92, 0, { outline: false, opacity: 0.9 }); cyl(g, 0.05, 0.05, 0.7, '#8d99ae', -1.1, 1.25, 0, { outline: false }); sphere(g, 0.16, '#ffd166', 0.6, 1.05, 0.2, { outline: false }); addCollider(c, x, z, 1.25); },
  gitar: (c, x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.rotation.x = -0.16; c.group.add(g); sphere(g, 0.52, '#c97b3f', 0, 0.62, 0, { sy: 1.15 }); sphere(g, 0.38, '#b5652a', 0, 1.18, 0.02, { sy: 1.1 }); cyl(g, 0.17, 0.17, 0.06, '#3a2415', 0, 1.05, 0.3, { rx: Math.PI / 2, outline: false }); box(g, 0.16, 1.25, 0.09, '#6b4a2f', 0, 1.95, 0); addCollider(c, x, z, 0.5); },
  lampu: (c, x, z) => { cyl(c.group, 0.34, 0.42, 0.1, '#5d4037', x, 0.05, z); cyl(c.group, 0.05, 0.05, 1.9, '#8a6d3b', x, 1.0, z, { outline: false }); cone(c.group, 0.52, 0.62, '#ffd166', x, 2.15, z, { seg: 12, emissive: '#ffb84d', emissiveIntensity: c.entry.time === 'malam' ? 0.9 : 0.3 }); addCollider(c, x, z, 0.45); },
  manekin: (c, x, z, ry) => EXTERIOR_PROPS.manekin(c, x, z, ry),
  motor: (c, x, z, ry) => EXTERIOR_PROPS.motor(c, x, z, ry),
  ban: (c, x, z, ry) => EXTERIOR_PROPS.ban(c, x, z, ry),
  peti: (c, x, z, ry) => EXTERIOR_PROPS.peti(c, x, z, ry),
  karung: (c, x, z, ry) => EXTERIOR_PROPS.karung(c, x, z, ry),
  drum: (c, x, z, ry) => EXTERIOR_PROPS.drum(c, x, z, ry),
  gerobak: (c, x, z, ry) => EXTERIOR_PROPS.gerobak(c, x, z, ry),
  pot_bunga: (c, x, z, ry) => EXTERIOR_PROPS.pot_bunga(c, x, z, ry),
  ember: (c, x, z, ry) => EXTERIOR_PROPS.ember(c, x, z, ry),
  pelampung: (c, x, z, ry) => EXTERIOR_PROPS.pelampung(c, x, z, ry),
  papan_pengumuman: (c, x, z, ry) => EXTERIOR_PROPS.papan_pengumuman(c, x, z, ry),
};

// ---------------------------------------------------------------- interior
const WALL_ITEMS = new Set(['lemari', 'lemari_arsip', 'lemari_obat', 'rak_buku', 'rak_kitab',
  'rak_barang', 'rak_obat', 'rak_piring', 'rak_alat', 'rak_pakaian', 'kulkas', 'kompor',
  'kompor_besar', 'wastafel', 'televisi', 'cermin', 'etalase', 'meja_kasir', 'meja_rias',
  'ranjang', 'ranjang_besar', 'ranjang_susun', 'ranjang_periksa', 'bak_mandi', 'gitar',
  'manekin', 'peti', 'karung', 'drum', 'ban']);
const SPECIAL_ITEMS = new Set(['kursi_baris', 'meja_kursi_siswa', 'sajadah', 'panggung',
  'papan_tulis', 'mimbar']);

function buildInterior(ctx: Ctx): { spawn: SpawnPoint; interiorSpawn: SpawnPoint } {
  const entry = ctx.entry;
  const pal = entry.palette;
  const W = 12.5, D = 8.5, backZ = -D / 2;
  const wallH = entry.kind === 'aula' || entry.kind === 'gudang' ? 4.8
    : entry.kind === 'restoran_kapal' ? 4.5 : 4.3;
  ctx.wallHeight = wallH;

  // lantai + karpet
  box(ctx.group, W + 1.2, 0.18, D + 2.6, pal.ground, 0, -0.09, 0.6, { outline: false, shadow: false });
  for (let i = 0; i < 7; i++) {
    box(ctx.group, W + 1.2, 0.03, 0.06, '#8a7a5c', 0, 0.015, -3.6 + i * 1.25,
      { outline: false, shadow: false, opacity: 0.35 });
  }
  box(ctx.group, 5.6, 0.05, 3.6, pick(ctx, ['#c1666b', '#457b9d', '#2a9d8f', '#e9c46a']),
    0, 0.03, 0.4, { outline: false, shadow: false });
  box(ctx.group, 5.0, 0.055, 3.0, pick(ctx, ['#f4f1de', '#ffe5d9', '#e3f2fd']),
    0, 0.035, 0.4, { outline: false, shadow: false });

  // latar langit di balik jendela/pintu dinding belakang
  const skyCol = entry.time === 'malam' ? '#1d3557' : entry.time === 'senja' ? '#f4a261'
    : entry.time === 'pagi' ? '#ffe8c2' : '#bfe3f2';
  box(ctx.group, W + 6, wallH + 2.4, 0.2, skyCol, 0, (wallH + 2.4) / 2 - 0.4, backZ - 1.5,
    { outline: false, shadow: false, emissive: skyCol, emissiveIntensity: 0.35 });
  cone(ctx.group, 3.4, 2.6, '#588157', -4.4, 1.0, backZ - 1.25, { seg: 9, outline: false, shadow: false });
  cone(ctx.group, 2.8, 2.1, '#74a662', 3.8, 0.8, backZ - 1.25, { seg: 9, outline: false, shadow: false });

  // pintu & jendela dinding belakang
  const doorXs: number[] = entry.doors === 1 ? [4.35]
    : Array.from({ length: entry.doors }, (_, i) => -4.6 + i * (9.2 / Math.max(1, entry.doors - 1)));
  const hasBoard = entry.props.includes('papan_tulis');
  const winW = entry.kind.startsWith('kabin') || entry.kind === 'ruang_kapal' ? 1.05 : 1.25;
  const winH = 1.55, sill = 1.15;
  const winXs: number[] = [];
  {
    const candidates: number[] = [];
    const minDoorDist = (winW + DOOR_WIDTH) / 2 + 0.42;
    for (let x = -W / 2 + 1.2; x <= W / 2 - 1.2; x += 0.3) {
      if (hasBoard && Math.abs(x + 0.4) < 2.35) continue;
      if (!doorXs.every((dx) => Math.abs(x - dx) >= minDoorDist)) continue;
      candidates.push(x);
    }
    for (let n = 0; n < entry.windows && candidates.length; n++) {
      let best = candidates[0], bestScore = -1;
      for (const cnd of candidates) {
        const score = Math.min(
          ...doorXs.map((dx) => Math.abs(cnd - dx)),
          ...winXs.map((wx) => Math.abs(cnd - wx)), 3);
        if (score > bestScore) { bestScore = score; best = cnd; }
      }
      winXs.push(best);
      for (let i = candidates.length - 1; i >= 0; i--) {
        if (Math.abs(candidates[i] - best) < winW + 0.45) candidates.splice(i, 1);
      }
    }
    winXs.sort((a, b) => a - b);
  }

  const thick = 0.26;
  const openings: Opening[] = [
    ...doorXs.map((x) => ({ x, w: DOOR_WIDTH + 0.06, y0: 0, y1: DOOR_HEIGHT + 0.04 })),
    ...winXs.map((x) => ({ x, w: winW + 0.06, y0: sill, y1: sill + winH })),
  ];
  wallWithOpenings(ctx.group, W, wallH, thick, pal.wall, openings, backZ);
  // dinding samping (terbuka ke kamera di sisi depan)
  for (const side of [-1, 1]) {
    box(ctx.group, thick, wallH, 6.1, pal.wall, side * (W / 2), wallH / 2, backZ + 3.05);
    box(ctx.group, 0.1, 1.05, 6.1, pal.trim, side * (W / 2 - 0.16), 0.53, backZ + 3.05, { outline: false });
  }
  box(ctx.group, W, 1.05, 0.1, pal.trim, 0, 0.53, backZ + 0.17, { outline: false }); // wainscot
  box(ctx.group, W + 0.3, 0.26, 0.4, pal.trim, 0, wallH - 0.06, backZ, { outline: false });
  // balok langit-langit sebagian + lampu gantung
  for (const bz of [-3.4, -1.4, 0.6]) {
    box(ctx.group, W, 0.24, 0.3, '#7c5a3a', 0, wallH - 0.14, bz, { outline: false });
  }
  cyl(ctx.group, 0.03, 0.03, 0.85, '#444444', 0, wallH - 0.55, -0.4, { outline: false });
  cone(ctx.group, 0.55, 0.55, pal.trim, 0, wallH - 1.1, -0.4,
    { seg: 12, emissive: '#ffb84d', emissiveIntensity: entry.time === 'malam' ? 0.85 : 0.25 });
  sphere(ctx.group, 0.16, '#ffd98a', 0, wallH - 1.38, -0.4,
    { emissive: '#ffb84d', emissiveIntensity: 1.0, outline: false });

  const doorColor = pick(ctx, DOOR_COLORS);
  doorXs.forEach((x, i) => {
    makeDoor(ctx, ctx.group, x, 0, backZ + 0.05, 0,
      (entry.seed + i) % 3 === 2 ? 'slide' : 'hinge', doorColor);
  });
  const porthole = entry.kind === 'ruang_kapal' || entry.kind === 'dapur_kapal'
    || entry.kind === 'kabin_yacht' || entry.kind === 'kabin_pesiar' || entry.kind === 'restoran_kapal';
  winXs.forEach((x, i) => {
    makeWindow(ctx, ctx.group, x, sill, backZ + 0.05, 0,
      (entry.seed + i) % 3 === 1 ? 'slide' : 'hinge', winW, winH,
      { curtain: !porthole && ctx.rng() < 0.6 });
    if (porthole) {
      torus(ctx.group, Math.max(winW, winH) * 0.62, 0.09, '#c9a227', x, sill + winH / 2, backZ + 0.22);
    }
  });
  // jendela sisa (dinding belakang penuh) di dinding samping
  for (let i = winXs.length; i < entry.windows; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const zPos = -2.2 + Math.floor((i - winXs.length) / 2) * 2.6;
    box(ctx.group, 0.08, winH, winW, '#263238', side * (W / 2 - 0.1), sill + winH / 2, zPos,
      { outline: false });
    makeWindow(ctx, ctx.group, side * (W / 2 - 0.16), sill, zPos, -side * Math.PI / 2,
      i % 2 ? 'slide' : 'hinge', winW, winH, {});
  }

  // dekorasi dinding: bingkai abstrak + jam (tanpa tulisan)
  for (let i = 0; i < 3; i++) {
    const fx = -4.9 + i * 1.7 + rand(ctx, -0.2, 0.2);
    if (winXs.some((wx) => Math.abs(wx - fx) < 1.0) || doorXs.some((dx) => Math.abs(dx - fx) < 1.0)) continue;
    box(ctx.group, 0.95, 1.2, 0.08, '#7c5a3a', fx, 3.15, backZ + 0.2, { outline: false });
    box(ctx.group, 0.78, 1.02, 0.05, pick(ctx, ['#a8dadc', '#ffd6a5', '#caffbf', '#ffc6ff']),
      fx, 3.15, backZ + 0.25, { outline: false });
    cone(ctx.group, 0.3, 0.55, '#588157', fx, 3.0, backZ + 0.29, { seg: 8, outline: false });
  }
  cyl(ctx.group, 0.42, 0.42, 0.09, '#f8f5ee', 5.45, 3.35, backZ + 0.2, { rx: Math.PI / 2 });
  box(ctx.group, 0.05, 0.3, 0.04, '#343a40', 5.45, 3.45, backZ + 0.27, { outline: false, rz: 0.7 });
  box(ctx.group, 0.05, 0.24, 0.04, '#343a40', 5.52, 3.32, backZ + 0.27, { outline: false, rz: -1.2 });

  // perabot dari daftar props katalog
  const wallSlots: { x: number; z: number; ry: number }[] = [
    { x: -5.15, z: backZ + 0.75, ry: 0 }, { x: -3.35, z: backZ + 0.75, ry: 0 },
    { x: -1.55, z: backZ + 0.75, ry: 0 }, { x: 0.35, z: backZ + 0.75, ry: 0 },
    { x: 2.25, z: backZ + 0.75, ry: 0 },
    { x: -W / 2 + 0.75, z: -2.4, ry: Math.PI / 2 }, { x: -W / 2 + 0.75, z: -0.2, ry: Math.PI / 2 },
    { x: -W / 2 + 0.75, z: 1.5, ry: Math.PI / 2 },
    { x: W / 2 - 0.75, z: -2.4, ry: -Math.PI / 2 }, { x: W / 2 - 0.75, z: -0.2, ry: -Math.PI / 2 },
    { x: W / 2 - 0.75, z: 1.5, ry: -Math.PI / 2 },
  ].filter((s) => !doorXs.some((dx) => Math.abs(s.x - dx) < 1.5 && s.z < backZ + 1.2));
  const centerSlots = [
    { x: 0, z: 0.5, ry: 0 }, { x: -2.7, z: 1.5, ry: 0.25 }, { x: 2.8, z: 1.4, ry: -0.25 },
    { x: -1.6, z: -1.7, ry: 0 }, { x: 1.9, z: -1.8, ry: 0 },
  ];
  let wi = 0, ci = 0;
  for (const name of entry.props) {
    if (SPECIAL_ITEMS.has(name)) {
      if (name === 'papan_tulis') FURNITURE.papan_tulis(ctx, -0.4, backZ + 0.28, 0);
      else if (name === 'panggung') {
        box(ctx.group, 7.5, 0.55, 2.2, '#8a6243', -0.6, 0.28, backZ + 1.35);
        box(ctx.group, 7.5, 0.12, 0.5, '#a98467', -0.6, 0.12, backZ + 2.65, { outline: false });
        addCollider(ctx, -0.6, backZ + 1.35, 2.2);
      } else if (name === 'mimbar') {
        box(ctx.group, 1.5, 0.5, 1.5, '#2d6a4f', -4.7, 0.25, backZ + 1.1);
        box(ctx.group, 1.1, 0.5, 1.1, '#40916c', -4.7, 0.75, backZ + 1.1);
        box(ctx.group, 0.85, 0.12, 0.6, '#7c5a3a', -4.7, 1.35, backZ + 1.0, { rx: -0.35 });
        addCollider(ctx, -4.7, backZ + 1.1, 0.95);
      } else if (name === 'sajadah') {
        const cols = ['#2d6a4f', '#9d0208', '#1d3557', '#6a4c93'];
        for (let r = 0; r < 3; r++) for (let cIdx = 0; cIdx < 4; cIdx++) {
          const sx = -3.3 + cIdx * 2.0, sz = -1.9 + r * 1.85;
          box(ctx.group, 1.15, 0.045, 1.65, cols[(r + cIdx) % cols.length], sx, 0.05, sz,
            { outline: false, shadow: false });
          box(ctx.group, 0.85, 0.05, 0.4, '#f4d35e', sx, 0.055, sz - 0.5,
            { outline: false, shadow: false });
        }
      } else if (name === 'kursi_baris') {
        for (let r = 0; r < 3; r++) for (let cIdx = 0; cIdx < 5; cIdx++) {
          chairAt(ctx, -3.6 + cIdx * 1.7, -0.9 + r * 1.55, Math.PI,
            entry.kind === 'aula' ? '#c1666b' : '#457b9d');
        }
      } else if (name === 'meja_kursi_siswa') {
        for (let r = 0; r < 3; r++) for (let cIdx = 0; cIdx < 3; cIdx++) {
          const sx = -3.4 + cIdx * 3.1, sz = -1.5 + r * 1.9;
          tableAt(ctx, sx, sz, 0, 1.7, 0.85, '#c9a87c');
          chairAt(ctx, sx - 0.42, sz + 0.85, Math.PI);
          chairAt(ctx, sx + 0.42, sz + 0.85, Math.PI);
          box(ctx.group, 0.42, 0.06, 0.32, pick(ctx, ['#e63946', '#457b9d', '#e9c46a']),
            sx + rand(ctx, -0.4, 0.4), 1.0, sz, { outline: false, ry: rand(ctx, -0.3, 0.3) });
        }
      }
      continue;
    }
    const fn = FURNITURE[name];
    if (!fn) continue;
    if (WALL_ITEMS.has(name) && wi < wallSlots.length) {
      const s = wallSlots[wi++];
      // ranjang panjang di dinding samping agar tidak menabrak dinding belakang
      if ((name.startsWith('ranjang')) && s.ry === 0 && wi < wallSlots.length) {
        const side = wallSlots.find((sl, idx) => idx >= wi && sl.ry !== 0);
        if (side) { fn(ctx, side.x, side.z, side.ry); wi = wallSlots.indexOf(side) + 1; continue; }
      }
      fn(ctx, s.x, s.z, s.ry);
    } else if (ci < centerSlots.length) {
      const s = centerSlots[ci++];
      fn(ctx, s.x, s.z, s.ry);
    } else if (wi < wallSlots.length) {
      const s = wallSlots[wi++];
      fn(ctx, s.x, s.z, s.ry);
    }
  }

  // collider dinding belakang (celah pintu) & samping
  for (let x = -W / 2; x <= W / 2 + 0.01; x += 0.85) {
    if (!doorXs.some((dx) => Math.abs(x - dx) < 1.18)) addCollider(ctx, x, backZ, 0.45);
  }
  for (let z = backZ; z <= backZ + 6.1; z += 0.9) {
    addCollider(ctx, -W / 2, z, 0.45);
    addCollider(ctx, W / 2, z, 0.45);
  }
  // titik muncul di dalam ruang: cari titik bebas collider terdekat dari pintu
  let best = { x: doorXs[doorXs.length - 1], z: -2.6, score: -Infinity };
  for (let gx = -5.2; gx <= 5.2; gx += 0.4) {
    for (let gz = -3.3; gz <= 3.3; gz += 0.4) {
      let clearance = Infinity;
      for (const c of ctx.colliders) {
        clearance = Math.min(clearance, Math.hypot(gx - c.x, gz - c.z) - c.r);
      }
      const score = Math.min(clearance, 1.1)
        - 0.07 * Math.hypot(gx - doorXs[doorXs.length - 1], gz + 2.6);
      if (score > best.score) best = { x: gx, z: gz, score };
    }
  }
  return {
    spawn: { x: 0, z: 4.7, ry: Math.PI },
    interiorSpawn: { x: best.x, z: best.z, ry: 0 },
  };
}

// ---------------------------------------------------------------- eksterior
function backdrop(ctx: Ctx, watery = false): void {
  const t = ctx.entry.time;
  // matahari / bulan + awan cel
  const sunCol = t === 'malam' ? '#f4f1de' : t === 'senja' ? '#ff9d4d' : '#ffd166';
  sphere(ctx.group, t === 'malam' ? 1.1 : 1.5, sunCol, -14, 11.5, -20,
    { emissive: sunCol, emissiveIntensity: 0.9, outline: false, shadow: false });
  for (let i = 0; i < 5; i++) {
    const cx = rand(ctx, -17, 17), cy = rand(ctx, 9.5, 13.5), cz = rand(ctx, -22, -15);
    const cloudCol = t === 'malam' ? '#3a4a6b' : t === 'senja' ? '#ffc6a5' : '#ffffff';
    sphere(ctx.group, rand(ctx, 1.1, 1.7), cloudCol, cx, cy, cz,
      { sy: 0.55, outline: false, shadow: false });
    sphere(ctx.group, rand(ctx, 0.8, 1.2), cloudCol, cx + 1.4, cy - 0.15, cz,
      { sy: 0.55, outline: false, shadow: false });
  }
  if (watery) return;
  const hillCol = t === 'malam' ? '#2d4a3e' : '#5c8a5e';
  for (const [hx, hz, hr, hh] of [[-16, -17, 8, 6.5], [15, -18, 9, 7.5], [0, -21, 10, 8]] as const) {
    cone(ctx.group, hr, hh, hillCol, hx, hh / 2 - 0.3, hz, { seg: 9, outline: false, shadow: false });
  }
}
function groundBase(ctx: Ctx, color: string): void {
  box(ctx.group, 48, 0.12, 48, color, 0, -0.06, 0, { outline: false, shadow: false });
}
function grassTufts(ctx: Ctx, n = 26): void {
  for (let i = 0; i < n; i++) {
    const x = rand(ctx, -14, 14), z = rand(ctx, -9, 11);
    if (Math.abs(x) < 1.7 && z > -4) continue;
    cone(ctx.group, rand(ctx, 0.16, 0.3), rand(ctx, 0.35, 0.6),
      pick(ctx, ['#74a662', '#588157', '#95b873']), x, 0.22, z, { seg: 6, outline: false, shadow: false });
  }
}
function pathTo(ctx: Ctx, x: number, zFrom: number, zTo: number, color = '#cbb593'): void {
  const len = Math.abs(zTo - zFrom);
  box(ctx.group, 2.3, 0.07, len, color, x, 0.035, (zFrom + zTo) / 2, { outline: false, shadow: false });
  for (let i = 0; i < Math.floor(len / 1.1); i++) {
    box(ctx.group, 2.3, 0.075, 0.09, '#b09a7d', x, 0.04, zFrom + (i + 0.5) * 1.1 * Math.sign(zTo - zFrom),
      { outline: false, shadow: false });
  }
}
function waterPlane(ctx: Ctx, w: number, d: number, x: number, z: number, color = '#2a9dc4'): void {
  box(ctx.group, w, 0.14, d, color, x, 0.02, z,
    { outline: false, shadow: false, emissive: '#1d7ea8', emissiveIntensity: 0.25 });
  for (let i = 0; i < Math.floor(w / 2.2); i++) {
    box(ctx.group, rand(ctx, 0.7, 1.4), 0.05, 0.16, '#caf0f8',
      x - w / 2 + 1.2 + i * 2.2 + rand(ctx, -0.4, 0.4), 0.11, z + rand(ctx, -d / 2 + 0.6, d / 2 - 0.6),
      { outline: false, shadow: false, opacity: 0.8 });
  }
}
function railing(ctx: Ctx, halfW: number, halfD: number, y: number): void {
  const railCol = '#e9ecef';
  for (const side of [-1, 1]) {
    box(ctx.group, halfW * 2, 0.09, 0.09, railCol, 0, y + 1.05, side * halfD, { outline: false });
    box(ctx.group, 0.09, 0.09, halfD * 2, railCol, side * halfW, y + 1.05, 0, { outline: false });
    box(ctx.group, halfW * 2, 0.06, 0.06, railCol, 0, y + 0.6, side * halfD, { outline: false });
    box(ctx.group, 0.06, 0.06, halfD * 2, railCol, side * halfW, y + 0.6, 0, { outline: false });
  }
  for (let x = -halfW; x <= halfW + 0.01; x += 1.7) {
    cyl(ctx.group, 0.045, 0.045, 1.05, railCol, x, y + 0.53, halfD, { outline: false });
    cyl(ctx.group, 0.045, 0.045, 1.05, railCol, x, y + 0.53, -halfD, { outline: false });
    addCollider(ctx, x, halfD, 0.34);
    addCollider(ctx, x, -halfD, 0.34);
  }
  for (let z = -halfD + 1.7; z < halfD; z += 1.7) {
    cyl(ctx.group, 0.045, 0.045, 1.05, railCol, halfW, y + 0.53, z, { outline: false });
    cyl(ctx.group, 0.045, 0.045, 1.05, railCol, -halfW, y + 0.53, z, { outline: false });
    addCollider(ctx, halfW, z, 0.34);
    addCollider(ctx, -halfW, z, 0.34);
  }
}

function buildExterior(ctx: Ctx): { spawn: SpawnPoint; interiorSpawn: SpawnPoint } {
  const entry = ctx.entry;
  const kind = entry.kind;
  const pal = entry.palette;
  let spawn: SpawnPoint = { x: 0, z: 8.8, ry: Math.PI };
  let interiorSpawn: SpawnPoint = { x: 0, z: -3.6, ry: 0 };
  const handled = new Set<string>();
  const restProps = () => entry.props.filter((p) => !handled.has(p));

  const shipKind = kind === 'kapal' || kind === 'yacht' || kind === 'pesiar';
  groundBase(ctx, pal.ground);
  backdrop(ctx, shipKind || kind === 'pantai' || kind === 'pelabuhan' || kind === 'dermaga');

  if (shipKind) {
    // ---- dek kapal / yacht / pesiar di atas air ----
    waterPlane(ctx, 48, 48, 0, 0, pal.ground);
    const big = kind === 'pesiar';
    const deckW = big ? 20 : 16, deckD = big ? 11 : 8.6;
    const hullCol = kind === 'yacht' ? '#f8f9fa' : '#264653';
    box(ctx.group, deckW + 1, 1.7, deckD + 0.8, hullCol, 0, -0.6, 0); // lambung
    box(ctx.group, deckW + 1.06, 0.4, deckD + 0.86, pal.trim, 0, 0.05, 0, { outline: false });
    const bow = cone(ctx.group, deckD / 2, 3.6, hullCol, deckW / 2 + 1.9, -0.6, 0,
      { rz: -Math.PI / 2, seg: 4 });
    bow.scale.set(1, 1, 0.45);
    box(ctx.group, deckW, 0.14, deckD, '#c9a87c', 0, 0.32, 0, { outline: false, shadow: false }); // dek
    const cabin = buildBuilding(ctx, big ? -2.5 : -2, -deckD / 2 + 3.1, { baseY: 0.39 });
    interiorSpawn = { x: big ? -2.5 : -2, z: -deckD / 2 + 2.6, ry: 0 };
    railing(ctx, deckW / 2 - 0.25, deckD / 2 - 0.25, 0.39);
    spawn = { x: 1.5, z: deckD / 2 - 1.7, ry: Math.PI };
    if (kind === 'kapal') {
      cyl(ctx.group, 0.09, 0.13, 6.2, '#6b4a2f', 4.6, 3.4, -1.2, { outline: false });
      box(ctx.group, 2.6, 0.09, 0.09, '#6b4a2f', 4.6, 5.6, -1.2, { outline: false });
      EXTERIOR_PROPS.jaring(ctx, 5.2, 1.6, 0.2);
      EXTERIOR_PROPS.peti(ctx, 6.6, 2.7, 0.3);
      EXTERIOR_PROPS.pelampung(ctx, -4.6, deckD / 2 - 0.7, 0);
      EXTERIOR_PROPS.bangku(ctx, 0.5, 1.8, Math.PI);
    } else if (kind === 'yacht') {
      cyl(ctx.group, 1.25, 1.35, 0.75, '#e9ecef', 4.9, 0.75, 1.4, { seg: 14 });
      cyl(ctx.group, 1.08, 1.08, 0.12, '#4cc9f0', 4.9, 1.1, 1.4, { seg: 14, outline: false });
      addCollider(ctx, 4.9, 1.4, 1.45);
      EXTERIOR_PROPS.kursi_santai(ctx, 3.6, 2.7, Math.PI + 0.3);
      EXTERIOR_PROPS.kursi_santai(ctx, -1.9, 2.7, Math.PI - 0.2);
      EXTERIOR_PROPS.pelampung(ctx, -5.4, deckD / 2 - 0.7, 0);
      EXTERIOR_PROPS.lampu(ctx, 6.6, -2.6, 0);
    } else {
      // kolam + kursi santai + cerobong pesiar
      box(ctx.group, 5.6, 0.55, 3.4, '#e9ecef', 6.1, 0.65, 1.6);
      box(ctx.group, 5.1, 0.16, 2.95, '#4cc9f0', 6.1, 0.95, 1.6,
        { outline: false, emissive: '#219ebc', emissiveIntensity: 0.35 });
      addCollider(ctx, 6.1, 1.6, 2.3);
      for (let i = 0; i < 3; i++) EXTERIOR_PROPS.kursi_santai(ctx, 2.6 + i * 1.7, 4.15, Math.PI);
      EXTERIOR_PROPS.payung_pantai(ctx, 8.4, 3.9, 0);
      cyl(ctx.group, 0.85, 1.0, 3.4, '#e63946', -7.6, cabin.wallH + 2.2, -deckD / 2 + 2.6, { seg: 14 });
      cyl(ctx.group, 0.88, 0.88, 0.5, '#343a40', -7.6, cabin.wallH + 3.95, -deckD / 2 + 2.6, { seg: 14, outline: false });
      EXTERIOR_PROPS.bangku(ctx, -4.5, 2.6, Math.PI);
      EXTERIOR_PROPS.pelampung(ctx, -8.6, deckD / 2 - 0.7, 0);
    }
    return { spawn, interiorSpawn };
  }

  if (kind === 'pasar' || kind === 'terminal' || kind === 'stasiun'
    || kind === 'pelabuhan' || kind === 'dermaga' || kind === 'jalan_desa' || kind === 'jalan_kota') {
    const bz = kind === 'jalan_desa' || kind === 'jalan_kota' ? -6.8 : -6;
    const b = buildBuilding(ctx, 0, bz);
    interiorSpawn = { x: b.doorXs[0], z: bz - 0.4, ry: 0 };
    const frontZ = bz + b.frontZ;

    if (kind === 'pasar') {
      handled.add('lapak'); handled.add('payung_pasar'); handled.add('lampu_gantung');
      box(ctx.group, 22, 0.08, 13, '#d8c3a5', 0, 0.04, 1.2, { outline: false, shadow: false });
      for (const rz of [0.5, 3.7]) for (const sx of [-7.6, -4.1, 4.1, 7.6]) {
        stall(ctx, sx + rand(ctx, -0.25, 0.25), rz, rz < 0 ? 0 : Math.PI);
      }
      EXTERIOR_PROPS.lampu_gantung(ctx, 0, 2.1, 0);
      EXTERIOR_PROPS.payung_pasar(ctx, -2.6, 5.6, 0);
      placeExteriorProps(ctx, restProps(), b.w / 2, frontZ);
      spawn = { x: 0, z: 8.6, ry: Math.PI };
    } else if (kind === 'terminal') {
      handled.add('bus');
      box(ctx.group, 24, 0.08, 12, '#9a8c7a', 0, 0.04, 1.6, { outline: false, shadow: false });
      // kanopi peron bus
      box(ctx.group, 17, 0.18, 4.6, pal.roof, 0, 4.35, frontZ + 2.4, { rx: 0.07 });
      for (const px of [-8, -4, 4, 8]) {
        cyl(ctx.group, 0.12, 0.14, 4.3, '#5a6572', px, 2.15, frontZ + 4.4);
        addCollider(ctx, px, frontZ + 4.4, 0.34);
      }
      vehicle(ctx, 5.6, 3.4, 0.04, 'bus');
      if (entry.id === 'halte-bus-senja') EXTERIOR_PROPS.halte(ctx, -5.6, 3.2, 0);
      placeExteriorProps(ctx, restProps(), b.w / 2, frontZ);
      spawn = { x: -2.2, z: 8.4, ry: Math.PI };
    } else if (kind === 'stasiun') {
      handled.add('kereta');
      box(ctx.group, 24, 0.55, 2.9, '#b09a7d', 0, 0.28, frontZ + 1.7, { outline: false }); // peron
      box(ctx.group, 24, 0.08, 0.35, '#ffd166', 0, 0.58, frontZ + 3.0, { outline: false, shadow: false });
      const trackZ = frontZ + 4.6;
      box(ctx.group, 30, 0.16, 3.1, '#7a7268', 0, 0.08, trackZ, { outline: false, shadow: false });
      for (let x = -14; x <= 14; x += 1.15) {
        box(ctx.group, 0.42, 0.1, 2.5, '#5d4037', x, 0.19, trackZ, { outline: false, shadow: false });
      }
      for (const rz of [-0.75, 0.75]) {
        box(ctx.group, 30, 0.14, 0.14, '#ced4da', 0, 0.3, trackZ + rz, { outline: false, shadow: false });
      }
      // kereta: lokomotif + dua gerbong
      const train = new THREE.Group(); train.position.set(-5.2, 0.35, trackZ); ctx.group.add(train);
      const trainCol = pick(ctx, ['#e63946', '#457b9d', '#2a9d8f']);
      box(train, 4.6, 2.5, 2.5, trainCol, 4.4, 1.75, 0);
      box(train, 1.7, 1.5, 2.3, '#343a40', 6.9, 1.25, 0);
      const cabGlass = box(train, 1.5, 0.8, 2.34, '#bfe3f2', 5.6, 2.45, 0,
        { outline: false, shadow: false, opacity: 0.9 });
      cabGlass.material = glassMat(ctx);
      for (let car = 0; car < 2; car++) {
        const cx = -0.4 - car * 5.1;
        box(train, 4.8, 2.45, 2.5, car ? '#f4f1de' : trainCol, cx, 1.72, 0);
        const wg = box(train, 4.3, 0.85, 2.56, '#bfe3f2', cx, 2.2, 0,
          { outline: false, shadow: false, opacity: 0.9 });
        wg.material = glassMat(ctx);
        box(train, 4.85, 0.32, 2.56, '#343a40', cx, 0.72, 0, { outline: false });
      }
      for (const wx of [-7.2, -3.2, -2.2, 1.8, 3.2, 6.2]) for (const wz of [-0.85, 0.85]) {
        cyl(train, 0.48, 0.48, 0.24, '#22262b', wx, 0.48, wz, { rx: Math.PI / 2 });
      }
      sphere(train, 0.2, '#fff3b0', 7.8, 1.5, 0,
        { emissive: '#ffd166', emissiveIntensity: 1.0, outline: false });
      addCollider(ctx, -5.2, trackZ, 2.4);
      addCollider(ctx, -9.5, trackZ, 2.2);
      addCollider(ctx, -0.8, trackZ, 2.2);
      placeExteriorProps(ctx, restProps(), b.w / 2, frontZ);
      spawn = { x: 4.6, z: 8.2, ry: Math.PI + 0.25 };
    } else if (kind === 'pelabuhan' || kind === 'dermaga') {
      handled.add('perahu'); handled.add('kapal_feri'); handled.add('derek'); handled.add('dermaga');
      box(ctx.group, 26, 0.1, 7.5, '#a8a29a', 0, 0.05, 0.2, { outline: false, shadow: false }); // dermaga beton
      waterPlane(ctx, 48, 20, 0, 14.2);
      // jembatan dermaga kayu ke air
      for (let i = 0; i < 8; i++) {
        box(ctx.group, 2.5, 0.14, 1.05, '#8a6243', 0, 0.42, 4.4 + i * 1.08, { outline: false });
        if (i % 2 === 0) for (const px of [-1.1, 1.1]) {
          cyl(ctx.group, 0.11, 0.13, 1.1, '#6b4a2f', px, 0.0, 4.4 + i * 1.08, { outline: false });
        }
      }
      boat(ctx, -7.4, 8.6, 0.5);
      if (entry.props.includes('kapal_feri')) boat(ctx, 8.6, 10.5, -0.35, true);
      if (entry.props.includes('derek')) {
        const crane = new THREE.Group(); crane.position.set(6.4, 0, 2.2); ctx.group.add(crane);
        cyl(crane, 0.22, 0.3, 7.2, '#e9c46a', 0, 3.6, 0);
        box(crane, 6.4, 0.34, 0.34, '#e9c46a', 1.6, 7.1, 0, { rz: 0.16 });
        cyl(crane, 0.03, 0.03, 3.4, '#343a40', 4.4, 5.4, 0, { outline: false });
        box(crane, 1.15, 1.15, 1.15, '#b08968', 4.4, 3.4, 0, { ry: 0.3 });
        addCollider(ctx, 6.4, 2.2, 0.6);
      }
      placeExteriorProps(ctx, restProps().filter((p) => p !== 'jaring'), b.w / 2, frontZ);
      spawn = { x: -1.8, z: 2.4, ry: Math.PI };
    } else {
      // jalan desa / kota / gang
      const kota = kind === 'jalan_kota';
      const gang = entry.id === 'gang-kampung';
      const roadW = gang ? 2.8 : kota ? 5.4 : 4.4;
      const roadZ = gang ? 1.6 : 2.9;
      box(ctx.group, 48, 0.09, roadW, kota ? '#4a4e57' : '#a98a68', 0, 0.045, roadZ,
        { outline: false, shadow: false });
      box(ctx.group, 48, 0.12, 1.5, kota ? '#adb5bd' : '#cbb593', 0, 0.06, roadZ - roadW / 2 - 0.75,
        { outline: false, shadow: false });
      box(ctx.group, 48, 0.12, 1.5, kota ? '#adb5bd' : '#cbb593', 0, 0.06, roadZ + roadW / 2 + 0.75,
        { outline: false, shadow: false });
      if (kota) {
        for (let x = -16; x <= 16; x += 3.2) {
          box(ctx.group, 1.7, 0.04, 0.24, '#f8f9fa', x, 0.11, roadZ, { outline: false, shadow: false });
        }
        for (let i = 0; i < 5; i++) { // zebra cross
          box(ctx.group, 0.65, 0.04, roadW - 0.7, '#f8f9fa', -2.4 + i * 1.2, 0.11, roadZ,
            { outline: false, shadow: false });
        }
      }
      const sideX = gang ? 8.6 : 11.2;
      buildSideHouse(ctx, -sideX, bz + 0.4, pick(ctx, ['#e8dcc8', '#caf0f8', '#ffe5d9', '#e9f5db']),
        pick(ctx, ['#a44a3f', '#606c38', '#457b9d']), kota ? rand(ctx, 2.6, 4.2) : 0);
      buildSideHouse(ctx, sideX, bz + 0.4, pick(ctx, ['#fff3b0', '#f1faee', '#f4e1c1', '#dee2e6']),
        pick(ctx, ['#7c4a2d', '#495057', '#2d6a4f']), kota ? rand(ctx, 2.2, 3.8) : 0);
      if (kota && entry.props.includes('mobil')) {
        handled.add('mobil');
        vehicle(ctx, 7.2, roadZ - 1.25, 0, 'mobil');
        vehicle(ctx, -8.4, roadZ + 1.25, Math.PI, 'mobil');
      }
      if (entry.props.includes('halte')) {
        handled.add('halte');
        EXTERIOR_PROPS.halte(ctx, -6.4, roadZ - roadW / 2 - 0.8, 0);
      }
      placeExteriorProps(ctx, restProps(), b.w / 2, frontZ);
      grassTufts(ctx, kota ? 8 : 20);
      spawn = { x: 0, z: roadZ + roadW / 2 + 2.6, ry: Math.PI };
    }
    return { spawn, interiorSpawn };
  }

  const natureKinds: BackgroundKind[] = ['sawah', 'kebun', 'hutan', 'gunung', 'sungai',
    'danau', 'pantai', 'lapangan', 'taman'];
  if (natureKinds.includes(kind)) {
    const hut = buildBuilding(ctx, -4.2, -5.2,
      { size: { w: 7.2, d: 5.2, wallH: 4.25, porch: true, sign: kind === 'gunung' || kind === 'taman' } });
    interiorSpawn = { x: -4.2 + hut.doorXs[0], z: -5.6, ry: 0 };
    const frontZ = -5.2 + hut.frontZ;
    pathTo(ctx, -4.2 + hut.doorXs[0], frontZ + 1.6, 8.6);

    if (kind === 'sawah') {
      const greens = ['#74a662', '#95b873', '#588157', '#a7c957'];
      let plot = 0;
      for (const rz of [-3.4, 0.2, 3.8]) for (const cx of [2.6, 6.9, 11.2]) {
        const hgt = 0.16 + ((plot * 7) % 3) * 0.14;
        const wet = plot % 3 === 1;
        box(ctx.group, 4.0, hgt, 3.2, wet ? '#7fc8bc' : greens[plot % greens.length],
          cx, hgt / 2, rz, { outline: false, shadow: false,
            emissive: wet ? '#4a9a8a' : undefined, emissiveIntensity: wet ? 0.3 : 0 });
        box(ctx.group, 4.15, 0.12, 3.35, '#8a7a5c', cx, 0.05, rz, { outline: false, shadow: false });
        if (!wet) for (let i = 0; i < 7; i++) {
          cone(ctx.group, 0.17, 0.55, '#588157', cx + rand(ctx, -1.7, 1.7), hgt + 0.24,
            rz + rand(ctx, -1.3, 1.3), { seg: 6, outline: false, shadow: false });
        }
        plot++;
      }
      placeExteriorProps(ctx, restProps(), 3.6, frontZ, -4.2);
      spawn = { x: -4.6, z: 8.6, ry: Math.PI - 0.25 };
    } else if (kind === 'kebun') {
      for (let row = 0; row < 5; row++) {
        const rx = 0.6 + row * 2.1;
        box(ctx.group, 1.5, 0.34, 11.5, '#7a5a3e', rx, 0.17, 1.6, { outline: false, shadow: false });
        for (let i = 0; i < 8; i++) {
          sphere(ctx.group, rand(ctx, 0.34, 0.48),
            pick(ctx, ['#588157', '#74a662', '#95b873', '#e76f51']),
            rx + rand(ctx, -0.3, 0.3), 0.62, -3.4 + i * 1.45, { sy: 0.8, outline: false });
        }
      }
      EXTERIOR_PROPS.pagar(ctx, 5.2, 8.3, 0);
      EXTERIOR_PROPS.pagar(ctx, 9.6, 8.3, 0);
      placeExteriorProps(ctx, restProps().filter((p) => p !== 'pagar'), 3.6, frontZ, -4.2);
      spawn = { x: -4.6, z: 8.6, ry: Math.PI - 0.2 };
    } else if (kind === 'hutan') {
      const bamboo = entry.id === 'hutan-bambu';
      for (let i = 0; i < 26; i++) {
        const x = rand(ctx, -15, 15), z = rand(ctx, -11, 10);
        if (Math.abs(x + 4.2) < 5.4 && Math.abs(z + 5.2) < 4.4) continue;
        if (Math.abs(x + 5.2) < 2.0 && z > -3) continue; // jalur ke gubuk
        if (Math.hypot(x + 4.6, z - 8.6) < 2.6) continue; // spawn
        if (bamboo) EXTERIOR_PROPS.bambu(ctx, x, z, 0);
        else tree(ctx, x, z, true);
      }
      placeExteriorProps(ctx, restProps().filter((p) => p !== 'pinus' && p !== 'bambu'), 3.6, frontZ, -4.2);
      spawn = { x: -4.6, z: 8.6, ry: Math.PI };
    } else if (kind === 'gunung') {
      for (const [mx, mz, mr, mh] of [[-11, -16, 8.5, 11], [2, -19, 10.5, 14], [13, -15, 7.5, 9.5]] as const) {
        cone(ctx.group, mr, mh, '#6d7a8a', mx, mh / 2 - 0.4, mz, { seg: 9, outline: false, shadow: false });
        cone(ctx.group, mr * 0.34, mh * 0.34, '#f8f9fa', mx, mh - mh * 0.17 - 0.4, mz,
          { seg: 9, outline: false, shadow: false });
      }
      for (let i = 0; i < 12; i++) {
        const x = rand(ctx, -14, 14), z = rand(ctx, -10, 8);
        if (Math.abs(x + 4.2) < 5.6 && Math.abs(z + 5.2) < 4.6) continue;
        if (Math.abs(x + 5.2) < 2.0 && z > -3) continue;
        tree(ctx, x, z, true);
      }
      placeExteriorProps(ctx, restProps().filter((p) => p !== 'pinus'), 3.6, frontZ, -4.2);
      spawn = { x: -4.6, z: 8.6, ry: Math.PI - 0.15 };
    } else if (kind === 'sungai') {
      handled.add('jembatan'); handled.add('perahu');
      waterPlane(ctx, 48, 4.4, 0, 3.1);
      box(ctx.group, 48, 0.3, 0.9, '#cbb593', 0, 0.12, 0.65, { outline: false, shadow: false });
      box(ctx.group, 48, 0.3, 0.9, '#cbb593', 0, 0.12, 5.55, { outline: false, shadow: false });
      // jembatan kayu melintasi sungai di jalur gubuk
      const bx = -5.2;
      for (let i = 0; i < 7; i++) {
        box(ctx.group, 2.1, 0.13, 0.82, '#a98467', bx, 0.62 + Math.sin((i / 6) * Math.PI) * 0.35,
          0.7 + i * 0.82, { outline: false });
      }
      for (const px of [-1.0, 1.0]) {
        box(ctx.group, 0.1, 0.1, 5.6, '#8a6243', bx + px, 1.55, 3.1, { outline: false });
        for (let i = 0; i < 4; i++) {
          cyl(ctx.group, 0.06, 0.06, 0.95, '#8a6243', bx + px, 1.05, 0.9 + i * 1.5, { outline: false });
        }
      }
      if (entry.id === 'bendungan-kecil') {
        box(ctx.group, 1.6, 2.6, 5.6, '#9aa5b1', 7.6, 1.3, 3.1);
        box(ctx.group, 2.2, 0.4, 6.0, '#7a8794', 7.6, 2.75, 3.1, { outline: false });
        box(ctx.group, 0.5, 1.7, 3.4, '#caf0f8', 8.65, 0.85, 3.1,
          { outline: false, opacity: 0.75, emissive: '#90e0ef', emissiveIntensity: 0.35 });
        addCollider(ctx, 7.6, 3.1, 2.0);
      }
      if (entry.props.includes('perahu')) boat(ctx, 5.6, 3.2, 0.15);
      EXTERIOR_PROPS.batu(ctx, 1.8, 1.0, 0);
      EXTERIOR_PROPS.batu(ctx, -9.5, 5.2, 0);
      placeExteriorProps(ctx, restProps().filter((p) => p !== 'batu'), 3.6, frontZ - 1.6, -4.2);
      spawn = { x: bx, z: 8.4, ry: Math.PI };
    } else if (kind === 'danau') {
      handled.add('perahu'); handled.add('dermaga');
      const lake = cyl(ctx.group, 6.4, 6.4, 0.16, '#2a9dc4', 6.8, 0.03, 3.6,
        { seg: 24, outline: false, shadow: false, emissive: '#1d7ea8', emissiveIntensity: 0.25 });
      lake.scale.z = 0.78;
      for (let i = 0; i < 6; i++) {
        box(ctx.group, 2.0, 0.13, 0.95, '#a98467', 1.6 + i * 0.55, 0.4, 5.6 - i * 0.62, { outline: false, ry: 0.85 });
      }
      boat(ctx, 7.6, 2.6, -0.5);
      placeExteriorProps(ctx, restProps(), 3.6, frontZ - 1.2, -4.2);
      grassTufts(ctx, 18);
      spawn = { x: -4.6, z: 8.6, ry: Math.PI - 0.3 };
    } else if (kind === 'pantai') {
      handled.add('perahu');
      waterPlane(ctx, 48, 15, 0, 13.8, '#1d9db8');
      box(ctx.group, 48, 0.1, 1.1, '#ffffff', 0, 0.08, 6.15,
        { outline: false, shadow: false, opacity: 0.85 });
      box(ctx.group, 48, 0.08, 0.7, '#caf0f8', 0, 0.07, 7.6,
        { outline: false, shadow: false, opacity: 0.7 });
      boat(ctx, 6.8, 4.6, -0.7);
      placeExteriorProps(ctx, restProps(), 3.6, frontZ, -4.2);
      spawn = { x: -3.4, z: 5.2, ry: Math.PI - 0.45 };
    } else if (kind === 'lapangan') {
      handled.add('gawang');
      box(ctx.group, 17, 0.07, 11.5, '#6fae5e', 4.6, 0.035, 1.4, { outline: false, shadow: false });
      box(ctx.group, 16.4, 0.09, 0.28, '#ffffff', 4.6, 0.05, -4.1, { outline: false, shadow: false });
      box(ctx.group, 16.4, 0.09, 0.28, '#ffffff', 4.6, 0.05, 6.9, { outline: false, shadow: false });
      box(ctx.group, 0.28, 0.09, 11.2, '#ffffff', 4.6, 0.05, 1.4, { outline: false, shadow: false });
      torus(ctx.group, 1.9, 0.09, '#ffffff', 4.6, 0.09, 1.4, { rx: Math.PI / 2 });
      EXTERIOR_PROPS.gawang(ctx, 12.2, 1.4, -Math.PI / 2);
      EXTERIOR_PROPS.gawang(ctx, -2.9, 1.4, Math.PI / 2);
      placeExteriorProps(ctx, restProps(), 3.6, frontZ, -4.2);
      spawn = { x: -4.6, z: 8.8, ry: Math.PI - 0.3 };
    } else {
      // taman kota: jalur silang + air mancur
      handled.add('air_mancur');
      pathTo(ctx, 3.4, -3, 10.5, '#d8c3a5');
      box(ctx.group, 19, 0.07, 2.3, '#d8c3a5', 3.4, 0.035, 2.2, { outline: false, shadow: false });
      EXTERIOR_PROPS.air_mancur(ctx, 3.4, 2.2, 0);
      for (const [fx, fz] of [[-1.5, 5.6], [8.3, 5.6], [-1.5, -1.4], [8.3, -1.4]] as const) {
        box(ctx.group, 3.4, 0.3, 1.7, '#7a5a3e', fx, 0.15, fz, { outline: false });
        for (let i = 0; i < 8; i++) {
          sphere(ctx.group, 0.17, pick(ctx, ['#ef476f', '#ffd166', '#ffffff', '#e76f51']),
            fx + rand(ctx, -1.45, 1.45), 0.48, fz + rand(ctx, -0.6, 0.6), { outline: false });
        }
      }
      placeExteriorProps(ctx, restProps(), 3.6, frontZ, -4.2);
      grassTufts(ctx, 16);
      spawn = { x: 3.4, z: 9.2, ry: Math.PI };
    }
    return { spawn, interiorSpawn };
  }

  // ---- bangunan tunggal: rumah, kantor, sekolah, warung, toko, dll ----
  const b = buildBuilding(ctx, 0, -3.2,
    kind === 'rumah_panggung' ? { stiltH: 1.15 } : {});
  interiorSpawn = { x: b.doorXs[0], z: -3.6, ry: 0 };
  const frontZ = -3.2 + b.frontZ;
  pathTo(ctx, b.doorXs[0], frontZ + 1.7, 8.8);
  grassTufts(ctx, kind === 'bengkel' || kind === 'toko' ? 8 : 22);

  if (kind === 'musholla') {
    handled.add('tempat_wudhu');
    // menara kecil berkerucut di samping
    const mx = b.w / 2 + 1.9, mz = -4.6;
    box(ctx.group, 1.7, 7.4, 1.7, pal.wall, mx, 3.7, mz);
    box(ctx.group, 2.3, 0.35, 2.3, pal.trim, mx, 5.6, mz, { outline: false });
    cone(ctx.group, 1.75, 2.4, pal.roof, mx, 8.6, mz, { seg: 10 });
    sphere(ctx.group, 0.2, '#f4d35e', mx, 9.95, mz, { emissive: '#f4d35e', emissiveIntensity: 0.5 });
    const mGlass = box(ctx.group, 0.7, 1.5, 0.1, '#bfe3f2', mx, 6.5, mz + 0.87,
      { outline: false, shadow: false, opacity: 0.9 });
    mGlass.material = glassMat(ctx);
    addCollider(ctx, mx, mz, 1.15);
    EXTERIOR_PROPS.tempat_wudhu(ctx, -b.w / 2 - 1.6, -1.6, Math.PI / 2);
  }
  if (kind === 'bengkel') {
    // pintu gulung (rolling door) di dinding samping + garis-garisnya
    const sx = b.w / 2 + 0.06;
    box(ctx.group, 0.12, 3.3, 3.6, '#9aa5b1', sx, 1.95, -3.2);
    for (let i = 0; i < 7; i++) {
      box(ctx.group, 0.06, 0.09, 3.6, '#6c757d', sx + 0.07, 0.65 + i * 0.45, -3.2, { outline: false });
    }
    box(ctx.group, 7.5, 0.09, 6.5, '#8d8578', b.w / 2 + 3.4, 0.045, -2.2,
      { outline: false, shadow: false });
  }
  if (kind === 'puskesmas') {
    // tanda palang medis di dinding depan (simbol, bukan tulisan)
    box(ctx.group, 0.95, 0.3, 0.12, '#2a9d5c', b.doorXs[0] + 2.6, 3.55, frontZ + 0.1, { outline: false });
    box(ctx.group, 0.3, 0.95, 0.12, '#2a9d5c', b.doorXs[0] + 2.6, 3.55, frontZ + 0.1, { outline: false });
  }
  if (kind === 'warung') {
    for (let i = 0; i < 4; i++) {
      sphere(ctx.group, 0.14, '#ffd98a', -b.w * 0.36 + i * b.w * 0.24, b.wallH - 0.95, frontZ + 1.65,
        { emissive: '#ffb84d', emissiveIntensity: entry.time === 'siang' ? 0.35 : 1.1, outline: false });
    }
  }
  if (kind === 'sekolah') {
    for (const side of [-1, 1]) {
      box(ctx.group, 4.6, 0.3, 1.4, '#7a5a3e', side * (b.w / 2 - 1.4), 0.15, frontZ + 2.5, { outline: false });
      for (let i = 0; i < 9; i++) {
        sphere(ctx.group, 0.16, pick(ctx, ['#ef476f', '#ffd166', '#ffffff']),
          side * (b.w / 2 - 1.4) + rand(ctx, -2.0, 2.0), 0.48, frontZ + 2.5 + rand(ctx, -0.45, 0.45),
          { outline: false });
      }
    }
  }
  placeExteriorProps(ctx, restProps(), b.w / 2, frontZ);
  return { spawn, interiorSpawn };
}

// ---------------------------------------------------------------- API utama
/** Bangun latar dari entri katalog atau id-nya. Deterministik dari seed entri. */
export function buildBackground(entryOrId: BackgroundEntry | string): BuiltBackground {
  const entry = typeof entryOrId === 'string' ? getBackgroundById(entryOrId) : entryOrId;
  const ctx: Ctx = {
    entry,
    rng: mulberry32((entry.seed * 2654435761) ^ hashString(entry.id)),
    group: new THREE.Group(),
    doors: [], windows: [], colliders: [], wallHeight: 0,
  };
  ctx.group.name = `latar-${entry.id}`;
  const { spawn, interiorSpawn } = entry.category === 'interior'
    ? buildInterior(ctx)
    : buildExterior(ctx);
  let meshCount = 0;
  ctx.group.traverse((o) => { if (o instanceof THREE.Mesh) meshCount++; });
  const description =
    `${entry.name} — latar ${entry.category} waktu ${entry.time}, jenis ${entry.kind}, ` +
    `atap ${entry.roofStyle}, ${entry.doors} pintu & ${entry.windows} jendela interaktif, ` +
    `tinggi dinding ${ctx.wallHeight.toFixed(2)} (${(ctx.wallHeight / CHARACTER_HEIGHT).toFixed(2)}x karakter ` +
    `${CHARACTER_HEIGHT}), pintu ${DOOR_HEIGHT} x ${DOOR_WIDTH}. Properti: ${entry.props.join(', ')}.`;
  return {
    entry,
    group: ctx.group,
    doors: ctx.doors,
    windows: ctx.windows,
    colliders: ctx.colliders,
    spawn,
    interiorSpawn,
    description,
    metrics: {
      characterHeight: CHARACTER_HEIGHT,
      wallHeight: ctx.wallHeight,
      doorHeight: DOOR_HEIGHT,
      doorWidth: DOOR_WIDTH,
      meshCount,
    },
  };
}

/** Warung skala benar dari katalog (pengganti warung Lawu lama yang kecil):
 *  dinding 4,25, pintu 2,2, etalase jendela lebar, teras + papan nama polos. */
export function buildWarungSkalaBenar(
  id: 'warung-kopi-pagi' | 'warung-makan-siang' | 'warung-sembako' = 'warung-kopi-pagi',
): BuiltBackground {
  return buildBackground(id);
}
