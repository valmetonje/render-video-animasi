import * as THREE from 'three';

let sharedThreeStepGradient: THREE.DataTexture | null = null;
let sharedTwoStepGradient: THREE.DataTexture | null = null;

export function getToonGradient(steps: 2 | 3 = 3): THREE.DataTexture {
  if (steps === 2) {
    if (!sharedTwoStepGradient) {
      const data = new Uint8Array([115, 115, 115, 255, 255, 255, 255, 255]);
      const tex = new THREE.DataTexture(data, 2, 1, THREE.RGBAFormat);
      tex.minFilter = THREE.NearestFilter;
      tex.magFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      sharedTwoStepGradient = tex;
    }
    return sharedTwoStepGradient;
  }

  if (!sharedThreeStepGradient) {
    const data = new Uint8Array([
      95, 95, 95, 255,
      185, 185, 185, 255,
      255, 255, 255, 255,
    ]);
    const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    sharedThreeStepGradient = tex;
  }
  return sharedThreeStepGradient;
}

const outlineMatCache = new Map<string, THREE.MeshBasicMaterial>();

export function getOutlineMaterial(colorHex = '#141722', opacity = 1): THREE.MeshBasicMaterial {
  const key = `${colorHex}_${opacity}`;
  const existing = outlineMatCache.get(key);
  if (existing) return existing;
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    side: THREE.BackSide,
    transparent: opacity < 1,
    opacity,
  });
  outlineMatCache.set(key, mat);
  return mat;
}

/**
 * Outline tinta inverted-hull dengan offset DUNIA yang seragam per sumbu:
 * skala tiap sumbu dihitung dari bounding box geometri sehingga kulit
 * outline menonjol selebar `widthWorld` di semua arah. Cara lama (skala
 * seragam) membuat ujung mesh memanjang (kapsul kaki/lengan, dinding
 * panjang) membengkak jauh lebih tebal daripada sisinya — terlihat kotor
 * di close-up. Cara ini tetap 360° dan tanpa shader khusus.
 */
export function addCleanInkOutline(
  mesh: THREE.Mesh,
  widthWorld = 0.014,
  colorHex = '#151824',
  opacity = 1
): THREE.Mesh {
  const outline = new THREE.Mesh(mesh.geometry, getOutlineMaterial(colorHex, opacity));
  const geo = mesh.geometry;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const size = new THREE.Vector3();
  geo.boundingBox!.getSize(size);
  const minDim = Math.min(size.x, size.y, size.z);
  if (minDim < 0.015) {
    // Geometri nyaris datar (plane/papan tipis): skala seragam lama lebih aman.
    const r = Math.max(size.x, size.y, size.z) / 2 || 0.1;
    outline.scale.setScalar(1 + widthWorld / r);
  } else {
    outline.scale.set(
      1 + (2 * widthWorld) / Math.max(size.x, 0.02),
      1 + (2 * widthWorld) / Math.max(size.y, 0.02),
      1 + (2 * widthWorld) / Math.max(size.z, 0.02),
    );
  }
  outline.castShadow = false;
  outline.receiveShadow = false;
  outline.userData.isInkOutline = true;
  mesh.add(outline);
  return outline;
}

/**
 * Adds a crisp 2D cartoon ink outline around any 3D mesh using inverted hull rendering.
 * `thickness` adalah faktor skala lama (1.055 = +5,5%); diterjemahkan ke
 * lebar dunia dari dimensi median geometri lalu digambar seragam per sumbu
 * (lihat addCleanInkOutline), jadi tampilan lama terjaga tapi lebih bersih.
 */
export function addInkOutline(
  mesh: THREE.Mesh,
  thickness = 1.055,
  colorHex = '#151824',
  opacity = 1
): THREE.Mesh {
  const geo = mesh.geometry;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const size = new THREE.Vector3();
  geo.boundingBox!.getSize(size);
  const dims = [size.x, size.y, size.z].sort((a, b) => a - b);
  const median = dims[1] || dims[2] || 0.2;
  const width = THREE.MathUtils.clamp((thickness - 1) * (median / 2), 0.004, 0.03);
  return addCleanInkOutline(mesh, width, colorHex, opacity);
}

export function makeCelMaterial(
  color: THREE.ColorRepresentation,
  options?: {
    steps?: 2 | 3;
    map?: THREE.Texture | null;
    emissive?: THREE.ColorRepresentation;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
  }
): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonGradient(options?.steps ?? 3),
    map: options?.map ?? null,
    emissive: options?.emissive ?? 0x000000,
    emissiveIntensity: options?.emissiveIntensity ?? 0,
    transparent: options?.transparent ?? false,
    opacity: options?.opacity ?? 1,
    side: options?.side ?? THREE.FrontSide,
  });
}

export type HandDrawnPattern = 'sarung' | 'kupluk' | 'wood' | 'stone' | 'ground' | 'lurik';

const patternCache = new Map<HandDrawnPattern, THREE.CanvasTexture>();

export function getHandDrawnTexture(kind: HandDrawnPattern): THREE.CanvasTexture {
  const cached = patternCache.get(kind);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  if (kind === 'sarung') {
    ctx.fillStyle = '#3b4f6b';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#d97742';
    for (let i = 0; i < 128; i += 32) {
      ctx.fillRect(i, 0, 8, 128);
      ctx.fillRect(0, i, 128, 8);
    }
    ctx.fillStyle = '#f1d299';
    for (let i = 16; i < 128; i += 32) {
      ctx.fillRect(i, 0, 3, 128);
      ctx.fillRect(0, i, 128, 3);
    }
  } else if (kind === 'kupluk') {
    ctx.fillStyle = '#3b5978';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#294058';
    ctx.lineWidth = 4;
    for (let x = 0; x < 128; x += 12) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 128);
      ctx.stroke();
    }
    ctx.fillStyle = '#e59a54';
    ctx.fillRect(0, 96, 128, 16);
  } else if (kind === 'lurik') {
    ctx.fillStyle = '#474350';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#2b2833';
    for (let y = 0; y < 128; y += 10) {
      ctx.fillRect(0, y, 128, 4);
    }
    ctx.fillStyle = '#8b7b6b';
    for (let y = 4; y < 128; y += 20) {
      ctx.fillRect(0, y, 128, 2);
    }
  } else if (kind === 'wood') {
    ctx.fillStyle = '#7b5539';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#4a3121';
    ctx.lineWidth = 3;
    for (let y = 0; y < 128; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(128, y);
      ctx.stroke();
    }
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 16; i++) {
      const y = Math.random() * 128;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(40, y + 4, 80, y - 4, 128, y);
      ctx.stroke();
    }
  } else if (kind === 'stone') {
    ctx.fillStyle = '#737b8c';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#484e5c';
    ctx.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      const x = (i * 23) % 120;
      const y = (i * 37) % 120;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 14, y + 6);
      ctx.stroke();
    }
  } else if (kind === 'ground') {
    ctx.fillStyle = '#4c624e';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#3d5140';
    for (let i = 0; i < 28; i++) {
      const x = (i * 31) % 120;
      const y = (i * 47) % 120;
      ctx.fillRect(x, y, 6, 3);
    }
    ctx.fillStyle = '#60775d';
    for (let i = 0; i < 20; i++) {
      const x = (i * 41 + 11) % 120;
      const y = (i * 29 + 7) % 120;
      ctx.fillRect(x, y, 4, 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  // Anti-flicker: trilinear + anisotropy. Mag Nearest / min tanpa mipmap
  // membuat pola berdenyut (pixel crawl) saat kamera bergerak.
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 16;
  if (kind === 'ground') {
    tex.repeat.set(28, 28);
  }
  patternCache.set(kind, tex);
  return tex;
}

/* ------------------------------------------------------------------ */
/* Tekstur permukaan prosedural (detail tanah/jalan/dinding/atap)     */
/*                                                                    */
/* Pola digambar sebagai variasi luminansi netral (basis terang       */
/* ~0,85-1,0, garis/bintik lebih gelap) sehingga warna akhir datang   */
/* dari `color` material: satu tekstur bisa ditint hijau rumput,      */
/* cokelat tanah, abu aspal, krem plester, dst. tanpa silau — tekstur */
/* tidak pernah lebih terang dari warna materialnya. Deterministik    */
/* (PRNG sendiri, bukan Math.random) supaya render frame stabil.      */
/* ------------------------------------------------------------------ */

export type SurfaceKind =
  | 'grass' | 'dirt' | 'asphalt' | 'plaster' | 'roof-tile'
  | 'wood-plank' | 'sand' | 'stone-wall' | 'rice-water';

function surfaceRng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const surfaceBaseCache = new Map<SurfaceKind, THREE.CanvasTexture>();

function drawSurface(kind: SurfaceKind): HTMLCanvasElement {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S; canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  const rand = surfaceRng(0x9e3779b9 ^ (kind.length * 2654435761));
  const speckle = (n: number, alpha: number, dark: boolean, rMin = 1, rMax = 3) => {
    for (let i = 0; i < n; i++) {
      const v = dark ? 70 + rand() * 60 : 235 + rand() * 20;
      ctx.fillStyle = `rgba(${v | 0},${v | 0},${(v * 0.98) | 0},${alpha})`;
      const r = rMin + rand() * (rMax - rMin);
      ctx.beginPath();
      ctx.ellipse(rand() * S, rand() * S, r, r * (0.5 + rand() * 0.7), rand() * 3.14, 0, 6.29);
      ctx.fill();
    }
  };

  if (kind === 'grass') {
    ctx.fillStyle = '#e9efe2'; ctx.fillRect(0, 0, S, S);
    // rumpun helai rumput: goresan pendek miring, dua tingkat gelap
    for (let i = 0; i < 520; i++) {
      const x = rand() * S, y = rand() * S, h = 5 + rand() * 9, lean = (rand() - 0.5) * 5;
      const v = 145 + rand() * 65;
      ctx.strokeStyle = `rgba(${(v * 0.82) | 0},${v | 0},${(v * 0.72) | 0},0.32)`;
      ctx.lineWidth = 1.9;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + lean, y - h); ctx.stroke();
    }
    speckle(44, 0.12, true, 6, 13); // bercak tanah tipis, besar & lembut
  } else if (kind === 'dirt') {
    ctx.fillStyle = '#efe7da'; ctx.fillRect(0, 0, S, S);
    speckle(240, 0.2, true, 2, 4.5);
    speckle(60, 0.3, true, 4, 7.5); // kerikil
    speckle(70, 0.22, false, 2, 4);
    ctx.strokeStyle = 'rgba(120,105,88,0.22)'; ctx.lineWidth = 2.6;
    for (let i = 0; i < 7; i++) { // retak tanah halus
      let x = rand() * S, y = rand() * S;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (rand() - 0.5) * 46; y += (rand() - 0.5) * 46; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  } else if (kind === 'asphalt') {
    ctx.fillStyle = '#dedede'; ctx.fillRect(0, 0, S, S);
    speckle(650, 0.18, true, 1.7, 3.4);
    speckle(260, 0.16, false, 1.7, 3.2);
    ctx.strokeStyle = 'rgba(90,90,95,0.24)'; ctx.lineWidth = 2.2;
    for (let i = 0; i < 5; i++) {
      let x = rand() * S, y = rand() * S;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (rand() - 0.5) * 60; y += (rand() - 0.5) * 60; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  } else if (kind === 'plaster') {
    ctx.fillStyle = '#f4efe6'; ctx.fillRect(0, 0, S, S);
    speckle(380, 0.1, true, 1.8, 3.6);
    speckle(200, 0.2, false, 1, 3);
    // noda lembap lembut memanjang vertikal
    for (let i = 0; i < 10; i++) {
      const x = rand() * S;
      const grad = ctx.createLinearGradient(x, 0, x + 14, 0);
      grad.addColorStop(0, 'rgba(150,138,118,0)');
      grad.addColorStop(0.5, 'rgba(150,138,118,0.13)');
      grad.addColorStop(1, 'rgba(150,138,118,0)');
      ctx.fillStyle = grad; ctx.fillRect(x, rand() * 60, 14, S);
    }
  } else if (kind === 'roof-tile') {
    ctx.fillStyle = '#e8ddd2'; ctx.fillRect(0, 0, S, S);
    const rowH = 32, tileW = 32;
    for (let y = 0; y < S; y += rowH) {
      const off = (y / rowH) % 2 === 0 ? 0 : tileW / 2;
      for (let x = -tileW; x < S + tileW; x += tileW) {
        const v = 196 + rand() * 34;
        ctx.fillStyle = `rgb(${v | 0},${(v * 0.9) | 0},${(v * 0.82) | 0})`;
        ctx.beginPath();
        ctx.arc(x + off + tileW / 2, y + rowH, tileW / 2 - 1.5, Math.PI, 0);
        ctx.lineTo(x + off + tileW - 1.5, y + rowH + 5);
        ctx.lineTo(x + off + 1.5, y + rowH + 5);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(105,82,66,0.55)'; ctx.lineWidth = 2; ctx.stroke();
      }
      ctx.fillStyle = 'rgba(90,70,55,0.35)'; ctx.fillRect(0, y + rowH + 3, S, 3);
    }
  } else if (kind === 'wood-plank') {
    ctx.fillStyle = '#ece1d2'; ctx.fillRect(0, 0, S, S);
    const plankH = 36;
    for (let y = 0; y < S; y += plankH) {
      const v = 214 + rand() * 26;
      ctx.fillStyle = `rgb(${v | 0},${(v * 0.92) | 0},${(v * 0.8) | 0})`;
      ctx.fillRect(0, y, S, plankH);
      ctx.strokeStyle = 'rgba(110,84,58,0.5)'; ctx.lineWidth = 1.3;
      for (let i = 0; i < 6; i++) { // serat kayu
        const gy = y + 4 + rand() * (plankH - 8);
        ctx.beginPath(); ctx.moveTo(0, gy);
        ctx.bezierCurveTo(S * 0.33, gy + (rand() - 0.5) * 5, S * 0.66, gy + (rand() - 0.5) * 5, S, gy);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(80,60,40,0.75)'; ctx.fillRect(0, y + plankH - 2, S, 2);
      const joint = rand() * S; // sambungan papan
      ctx.fillRect(joint, y, 2, plankH);
    }
  } else if (kind === 'sand') {
    ctx.fillStyle = '#f2ead8'; ctx.fillRect(0, 0, S, S);
    speckle(600, 0.17, true, 1.6, 3.2);
    speckle(180, 0.18, false, 1.6, 3);
    ctx.strokeStyle = 'rgba(170,150,115,0.3)'; ctx.lineWidth = 3;
    for (let y = 10; y < S; y += 26) { // riak angin
      ctx.beginPath();
      for (let x = 0; x <= S; x += 16) ctx.lineTo(x, y + Math.sin(x / 34 + y) * 3.5);
      ctx.stroke();
    }
  } else if (kind === 'stone-wall') {
    ctx.fillStyle = '#e3e0da'; ctx.fillRect(0, 0, S, S);
    const rowH = 42;
    for (let y = 0, row = 0; y < S; y += rowH, row++) {
      let x = row % 2 === 0 ? 0 : -34;
      while (x < S) {
        const w = 52 + rand() * 42;
        const v = 198 + rand() * 36;
        ctx.fillStyle = `rgb(${v | 0},${(v * 0.99) | 0},${(v * 0.95) | 0})`;
        ctx.beginPath();
        ctx.roundRect(x + 3, y + 3, w - 6, rowH - 6, 9);
        ctx.fill();
        ctx.strokeStyle = 'rgba(96,94,90,0.6)'; ctx.lineWidth = 2.5; ctx.stroke();
        x += w;
      }
    }
    speckle(200, 0.11, true, 1.8, 3.4);
  } else { // rice-water
    ctx.fillStyle = '#e6f0ee'; ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = 'rgba(120,160,155,0.26)'; ctx.lineWidth = 3.2;
    for (let i = 0; i < 30; i++) { // riak air sawah
      const x = rand() * S, y = rand() * S, w = 18 + rand() * 44;
      ctx.beginPath();
      for (let k = 0; k <= 8; k++) ctx.lineTo(x + (w * k) / 8, y + Math.sin(k * 1.4 + i) * 2.2);
      ctx.stroke();
    }
    speckle(55, 0.14, false, 3.5, 7); // kilau lembut, bukan putih terbakar
  }
  return canvas;
}

/**
 * Tekstur permukaan siap pakai dengan repeat sendiri (clone dari basis
 * cache, jadi repeat berbeda tidak saling menimpa). Anisotropy 16
 * (dijepit three ke maksimum renderer) + mipmap trilinear wajib untuk
 * permukaan tanah/jalan/sawah yang dilihat miring (grazing): anisotropy
 * rendah membuat speckle berdenyut antar frame (flicker sakit mata).
 * `colorSpace` sRGB karena tekstur dipakai sebagai map warna.
 */
export function getSurfaceTexture(kind: SurfaceKind, repeatX = 1, repeatY = repeatX): THREE.CanvasTexture {
  let base = surfaceBaseCache.get(kind);
  if (!base) {
    base = new THREE.CanvasTexture(drawSurface(kind));
    base.wrapS = THREE.RepeatWrapping;
    base.wrapT = THREE.RepeatWrapping;
    base.colorSpace = THREE.SRGBColorSpace;
    surfaceBaseCache.set(kind, base);
  }
  const tex = base.clone();
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 16;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Material cel bertekstur permukaan: `color` adalah warna akhir permukaan
 * (tekstur hanya memberi detail luminansi). Contoh:
 * makeSurfaceMaterial('grass', '#6f9e52', { repeat: 18 }).
 */
export function makeSurfaceMaterial(
  kind: SurfaceKind,
  color: THREE.ColorRepresentation,
  options?: { repeat?: number; repeatY?: number; steps?: 2 | 3; emissive?: THREE.ColorRepresentation; emissiveIntensity?: number }
): THREE.MeshToonMaterial {
  const rx = options?.repeat ?? 1;
  return makeCelMaterial(color, {
    steps: options?.steps ?? 3,
    map: getSurfaceTexture(kind, rx, options?.repeatY ?? rx),
    emissive: options?.emissive,
    emissiveIntensity: options?.emissiveIntensity,
  });
}

/**
 * Beri detail permukaan ke mesh-mesh BESAR sebuah grup latar (dinding,
 * atap, lantai) yang materialnya masih polos: material di-clone lalu
 * diberi tekstur `kind` dengan repeat sebanding ukuran mesh, jadi dinding
 * tidak rata polos di shot dekat. Mesh kecil, transparan (kaca), ber-
 * emissive (jendela menyala), dan yang sudah bertekstur dilewati.
 * Kembalikan jumlah mesh yang diberi detail.
 */
export function applySurfaceDetail(
  root: THREE.Object3D,
  kind: SurfaceKind = 'plaster',
  opts: { minSize?: number; repeatPerMeter?: number } = {},
): number {
  const minSize = opts.minSize ?? 2.4;
  const perMeter = opts.repeatPerMeter ?? 0.45;
  let count = 0;
  const size = new THREE.Vector3();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.isInkOutline || Array.isArray(mesh.material)) return;
    const mat = mesh.material as THREE.MeshToonMaterial;
    if (!mat.isMeshToonMaterial || mat.map || mat.transparent) return;
    if (mat.emissiveIntensity > 0.05) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    mesh.geometry.boundingBox!.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z);
    if (maxDim < minSize) return;
    const clone = mat.clone();
    const repeat = Math.max(1, Math.round(maxDim * perMeter));
    clone.map = getSurfaceTexture(kind, repeat, repeat);
    clone.needsUpdate = true;
    mesh.material = clone;
    count++;
  });
  return count;
}

/**
 * Lapisan tanah anti-flicker (z-fighting permukaan datar bertumpuk):
 * tanah dasar / jalan / pematang / marka yang nyaris sebidang dan dilihat
 * miring (grazing) bisa bergantian menang depth antar frame — seluruh
 * band jalan berkedip tertutup rumput. Beri tiap permukaan datar nomor
 * lapisan: 0 = paling bawah (tanah dasar), 1 = jalan/pematang,
 * 2 = marka/garis di atasnya. polygonOffset mendorong lapisan bawah
 * menjauh di depth buffer dan renderOrder jadi penentu seri; keduanya
 * digabung pemisahan fisik >= 5 cm antar permukaan + kamera near/far
 * rapat (lihat SKILL.md aturan anti-flicker).
 */
export function setGroundLayer(mesh: THREE.Mesh, layer: 0 | 1 | 2): THREE.Mesh {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  mats.forEach((mat) => {
    mat.polygonOffset = true;
    // Lapisan bawah didorong paling jauh; marka ditarik paling dekat.
    mat.polygonOffsetFactor = layer === 0 ? 4 : layer === 1 ? 1 : -2;
    mat.polygonOffsetUnits = layer === 0 ? 8 : layer === 1 ? 2 : -4;
  });
  // Opaque digambar urut renderOrder; saat depth seri yang digambar
  // duluan menang, jadi lapisan atas digambar lebih dulu.
  mesh.renderOrder = layer === 0 ? 2 : layer === 1 ? 1 : 0;
  return mesh;
}
