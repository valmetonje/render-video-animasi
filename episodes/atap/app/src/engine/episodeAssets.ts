/**
 * episodeAssets.ts — aset episode "Gerobak Bakso dan Lampu Merah".
 * Semua cel/toon 3 tingkat + ink outline #151824 (pola professions.ts),
 * warna muted anti-silau, emissive hanya lampu/layar. Skala dunia sama:
 * karakter dewasa tinggi ±1,85 menghadap +Z, kaki y≈0. Deterministik:
 * tanpa Math.random; animasi dari t/k/progress absolut saja.
 * Tanpa tulisan terbaca / logo merek di aset mana pun (motif gambar saja).
 *
 * API:
 *   createBaksoCart(opts?)        etalase kaca menghadap +Z, gagang -Z,
 *                                 origin tanah tengah; setDamage(0..1),
 *                                 update(t) uap + lampu gantung.
 *   createTrafficLight(opts?)     3 lampu menghadap +Z, default 'merah'.
 *   createCityIntersection(opts?) jalan horizontal z=roadZ, zebra di x≈-1,6,
 *                                 trotoar tenggara z>0,9, ruko jauh z≈-10.
 *   createPoliceStationInterior() dinding belakang z=-3,2; layar rekaman
 *                                 besar; setScreen('mati'|'siap'|'putar', p)
 *                                 p=progress 0..1 (mobil kanan→kiri,
 *                                 gerobak mini terguling p>0,72).
 *   createSmartphone(opts?)       origin tengah, layar +Z;
 *                                 setScreen('mati'|'rekam'|'viral').
 */
import * as THREE from 'three'; import { addInkOutline, makeCelMaterial, makeSurfaceMaterial } from './celMaterials';

export interface Collider { x: number; z: number; r: number }
/* ---------------- helper mesh cel (pola professions.ts) ---------------- */
type MeshOpts = {
  basic?: boolean; opacity?: number; emissive?: string; emissiveI?: number;
  side?: THREE.Side; shadow?: 'both' | 'cast' | 'receive' | 'none';
  surface?: Parameters<typeof makeSurfaceMaterial>[0]; repeat?: number;
};
function mesh(
  geo: THREE.BufferGeometry,
  color: THREE.ColorRepresentation,
  outline = 0,
  opts?: MeshOpts
): THREE.Mesh {
  const opacity = opts?.opacity ?? 1; const mat = opts?.basic
    ? new THREE.MeshBasicMaterial({
        color, transparent: opacity < 1, opacity,
        side: opts?.side ?? THREE.FrontSide,
        depthWrite: opacity >= 1,
      })
    : opts?.surface
      ? makeSurfaceMaterial(opts.surface, color, {
          repeat: opts.repeat ?? 1,
          emissive: opts.emissive ?? 0x000000,
          emissiveIntensity: opts.emissive ? (opts.emissiveI ?? 0.7) : 0,
        })
      : makeCelMaterial(color, {
          transparent: opacity < 1, opacity,
          emissive: opts?.emissive ?? 0x000000,
          emissiveIntensity: opts?.emissive ? (opts.emissiveI ?? 0.7) : 0,
          side: opts?.side ?? THREE.FrontSide,
        }); const m = new THREE.Mesh(geo, mat); const sh = opts?.shadow ?? 'both';
  m.castShadow = sh === 'both' || sh === 'cast'; m.receiveShadow = sh === 'both' || sh === 'receive';
  if (outline > 0) addInkOutline(m, outline); return m;
}
const box = (w: number, h: number, d: number, c: string, o = 0, opts?: MeshOpts) =>
  mesh(new THREE.BoxGeometry(w, h, d), c, o, opts); const ball = (r: number, c: string, o = 0, opts?: MeshOpts) =>
  mesh(new THREE.SphereGeometry(r, 16, 12), c, o, opts);
const cyl = (rt: number, rb: number, h: number, c: string, o = 0, seg = 16, opts?: MeshOpts) =>
  mesh(new THREE.CylinderGeometry(rt, rb, h, seg), c, o, opts);
/** Cakram pipih menghadap +Z (lampu, motif, ikon layar). */
const disc = (r: number, c: string, opts?: MeshOpts) => {
  const m = mesh(new THREE.CylinderGeometry(r, r, 0.012, 24), c, 0, opts); m.rotation.x = Math.PI / 2; return m;
}; function place<T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T {
  o.position.set(x, y, z); return o;
}
const clamp01 = (v: number) => Math.max(0, Math.min(1, v)); const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t);
};
/** PRNG seed lokal deterministik (sebaran tumpahan/bakso). */
function rng(seed: number): () => number {
  let s = seed >>> 0 || 1; return () => {
    s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296;
  };
}

/* ================= 1. GEROBAK BAKSO ================= */

export interface BaksoCart {
  group: THREE.Group; body: THREE.Group; steam: THREE.Group; wheels: THREE.Object3D[]; setDamage: (k: number) => void;
  update: (t: number) => void; colliders: Collider[]; width: number; depth: number; height: number;
}
export function createBaksoCart(opts?: { color?: string; accentColor?: string }): BaksoCart {
  const main = opts?.color ?? '#2f7d6a';       // hijau teal bakso, muted
  const accent = opts?.accentColor ?? '#c65a3d'; // kanopi terracotta muted
  const cream = '#e8dcc3', wood = '#8a6844', metal = '#9aa3ab', darkMetal = '#4c545c';
  const group = new THREE.Group(); group.name = 'gerobak-bakso';
  const body = new THREE.Group(); // kabinet+etalase+kanopi (miring saat rusak)
  group.add(body);
  /* --- kabinet + meja --- */
  body.add(place(box(1.7, 0.58, 0.8, main, 1.03), 0, 0.76, 0));            // kabinet y 0,47–1,05
  body.add(place(box(1.86, 0.06, 0.92, wood, 1.02, { surface: 'wood-plank', repeat: 2 }), 0, 1.08, 0));
  body.add(place(box(1.7, 0.05, 0.8, darkMetal, 0), 0, 0.45, 0));           // rak bawah
  for (const sx of [-0.8, 0.8]) for (const sz of [-0.34, 0.34])
    body.add(place(box(0.06, 0.47, 0.06, darkMetal, 0), sx, 0.24, sz));     // kaki rangka
  // panel depan +Z motif mangkuk bakso (gambar, bukan teks)
  body.add(place(box(1.46, 0.46, 0.03, cream, 1.01), 0, 0.76, 0.41)); const motif = new THREE.Group();
  motif.position.set(0, 0.72, 0.435); const bowlShape = mesh(
    new THREE.SphereGeometry(0.24, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    '#f4efe2', 1.03); bowlShape.scale.set(1.25, 0.85, 0.16); motif.add(bowlShape);
  const rim = mesh(new THREE.TorusGeometry(0.3, 0.022, 8, 28), '#3d6e8f', 0);
  rim.scale.set(1, 0.32, 0.5); rim.position.y = 0.01; motif.add(rim);
  for (const [bx, by] of [[-0.15, 0.07], [0.02, 0.11], [0.17, 0.06]] as const)
    motif.add(place(ball(0.075, '#8a5a38', 1.05), bx, by, 0.01));           // bola bakso
  const noodle = mesh(new THREE.TorusGeometry(0.1, 0.028, 8, 20), '#e3b959', 0);
  noodle.scale.set(1.3, 0.55, 0.5); noodle.position.set(-0.02, 0.05, 0.03); motif.add(noodle);
  for (const s of [-1, 1]) {                                                // sumpit
    const stick = cyl(0.008, 0.008, 0.34, '#6e4f30', 0, 6);
    stick.rotation.z = 0.7 + s * 0.09; stick.position.set(0.2 + s * 0.025, 0.16, 0.02); motif.add(stick);
  }
  for (const sx of [-0.58, 0.58]) {                                         // bola kecil pengapit motif
    motif.add(place(ball(0.05, '#8a5a38', 1.05), sx, 0.02, 0.01));
    motif.add(place(ball(0.038, '#7fa653', 0), sx, 0.1, 0.01));
  }
  body.add(motif);
  // garis aksen sisi kabinet
  for (const sx of [-0.856, 0.856])
    body.add(place(box(0.012, 0.12, 0.7, accent, 0), sx, 0.92, 0));
  /* --- etalase kaca (kiri-tengah) berisi bakso/mi/sayur --- */
  const etalase = new THREE.Group(); etalase.position.set(-0.38, 1.11, 0.04); body.add(etalase);
  const EW = 0.98, EH = 0.54, ED = 0.62; etalase.add(place(box(EW, 0.04, ED, metal, 0), 0, 0.02, 0));
  etalase.add(place(box(EW, 0.04, ED, metal, 0), 0, EH, 0));
  for (const sx of [-EW / 2, EW / 2]) for (const sz of [-ED / 2, ED / 2])
    etalase.add(place(box(0.035, EH, 0.035, darkMetal, 0), sx, EH / 2, sz));
  const glassOpts: MeshOpts = { basic: true, opacity: 0.28, shadow: 'none', side: THREE.DoubleSide };
  const glassFront = place(box(EW, EH, 0.012, '#cfe4e2', 0, glassOpts), 0, EH / 2, ED / 2); etalase.add(glassFront);
  etalase.add(place(box(0.012, EH, ED, '#cfe4e2', 0, glassOpts), -EW / 2, EH / 2, 0));
  etalase.add(place(box(EW, EH, 0.012, '#cfe4e2', 0, glassOpts), 0, EH / 2, -ED / 2));
  etalase.add(place(box(EW - 0.06, 0.025, ED - 0.08, '#d8cfb8', 0), 0, 0.3, 0)); // rak tengah
  const rand = rng(20261227);
  // tumpukan bakso (piramida) di rak bawah kiri
  const pile: [number, number][] = [[-0.32, 0], [-0.2, 0], [-0.08, 0], [-0.26, 1], [-0.14, 1], [-0.2, 2]];
  for (const [px, lvl] of pile)
    etalase.add(place(ball(0.058, lvl === 2 ? '#96683f' : '#7d5230', 1.04),
      px, 0.1 + lvl * 0.085, 0.12 + (rand() - 0.5) * 0.05)); for (let i = 0; i < 5; i++) // bakso di nampan rak atas
    etalase.add(place(ball(0.052, '#8a5a38', 1.04), -0.36 + i * 0.115, 0.37, 0.1));
  etalase.add(place(box(0.62, 0.025, 0.3, metal, 0), -0.13, 0.325, 0.1));  // nampan
  for (let i = 0; i < 3; i++) {                                             // gulungan mi kuning
    const roll = mesh(new THREE.TorusGeometry(0.07, 0.035, 8, 18), '#e3b959', 1.03); roll.rotation.x = Math.PI / 2;
    etalase.add(place(roll, 0.16 + i * 0.16, 0.09, -0.14));
  }
  for (let i = 0; i < 4; i++) {                                             // sayur hijau
    const leaf = ball(0.055, i % 2 ? '#6f9e4e' : '#87b45e', 1.03); leaf.scale.set(1.2, 0.6, 1);
    etalase.add(place(leaf, 0.12 + i * 0.11, 0.36, -0.12 + (i % 2) * 0.1));
  }
  for (let i = 0; i < 3; i++)                                               // telur puyuh / pangsit pucat
    etalase.add(place(ball(0.04, '#efe3c8', 1.04), 0.28 + i * 0.09, 0.08, 0.16));
  // retakan kaca (muncul saat rusak): garis putih tipis menyilang
  const cracks = new THREE.Group(); cracks.position.set(0.05, EH / 2, ED / 2 + 0.012);
  const crackLines: [number, number, number, number][] = [
    [0, 0, 0.5, 0.9], [0, 0, 0.42, -0.6], [0, 0, 0.38, 2.4], [0, 0, 0.34, 3.6],
    [0.12, 0.14, 0.26, 1.5], [-0.14, -0.1, 0.24, 0.2],
  ]; for (const [cx, cy, len, ang] of crackLines) {
    const line = box(len, 0.012, 0.004, '#ffffff', 0, { basic: true, opacity: 0.85, shadow: 'none' });
    line.rotation.z = ang; cracks.add(place(line, cx + Math.cos(ang) * len / 2, cy + Math.sin(ang) * len / 2, 0));
  }
  cracks.visible = false; etalase.add(cracks);
  /* --- panci kuah besar (kanan etalase) + tutup miring + uap --- */
  const pot = new THREE.Group(); pot.position.set(0.52, 1.11, -0.02); body.add(pot);
  pot.add(place(cyl(0.3, 0.27, 0.36, metal, 1.03, 24), 0, 0.18, 0));
  const potRim = mesh(new THREE.TorusGeometry(0.3, 0.02, 8, 28), darkMetal, 0);
  potRim.rotation.x = Math.PI / 2; potRim.position.y = 0.36; pot.add(potRim);
  pot.add(place(cyl(0.28, 0.28, 0.02, '#b5763a', 0, 24), 0, 0.345, 0));    // permukaan kuah
  for (let i = 0; i < 4; i++)                                               // bakso mengapung
    pot.add(place(ball(0.045, '#8a5a38', 0), Math.cos(i * 1.7) * 0.15, 0.36, Math.sin(i * 1.7) * 0.15));
  for (const sx of [-0.33, 0.33]) {                                         // gagang panci
    const h = mesh(new THREE.TorusGeometry(0.06, 0.014, 8, 16, Math.PI), darkMetal, 0);
    h.rotation.z = sx < 0 ? Math.PI / 2 : -Math.PI / 2; pot.add(place(h, sx, 0.28, 0));
  }
  const lid = new THREE.Group();                                            // tutup miring bersandar
  lid.position.set(0.3, 0.16, 0.2); lid.rotation.set(0.5, 0, -1.05);
  lid.add(cyl(0.27, 0.29, 0.035, '#aab3ba', 1.02, 24)); lid.add(place(ball(0.045, darkMetal, 1.05), 0, 0.045, 0));
  pot.add(lid); const steam = new THREE.Group(); steam.position.set(0, 0.42, 0); pot.add(steam);
  const puffs: THREE.Mesh[] = []; for (let i = 0; i < 10; i++) {
    const puff = mesh(new THREE.SphereGeometry(0.07, 12, 10), '#ffffff', 0,
      { basic: true, opacity: 0.35, shadow: 'none' }); puff.userData.phase = i / 10; steam.add(puff);
    puffs.push(puff);
  }
  /* --- pernak-pernik meja: mangkuk tumpuk, botol, sendok sayur --- */
  for (let i = 0; i < 4; i++) {
    const b = cyl(0.095, 0.055, 0.055, i % 2 ? '#f4efe2' : '#dfe9e4', 1.04, 18);
    body.add(place(b, 0.82, 1.14 + i * 0.045, 0.3));
  }
  const bottles: [number, string][] = [[0.08, '#c0392b'], [0.2, '#4a3226'], [0.32, '#d97b36']];
  for (const [bx, bc] of bottles) {
    body.add(place(cyl(0.035, 0.04, 0.17, bc, 1.05, 12), bx, 1.2, 0.36));
    body.add(place(cyl(0.012, 0.03, 0.06, '#e8dcc3', 0, 10), bx, 1.315, 0.36));
  }
  body.add(place(box(0.34, 0.03, 0.2, wood, 0), 0.2, 1.125, 0.36));         // tatakan botol
  /* --- kanopi + lampu gantung + sendok sayur tergantung --- */
  const canopy = new THREE.Group(); canopy.position.set(0, 1.11, 0); body.add(canopy);
  for (const sx of [-0.88, 0.88]) for (const sz of [-0.4, 0.4])
    canopy.add(place(cyl(0.022, 0.022, 0.86, darkMetal, 0, 10), sx, 0.43, sz));
  const roof = box(1.95, 0.055, 1.0, accent, 1.01); roof.rotation.x = 0.045; canopy.add(place(roof, 0, 0.9, 0));
  for (let i = 0; i < 5; i++) {                                             // garis krem atap
    const stripe = box(0.16, 0.02, 1.0, cream, 0); stripe.rotation.x = 0.045;
    canopy.add(place(stripe, -0.72 + i * 0.36, 0.932, 0));
  }
  for (let i = 0; i < 9; i++) {                                             // renda depan bergelombang
    const scallop = ball(0.105, i % 2 ? cream : accent, 0); scallop.scale.set(1, 0.62, 0.28);
    canopy.add(place(scallop, -0.84 + i * 0.21, 0.845, 0.5));
  }
  const lampPivot = new THREE.Group(); lampPivot.position.set(0.45, 0.87, 0.32); canopy.add(lampPivot);
  lampPivot.add(place(cyl(0.008, 0.008, 0.16, darkMetal, 0, 6), 0, -0.08, 0));
  lampPivot.add(place(cyl(0.035, 0.11, 0.1, '#3d6e8f', 1.04, 16), 0, -0.2, 0));
  lampPivot.add(place(ball(0.045, '#ffd98a', 0,
    { emissive: '#ffb84d', emissiveI: 1.2, shadow: 'none' }), 0, -0.27, 0));
  const ladle = new THREE.Group();                                          // sendok sayur tergantung
  ladle.position.set(-0.88, 0.82, 0.42); ladle.add(place(cyl(0.01, 0.01, 0.3, metal, 0, 8), 0, -0.15, 0));
  const cup = mesh(new THREE.SphereGeometry(0.06, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    metal, 1.04); ladle.add(place(cup, 0, -0.3, 0)); canopy.add(ladle);
  /* --- kompor + tabung gas mini di bawah --- */
  body.add(place(box(0.42, 0.16, 0.36, darkMetal, 1.03), 0.45, 0.36, 0.05));
  body.add(place(cyl(0.13, 0.13, 0.03, '#333a41', 0, 18), 0.45, 0.455, 0.05));
  body.add(place(cyl(0.11, 0.11, 0.34, '#3f8f6e', 1.04, 16), -0.45, 0.19, 0.18));
  body.add(place(cyl(0.035, 0.05, 0.07, metal, 0, 10), -0.45, 0.395, 0.18));
  const hose = mesh(new THREE.TorusGeometry(0.3, 0.016, 8, 20, Math.PI * 0.8), '#b5763a', 0);
  hose.rotation.set(0, 0, 2.6); body.add(place(hose, 0, 0.35, 0.18));
  /* --- gagang dorong -Z --- */
  for (const sx of [-0.62, 0.62]) {
    const arm = cyl(0.024, 0.024, 0.42, wood, 0, 10); arm.rotation.x = Math.PI / 2 - 0.18;
    body.add(place(arm, sx, 0.92, -0.55));
  }
  const grip = cyl(0.026, 0.026, 1.3, wood, 1.02, 10); grip.rotation.z = Math.PI / 2;
  body.add(place(grip, 0, 0.96, -0.74));
  /* --- roda besar berjeruji + kaki penyangga --- */
  const wheels: THREE.Object3D[] = []; const makeWheel = (sx: number) => {
    const w = new THREE.Group(); w.position.set(sx, 0.35, -0.08);
    const rimW = mesh(new THREE.TorusGeometry(0.33, 0.032, 10, 28), darkMetal, 1.02); rimW.rotation.y = Math.PI / 2;
    w.add(rimW); const tire = mesh(new THREE.TorusGeometry(0.345, 0.02, 8, 28), '#2c3036', 0);
    tire.rotation.y = Math.PI / 2; w.add(tire); const hub = cyl(0.055, 0.055, 0.09, metal, 1.04, 12);
    hub.rotation.z = Math.PI / 2; w.add(hub); for (let i = 0; i < 6; i++) {
      const spoke = cyl(0.011, 0.011, 0.62, metal, 0, 6); spoke.rotation.x = (i * Math.PI) / 6; w.add(spoke);
    }
    group.add(w); wheels.push(w); return w;
  }; makeWheel(-0.9); makeWheel(0.9); const axle = cyl(0.03, 0.03, 1.8, darkMetal, 0, 10);
  axle.rotation.z = Math.PI / 2; group.add(place(axle, 0, 0.35, -0.08));
  for (const sx of [-0.7, 0.7]) {                                           // kaki penyangga depan
    const leg = cyl(0.026, 0.026, 0.52, darkMetal, 0, 10); leg.rotation.x = 0.22;
    group.add(place(leg, sx, 0.24, 0.34)); group.add(place(box(0.14, 0.035, 0.14, darkMetal, 0), sx, 0.02, 0.4));
  }
  /* --- bangku plastik kecil di sisi +X (terpisah di group) --- */
  const stool = new THREE.Group(); stool.name = 'bangku-plastik'; stool.position.set(1.32, 0, 0.32); stool.rotation.y = -0.35;
  stool.add(place(box(0.34, 0.045, 0.34, '#4a7fb5', 1.03), 0, 0.44, 0));
  for (const sx of [-0.13, 0.13]) for (const sz of [-0.13, 0.13]) {
    const leg = box(0.045, 0.44, 0.045, '#3d6e9e', 0); leg.rotation.z = sx > 0 ? -0.09 : 0.09;
    leg.rotation.x = sz > 0 ? 0.09 : -0.09; stool.add(place(leg, sx, 0.22, sz));
  }
  group.add(stool);
  /* --- tumpahan saat rusak: mangkuk terbalik + bakso berserakan --- */
  const spill = new THREE.Group(); const spillRand = rng(777); for (let i = 0; i < 3; i++) {
    const b = cyl(0.055, 0.095, 0.06, '#f4efe2', 1.04, 16);
    b.rotation.set(Math.PI + (spillRand() - 0.5) * 0.7, 0, (spillRand() - 0.5) * 0.8);
    spill.add(place(b, -0.5 + i * 0.55 + (spillRand() - 0.5) * 0.2, 0.075, 0.78 + spillRand() * 0.25));
  }
  for (let i = 0; i < 12; i++)
    spill.add(place(ball(0.045 + spillRand() * 0.02, '#7d5230', 1.04),
      -0.85 + spillRand() * 1.9, 0.05, 0.62 + spillRand() * 0.55));
  const puddle = cyl(0.42, 0.46, 0.012, '#a56a33', 0, 20, { shadow: 'receive' }); puddle.scale.set(1.5, 1, 0.8);
  spill.add(place(puddle, 0.15, 0.008, 0.85)); spill.visible = false; group.add(spill);
  /* --- state: kerusakan + animasi --- */
  let damage = 0; const setDamage = (k: number) => {
    damage = clamp01(k); body.rotation.z = 0.045 * damage; body.position.y = -0.03 * damage;
    canopy.rotation.z = 0.17 * damage; canopy.position.y = 1.11 - 0.06 * damage; etalase.rotation.z = 0.07 * damage;
    pot.rotation.z = 0.3 * damage; lid.rotation.z = -1.05 - 0.7 * damage; cracks.visible = damage > 0.1;
    cracks.scale.setScalar(0.4 + 0.6 * smooth(0.1, 0.8, damage)); const wr = wheels[1];
    wr.rotation.z = -0.38 * damage; wr.position.y = 0.35 - 0.05 * damage; spill.visible = damage > 0.2;
    spill.scale.setScalar(0.3 + 0.7 * smooth(0.2, 1, damage)); steam.visible = damage < 0.5;
  }; const update = (t: number) => {
    if (steam.visible) {
      for (const puff of puffs) {
        const ph = (t * 0.32 + (puff.userData.phase as number)) % 1;
        puff.position.set(Math.sin(t * 1.6 + ph * 9) * 0.05 * ph, ph * 0.55, Math.cos(t * 1.3 + ph * 7) * 0.03 * ph);
        const s = 0.55 + ph * 1.5; puff.scale.set(s, s * 0.82, s);
        (puff.material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - ph) * (1 - damage * 1.4);
      }
    }
    lampPivot.rotation.z = Math.sin(t * 1.7) * (0.07 + damage * 0.12);
    lampPivot.rotation.x = Math.cos(t * 1.25) * 0.045; ladle.rotation.z = Math.sin(t * 1.45 + 0.8) * 0.06;
  }; setDamage(0); update(0);
  return {
    group, body, steam, wheels, setDamage, update,
    colliders: [{ x: -0.6, z: 0, r: 0.55 }, { x: 0.6, z: 0, r: 0.55 }],
    width: 1.9, depth: 0.95, height: 2.05,
  };
}

/* ================= 2. LAMPU LALU LINTAS ================= */

export type TrafficState = 'merah' | 'kuning' | 'hijau' | 'mati';

export interface TrafficLight {
  group: THREE.Group; setLight: (state: TrafficState) => void; getLight: () => string;
  lampWorldPos: (state: TrafficState) => THREE.Vector3; colliders: Collider[];
}
export function createTrafficLight(opts?: { height?: number }): TrafficLight {
  const H = opts?.height ?? 3.4; const group = new THREE.Group(); group.name = 'lampu-lalu-lintas';
  const poleC = '#3f4a44', headC = '#2e3338'; group.add(place(cyl(0.17, 0.22, 0.22, poleC, 1.04, 16), 0, 0.11, 0));
  group.add(place(cyl(0.055, 0.07, H - 0.5, poleC, 1.03, 12), 0, (H - 0.5) / 2 + 0.1, 0)); const headY = H - 0.52;
  group.add(place(box(0.36, 1.02, 0.3, headC, 1.03), 0, headY, 0));
  group.add(place(box(0.42, 0.06, 0.36, headC, 0), 0, headY + 0.54, 0)); // topi kotak
  const defs: { state: TrafficState; y: number; on: string; off: string }[] = [
    { state: 'merah', y: headY + 0.33, on: '#e23b2e', off: '#5a2a26' },
    { state: 'kuning', y: headY, on: '#f2b234', off: '#5f4c24' },
    { state: 'hijau', y: headY - 0.33, on: '#37b24d', off: '#26473a' },
  ]; const lamps = new Map<TrafficState, { lamp: THREE.Mesh; halo: THREE.Mesh; on: string; off: string }>();
  for (const d of defs) {
    const bezel = mesh(new THREE.TorusGeometry(0.125, 0.022, 8, 24), '#1e2226', 0);
    group.add(place(bezel, 0, d.y, 0.155));
    const lamp = disc(0.115, d.off, { emissive: d.off, emissiveI: 0.15, shadow: 'none' });
    group.add(place(lamp, 0, d.y, 0.15));
    const halo = disc(0.21, d.on, { basic: true, opacity: 0.32, shadow: 'none' }); halo.visible = false;
    group.add(place(halo, 0, d.y, 0.17)); const visor = box(0.3, 0.035, 0.24, headC, 0); // tudung lampu
    visor.rotation.x = 0.35; group.add(place(visor, 0, d.y + 0.15, 0.22));
    lamps.set(d.state, { lamp, halo, on: d.on, off: d.off });
  }
  /* lampu penyeberang kecil di tiang (figur sederhana, tanpa teks) */
  const ped = new THREE.Group(); ped.position.set(0, 1.62, 0.1); ped.add(box(0.24, 0.42, 0.14, headC, 1.04));
  const pedRed = disc(0.055, '#e23b2e', { emissive: '#e23b2e', emissiveI: 0.9, shadow: 'none' });
  ped.add(place(pedRed, 0, 0.1, 0.075));
  const pedGreen = new THREE.Group(); // figur jalan: kepala + badan + kaki melangkah
  pedGreen.position.set(0, -0.1, 0.075);
  pedGreen.add(place(disc(0.032, '#37b24d', { emissive: '#37b24d', emissiveI: 0.9, shadow: 'none' }), 0, 0.07, 0));
  pedGreen.add(place(box(0.035, 0.09, 0.015, '#37b24d', 0,
    { emissive: '#37b24d', emissiveI: 0.9, shadow: 'none' }), 0, 0, 0)); for (const s of [-1, 1]) {
    const legBar = box(0.028, 0.09, 0.015, '#37b24d', 0,
      { emissive: '#37b24d', emissiveI: 0.9, shadow: 'none' }); legBar.rotation.z = s * 0.5;
    pedGreen.add(place(legBar, s * 0.03, -0.08, 0));
  }
  ped.add(pedGreen); group.add(ped);
  let current: TrafficState = 'merah'; const setLight = (state: TrafficState) => {
    current = state; for (const [key, entry] of lamps) {
      const active = key === state; const mat = entry.lamp.material as THREE.MeshToonMaterial;
      mat.color.set(active ? entry.on : entry.off); mat.emissive.set(active ? entry.on : entry.off);
      mat.emissiveIntensity = active ? 1.5 : 0.12; entry.halo.visible = active;
    }
    // penyeberang hijau saat kendaraan merah, merah selain itu
    pedGreen.visible = state === 'merah';
    (pedRed.material as THREE.MeshToonMaterial).emissiveIntensity = state === 'merah' ? 0.1 : 0.9;
    (pedRed.material as THREE.MeshToonMaterial).color.set(state === 'merah' ? '#5a2a26' : '#e23b2e');
  }; setLight('merah');
  return {
    group, setLight,
    getLight: () => current,
    lampWorldPos: (state) => {
      const entry = lamps.get(state); const target = entry ? entry.lamp : group;
      target.updateWorldMatrix(true, false); const pos = new THREE.Vector3(); target.getWorldPosition(pos);
      if (!entry) pos.y = headY; return pos;
    },
    colliders: [{ x: 0, z: 0, r: 0.24 }],
  };
}

/* ================= 3. PEREMPATAN KOTA ================= */

export interface CityIntersection {
  group: THREE.Group; colliders: Collider[];
}
export function createCityIntersection(opts?: {
  roadZ?: number;
  /** Posisi pot tanaman [x,z][] (staging episode: hindari rute fisika). */
  potSpots?: [number, number][];
  /** Posisi pohon jalan [x,z,skala][] (staging episode). */
  treeSpots?: [number, number, number][];
}): CityIntersection {
  const roadZ = opts?.roadZ ?? -1.4; const group = new THREE.Group(); group.name = 'perempatan-kota';
  const colliders: Collider[] = []; const flat: MeshOpts = { shadow: 'receive' };
  /* tanah dasar kota lembut (muted, tidak silau) */
  const ground = box(34, 0.06, 26, '#7e9070', 0,
    { surface: 'grass', repeat: 14, shadow: 'receive' }); group.add(place(ground, 0, -0.045, -2));
  /* jalan horizontal (sumbu X, lebar Z 4,6) + vertikal (x=-3,6, lebar 4) */
  const roadH = box(30, 0.05, 4.6, '#565b63', 0,
    { surface: 'asphalt', repeat: 10, shadow: 'receive' }); group.add(place(roadH, 0, 0, roadZ));
  const roadV = box(4, 0.056, 24, '#52575f', 0,
    { surface: 'asphalt', repeat: 8, shadow: 'receive' }); group.add(place(roadV, -3.6, 0, -2));
  /* trotoar: tenggara (z>0,9) + barat daya + seberang jalan (utara) */
  const walkC = '#b3aa9c'; const sidewalks: [number, number, number, number][] = [
    // [pusatX, pusatZ, lebarX, dalamZ]
    [5.2, roadZ + 3.55, 13.6, 2.5],   // tenggara: x -1,6..12, z 0,9..3,4 (roadZ=-1,4)
    [-8.8, roadZ + 3.55, 6.4, 2.5],   // barat daya
    [5.2, roadZ - 3.55, 13.6, 2.5],   // seberang (timur laut)
    [-8.8, roadZ - 3.55, 6.4, 2.5],   // seberang barat
  ]; for (const [cx, cz, w, d] of sidewalks) {
    const sw = box(w, 0.14, d, walkC, 0, { surface: 'plaster', repeat: 6, shadow: 'receive' });
    group.add(place(sw, cx, 0.045, cz));
    // garis ubin trotoar
    for (let gx = cx - w / 2 + 2.4; gx < cx + w / 2 - 0.4; gx += 2.4)
      group.add(place(box(0.035, 0.012, d - 0.1, '#9a9182', 0, flat), gx, 0.118, cz));
  }
  /* curb + drainase sepanjang tepi jalan horizontal */
  for (const s of [-1, 1]) {
    group.add(place(box(30, 0.1, 0.16, '#8f887b', 0, flat), 0, 0.05, roadZ + s * 2.38));
    for (let gx = -11; gx <= 11; gx += 2.75) {
      if (gx > -6.2 && gx < -1) continue; // lewati mulut jalan vertikal
      const grate = box(0.55, 0.02, 0.3, '#3c4148', 0, flat); group.add(place(grate, gx, 0.035, roadZ + s * 2.12));
      for (let b = -1; b <= 1; b += 2)
        group.add(place(box(0.05, 0.024, 0.26, '#6a7078', 0, flat), gx + b * 0.16, 0.037, roadZ + s * 2.12));
    }
  }
  /* zebra cross menyeberangi jalan horizontal di x≈-1,6 */
  for (let i = 0; i < 6; i++) {
    const stripe = box(2.0, 0.018, 0.44, '#e6e2d6', 0, flat);
    group.add(place(stripe, -1.6, 0.04, roadZ - 1.85 + i * 0.74));
  }
  /* garis stop (lajur dari kanan berhenti sebelum zebra) + garis tepi */
  group.add(place(box(0.32, 0.018, 2.0, '#e6e2d6', 0, flat), 0.15, 0.04, roadZ - 1.15)); for (const s of [-1, 1])
    group.add(place(box(30, 0.014, 0.1, '#d8d2c2', 0, flat), 0, 0.034, roadZ + s * 2.05));
  /* marka tengah putus-putus kuning (horizontal) & putih (vertikal) */
  for (let gx = -13.5; gx <= 13.5; gx += 1.7) {
    if (gx > -6.4 && gx < 0.6) continue; // persimpangan + zebra
    group.add(place(box(0.95, 0.016, 0.13, '#d9a83c', 0, flat), gx, 0.038, roadZ));
  }
  for (let gz = -12; gz <= 8; gz += 1.7) {
    if (gz > roadZ - 2.9 && gz < roadZ + 2.9) continue;
    group.add(place(box(0.13, 0.016, 0.95, '#d8d2c2', 0, flat), -3.6, 0.04, gz));
  }
  /* tiang listrik + kabel melengkung (seberang jalan) */
  const poleXs = [-8.5, 1.5, 9.5]; const poleTopY = 5.1; for (const px of poleXs) {
    const pz = roadZ - 3.1; const pole = place(cyl(0.07, 0.09, poleTopY, '#5d5248', 1.02, 10), px, poleTopY / 2, pz); pole.name = 'tiang-listrik'; group.add(pole);
    group.add(place(box(1.1, 0.07, 0.07, '#5d5248', 0), px, poleTopY - 0.35, pz)); for (const s of [-0.45, 0.45])
      group.add(place(cyl(0.035, 0.045, 0.12, '#d8d2c2', 0, 8), px + s, poleTopY - 0.25, pz));
    colliders.push({ x: px, z: pz, r: 0.22 });
  }
  for (let i = 0; i < poleXs.length - 1; i++) {
    for (const s of [-0.45, 0.45]) {
      const a = new THREE.Vector3(poleXs[i] + s, poleTopY - 0.2, roadZ - 3.1);
      const b = new THREE.Vector3(poleXs[i + 1] + s, poleTopY - 0.2, roadZ - 3.1);
      const mid = a.clone().add(b).multiplyScalar(0.5); mid.y -= 0.55;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const wire = mesh(new THREE.TubeGeometry(curve, 20, 0.016, 6), '#2c3036', 0,
        { shadow: 'none' }); group.add(wire);
    }
  }
  /* pohon jalan di trotoar tenggara + barat daya */
  const treeSpots: [number, number, number][] = opts?.treeSpots ?? [[3.6, 2.55, 1], [7.6, 2.55, 0.85], [-8.2, 2.55, 0.95]];
  for (const [tx, tz, ts] of treeSpots) {
    const tree = new THREE.Group(); tree.name = 'pohon-jalan'; tree.position.set(tx, 0.11, tz); tree.scale.setScalar(ts);
    const ring = cyl(0.42, 0.46, 0.16, '#9a9182', 1.02, 18); tree.add(place(ring, 0, 0.08, 0));
    tree.add(place(cyl(0.3, 0.34, 0.05, '#6b5138', 0, 16), 0, 0.17, 0));
    tree.add(place(cyl(0.07, 0.11, 1.5, '#6e5136', 1.03, 10), 0, 0.9, 0));
    const greens = ['#5d8452', '#6f9e5e', '#527a48']; const blobs: [number, number, number, number][] = [
      [0, 2.15, 0, 0.78], [-0.5, 1.8, 0.15, 0.55], [0.52, 1.85, -0.1, 0.58], [0.05, 2.6, 0.1, 0.52],
    ]; blobs.forEach(([bx, by, bz, br], i) =>
      tree.add(place(ball(br, greens[i % 3], 1.03), bx, by, bz))); group.add(tree);
    colliders.push({ x: tx, z: tz, r: 0.45 });
  }
  /* halte kecil + bangku di trotoar tenggara */
  const halte = new THREE.Group(); halte.name = 'halte'; halte.position.set(5.6, 0.11, 2.75); for (const sx of [-0.95, 0.95])
    halte.add(place(cyl(0.04, 0.04, 2.15, '#4c6b62', 0, 10), sx, 1.07, -0.32));
  const halteRoof = box(2.3, 0.07, 0.95, '#4c6b62', 1.02); halteRoof.rotation.x = 0.1;
  halte.add(place(halteRoof, 0, 2.18, 0)); for (let i = 0; i < 3; i++)
    halte.add(place(box(1.9, 0.045, 0.13, '#8a6844', 0), 0, 0.52, -0.22 + i * 0.16)); for (let i = 0; i < 2; i++)
    halte.add(place(box(1.9, 0.12, 0.04, '#8a6844', 0), 0, 0.82 + i * 0.24, -0.34)); for (const sx of [-0.8, 0.8])
    halte.add(place(box(0.06, 0.52, 0.42, '#3c4148', 0), sx, 0.26, -0.05));
  const signPole = cyl(0.03, 0.03, 2.3, '#4c545c', 0, 8); halte.add(place(signPole, 1.35, 1.15, 0.15));
  halte.add(place(box(0.44, 0.56, 0.04, '#d9a83c', 1.03), 1.35, 2.05, 0.15)); // papan polos tanpa teks
  const busMotif = box(0.3, 0.2, 0.02, '#3c4148', 0, { shadow: 'none' });     // motif bus sederhana
  halte.add(place(busMotif, 1.35, 2.08, 0.18)); for (const s of [-0.09, 0.09])
    halte.add(place(disc(0.04, '#e6e2d6', { shadow: 'none' }), 1.35 + s, 1.97, 0.185)); group.add(halte);
  colliders.push({ x: 5.6, z: 2.6, r: 0.75 }, { x: 6.95, z: 2.9, r: 0.18 });
  /* pot tanaman dekat sudut */
  const potSpots: [number, number][] = opts?.potSpots ?? [[-0.9, 1.35], [1.9, 1.35], [-6.3, 1.35]]; for (const [px, pz] of potSpots) {
    const potG = new THREE.Group(); potG.name = 'pot-tanaman'; potG.position.set(px, 0.11, pz);
    potG.add(place(cyl(0.26, 0.19, 0.38, '#a85f42', 1.04, 14), 0, 0.19, 0)); const shrub = ball(0.3, '#5d8452', 1.04);
    shrub.scale.y = 0.82; potG.add(place(shrub, 0, 0.58, 0)); for (let i = 0; i < 5; i++) {
      const a = i * 1.256; potG.add(place(ball(0.045, i % 2 ? '#d98a9e' : '#e3b959', 0),
        Math.cos(a) * 0.24, 0.72, Math.sin(a) * 0.24));
    }
    group.add(potG); colliders.push({ x: px, z: pz, r: 0.32 });
  }
  /* blok ruko sederhana jauh di belakang (z -9..-11), muted, tanpa teks/logo */
  const ruko: [number, number, number, string][] = [
    // [pusatX, lebar, tinggi, warna]
    [-6.5, 6, 6.2, '#b09a82'], [0.5, 7, 7, '#9db0a4'], [7.5, 6, 5.4, '#b5a48e'],
  ]; for (const [cx, w, h, color] of ruko) {
    const b = new THREE.Group(); b.name = 'ruko-latar'; b.position.set(cx, 0, -10);
    b.add(place(box(w, h, 3, color, 1.01, { surface: 'plaster', repeat: 3 }), 0, h / 2, 0));
    b.add(place(box(w + 0.3, 0.28, 3.3, '#6e6257', 0), 0, h + 0.14, 0));      // parapet atap
    b.add(place(box(w * 0.92, 0.5, 0.1, '#7d8a80', 0), 0, 2.85, 1.53));       // papan toko POLOS
    const awning = box(w * 0.92, 0.05, 0.85, '#8a5f4a', 0); awning.rotation.x = 0.32;
    b.add(place(awning, 0, 2.5, 1.85));
    b.add(place(box(1.1, 2.1, 0.08, '#4c545c', 0), -w / 4, 1.05, 1.52));      // pintu
    b.add(place(box(w * 0.42, 1.7, 0.06, '#5d6d74', 0, { shadow: 'none' }), w / 5, 1.15, 1.52)); // etalase gelap
    const cols = Math.floor(w / 1.3); for (let floor = 0; floor < Math.floor((h - 3.4) / 1.6) + 1; floor++)
      for (let c = 0; c < cols; c++) {
        const lit = (floor * 3 + c + Math.round(cx)) % 5 === 0;
        b.add(place(box(0.78, 1.05, 0.06, lit ? '#c9a86a' : '#46525c', 0,
          lit ? { emissive: '#a87f3d', emissiveI: 0.35, shadow: 'none' } : { shadow: 'none' }),
          -w / 2 + 0.85 + c * 1.3, 3.9 + floor * 1.6, 1.52));
      }
    group.add(b);
  }
  return { group, colliders };
}

/* ================= 4. INTERIOR KANTOR POLISI (generik) ================= */

export type ScreenMode = 'mati' | 'siap' | 'putar';

export interface PoliceStationInterior {
  group: THREE.Group; screen: THREE.Group; setScreen: (mode: ScreenMode, progress?: number) => void;
  update: (t: number) => void; deskTopY: number; colliders: Collider[]; size: { w: number; d: number; h: number };
}
export function createPoliceStationInterior(
  opts?: { wallColor?: string }
): PoliceStationInterior {
  const group = new THREE.Group(); group.name = 'kantor-polisi';
  const wall = opts?.wallColor ?? '#c3ccc2';   // sage lembut muted
  const trim = '#5d7268', wood = '#8a6844', darkMetal = '#4c545c'; const W = 9, H = 4.2, backZ = -3.2;
  const colliders: Collider[] = [];
  /* lantai ubin lembut + karpet */
  const floor = box(W, 0.08, 6.9, '#b8b2a4', 0,
    { surface: 'stone-wall', repeat: 6, shadow: 'receive' }); group.add(place(floor, 0, -0.04, 0.15));
  group.add(place(box(3.4, 0.025, 2.0, '#7d8a80', 0, { shadow: 'receive' }), 0, 0.013, 0.7));
  group.add(place(box(3.1, 0.028, 1.7, '#93a294', 0, { shadow: 'receive' }), 0, 0.015, 0.7));
  /* dinding belakang + wainscot + dinding samping sebagian */
  group.add(place(box(W, H, 0.18, wall, 0, { surface: 'plaster', repeat: 4, shadow: 'receive' }),
    0, H / 2, backZ - 0.09));
  group.add(place(box(W, 1.05, 0.05, trim, 0, { shadow: 'receive' }), 0, 0.52, backZ + 0.025));
  group.add(place(box(W, 0.07, 0.07, '#e0d9c8', 0), 0, 1.08, backZ + 0.03)); for (const s of [-1, 1]) {
    const side = box(0.18, H, 3.0, wall, 0, { surface: 'plaster', repeat: 3, shadow: 'receive' });
    group.add(place(side, s * (W / 2), H / 2, backZ + 1.5));
    group.add(place(box(0.05, 1.05, 3.0, trim, 0, { shadow: 'receive' }), s * (W / 2 - 0.11), 0.52, backZ + 1.5));
  }
  /* jendela berkisi di dinding belakang, kiri-kanan layar */
  const makeWindow = (wx: number) => {
    const win = new THREE.Group(); win.position.set(wx, 2.75, backZ + 0.03);
    win.add(box(1.25, 1.55, 0.07, '#e0d9c8', 1.01)); win.add(place(box(1.08, 1.38, 0.04, '#a9c3c9', 0,
      { emissive: '#7d9aa3', emissiveI: 0.25, shadow: 'none' }), 0, 0, 0.03)); for (let i = -2; i <= 2; i++)
      win.add(place(cyl(0.016, 0.016, 1.38, darkMetal, 0, 8), i * 0.21, 0, 0.07));
    win.add(place(box(1.08, 0.045, 0.04, darkMetal, 0), 0, 0, 0.07));
    win.add(place(box(1.4, 0.07, 0.16, '#e0d9c8', 0), 0, -0.82, 0.05)); group.add(win);
  }; makeWindow(-3.45); makeWindow(3.45);
  /* ---------- layar rekaman besar di dinding belakang ---------- */
  const screen = new THREE.Group(); screen.name = 'layar-rekaman'; screen.position.set(0, 2.5, backZ + 0.12); group.add(screen);
  screen.add(box(2.78, 1.68, 0.1, '#23272e', 1.01));
  const surface = box(2.6, 1.5, 0.03, '#20242c', 0, { basic: true, shadow: 'none' });
  screen.add(place(surface, 0, 0, 0.045)); const surfaceMat = surface.material as THREE.MeshBasicMaterial;
  const SZ = 0.075; // z miniatur, sedikit di depan permukaan
  const flatOpts: MeshOpts = { basic: true, shadow: 'none' };
  /* ikon play (mode siap) */
  const playShape = new THREE.Shape();
  playShape.moveTo(-0.16, -0.22); playShape.lineTo(-0.16, 0.22); playShape.lineTo(0.24, 0); playShape.closePath();
  const playIcon = mesh(new THREE.ShapeGeometry(playShape), '#ffffff', 0,
    { basic: true, opacity: 0.95, shadow: 'none' }); playIcon.position.set(0, 0, SZ); playIcon.visible = false;
  screen.add(playIcon); const playRing = mesh(new THREE.TorusGeometry(0.42, 0.03, 8, 36), '#ffffff', 0,
    { basic: true, opacity: 0.8, shadow: 'none' }); playRing.position.set(0, 0, SZ); playRing.visible = false;
  screen.add(playRing);
  /* miniatur dashcam 2,5D (mode putar) */
  const mini = new THREE.Group(); mini.visible = false; screen.add(mini);
  // siluet bangunan + pohon di latar layar
  const skyline: [number, number, number, string][] = [
    [-1.05, 0.55, 0.42, '#8fa5ad'], [-0.62, 0.42, 0.34, '#7d949e'], [0.55, 0.5, 0.4, '#8fa5ad'],
    [1.02, 0.62, 0.44, '#7d949e'],
  ]; for (const [bx, bh, bw, bc] of skyline)
    mini.add(place(box(bw, bh, 0.015, bc, 0, flatOpts), bx, -0.08 + bh / 2, SZ)); for (const tx of [-0.25, 0.22]) {
    mini.add(place(box(0.035, 0.22, 0.015, '#6e5136', 0, flatOpts), tx, 0.02, SZ));
    mini.add(place(disc(0.11, '#6f9e5e', flatOpts), tx, 0.22, SZ));
  }
  mini.add(place(box(2.6, 0.12, 0.015, '#c9c2ae', 0, flatOpts), 0, -0.15, SZ));  // trotoar
  mini.add(place(box(2.6, 0.54, 0.015, '#4c5158', 0, flatOpts), 0, -0.48, SZ));  // jalan
  for (let i = 0; i < 5; i++) // marka tengah putus-putus
    mini.add(place(box(0.24, 0.035, 0.016, '#d9a83c', 0, flatOpts), -1.05 + i * 0.52, -0.48, SZ + 0.002));
  for (let i = 0; i < 4; i++) { // zebra mini
    const stripe = box(0.09, 0.42, 0.016, '#e6e2d6', 0, flatOpts); stripe.rotation.z = 0.18;
    mini.add(place(stripe, -0.78 + i * 0.17, -0.48, SZ + 0.002));
  }
  // lampu lalu lintas mini, merah menyala BESAR
  const miniLight = new THREE.Group(); miniLight.position.set(-1.02, -0.21, SZ + 0.01);
  miniLight.add(place(box(0.04, 0.62, 0.015, '#3f4a44', 0, flatOpts), 0, 0.31, 0));
  miniLight.add(place(box(0.17, 0.44, 0.02, '#23272e', 0, flatOpts), 0, 0.72, 0));
  const miniRedHalo = disc(0.13, '#e23b2e', { basic: true, opacity: 0.35, shadow: 'none' });
  miniLight.add(place(miniRedHalo, 0, 0.86, 0.012));
  miniLight.add(place(disc(0.075, '#ff4a3a', flatOpts), 0, 0.86, 0.014));
  miniLight.add(place(disc(0.05, '#5f4c24', flatOpts), 0, 0.72, 0.014));
  miniLight.add(place(disc(0.05, '#26473a', flatOpts), 0, 0.58, 0.014)); mini.add(miniLight);
  // gerobak mini (terguling saat progress > 0,72)
  const miniCart = new THREE.Group(); const cartBaseY = -0.66; miniCart.position.set(0.02, cartBaseY, SZ + 0.02);
  miniCart.add(place(box(0.36, 0.2, 0.02, '#2f7d6a', 0, flatOpts), 0, 0.16, 0));
  miniCart.add(place(box(0.2, 0.16, 0.021, '#cfe4e2', 0, flatOpts), -0.06, 0.34, 0));
  miniCart.add(place(box(0.42, 0.05, 0.02, '#c65a3d', 0, flatOpts), 0, 0.46, 0));
  miniCart.add(place(disc(0.055, '#2c3036', flatOpts), -0.1, 0.055, 0.005));
  miniCart.add(place(disc(0.055, '#2c3036', flatOpts), 0.13, 0.055, 0.005)); mini.add(miniCart);
  // mobil mini bergerak kanan → kiri
  const miniCar = new THREE.Group(); miniCar.position.set(1.02, cartBaseY, SZ + 0.03);
  miniCar.add(place(box(0.54, 0.17, 0.02, '#b5533c', 0, flatOpts), 0, 0.15, 0));
  miniCar.add(place(box(0.3, 0.15, 0.02, '#a34a34', 0, flatOpts), 0.02, 0.3, 0));
  miniCar.add(place(box(0.24, 0.1, 0.021, '#b9d2d8', 0, flatOpts), 0.02, 0.31, 0));
  miniCar.add(place(disc(0.065, '#23272e', flatOpts), -0.17, 0.065, 0.005));
  miniCar.add(place(disc(0.065, '#23272e', flatOpts), 0.18, 0.065, 0.005));
  miniCar.add(place(disc(0.035, '#ffd98a', flatOpts), -0.28, 0.17, 0.005)); // lampu depan
  mini.add(miniCar);
  // titik rekam + bar progress
  const recDot = disc(0.05, '#ff3b30', flatOpts); mini.add(place(recDot, 1.13, 0.58, SZ + 0.01));
  const recRing = mesh(new THREE.TorusGeometry(0.075, 0.014, 8, 24), '#ffffff', 0,
    { basic: true, opacity: 0.85, shadow: 'none' }); mini.add(place(recRing, 1.13, 0.58, SZ + 0.01));
  mini.add(place(box(2.3, 0.045, 0.015, '#23272e', 0,
    { basic: true, opacity: 0.55, shadow: 'none' }), 0, -0.695, SZ + 0.01));
  const progressFill = box(2.3, 0.045, 0.016, '#e23b2e', 0, flatOpts);
  mini.add(place(progressFill, -1.15, -0.695, SZ + 0.012));
  let screenMode: ScreenMode = 'mati'; let screenProgress = 0; const applyProgress = () => {
    const p = screenProgress;
    miniCar.position.x = 1.02 - p * 1.0;                       // kanan → kiri, berhenti di gerobak
    const tip = smooth(0.72, 0.94, p); miniCart.rotation.z = tip * 1.18;                          // terguling ke kiri
    miniCart.position.x = 0.02 - tip * 0.14; miniCart.position.y = cartBaseY + Math.sin(tip * Math.PI) * 0.05;
    progressFill.scale.x = Math.max(p, 0.001); progressFill.position.x = -1.15 + 1.15 * p;
  }; const setScreen = (mode: ScreenMode, progress?: number) => {
    screenMode = mode; if (progress !== undefined) screenProgress = clamp01(progress);
    surfaceMat.color.set(mode === 'mati' ? '#20242c' : mode === 'siap' ? '#6f9db8' : '#a9c6cf');
    playIcon.visible = mode === 'siap'; playRing.visible = mode === 'siap'; mini.visible = mode === 'putar';
    if (mode === 'putar') applyProgress();
  }; setScreen('mati', 0);
  /* ---------- meja panjang menghadap kamera + kursi ---------- */
  const deskTopY = 0.95; const desk = new THREE.Group(); desk.name = 'meja-polisi'; desk.position.set(0, 0, -0.6);
  desk.add(place(box(3.6, 0.08, 0.85, wood, 1.01, { surface: 'wood-plank', repeat: 3 }), 0, deskTopY - 0.04, 0));
  desk.add(place(box(3.4, 0.62, 0.06, '#75552f', 0), 0, 0.52, 0.36));      // panel depan meja
  for (const sx of [-1.65, 1.65])
    desk.add(place(box(0.09, 0.88, 0.75, '#75552f', 0), sx, 0.44, 0));
  // kertas, map, mug, telepon meja, lampu meja kecil
  for (const [px, pz, ang] of [[-0.7, 0.08, 0.2], [-0.55, -0.12, -0.15], [0.75, 0.05, 0.1]] as const) {
    const paper = box(0.3, 0.012, 0.42, '#f2eee2', 0, { shadow: 'receive' }); paper.rotation.y = ang;
    desk.add(place(paper, px, deskTopY + 0.008, pz));
  }
  desk.add(place(box(0.34, 0.05, 0.46, '#7d4a3a', 1.03), 1.25, deskTopY + 0.03, -0.05));
  desk.add(place(box(0.32, 0.04, 0.44, '#4a6b8a', 1.03), 1.25, deskTopY + 0.075, -0.05));
  desk.add(place(cyl(0.05, 0.042, 0.11, '#c65a3d', 1.05, 14), -1.25, deskTopY + 0.055, 0.15));
  desk.add(place(box(0.26, 0.07, 0.2, '#2e3338', 1.04), -1.45, deskTopY + 0.035, -0.18));
  desk.add(place(box(0.3, 0.03, 0.06, '#3c4148', 0), -1.45, deskTopY + 0.085, -0.18));
  const deskLampArm = cyl(0.016, 0.016, 0.42, darkMetal, 0, 8); deskLampArm.rotation.z = 0.5;
  desk.add(place(deskLampArm, 1.62, deskTopY + 0.2, -0.25));
  desk.add(place(cyl(0.04, 0.1, 0.11, '#3d6e8f', 1.04, 14), 1.5, deskTopY + 0.42, -0.25)); group.add(desk);
  colliders.push({ x: -1.2, z: -0.6, r: 0.7 }, { x: 0, z: -0.6, r: 0.7 }, { x: 1.2, z: -0.6, r: 0.7 });
  const makeChair = (cx: number, cz: number, rotY: number, color = '#4a5d68') => {
    const chair = new THREE.Group(); chair.name = 'kursi'; chair.position.set(cx, 0, cz); chair.rotation.y = rotY;
    chair.add(place(box(0.48, 0.06, 0.46, color, 1.03), 0, 0.48, 0));
    chair.add(place(box(0.46, 0.55, 0.06, color, 1.03), 0, 0.85, -0.22));
    for (const sx of [-0.2, 0.2]) for (const sz of [-0.19, 0.19])
      chair.add(place(cyl(0.022, 0.022, 0.48, darkMetal, 0, 8), sx, 0.24, sz)); group.add(chair); return chair;
  }; makeChair(-0.85, -1.35, 0.08); makeChair(0.85, -1.35, -0.06);
  makeChair(0, 0.28, Math.PI, '#6b7f6e'); // kursi pengunjung menghadap meja
  /* lemari arsip kiri-kanan */
  const makeCabinet = (cx: number) => {
    const cab = new THREE.Group(); cab.name = 'lemari-arsip'; cab.position.set(cx, 0, -2.75);
    cab.add(place(box(1.0, 1.85, 0.5, '#8b95a0', 1.02), 0, 0.93, 0)); for (let i = 0; i < 4; i++) {
      cab.add(place(box(0.86, 0.36, 0.03, '#7c8691', 0), 0, 0.32 + i * 0.43, 0.26));
      cab.add(place(box(0.3, 0.035, 0.035, darkMetal, 0), 0, 0.32 + i * 0.43, 0.29));
      cab.add(place(box(0.16, 0.07, 0.012, '#e0d9c8', 0, { shadow: 'none' }), 0, 0.44 + i * 0.43, 0.28));
    }
    group.add(cab); colliders.push({ x: cx, z: -2.75, r: 0.55 });
  }; makeCabinet(-3.85); makeCabinet(3.85);
  /* papan pengumuman motif kertas (tanpa tulisan) + poster perisai polos */
  const board = new THREE.Group(); board.name = 'papan-pengumuman'; board.position.set(2.55, 1.62, backZ + 0.06);
  board.add(box(1.25, 0.9, 0.05, wood, 1.01)); board.add(place(box(1.12, 0.77, 0.03, '#c2a173', 0), 0, 0, 0.025));
  const paperSpots: [number, number, string][] = [
    [-0.36, 0.18, '#f2eee2'], [-0.05, 0.2, '#dfe9e4'], [0.3, 0.15, '#f2e3c8'],
    [-0.3, -0.18, '#e8d8dc'], [0.08, -0.16, '#f2eee2'], [0.38, -0.2, '#d8e2ec'],
  ]; paperSpots.forEach(([px, py, pc], i) => {
    const paper = box(0.24, 0.3, 0.012, pc, 0, { shadow: 'none' }); paper.rotation.z = (i % 3 - 1) * 0.06;
    board.add(place(paper, px, py, 0.05));
    board.add(place(disc(0.018, '#c0392b', { shadow: 'none' }), px, py + 0.13, 0.06));
  }); group.add(board);
  const poster = new THREE.Group(); poster.name = 'poster'; poster.position.set(-2.55, 1.7, backZ + 0.05);
  poster.add(box(0.78, 1.05, 0.04, '#e8e2d2', 1.01));
  const shield = new THREE.Shape(); // siluet perisai polos, tanpa lambang resmi/teks
  shield.moveTo(0, 0.34); shield.lineTo(0.26, 0.24); shield.lineTo(0.26, -0.05);
  shield.quadraticCurveTo(0.26, -0.3, 0, -0.42); shield.quadraticCurveTo(-0.26, -0.3, -0.26, -0.05);
  shield.lineTo(-0.26, 0.24); shield.closePath();
  const shieldMesh = mesh(new THREE.ShapeGeometry(shield), '#3d5a78', 0, { shadow: 'none' });
  shieldMesh.position.z = 0.03; poster.add(shieldMesh);
  const shieldInner = mesh(new THREE.ShapeGeometry(shield), '#d9a83c', 0, { shadow: 'none' });
  shieldInner.scale.setScalar(0.72); shieldInner.position.z = 0.04; poster.add(shieldInner);
  poster.add(place(disc(0.09, '#3d5a78', { shadow: 'none' }), 0, 0.02, 0.05)); group.add(poster);
  /* jam dinding (jarum bergerak via update) */
  const clock = new THREE.Group(); clock.position.set(1.95, 3.5, backZ + 0.08); clock.add(disc(0.27, '#f2eee2', {}));
  const clockRim = mesh(new THREE.TorusGeometry(0.27, 0.03, 8, 32), darkMetal, 0);
  clock.add(place(clockRim, 0, 0, 0.01)); for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6; clock.add(place(box(0.02, 0.05, 0.012, '#3c4148', 0, { shadow: 'none' }),
      Math.sin(a) * 0.21, Math.cos(a) * 0.21, 0.02));
  }
  const hourHand = new THREE.Group();
  hourHand.add(place(box(0.035, 0.14, 0.014, '#23272e', 0, { shadow: 'none' }), 0, 0.05, 0.025));
  const minuteHand = new THREE.Group();
  minuteHand.add(place(box(0.025, 0.21, 0.014, '#23272e', 0, { shadow: 'none' }), 0, 0.08, 0.03));
  clock.add(hourHand, minuteHand); clock.add(place(disc(0.03, '#c0392b', { shadow: 'none' }), 0, 0, 0.035));
  group.add(clock);
  /* lampu gantung 2 + tanaman + bangku tunggu + dispenser */
  const hangLamps: THREE.Group[] = []; for (const lx of [-1.8, 1.8]) {
    const pivot = new THREE.Group(); pivot.position.set(lx, H, -0.7);
    pivot.add(place(cyl(0.012, 0.012, 0.7, darkMetal, 0, 6), 0, -0.35, 0));
    pivot.add(place(cyl(0.07, 0.26, 0.2, trim, 1.03, 18), 0, -0.78, 0)); pivot.add(place(ball(0.075, '#ffe3a8', 0,
      { emissive: '#ffcf7a', emissiveI: 0.9, shadow: 'none' }), 0, -0.9, 0)); group.add(pivot); hangLamps.push(pivot);
  }
  const plant = new THREE.Group(); plant.name = 'tanaman-kantor'; plant.position.set(-4.0, 0, -1.6);
  plant.add(place(cyl(0.26, 0.19, 0.42, '#a85f42', 1.04, 14), 0, 0.21, 0));
  plant.add(place(cyl(0.035, 0.05, 0.6, '#6e5136', 0, 8), 0, 0.65, 0));
  for (const [px, py, pz, pr] of [[0, 1.2, 0, 0.42], [-0.3, 0.98, 0.1, 0.3], [0.3, 1.02, -0.08, 0.32]] as const)
    plant.add(place(ball(pr, '#5d8452', 1.03), px, py, pz)); group.add(plant);
  colliders.push({ x: -4.0, z: -1.6, r: 0.36 });
  const bench = new THREE.Group(); bench.name = 'bangku-tunggu'; bench.position.set(3.9, 0, 0.7); bench.rotation.y = -Math.PI / 2;
  for (let i = 0; i < 3; i++)
    bench.add(place(box(1.9, 0.05, 0.14, wood, 0), 0, 0.46, -0.16 + i * 0.17)); for (let i = 0; i < 2; i++)
    bench.add(place(box(1.9, 0.13, 0.04, wood, 0), 0, 0.78 + i * 0.26, -0.26)); for (const sx of [-0.82, 0.82])
    bench.add(place(box(0.07, 0.46, 0.44, darkMetal, 0), sx, 0.23, 0)); group.add(bench);
  colliders.push({ x: 3.9, z: 0.1, r: 0.5 }, { x: 3.9, z: 1.3, r: 0.5 });
  const dispenser = new THREE.Group(); dispenser.name = 'dispenser'; dispenser.position.set(-4.05, 0, 0.55);
  dispenser.add(place(box(0.36, 0.85, 0.36, '#d8d2c2', 1.03), 0, 0.43, 0));
  dispenser.add(place(cyl(0.14, 0.15, 0.42, '#7fb3c9', 1.03, 16,
    { opacity: 0.75 }), 0, 1.07, 0)); dispenser.add(place(box(0.2, 0.16, 0.03, '#3c4148', 0), 0, 0.62, 0.19));
  group.add(dispenser); colliders.push({ x: -4.05, z: 0.55, r: 0.3 });
  const update = (t: number) => {
    if (screenMode === 'putar') {
      const blink = Math.sin(t * 5.2) > -0.2; recDot.visible = blink; recRing.visible = blink;
    }
    minuteHand.rotation.z = -t * 0.12 - 2.2; hourHand.rotation.z = -t * 0.01 - 5.6; hangLamps.forEach((pivot, i) => {
      pivot.rotation.z = Math.sin(t * 0.9 + i * 1.7) * 0.02; pivot.rotation.x = Math.cos(t * 0.7 + i) * 0.015;
    });
  }; update(0);
  return {
    group, screen, setScreen, update, deskTopY, colliders,
    size: { w: W, d: 6.9, h: H },
  };
}

/* ================= 5. SMARTPHONE ================= */

export type PhoneMode = 'mati' | 'rekam' | 'viral';

export interface Smartphone {
  group: THREE.Group; setScreen: (mode: PhoneMode, t?: number) => void; update: (t: number) => void;
}
export function createSmartphone(opts?: { screenColor?: string }): Smartphone {
  const accent = opts?.screenColor ?? '#f6e8dd'; const group = new THREE.Group(); group.name = 'smartphone';
  const flatOpts: MeshOpts = { basic: true, shadow: 'none' };
  group.add(box(0.16, 0.32, 0.03, '#23272e', 1.02));
  const screenMesh = box(0.14, 0.29, 0.006, '#14181e', 0, { basic: true, shadow: 'none' });
  group.add(place(screenMesh, 0, 0, 0.015)); const screenMat = screenMesh.material as THREE.MeshBasicMaterial;
  group.add(place(disc(0.006, '#3c4148', { shadow: 'none' }), 0, 0.132, 0.019)); // kamera depan
  group.add(place(box(0.008, 0.05, 0.012, '#3c4148', 0), 0.083, 0.06, 0));       // tombol samping
  group.add(place(box(0.008, 0.035, 0.012, '#3c4148', 0), 0.083, -0.01, 0));
  group.add(place(disc(0.016, '#3c4148', { shadow: 'none' }), -0.045, 0.11, -0.016)); // kamera belakang
  /* mode rekam: siluet jalan + mobil mini + titik merah */
  const recGroup = new THREE.Group(); recGroup.position.z = 0.02; recGroup.visible = false;
  recGroup.add(place(box(0.14, 0.1, 0.004, '#8fa5ad', 0, flatOpts), 0, 0.06, 0));
  recGroup.add(place(box(0.14, 0.09, 0.004, '#4c5158', 0, flatOpts), 0, -0.055, 0)); for (let i = 0; i < 3; i++)
    recGroup.add(place(box(0.03, 0.008, 0.005, '#d9a83c', 0, flatOpts), -0.045 + i * 0.045, -0.055, 0.001));
  recGroup.add(place(box(0.055, 0.028, 0.005, '#b5533c', 0, flatOpts), 0.02, -0.032, 0.001)); // mobil
  recGroup.add(place(box(0.032, 0.02, 0.005, '#b9d2d8', 0, flatOpts), 0.02, -0.012, 0.001));
  recGroup.add(place(box(0.04, 0.035, 0.005, '#2f7d6a', 0, flatOpts), -0.04, -0.035, 0.001)); // gerobak
  recGroup.add(place(box(0.048, 0.01, 0.005, '#c65a3d', 0, flatOpts), -0.04, -0.012, 0.001));
  recGroup.add(place(disc(0.011, '#ff4a3a', flatOpts), -0.045, 0.055, 0.001));  // lampu merah mini
  const phoneRecDot = disc(0.009, '#ff3b30', flatOpts); recGroup.add(place(phoneRecDot, -0.052, 0.122, 0.001));
  for (const [cx, cy] of [[-0.058, 0.128], [0.058, 0.128], [-0.058, -0.128], [0.058, -0.128]] as const) {
    recGroup.add(place(box(0.02, 0.004, 0.004, '#ffffff', 0, flatOpts), cx, cy, 0.001));
    recGroup.add(place(box(0.004, 0.02, 0.004, '#ffffff', 0, flatOpts),
      cx + (cx < 0 ? -0.008 : 0.008), cy + (cy < 0 ? 0.008 : -0.008), 0.001));
  }
  group.add(recGroup);
  /* mode viral: hati + komentar + bar notifikasi (bentuk, bukan teks) */
  const viralGroup = new THREE.Group(); viralGroup.position.z = 0.02; viralGroup.visible = false;
  for (let i = 0; i < 3; i++) { // bar notifikasi
    const bar = box(0.115, 0.026, 0.004, '#ffffff', 0,
      { basic: true, opacity: 0.92, shadow: 'none' }); viralGroup.add(place(bar, 0, 0.112 - i * 0.036, 0));
    viralGroup.add(place(disc(0.008, i === 0 ? '#e23b5e' : '#4a7fb5', flatOpts),
      -0.045, 0.112 - i * 0.036, 0.003)); viralGroup.add(place(box(0.07, 0.007, 0.004, '#c9c2ae', 0, flatOpts),
      0.012, 0.112 - i * 0.036, 0.003));
  }
  const heartShape = new THREE.Shape(); heartShape.moveTo(0, -0.038);
  heartShape.bezierCurveTo(-0.055, 0.005, -0.042, 0.045, -0.02, 0.045);
  heartShape.bezierCurveTo(-0.006, 0.045, 0, 0.034, 0, 0.026);
  heartShape.bezierCurveTo(0, 0.034, 0.006, 0.045, 0.02, 0.045);
  heartShape.bezierCurveTo(0.042, 0.045, 0.055, 0.005, 0, -0.038);
  const heart = mesh(new THREE.ShapeGeometry(heartShape), '#e23b5e', 0, flatOpts);
  heart.position.set(-0.032, -0.045, 0.002); viralGroup.add(heart);
  const bubble = disc(0.026, '#ffffff', flatOpts); // gelembung komentar
  viralGroup.add(place(bubble, 0.038, -0.038, 0.002)); const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0); tailShape.lineTo(0.018, -0.004); tailShape.lineTo(0.002, -0.02); tailShape.closePath();
  const tail = mesh(new THREE.ShapeGeometry(tailShape), '#ffffff', 0, flatOpts);
  tail.position.set(0.03, -0.058, 0.002); viralGroup.add(tail); for (let i = 0; i < 3; i++)
    viralGroup.add(place(disc(0.004, '#8b95a0', flatOpts), 0.026 + i * 0.012, -0.038, 0.004));
  for (let i = 0; i < 4; i++) // deret titik bawah
    viralGroup.add(place(disc(0.005, i === 1 ? '#e23b5e' : '#c9c2ae', flatOpts),
      -0.03 + i * 0.02, -0.125, 0.002)); group.add(viralGroup);
  let mode: PhoneMode = 'mati'; const setScreen = (next: PhoneMode, t?: number) => {
    mode = next; screenMat.color.set(next === 'mati' ? '#14181e' : next === 'rekam' ? '#a9c6cf' : accent);
    recGroup.visible = next === 'rekam'; viralGroup.visible = next === 'viral'; if (t !== undefined) update(t);
  }; const update = (t: number) => {
    if (mode === 'rekam') phoneRecDot.visible = Math.sin(t * 5.2) > -0.2; if (mode === 'viral') {
      const s = 1 + Math.sin(t * 4.2) * 0.1; heart.scale.set(s, s, 1);
    }
  }; setScreen('mati');
  return { group, setScreen, update };
}
/* ================= 6. ASET EPISODE SAWAH (surat/uang/meja/panen) ================= */
// Aset reusable episode "Sawah Terakhir" (2026-12-28): segepok uang,
// surat wakaf/kertas, kertas beterbangan, meja tanda tangan, pulpen,
// seikat padi panen, piring makan pematang. Tanpa tulisan terbaca:
// garis surat hanya motif garis samar + stempel lingkaran.

/** Segepok uang kertas terikat pita. Origin tengah-bawah, ukuran ±0,36x0,17x0,24. */
export function createMoneyStack(opts?: { color?: string; bandColor?: string }): THREE.Group {
  const group = new THREE.Group(); group.name = 'segepok-uang';
  const bill = opts?.color ?? '#7fae7a';
  const billAlt = '#93bd8a';
  const rand = rng(77123);
  for (let i = 0; i < 7; i++) {
    const b = box(0.36, 0.022, 0.24, i % 2 ? bill : billAlt, 1.03);
    b.position.set((rand() - 0.5) * 0.018, 0.012 + i * 0.023, (rand() - 0.5) * 0.014);
    b.rotation.y = (rand() - 0.5) * 0.07;
    group.add(b);
  }
  // Motif lingkaran samar di lembar teratas (bukan angka/logo terbaca).
  const motif = disc(0.055, '#5d8a5f', { shadow: 'none' });
  motif.rotation.x = -Math.PI / 2;
  group.add(place(motif, -0.09, 0.176, 0));
  const motif2 = disc(0.04, '#a8cba0', { shadow: 'none' });
  motif2.rotation.x = -Math.PI / 2;
  group.add(place(motif2, 0.1, 0.176, 0.02));
  // Pita pengikat tengah.
  const band = box(0.1, 0.185, 0.255, opts?.bandColor ?? '#c9a13b', 1.02);
  group.add(place(band, 0, 0.088, 0));
  return group;
}

/** Surat/kertas resmi: lembar krem, motif garis tulisan samar, stempel
 *  lingkaran merah. Origin tengah, menghadap +Z, ukuran 0,44x0,6. */
export function createLetter(opts?: { aged?: boolean; sealColor?: string }): THREE.Group {
  const group = new THREE.Group(); group.name = 'surat';
  const paper = opts?.aged ? '#e8d9b8' : '#f4efe2';
  group.add(box(0.44, 0.6, 0.012, paper, 1.02));
  const lineCol = opts?.aged ? '#9a8258' : '#8b93a0';
  const rand = rng(opts?.aged ? 4451 : 9021);
  for (let i = 0; i < 8; i++) {
    const w = 0.3 - (i === 7 ? 0.12 : rand() * 0.05);
    const ln = box(w, 0.016, 0.004, lineCol, 0, { shadow: 'none' });
    group.add(place(ln, -0.17 + w / 2, 0.2 - i * 0.052, 0.009));
  }
  // Kepala surat: garis tebal + ornamen lingkaran kecil.
  group.add(place(box(0.34, 0.03, 0.004, lineCol, 0, { shadow: 'none' }), 0, 0.255, 0.009));
  // Stempel lingkaran + tanda tangan coretan (motif, bukan tulisan).
  const seal = disc(0.055, opts?.sealColor ?? '#b5533c', { shadow: 'none' });
  group.add(place(seal, 0.12, -0.2, 0.009));
  const sealIn = disc(0.034, paper, { shadow: 'none' });
  group.add(place(sealIn, 0.12, -0.2, 0.011));
  const sig = box(0.16, 0.014, 0.004, '#4a4238', 0, { shadow: 'none' });
  sig.rotation.z = 0.18;
  group.add(place(sig, -0.08, -0.23, 0.009));
  const sig2 = box(0.12, 0.012, 0.004, '#4a4238', 0, { shadow: 'none' });
  sig2.rotation.z = -0.22;
  group.add(place(sig2, -0.07, -0.26, 0.009));
  return group;
}

/** Selembar kertas polos dua sisi untuk kertas beterbangan (0,32x0,44).
 *  Origin tengah; posisi/rotasi diatur pemanggil (trek fisika episode). */
export function createPaperSheet(opts?: { color?: string }): THREE.Group {
  const group = new THREE.Group(); group.name = 'kertas-terbang';
  const sheet = box(0.32, 0.44, 0.006, opts?.color ?? '#f6f1e4', 1.01);
  group.add(sheet);
  const rand = rng(31337 + group.id);
  for (let i = 0; i < 5; i++) {
    const ln = box(0.22 - rand() * 0.06, 0.012, 0.003, '#a7adb8', 0, { shadow: 'none' });
    group.add(place(ln, -0.02, 0.14 - i * 0.07, 0.005));
    const ln2 = box(0.2 - rand() * 0.06, 0.012, 0.003, '#b6bcc6', 0, { shadow: 'none' });
    group.add(place(ln2, 0.01, 0.12 - i * 0.07, -0.005));
  }
  return group;
}

/** Pulpen untuk tanda tangan. Origin tengah, sumbu Y. */
export function createPen(opts?: { color?: string }): THREE.Group {
  const group = new THREE.Group(); group.name = 'pulpen';
  const bodyPen = cyl(0.016, 0.018, 0.3, opts?.color ?? '#2e4a6b', 1.06, 10);
  group.add(bodyPen);
  const tip = mesh(new THREE.ConeGeometry(0.016, 0.06, 10), '#c8d2e0', 1.05);
  tip.rotation.x = Math.PI;
  group.add(place(tip, 0, -0.18, 0));
  const cap = cyl(0.02, 0.02, 0.07, '#c9a13b', 1.05, 10);
  group.add(place(cap, 0, 0.17, 0));
  return group;
}

export interface SigningTable {
  group: THREE.Group;
  /** Tinggi permukaan meja. */
  topY: number;
  /** Sub-grup surat+uang di atas meja; sembunyikan saat kertas beterbangan. */
  papersGroup: THREE.Group;
  colliders: Collider[];
}

/** Meja tanda tangan kayu 1,55x0,85, permukaan y=0,8, sumbu panjang X.
 *  Di atasnya: surat terbuka, segepok uang, pulpen, bantalan stempel. */
export function createSigningTable(opts?: { color?: string }): SigningTable {
  const group = new THREE.Group(); group.name = 'meja-tanda-tangan';
  const wood = opts?.color ?? '#8a6544';
  const topY = 0.8;
  const top = box(1.55, 0.08, 0.85, wood, 1.02, { surface: 'wood-plank', repeat: 2 });
  group.add(place(top, 0, topY - 0.04, 0));
  const apron = box(1.35, 0.14, 0.68, '#75543a', 1.02);
  group.add(place(apron, 0, topY - 0.15, 0));
  for (const [lx, lz] of [[-0.66, -0.32], [0.66, -0.32], [-0.66, 0.32], [0.66, 0.32]] as const) {
    const leg = box(0.09, topY - 0.08, 0.09, '#6b4c33', 1.04);
    group.add(place(leg, lx, (topY - 0.08) / 2, lz));
  }
  const shelf = box(1.3, 0.05, 0.6, '#7d5a3e', 1.02);
  group.add(place(shelf, 0, 0.22, 0));
  const papersGroup = new THREE.Group(); papersGroup.name = 'surat-di-meja';
  const letter = createLetter();
  letter.rotation.x = -Math.PI / 2;
  letter.rotation.z = 0.08;
  letter.position.set(-0.12, topY + 0.012, 0.02);
  papersGroup.add(letter);
  const letter2 = createLetter({ aged: true });
  letter2.rotation.x = -Math.PI / 2;
  letter2.rotation.z = -0.16;
  letter2.position.set(0.3, topY + 0.006, -0.14);
  papersGroup.add(letter2);
  const money = createMoneyStack();
  money.position.set(-0.52, topY, -0.16);
  money.rotation.y = 0.3;
  papersGroup.add(money);
  const pen = createPen();
  pen.rotation.z = Math.PI / 2 - 0.15;
  pen.rotation.y = 0.4;
  pen.position.set(0.42, topY + 0.025, 0.18);
  papersGroup.add(pen);
  const inkPad = box(0.16, 0.035, 0.12, '#33415e', 1.03);
  papersGroup.add(place(inkPad, 0.58, topY + 0.018, -0.2));
  group.add(papersGroup);
  return {
    group, topY, papersGroup,
    colliders: [{ x: -0.45, z: 0, r: 0.5 }, { x: 0.45, z: 0, r: 0.5 }],
  };
}

/** Seikat padi panen: batang hijau-keemasan + bulir merunduk.
 *  Origin bawah ikatan, tinggi ±0,9. */
export function createRiceSheaf(opts?: { ripe?: boolean }): THREE.Group {
  const group = new THREE.Group(); group.name = 'seikat-padi';
  const ripe = opts?.ripe ?? true;
  const stemCol = ripe ? '#c9a84c' : '#7ab648';
  const grainCol = ripe ? '#e3c46a' : '#9cc45e';
  const rand = rng(60221);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rand() * 0.4;
    const lean = 0.1 + rand() * 0.22;
    const h = 0.72 + rand() * 0.2;
    const stem = cyl(0.008, 0.012, h, stemCol, 0, 6);
    stem.position.set(Math.cos(a) * lean * h * 0.4, h / 2, Math.sin(a) * lean * h * 0.4);
    stem.rotation.set(Math.sin(a) * lean, 0, -Math.cos(a) * lean);
    group.add(stem);
    const grain = mesh(new THREE.ConeGeometry(0.045, 0.24, 7), grainCol, 1.03);
    grain.position.set(Math.cos(a) * lean * h * 0.85, h + 0.05, Math.sin(a) * lean * h * 0.85);
    grain.rotation.set(Math.sin(a) * (lean + 0.55), 0, -Math.cos(a) * (lean + 0.55));
    group.add(grain);
  }
  const tie = cyl(0.075, 0.085, 0.09, '#8a6544', 1.04, 10);
  group.add(place(tie, 0, 0.16, 0));
  return group;
}

/** Piring makan di pematang: nasi + lauk + sayur. Origin tengah-bawah. */
export function createFoodPlate(): THREE.Group {
  const group = new THREE.Group(); group.name = 'piring-makan';
  const plate = cyl(0.21, 0.13, 0.045, '#e8e2d4', 1.03, 18);
  group.add(place(plate, 0, 0.023, 0));
  const rice = ball(0.11, '#f6f1e4', 1.02);
  rice.scale.set(1, 0.62, 1);
  group.add(place(rice, -0.04, 0.075, 0.02));
  const side = ball(0.07, '#b85c38', 1.03);
  side.scale.set(1.15, 0.6, 0.85);
  group.add(place(side, 0.1, 0.06, -0.05));
  const veg = ball(0.06, '#5da86e', 1.03);
  veg.scale.set(1.1, 0.55, 0.9);
  group.add(place(veg, 0.08, 0.055, 0.09));
  const chili = ball(0.035, '#c0392b', 1.04);
  chili.scale.set(1, 0.5, 1);
  group.add(place(chili, -0.11, 0.05, -0.09));
  return group;
}
