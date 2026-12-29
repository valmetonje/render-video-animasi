// Fondasi sinematik reusable: grade anti-silau, langit gradien lembut,
// pencahayaan lunak, pemisahan subjek/latar, dan supersampling.
//
// Masalah lama: sun 2.6 + hemisphere 1.15 tanpa tone mapping di atas
// langit #8fc3e8 dan fog #bcd9ee -> latar terang terbakar (silau), karakter
// tenggelam. Resep di sini (rasa dracin sinematik, "seadance 2.5"):
// - ACESFilmic tone mapping + exposure < 1: highlight digulung lembut,
//   tidak ada putih terbakar.
// - Sun/hemi/ambient jauh lebih pelan; langit gradien 3 warna yang
//   luminansinya dijaga di bawah putih; fog atmosfer sewarna horizon.
// - Karakter dipop-kan, bukan latar diterangkan: key light titik hangat
//   beradius kecil yang mengikuti subjek + rim light lembut dari belakang,
//   dan softenBackground() menurunkan saturasi/kecerahan material latar
//   saja. Saturasi subjek tidak disentuh (boostSubject opsional kecil).
// - Bayangan PCF soft, shadow map 2048 dengan kotak orto rapat mengikuti
//   subjek (±11, bukan ±22) -> bayangan jauh lebih tajam tanpa biaya ekstra.
//
// Pemakaian showcase/episode:
//   const rig = createCinematicRig(renderer, scene, 'pagi-lembut');
//   rig.applyPreset('senja-hangat');            // ganti suasana per segmen
//   rig.followSubject(hero.root.position, camera.position); // tiap frame
//   softenBackground(house.group, 0.16);        // sekali setelah bangun
import * as THREE from 'three';

export type CinematicPresetName =
  | 'pagi-lembut' | 'siang-lembut' | 'senja-hangat' | 'interior-lembut' | 'malam-lembut';

export interface CinematicPreset {
  name: CinematicPresetName;
  /** ACES exposure (<1 = anti-silau). */
  exposure: number;
  sunColor: string;
  sunIntensity: number;
  /** Arah datang matahari dari subjek (akan dinormalisasi). */
  sunDirection: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  ambientColor: string;
  ambientIntensity: number;
  /** Gradien langit: atas / tengah / horizon / bawah horizon. */
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  skyBottom: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  /** Key light hangat khusus subjek (PointLight, candela, decay ~1.8). */
  subjectColor: string;
  subjectIntensity: number;
  /** Rim/back light lembut dari belakang subjek. */
  rimColor: string;
  rimIntensity: number;
}

export const CINEMATIC_PRESETS: Record<CinematicPresetName, CinematicPreset> = {
  'pagi-lembut': {
    name: 'pagi-lembut', exposure: 0.88,
    sunColor: '#ffe3b8', sunIntensity: 1.65, sunDirection: [10, 15, 8],
    hemiSky: '#bcd6e8', hemiGround: '#6d7f5c', hemiIntensity: 0.62,
    ambientColor: '#dfe9f0', ambientIntensity: 0.14,
    skyTop: '#5f97c4', skyMid: '#9dbfd6', skyHorizon: '#d9e2dd', skyBottom: '#8aa583',
    fogColor: '#c3d5dd', fogNear: 26, fogFar: 88,
    subjectColor: '#fff0d8', subjectIntensity: 3.4,
    rimColor: '#ffe9c9', rimIntensity: 0.4,
  },
  'siang-lembut': {
    // Siang paling rawan silau -> exposure paling rendah.
    name: 'siang-lembut', exposure: 0.84,
    sunColor: '#fff0d4', sunIntensity: 1.8, sunDirection: [9, 18, 7],
    hemiSky: '#a9cbe4', hemiGround: '#71855e', hemiIntensity: 0.58,
    ambientColor: '#e2ecf2', ambientIntensity: 0.12,
    skyTop: '#4f8fc0', skyMid: '#8fb8d4', skyHorizon: '#cfdde2', skyBottom: '#7d9a72',
    fogColor: '#b9cfdb', fogNear: 30, fogFar: 95,
    subjectColor: '#fff3de', subjectIntensity: 3.2,
    rimColor: '#fff0d0', rimIntensity: 0.38,
  },
  'senja-hangat': {
    name: 'senja-hangat', exposure: 0.9,
    sunColor: '#ffb37a', sunIntensity: 1.45, sunDirection: [-14, 7, 6],
    hemiSky: '#c9a58e', hemiGround: '#5c5548', hemiIntensity: 0.5,
    ambientColor: '#e8cdb4', ambientIntensity: 0.12,
    skyTop: '#5d6f9e', skyMid: '#c98a6d', skyHorizon: '#e8b083', skyBottom: '#6d6258',
    fogColor: '#d9a37e', fogNear: 24, fogFar: 85,
    subjectColor: '#ffd9ae', subjectIntensity: 3.6,
    rimColor: '#ffb37a', rimIntensity: 0.55,
  },
  'interior-lembut': {
    name: 'interior-lembut', exposure: 0.92,
    sunColor: '#ffe8c4', sunIntensity: 1.25, sunDirection: [8, 12, 10],
    hemiSky: '#d8e2e4', hemiGround: '#7a6a58', hemiIntensity: 0.55,
    ambientColor: '#f0e6d8', ambientIntensity: 0.22,
    skyTop: '#93aeb8', skyMid: '#bccbc9', skyHorizon: '#d8d8c8', skyBottom: '#8a7d6a',
    fogColor: '#ccd2c8', fogNear: 18, fogFar: 60,
    subjectColor: '#fff0d8', subjectIntensity: 3.0,
    rimColor: '#ffe4bc', rimIntensity: 0.32,
  },
  'malam-lembut': {
    name: 'malam-lembut', exposure: 0.95,
    sunColor: '#9db8dd', sunIntensity: 0.55, sunDirection: [-8, 14, 6],
    hemiSky: '#5d7194', hemiGround: '#3c4438', hemiIntensity: 0.34,
    ambientColor: '#aebfd4', ambientIntensity: 0.1,
    skyTop: '#1d2a47', skyMid: '#3a4d6e', skyHorizon: '#71809b', skyBottom: '#2e3830',
    fogColor: '#46536b', fogNear: 20, fogFar: 75,
    subjectColor: '#ffd9a8', subjectIntensity: 3.8,
    rimColor: '#a9c4e8', rimIntensity: 0.5,
  },
};

/** FOV vertikal rasa lensa panjang dracin (kompresi latar, subjek besar). */
export const CINEMATIC_FOV = 42;

export function resolvePreset(
  preset: CinematicPresetName | Partial<CinematicPreset> = 'pagi-lembut',
): CinematicPreset {
  if (typeof preset === 'string') return { ...CINEMATIC_PRESETS[preset] };
  const base = CINEMATIC_PRESETS[preset.name ?? 'pagi-lembut'];
  return { ...base, ...preset };
}

/** Renderer saja: ACES + exposure anti-silau + bayangan PCF soft. */
export function applyRendererGrade(
  renderer: THREE.WebGLRenderer,
  preset: CinematicPresetName | Partial<CinematicPreset> = 'pagi-lembut',
): CinematicPreset {
  const p = resolvePreset(preset);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = p.exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  return p;
}

/**
 * Grade ringan tanpa rig lampu: renderer + fog + warna latar horizon.
 * Untuk sheet bukti / scene yang lampunya sudah diatur sendiri.
 */
export function applyCinematicGrade(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  preset: CinematicPresetName | Partial<CinematicPreset> = 'pagi-lembut',
): CinematicPreset {
  const p = applyRendererGrade(renderer, preset);
  scene.background = new THREE.Color(p.skyHorizon);
  scene.fog = new THREE.Fog(p.fogColor, p.fogNear, p.fogFar);
  return p;
}

/* ------------------------------------------------------------------ */
/* Langit gradien                                                     */
/* ------------------------------------------------------------------ */

const skyVert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
  }
`;
const skyFrag = /* glsl */ `
  uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uBottom;
  varying vec3 vDir;
  void main() {
    float h = clamp(vDir.y, -1.0, 1.0);
    vec3 col = h >= 0.0
      ? mix(mix(uHorizon, uMid, smoothstep(0.0, 0.28, h)), uTop, smoothstep(0.22, 0.75, h))
      : mix(uHorizon, uBottom, smoothstep(0.0, -0.35, h));
    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * Kubah langit gradien lembut (bukan warna rata terang). Shader sangat
 * murah, tidak kena fog, tidak menulis depth. Warna di-uniform sehingga
 * ganti preset cukup updateSkyDome() tanpa bangun ulang.
 */
export function makeSkyDome(
  preset: CinematicPresetName | Partial<CinematicPreset> = 'pagi-lembut',
  radius = 160,
): THREE.Mesh {
  const p = resolvePreset(preset);
  const mat = new THREE.ShaderMaterial({
    vertexShader: skyVert,
    fragmentShader: skyFrag,
    uniforms: {
      uTop: { value: new THREE.Color(p.skyTop) },
      uMid: { value: new THREE.Color(p.skyMid) },
      uHorizon: { value: new THREE.Color(p.skyHorizon) },
      uBottom: { value: new THREE.Color(p.skyBottom) },
    },
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 14), mat);
  dome.name = 'cinematic-sky';
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  return dome;
}

export function updateSkyDome(
  dome: THREE.Mesh,
  preset: CinematicPresetName | Partial<CinematicPreset>,
): void {
  const p = resolvePreset(preset);
  const u = (dome.material as THREE.ShaderMaterial).uniforms;
  (u.uTop.value as THREE.Color).set(p.skyTop);
  (u.uMid.value as THREE.Color).set(p.skyMid);
  (u.uHorizon.value as THREE.Color).set(p.skyHorizon);
  (u.uBottom.value as THREE.Color).set(p.skyBottom);
}

/* ------------------------------------------------------------------ */
/* Lampu lembut + rig                                                 */
/* ------------------------------------------------------------------ */

export interface SoftLights {
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  ambient: THREE.AmbientLight;
  rim: THREE.DirectionalLight;
  subjectLight: THREE.PointLight;
}

export interface CinematicRig extends SoftLights {
  sky: THREE.Mesh;
  preset: CinematicPreset;
  applyPreset(preset: CinematicPresetName | Partial<CinematicPreset>): CinematicPreset;
  /**
   * Panggil tiap frame: kotak bayangan matahari, key light subjek, rim,
   * dan kubah langit mengikuti subjek. Beri camera.position agar key
   * datang dari sisi kamera dan rim dari belakang subjek.
   */
  followSubject(subject: THREE.Vector3, cameraPos?: THREE.Vector3): void;
  dispose(): void;
}

export function addSoftLights(
  scene: THREE.Scene,
  preset: CinematicPresetName | Partial<CinematicPreset> = 'pagi-lembut',
  opts: { shadowMapSize?: number; shadowRadius?: number; subjectLight?: boolean } = {},
): SoftLights {
  const p = resolvePreset(preset);
  const sun = new THREE.DirectionalLight(p.sunColor, p.sunIntensity);
  sun.castShadow = true;
  const mapSize = opts.shadowMapSize ?? 2048;
  sun.shadow.mapSize.set(mapSize, mapSize);
  const r = opts.shadowRadius ?? 11;
  sun.shadow.camera.left = -r; sun.shadow.camera.right = r;
  sun.shadow.camera.top = r; sun.shadow.camera.bottom = -r;
  // Anti-acne/flicker bayangan di tanah miring: kotak orto rapat +
  // near/far rapat (matahari 28 dari subjek) menaikkan presisi depth
  // shadow map; normalBias lebih besar menekan acne bergaris yang
  // berdenyut saat kamera bergerak, bias tetap kecil agar bayangan
  // kaki tidak lepas dari tanah (peter-panning).
  sun.shadow.camera.near = 12; sun.shadow.camera.far = 46;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.055;
  sun.shadow.radius = 2;
  sun.position.set(...p.sunDirection).normalize().multiplyScalar(28);
  scene.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(p.hemiSky, p.hemiGround, p.hemiIntensity);
  const ambient = new THREE.AmbientLight(p.ambientColor, p.ambientIntensity);
  const rim = new THREE.DirectionalLight(p.rimColor, p.rimIntensity);
  rim.position.set(-6, 8, -10);
  const subjectLight = new THREE.PointLight(p.subjectColor, p.subjectIntensity, 7.5, 1.8);
  subjectLight.position.set(2.2, 2.8, 2.6);
  subjectLight.visible = opts.subjectLight !== false;
  scene.add(hemi, ambient, rim, rim.target, subjectLight);
  return { sun, hemi, ambient, rim, subjectLight };
}

export function createCinematicRig(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  preset: CinematicPresetName | Partial<CinematicPreset> = 'pagi-lembut',
  opts: { shadowMapSize?: number; shadowRadius?: number; subjectLight?: boolean } = {},
): CinematicRig {
  const lights = addSoftLights(scene, preset, opts);
  const sky = makeSkyDome(preset);
  scene.add(sky);

  const rig: CinematicRig = {
    ...lights,
    sky,
    preset: resolvePreset(preset),
    applyPreset(next) {
      const p = resolvePreset(next);
      rig.preset = p;
      applyRendererGrade(renderer, p);
      scene.background = new THREE.Color(p.skyHorizon);
      scene.fog = new THREE.Fog(p.fogColor, p.fogNear, p.fogFar);
      updateSkyDome(sky, p);
      lights.sun.color.set(p.sunColor);
      lights.sun.intensity = p.sunIntensity;
      lights.hemi.color.set(p.hemiSky);
      lights.hemi.groundColor.set(p.hemiGround);
      lights.hemi.intensity = p.hemiIntensity;
      lights.ambient.color.set(p.ambientColor);
      lights.ambient.intensity = p.ambientIntensity;
      lights.rim.color.set(p.rimColor);
      lights.rim.intensity = p.rimIntensity;
      lights.subjectLight.color.set(p.subjectColor);
      lights.subjectLight.intensity = p.subjectIntensity;
      return p;
    },
    followSubject(subject, cameraPos) {
      const p = rig.preset;
      const sunDir = new THREE.Vector3(...p.sunDirection).normalize();
      lights.sun.position.copy(subject).addScaledVector(sunDir, 28);
      lights.sun.target.position.copy(subject);
      lights.sun.target.updateMatrixWorld();
      const toCam = cameraPos
        ? cameraPos.clone().sub(subject).setY(0).normalize()
        : new THREE.Vector3(0.55, 0, 0.85).normalize();
      if (toCam.lengthSq() < 0.01) toCam.set(0, 0, 1);
      // Key hangat dari sisi kamera-atas: wajah/badan subjek naik ±1 tingkat
      // terang dari latar di sekitarnya, radius kecil jadi latar jauh tak ikut.
      lights.subjectLight.position.copy(subject)
        .addScaledVector(toCam, 2.7).add(new THREE.Vector3(0, 2.5, 0));
      // Rim dari belakang subjek (berlawanan kamera) memisahkan siluet.
      lights.rim.position.copy(subject).addScaledVector(toCam, -10).add(new THREE.Vector3(0, 6.5, 0));
      lights.rim.target.position.copy(subject);
      lights.rim.target.updateMatrixWorld();
      sky.position.set(subject.x, 0, subject.z);
    },
    dispose() {
      scene.remove(sky, lights.sun, lights.sun.target, lights.hemi,
        lights.ambient, lights.rim, lights.rim.target, lights.subjectLight);
    },
  };
  rig.applyPreset(preset);
  rig.followSubject(new THREE.Vector3(0, 1, 0));
  return rig;
}

/* ------------------------------------------------------------------ */
/* Pemisahan subjek / latar lewat material                            */
/* ------------------------------------------------------------------ */

type AnyColorMaterial = THREE.Material & {
  color?: THREE.Color;
  emissive?: THREE.Color;
  emissiveIntensity?: number;
};

const adjustedCache = new Map<string, THREE.Material>();

function adjustMaterials(
  root: THREE.Object3D,
  tag: string,
  amount: number,
  adjust: (mat: AnyColorMaterial) => void,
): number {
  let count = 0;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.isInkOutline) return;
    const apply = (mat: THREE.Material): THREE.Material => {
      // Outline/shine mata memakai MeshBasicMaterial: jangan disentuh.
      if ((mat as THREE.MeshBasicMaterial).isMeshBasicMaterial) return mat;
      if (mat.userData[tag] !== undefined && mat.userData[tag] >= amount) return mat;
      const key = `${tag}|${mat.uuid}|${amount}`;
      let clone = adjustedCache.get(key);
      if (!clone) {
        clone = mat.clone();
        adjust(clone as AnyColorMaterial);
        clone.userData[tag] = amount;
        adjustedCache.set(key, clone);
      }
      count++;
      return clone;
    };
    mesh.material = Array.isArray(mesh.material)
      ? mesh.material.map(apply)
      : apply(mesh.material);
  });
  return count;
}

/**
 * Turunkan saturasi + kecerahan material LATAR saja (clone per material,
 * material bersama katalog tidak diubah, aman dipanggil sekali per grup).
 * Karakter di grup lain tetap jenuh/terang sehingga menonjol. Emissive
 * (jendela menyala) ikut diredam agar tidak jadi titik silau.
 * Kembalikan jumlah material yang disesuaikan.
 */
export function softenBackground(
  root: THREE.Object3D,
  amount = 0.16,
  opts: { brightness?: number; emissiveScale?: number } = {},
): number {
  const brightness = opts.brightness ?? 0.94;
  const emissiveScale = opts.emissiveScale ?? 0.7;
  return adjustMaterials(root, 'cinematicSoftened', amount, (mat) => {
    if (mat.color) {
      const hsl = { h: 0, s: 0, l: 0 };
      mat.color.getHSL(hsl);
      mat.color.setHSL(hsl.h, hsl.s * (1 - amount), hsl.l * brightness);
    }
    if (mat.emissiveIntensity !== undefined) mat.emissiveIntensity *= emissiveScale;
  });
}

/**
 * Naikkan saturasi/kecerahan subjek sedikit saja (default +6% saturasi,
 * +3% terang) — cukup untuk pop tanpa kulit terlihat neon. Opsional;
 * key light rig biasanya sudah cukup.
 */
export function boostSubject(root: THREE.Object3D, amount = 0.06): number {
  return adjustMaterials(root, 'cinematicBoosted', amount, (mat) => {
    if (mat.color) {
      const hsl = { h: 0, s: 0, l: 0 };
      mat.color.getHSL(hsl);
      mat.color.setHSL(hsl.h, Math.min(1, hsl.s * (1 + amount)), Math.min(1, hsl.l * 1.03));
    }
  });
}

/* ------------------------------------------------------------------ */
/* Supersampling (render internal besar, downscale saat komposit)     */
/* ------------------------------------------------------------------ */

/**
 * Faktor supersampling yang disarankan untuk output 720x1280:
 * internal 1080x1920 (1.5x) lalu downscale di canvas komposit.
 * Biaya piksel 2.25x; 1.25x (900x1600, 1.56x piksel) kompromi hemat.
 */
export const RECOMMENDED_SUPERSAMPLE = 1.5;
export const ECONOMY_SUPERSAMPLE = 1.25;

/** Baca faktor dari query (?ss=1.5) / env string; dijepit 1..2. */
export function resolveSupersample(raw: string | number | null | undefined, fallback = 1): number {
  const v = typeof raw === 'number' ? raw : raw ? parseFloat(raw) : NaN;
  if (!Number.isFinite(v)) return THREE.MathUtils.clamp(fallback, 1, 2);
  return THREE.MathUtils.clamp(v, 1, 2);
}

export interface SupersampleInfo {
  factor: number;
  outputWidth: number;
  outputHeight: number;
  internalWidth: number;
  internalHeight: number;
}

/**
 * Atur renderer render internal sebesar factor x output (pixelRatio).
 * Canvas CSS tetap ukuran output; backing store lebih besar. Komposit
 * wajib menggambar dengan ukuran tujuan eksplisit (compositeDraw) agar
 * terjadi downscale, bukan crop.
 */
export function applySupersampling(
  renderer: THREE.WebGLRenderer,
  outputWidth: number,
  outputHeight: number,
  factor: number,
): SupersampleInfo {
  const f = resolveSupersample(factor);
  renderer.setPixelRatio(f);
  renderer.setSize(outputWidth, outputHeight);
  return {
    factor: f,
    outputWidth,
    outputHeight,
    internalWidth: Math.round(outputWidth * f),
    internalHeight: Math.round(outputHeight * f),
  };
}

/** Gambar canvas WebGL (internal besar) ke canvas komposit ukuran output. */
export function compositeDraw(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  outputWidth: number,
  outputHeight: number,
): void {
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, outputWidth, outputHeight);
}
