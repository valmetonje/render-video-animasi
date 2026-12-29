import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const rnd = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (x: number) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

const cache = new Map<string, THREE.MeshStandardMaterial>();
/** Shared matte material by colour */
export function mat(color: string, rough = 0.75, emissive?: string, ei = 1, metal = 0) {
  const key = color + rough + emissive + ei + metal;
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    if (emissive) {
      m.emissive = new THREE.Color(emissive);
      m.emissiveIntensity = ei;
    }
    cache.set(key, m);
  }
  return m;
}

export function mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, parent?: THREE.Object3D, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent?.add(o);
  return o;
}
export const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, p?: THREE.Object3D) =>
  mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
export const cyl = (rt: number, rb: number, h: number, m: THREE.Material, x: number, y: number, z: number, p?: THREE.Object3D, seg = 16) =>
  mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z, p);
export const sph = (r: number, m: THREE.Material, x: number, y: number, z: number, p?: THREE.Object3D, seg = 20) =>
  mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.7)), m, x, y, z, p);

export function tube(pts: [number, number, number][], r: number, m: THREE.Material, p?: THREE.Object3D, seg = 16) {
  const c = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
  return mesh(new THREE.TubeGeometry(c, seg, r, 8), m, 0, 0, 0, p);
}

export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, repeat?: [number, number]) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  draw(cv.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

export const texMat = (t: THREE.Texture, rough = 0.85) => new THREE.MeshStandardMaterial({ map: t, roughness: rough });

export function textPlane(text: string, w: number, h: number, color: string, bg: string | null, font = "bold 90px Georgia, serif") {
  const t = canvasTex(512, Math.round((512 * h) / w), (c, W, H) => {
    if (bg) {
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);
    }
    c.fillStyle = color;
    c.font = font;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, W / 2, H / 2, W * 0.94);
  });
  const m = new THREE.MeshStandardMaterial({ map: t, transparent: !bg, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
}

let glowTex: THREE.Texture | null = null;
export function glow(color: string, size: number, opacity = 0.6) {
  glowTex ??= canvasTex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(255,255,255,.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  s.scale.setScalar(size);
  return s;
}

/** Sky dome (mesh, so it obeys clipping planes during hologram transitions) */
export function sky(top: string, mid: string, bottom: string, cloud: string, clouds = 60, stars = 0, seed = 3) {
  const t = canvasTex(2048, 1024, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0.415, top);
    g.addColorStop(0.465, mid);
    g.addColorStop(0.52, bottom);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    const r = rnd(seed * 97 + 11);
    c.fillStyle = "#fff";
    for (let i = 0; i < stars; i++) {
      c.globalAlpha = 0.2 + r() * 0.8;
      c.beginPath();
      c.arc(r() * W, H * 0.3 + r() * H * 0.2, r() * 1.4, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    c.globalAlpha = 0.42;
    for (let i = 0; i < clouds * 0.7; i++) {
      // concentrate clouds where the camera looks (-z => u = .75)
      const cx = r() * W;
      const cy = H * (0.36 + r() * 0.13);
      const s = 10 + r() * 20;
      for (let k = 0; k < 16; k++) {
        const x = cx + (r() - 0.5) * s * 5;
        const y = cy + (r() - 0.5) * s * 0.9;
        const rr = s * (0.4 + r() * 0.8);
        const gg = c.createRadialGradient(x, y, 0, x, y, rr);
        gg.addColorStop(0, cloud);
        gg.addColorStop(1, cloud.slice(0, 7) + "00");
        c.fillStyle = gg;
        c.fillRect(x - rr, y - rr, rr * 2, rr * 2);
      }
    }
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, toneMapped: false }));
  m.renderOrder = -10;
  m.userData.noHolo = true;
  return m;
}

/** Merge static meshes by material to cut draw calls */
export function bake(group: THREE.Object3D) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert();
  const buckets = new Map<THREE.Material, { g: THREE.BufferGeometry[]; cast: boolean }>();
  const remove: THREE.Object3D[] = [];
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || m.userData.keep || Array.isArray(m.material)) return;
    let g = m.geometry.clone();
    if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(inv.clone().multiply(m.matrixWorld));
    let b = buckets.get(m.material);
    if (!b) buckets.set(m.material, (b = { g: [], cast: false }));
    b.g.push(g);
    b.cast ||= m.castShadow;
    remove.push(m);
  });
  remove.forEach((o) => o.removeFromParent());
  buckets.forEach((b, material) => {
    const merged = mergeGeometries(b.g, false);
    if (!merged) return;
    const o = new THREE.Mesh(merged, material);
    o.castShadow = b.cast;
    o.receiveShadow = true;
    group.add(o);
  });
  return group;
}
