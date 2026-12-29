/**
 * characterVariants.ts — 100 variasi karakter berseragam (patokan Lawu).
 *
 * Gaya mengikuti characterFactory.ts persis: kepala besar manis radius 0.285
 * (TIDAK dikecilkan, termasuk anak — badan anak yang dipendekkan), mata anime
 * + shine + blush, hidung kecil, mulut kotak, badan silinder gemuk, lengan/
 * kaki kapsul berporos, cel shading 3 tingkat + ink outline #151824.
 * Factory lama hanya punya 6 karakter tetap, jadi builder ini berdiri sendiri
 * tetapi rig-nya kompatibel bentuknya dengan CharacterRig lama.
 *
 * API:
 *   CHARACTER_CATALOG: CharacterVariantEntry[]  (tepat 100, deterministik)
 *   PROFESSION_COUNTS: Record<string, number>   (jumlah per profesi, total 100)
 *   getVariantEntry(id): CharacterVariantEntry | undefined
 *   createVariantCharacter(entryOrId): VariantRig
 *
 * VariantRig:
 *   { id, entry, root, group (=root), bodyGroup, headGroup, head (=headGroup),
 *     leftArm, rightArm, leftLeg, rightLeg, leftHandAnchor, rightHandAnchor,
 *     leftEye, rightEye, mouth, blinkTimer, baseY, headHeight, height,
 *     action, setAction(a), animate(t, dt?, opts?) }
 *   - root/group: tambah ke scene; karakter menghadap +Z, kaki di y≈0.
 *   - left/rightHandAnchor: Group di ujung tangan untuk menempel alat
 *     (mis. cangkul dari professions.ts) — ikut bergerak bersama lengan.
 *   - setAction(a): 'idle'|'walk'|'run'|'sit'|'talk'|'wave'|'point'|'work'|'lie'
 *   - animate(t, dt=1/30, opts?: { action?, mouthOpen? 0..1 })
 *     t = waktu absolut detik; panggil tiap frame. Kedip deterministik dari
 *     seed entri (bukan Math.random) supaya render offline bisa diulang.
 *     'lie' = berbaring telentang: kepala ke arah -Z, wajah ke atas,
 *     badan terangkat ±0.35 di atas root — taruh root di ujung kaki ranjang
 *     (lihat patientAnchor dari createClinicInterior di professions.ts).
 *     'work' = mengayun alat dua tangan (mencangkul/memukul), siklus ±1,9 dtk.
 */
import * as THREE from 'three';
import { addInkOutline, makeCelMaterial } from './celMaterials';

export type VariantAge = 'anak' | 'muda' | 'dewasa' | 'tua';
export type VariantGender = 'laki-laki' | 'perempuan';
export type VariantAction =
  | 'idle' | 'walk' | 'run' | 'sit' | 'talk' | 'wave' | 'point' | 'work' | 'lie';

export type HairStyle =
  | 'pendek' | 'cepak' | 'belah-tengah' | 'ikal' | 'panjang' | 'kuncir'
  | 'sanggul' | 'botak' | 'hijab' | 'kerudung' | 'caping' | 'peci'
  | 'topi-pet' | 'topi-peaked' | 'topi-pelaut' | 'topi-koki' | 'helm'
  | 'helm-proyek' | 'topi-perawat' | 'kupluk' | 'topi-rimba' | 'bandana';

export type OutfitStyle =
  | 'seragam' | 'jas-putih' | 'piyama' | 'kebaya' | 'batik' | 'rompi'
  | 'celemek' | 'jaket' | 'kaos' | 'kemeja' | 'daster' | 'overall';

export interface CharacterVariantEntry {
  id: string;
  name: string;
  age: VariantAge;
  gender: VariantGender;
  /** Warna kulit hex — katalog memakai 6 tingkat. */
  skin: string;
  hairStyle: HairStyle;
  hairColor: string;
  outfit: { top: string; bottom: string; style: OutfitStyle };
  profession: string;
  uniform: {
    /** Label seragam, mis. "jas putih dokter", "seragam SD merah-putih". */
    label: string;
    top: string;
    bottom: string;
    accent: string;
    hat: HairStyle;
    /** Atribut terbaca: 'stetoskop' | 'dasi' | 'celemek' | 'rompi' | ... */
    attributes: string[];
  };
  accessory: string;
  seed: number;
}

export interface VariantRig {
  id: string;
  entry: CharacterVariantEntry;
  root: THREE.Group;
  group: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftHandAnchor: THREE.Group;
  rightHandAnchor: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  mouth: THREE.Mesh;
  blinkTimer: number;
  baseY: number;
  headHeight: number;
  /** Tinggi total berdiri (unit dunia), ±1,85 dewasa, ±1,25 anak SD, ±1,38 anak SMP. */
  height: number;
  action: VariantAction;
  setAction: (a: VariantAction) => void;
  animate: (
    t: number,
    dt?: number,
    opts?: { action?: VariantAction; mouthOpen?: number }
  ) => void;
}

/* ------------------------------------------------------------------ */
/* Katalog: template profesi -> tepat 100 entri deterministik          */
/* ------------------------------------------------------------------ */

export const SKIN_TONES = [
  '#f7ceb0', '#f4c7a1', '#eebd93', '#dda06f', '#b97a4e', '#8a5632',
] as const;

const HAIR_COLORS = ['#1d1a17', '#2b2119', '#3a2a1c', '#17181f', '#4a3220'];
const GREY_HAIR = ['#cbd5e1', '#aeb6c2', '#e2e8f0', '#9aa3ad'];

const MALE_NAMES = [
  'Slamet', 'Budi', 'Agus', 'Joko', 'Hendra', 'Rudi', 'Dedi', 'Bambang',
  'Eko', 'Fajar', 'Gilang', 'Hadi', 'Iwan', 'Krisna', 'Lukman', 'Made',
  'Nanda', 'Oki', 'Putra', 'Rian', 'Surya', 'Teguh', 'Umar', 'Wahyu',
  'Yoga', 'Zainal', 'Andi', 'Bagas', 'Candra', 'Dimas', 'Erwin', 'Feri',
];
const FEMALE_NAMES = [
  'Sari', 'Dewi', 'Ratna', 'Ani', 'Fitri', 'Lestari', 'Maya', 'Nur',
  'Putri', 'Rina', 'Sinta', 'Tuti', 'Wulan', 'Yuni', 'Ayu', 'Bella',
  'Citra', 'Diah', 'Endang', 'Farida', 'Gita', 'Hesti', 'Intan', 'Juwita',
  'Kartika', 'Laras', 'Mega', 'Novi', 'Oktavia', 'Puspita', 'Rahma', 'Sari',
];
const LAST_NAMES = [
  'Wijaya', 'Saputra', 'Nugroho', 'Pratama', 'Hidayat', 'Kusuma', 'Purnama',
  'Rahmawati', 'Anggraini', 'Firmansyah', 'Setiawan', 'Utama', 'Wibowo',
  'Handoko', 'Maharani', 'Puspita', 'Ramadhan', 'Suryadi', 'Wahyudi', 'Yuliana',
];

interface ProfessionTemplate {
  profession: string;
  count: number;
  ages: VariantAge[];
  /** Pola gender bergilir, mis. 'LPLP'. */
  genders: string;
  label: string;
  /** [top, bottom, accent] bergilir. */
  palettes: [string, string, string][];
  style: OutfitStyle;
  /** Topi/rambut laki-laki bergilir; perempuan memakai femaleHats bila ada. */
  hats: HairStyle[];
  femaleHats?: HairStyle[];
  attributes: string[];
  accessories: string[];
  prefix?: { L: string; P: string };
}

const TEMPLATES: ProfessionTemplate[] = [
  { profession: 'petani', count: 6, ages: ['dewasa', 'tua', 'muda', 'dewasa', 'tua', 'muda'], genders: 'LPLPLP',
    label: 'baju tani + caping', style: 'kemeja',
    palettes: [['#7a8b4f', '#4a3b2a', '#c9a86a'], ['#5d7a8c', '#3d3a33', '#c9a86a'], ['#a66a3f', '#54432e', '#b98d4f'], ['#6b7f5e', '#46392c', '#d3b078']],
    hats: ['caping', 'bandana', 'caping'], femaleHats: ['caping', 'kerudung', 'caping'],
    attributes: ['caping', 'sarung'], accessories: ['keranjang', 'sabit', 'caping-cadangan'] },
  { profession: 'dokter', count: 4, ages: ['dewasa', 'muda', 'dewasa', 'muda'], genders: 'PLPL',
    label: 'jas putih dokter + stetoskop', style: 'jas-putih',
    palettes: [['#f4f6f8', '#334155', '#2f7d6b'], ['#eef2f6', '#1f3a5f', '#3b82c4'], ['#f7f5ef', '#3f3a4a', '#7c5cbf']],
    hats: ['pendek', 'belah-tengah'], femaleHats: ['hijab', 'sanggul'],
    attributes: ['stetoskop', 'jas-putih', 'name-tag'], accessories: ['stetoskop', 'kacamata'],
    prefix: { L: 'Dr. ', P: 'Dr. ' } },
  { profession: 'perawat', count: 4, ages: ['muda', 'dewasa', 'muda', 'dewasa'], genders: 'PPLP',
    label: 'seragam perawat putih-hijau', style: 'seragam',
    palettes: [['#e8f3ee', '#3e8e6e', '#ffffff'], ['#ffffff', '#5aa88a', '#2f7d6b'], ['#dff0e8', '#2f7d6b', '#ffffff']],
    hats: ['pendek'], femaleHats: ['hijab', 'topi-perawat', 'sanggul'],
    attributes: ['salib-medis', 'topi-perawat'], accessories: ['stetoskop', 'papan-klip'] },
  { profession: 'pasien', count: 4, ages: ['tua', 'anak', 'dewasa', 'muda'], genders: 'LPLP',
    label: 'piyama pasien garis biru', style: 'piyama',
    palettes: [['#bcd6e8', '#9dbfd8', '#ffffff'], ['#cfe3d8', '#a8c8b4', '#ffffff'], ['#e8d8c8', '#d4bda4', '#ffffff']],
    hats: ['botak', 'cepak', 'pendek'], femaleHats: ['kerudung', 'kuncir', 'sanggul'],
    attributes: ['piyama-garis'], accessories: ['selimut', 'infus'] },
  { profession: 'guru', count: 4, ages: ['dewasa', 'muda', 'dewasa', 'tua'], genders: 'PLPL',
    label: 'seragam guru khaki/batik', style: 'batik',
    palettes: [['#b8a06a', '#6b5a3e', '#8c4a2f'], ['#7a4a63', '#3d2f3a', '#e0a43b'], ['#4a6b8a', '#2f3d4d', '#c75b4e'], ['#8c6b4a', '#54432e', '#5d7a4f']],
    hats: ['pendek', 'belah-tengah'], femaleHats: ['hijab', 'sanggul'],
    attributes: ['batik', 'name-tag'], accessories: ['buku', 'kacamata', 'penggaris'],
    prefix: { L: 'Pak ', P: 'Bu ' } },
  { profession: 'murid SD', count: 4, ages: ['anak', 'anak', 'anak', 'anak'], genders: 'LPLP',
    label: 'seragam SD merah-putih', style: 'seragam',
    palettes: [['#ffffff', '#c0392b', '#c0392b']],
    hats: ['topi-pet', 'pendek'], femaleHats: ['kuncir', 'hijab'],
    attributes: ['dasi-merah', 'tas-ransel'], accessories: ['tas-ransel', 'botol-minum'] },
  { profession: 'murid SMP', count: 3, ages: ['anak', 'anak', 'anak'], genders: 'PLP',
    label: 'seragam SMP biru-putih', style: 'seragam',
    palettes: [['#ffffff', '#2f4a7d', '#2f4a7d']],
    hats: ['pendek'], femaleHats: ['hijab', 'kuncir'],
    attributes: ['dasi-biru', 'tas-ransel'], accessories: ['tas-ransel', 'buku'] },
  { profession: 'murid SMA', count: 3, ages: ['muda', 'muda', 'muda'], genders: 'LPL',
    label: 'seragam SMA abu-putih', style: 'seragam',
    palettes: [['#ffffff', '#6b7280', '#4b5563']],
    hats: ['belah-tengah', 'ikal'], femaleHats: ['hijab', 'panjang'],
    attributes: ['dasi-abu', 'tas-ransel'], accessories: ['tas-ransel', 'jaket'] },
  { profession: 'polisi', count: 3, ages: ['dewasa', 'muda', 'dewasa'], genders: 'LLP',
    label: 'seragam polisi generik cokelat-khaki', style: 'seragam',
    palettes: [['#8a6d4b', '#6b543a', '#f2c14e'], ['#7d6244', '#5d4832', '#e8b93e']],
    hats: ['topi-peaked'], femaleHats: ['hijab', 'sanggul'],
    attributes: ['topi-peaked', 'lencana-generik', 'sabuk'], accessories: ['senter', 'peluit'] },
  { profession: 'tentara', count: 3, ages: ['muda', 'dewasa', 'muda'], genders: 'LLL',
    label: 'seragam tentara generik hijau loreng polos', style: 'seragam',
    palettes: [['#5d6b4a', '#4a553c', '#8a9a6b'], ['#66754f', '#525f42', '#a8b58a']],
    hats: ['topi-pet', 'cepak'], attributes: ['loreng-polos', 'sepatu-boot'], accessories: ['ransel', 'topi-rimba'] },
  { profession: 'sopir', count: 3, ages: ['dewasa', 'tua', 'muda'], genders: 'LLL',
    label: 'kemeja sopir + topi pet', style: 'kemeja',
    palettes: [['#4a6b8a', '#2f3640', '#e0a43b'], ['#8c5a3b', '#3d332a', '#5d7a4f'], ['#5d7a6b', '#333a36', '#c75b4e']],
    hats: ['topi-pet', 'peci'], attributes: ['topi-pet'], accessories: ['kunci', 'handuk-leher'] },
  { profession: 'nelayan', count: 3, ages: ['dewasa', 'tua', 'muda'], genders: 'LLL',
    label: 'baju nelayan + bandana', style: 'kaos',
    palettes: [['#3e6b8a', '#2f3d4d', '#e8b93e'], ['#b85c38', '#4a3b2a', '#f2e3c8'], ['#4a7d6b', '#33463e', '#e8d8a8']],
    hats: ['bandana', 'caping'], attributes: ['bandana', 'sarung'], accessories: ['jaring', 'keranjang-ikan'] },
  { profession: 'pedagang', count: 4, ages: ['dewasa', 'muda', 'tua', 'dewasa'], genders: 'PLPL',
    label: 'celemek pedagang pasar', style: 'celemek',
    palettes: [['#c75b4e', '#54432e', '#f2e3c8'], ['#e0a43b', '#4d3b47', '#9c3648'], ['#5d8a6b', '#3d4a3a', '#f2e3c8'], ['#7a5a8c', '#3d2f4a', '#e8c8d8']],
    hats: ['peci', 'pendek'], femaleHats: ['hijab', 'kerudung'],
    attributes: ['celemek', 'tas-pinggang'], accessories: ['timbangan', 'keranjang'] },
  { profession: 'perangkat desa', count: 3, ages: ['dewasa', 'dewasa', 'muda'], genders: 'LPL',
    label: 'seragam perangkat desa khaki', style: 'seragam',
    palettes: [['#a89a72', '#6b5f45', '#5d7a4f'], ['#9a8c66', '#5f5340', '#8c4a2f']],
    hats: ['peci', 'pendek'], femaleHats: ['hijab'],
    attributes: ['name-tag', 'peci'], accessories: ['map-berkas', 'stempel'] },
  { profession: 'bidan', count: 3, ages: ['dewasa', 'muda', 'dewasa'], genders: 'PPP',
    label: 'seragam bidan toska + tas P3K', style: 'seragam',
    palettes: [['#4ca68a', '#38464d', '#f2e8d5'], ['#3e9680', '#2f4038', '#ffffff']],
    hats: ['hijab'], femaleHats: ['hijab', 'sanggul', 'hijab'],
    attributes: ['salib-medis', 'stetoskop'], accessories: ['tas-p3k', 'lampu-teplok'],
    prefix: { L: '', P: 'Bu ' } },
  { profession: 'tukang', count: 3, ages: ['dewasa', 'muda', 'tua'], genders: 'LLL',
    label: 'kaos tukang + helm proyek', style: 'kaos',
    palettes: [['#d97538', '#4a4038', '#f2c14e'], ['#5d7a8c', '#3d3a33', '#ffffff'], ['#8c8c7a', '#54432e', '#e8b93e']],
    hats: ['helm-proyek', 'bandana'], attributes: ['helm-proyek', 'sabuk-alat'], accessories: ['palu', 'meteran'] },
  { profession: 'koki', count: 3, ages: ['dewasa', 'muda', 'dewasa'], genders: 'LPL',
    label: 'seragam koki putih + topi koki', style: 'celemek',
    palettes: [['#f4f6f8', '#2f3640', '#c0392b'], ['#eef2f6', '#3d3a4a', '#2f7d6b']],
    hats: ['topi-koki'], femaleHats: ['hijab', 'topi-koki'],
    attributes: ['topi-koki', 'celemek', 'syal-leher'], accessories: ['sendok-sayur', 'wajan'] },
  { profession: 'pelaut', count: 2, ages: ['muda', 'dewasa'], genders: 'LL',
    label: 'seragam pelaut biru-putih', style: 'seragam',
    palettes: [['#f0f2f5', '#1f3a5f', '#c0392b'], ['#2c4a6b', '#1c2f47', '#f2e3c8']],
    hats: ['topi-pelaut'], attributes: ['topi-pelaut', 'syal'], accessories: ['teropong', 'tali'] },
  { profession: 'kapten kapal', count: 2, ages: ['dewasa', 'tua'], genders: 'LP',
    label: 'seragam kapten navy + topi peaked putih', style: 'seragam',
    palettes: [['#1f2f4a', '#16233a', '#f2c14e'], ['#24365a', '#1a2947', '#e8b93e']],
    hats: ['topi-peaked'], femaleHats: ['topi-peaked'],
    attributes: ['topi-peaked', 'epaulet-emas', 'dasi'], accessories: ['teropong', 'kompas'] },
  { profession: 'awak kapal pesiar', count: 3, ages: ['muda', 'muda', 'dewasa'], genders: 'PLP',
    label: 'seragam awak kapal pesiar putih-navy', style: 'seragam',
    palettes: [['#ffffff', '#1f3a5f', '#e8734a'], ['#eef4f8', '#2c4a6b', '#f2c14e']],
    hats: ['topi-pelaut', 'pendek'], femaleHats: ['sanggul', 'hijab'],
    attributes: ['rompi-pelampung', 'syal'], accessories: ['nampan', 'pelampung'] },
  { profession: 'masinis', count: 2, ages: ['dewasa', 'muda'], genders: 'LL',
    label: 'seragam masinis biru + topi peaked', style: 'seragam',
    palettes: [['#2c4a6b', '#1f364e', '#f2c14e'], ['#365e7d', '#27455e', '#e8734a']],
    hats: ['topi-peaked'], attributes: ['topi-peaked', 'dasi', 'epaulet'], accessories: ['senter', 'peluit'] },
  { profession: 'petugas stasiun', count: 2, ages: ['muda', 'dewasa'], genders: 'PL',
    label: 'seragam petugas stasiun + rompi oranye', style: 'rompi',
    palettes: [['#365e7d', '#2f3640', '#e8734a'], ['#4a6b8a', '#333a40', '#f2c14e']],
    hats: ['topi-peaked'], femaleHats: ['hijab'],
    attributes: ['rompi-reflektif', 'topi-peaked'], accessories: ['bendera-sinyal', 'peluit'] },
  { profession: 'pemadam kebakaran', count: 3, ages: ['muda', 'dewasa', 'muda'], genders: 'LLL',
    label: 'seragam pemadam gelap + garis reflektif', style: 'jaket',
    palettes: [['#3a3f4a', '#2b2f38', '#f2c14e'], ['#4a3a3a', '#332b2b', '#e8734a']],
    hats: ['helm'], attributes: ['helm-pemadam', 'garis-reflektif', 'sepatu-boot'], accessories: ['selang', 'kapak'] },
  { profession: 'satpam', count: 3, ages: ['dewasa', 'muda', 'tua'], genders: 'LLL',
    label: 'seragam satpam generik navy', style: 'seragam',
    palettes: [['#2c3a52', '#1f2a3d', '#c8d2e0'], ['#33455e', '#26344a', '#f2c14e']],
    hats: ['topi-peaked'], attributes: ['topi-peaked', 'lencana-generik', 'sabuk'], accessories: ['senter', 'tongkat-ronda'] },
  { profession: 'ojek', count: 3, ages: ['muda', 'dewasa', 'muda'], genders: 'LLP',
    label: 'jaket ojek hijau + helm', style: 'jaket',
    palettes: [['#3e9e5f', '#2f3640', '#ffffff'], ['#2f8a4f', '#333a36', '#f2c14e']],
    hats: ['helm'], femaleHats: ['helm'],
    attributes: ['helm', 'jaket-reflektif'], accessories: ['helm-cadangan', 'tas-selempang'] },
  { profession: 'ibu rumah tangga', count: 4, ages: ['dewasa', 'muda', 'dewasa', 'tua'], genders: 'PPPP',
    label: 'daster/kebaya rumahan', style: 'daster',
    palettes: [['#c75b7a', '#7a3b52', '#f2d8e0'], ['#e0a43b', '#8c5a2f', '#9c3648'], ['#5d8a7a', '#3d5a4f', '#f2e3c8'], ['#8c6ba8', '#54406b', '#e8d8f2']],
    hats: ['hijab'], femaleHats: ['hijab', 'kerudung', 'sanggul', 'hijab'],
    attributes: ['celemek-dapur'], accessories: ['keranjang-belanja', 'sapu'] },
  { profession: 'kakek', count: 2, ages: ['tua', 'tua'], genders: 'LL',
    label: 'kemeja kakek + sarung + peci', style: 'kemeja',
    palettes: [['#8a7a5f', '#5d5040', '#3b4f6b'], ['#6b7a6b', '#4a5548', '#7a4a3b']],
    hats: ['peci', 'kupluk'], attributes: ['sarung', 'tongkat'], accessories: ['tongkat', 'kacamata'],
    prefix: { L: 'Mbah ', P: '' } },
  { profession: 'nenek', count: 2, ages: ['tua', 'tua'], genders: 'PP',
    label: 'kebaya nenek + sanggul abu', style: 'kebaya',
    palettes: [['#7a4a63', '#4a2f3d', '#e0a43b'], ['#4a6b5d', '#2f453c', '#c9a86a']],
    hats: ['sanggul'], femaleHats: ['sanggul', 'kerudung'],
    attributes: ['kebaya', 'selendang'], accessories: ['tongkat', 'keranjang'],
    prefix: { L: '', P: 'Mbah ' } },
  { profession: 'anak kampung', count: 4, ages: ['anak', 'anak', 'anak', 'anak'], genders: 'LPLP',
    label: 'kaos anak kampung warna cerah', style: 'kaos',
    palettes: [['#e8734a', '#2f6b8a', '#f2c14e'], ['#4ca68a', '#7a4a2f', '#ffffff'], ['#f2c14e', '#8c4a63', '#3e6b8a'], ['#5d8ac7', '#4a5d3b', '#e8734a']],
    hats: ['ikal', 'pendek'], femaleHats: ['kuncir', 'kerudung'],
    attributes: ['sandal'], accessories: ['layangan', 'kelereng'] },
  { profession: 'apoteker', count: 2, ages: ['muda', 'dewasa'], genders: 'PL',
    label: 'jas apoteker + salib hijau', style: 'jas-putih',
    palettes: [['#f0f5f2', '#3d5a4f', '#2f9e6e'], ['#eef2f6', '#334155', '#3e9e5f']],
    hats: ['pendek'], femaleHats: ['hijab'],
    attributes: ['jas-putih', 'salib-medis'], accessories: ['botol-obat', 'mortir'] },
  { profession: 'montir', count: 2, ages: ['dewasa', 'muda'], genders: 'LL',
    label: 'overall montir bengkel', style: 'overall',
    palettes: [['#4a5d6b', '#3d4d5a', '#e8734a'], ['#5d6b4a', '#4a553c', '#f2c14e']],
    hats: ['topi-pet', 'bandana'], attributes: ['overall', 'sabuk-alat'], accessories: ['kunci-pas', 'lap'] },
  { profession: 'penjahit', count: 2, ages: ['dewasa', 'muda'], genders: 'PL',
    label: 'kemeja penjahit + meteran leher', style: 'kemeja',
    palettes: [['#b85c7a', '#5d3b47', '#f2d8e0'], ['#5d7a9a', '#3d4d63', '#e8b93e']],
    hats: ['pendek'], femaleHats: ['hijab', 'sanggul'],
    attributes: ['meteran-leher', 'celemek'], accessories: ['gunting', 'jarum'] },
  { profession: 'pengrajin', count: 2, ages: ['tua', 'dewasa'], genders: 'LP',
    label: 'baju pengrajin anyaman', style: 'kemeja',
    palettes: [['#a8895a', '#6b5638', '#7a4a2f'], ['#8c7a5d', '#5d5040', '#4a6b5d']],
    hats: ['caping', 'peci'], femaleHats: ['kerudung'],
    attributes: ['celemek'], accessories: ['anyaman-bambu', 'pisau-raut'] },
];

function buildCatalog(): CharacterVariantEntry[] {
  const out: CharacterVariantEntry[] = [];
  const usedNames = new Set<string>();
  let n = 0;
  for (const tpl of TEMPLATES) {
    for (let i = 0; i < tpl.count; i++) {
      n += 1;
      const seed = 1000 + n * 7919;
      const gender: VariantGender =
        tpl.genders[i % tpl.genders.length] === 'P' ? 'perempuan' : 'laki-laki';
      const age = tpl.ages[i % tpl.ages.length];
      const [top, bottom, accent] = tpl.palettes[i % tpl.palettes.length];
      const hatPool =
        gender === 'perempuan' && tpl.femaleHats ? tpl.femaleHats : tpl.hats;
      const hat = hatPool[i % hatPool.length];
      const first =
        gender === 'perempuan'
          ? FEMALE_NAMES[(n * 7 + i * 3) % FEMALE_NAMES.length]
          : MALE_NAMES[(n * 5 + i * 3) % MALE_NAMES.length];
      let lastIdx = (n * 11 + i) % LAST_NAMES.length;
      while (usedNames.has(`${first} ${LAST_NAMES[lastIdx]}`)) {
        lastIdx = (lastIdx + 1) % LAST_NAMES.length;
      }
      const last = LAST_NAMES[lastIdx];
      usedNames.add(`${first} ${last}`);
      const prefix = tpl.prefix
        ? gender === 'perempuan'
          ? tpl.prefix.P
          : tpl.prefix.L
        : '';
      const hairColor =
        age === 'tua'
          ? GREY_HAIR[n % GREY_HAIR.length]
          : HAIR_COLORS[n % HAIR_COLORS.length];
      out.push({
        id: `var-${String(n).padStart(3, '0')}`,
        name: `${prefix}${first} ${last}`,
        age,
        gender,
        skin: SKIN_TONES[(n * 3 + i) % SKIN_TONES.length],
        hairStyle: hat,
        hairColor,
        outfit: { top, bottom, style: tpl.style },
        profession: tpl.profession,
        uniform: {
          label: tpl.label,
          top,
          bottom,
          accent,
          hat,
          attributes: [...tpl.attributes],
        },
        accessory: tpl.accessories[i % tpl.accessories.length],
        seed,
      });
    }
  }
  return out;
}

export const CHARACTER_CATALOG: CharacterVariantEntry[] = buildCatalog();

export const PROFESSION_COUNTS: Record<string, number> = (() => {
  const counts: Record<string, number> = {};
  for (const e of CHARACTER_CATALOG) {
    counts[e.profession] = (counts[e.profession] ?? 0) + 1;
  }
  return counts;
})();

export function getVariantEntry(id: string): CharacterVariantEntry | undefined {
  return CHARACTER_CATALOG.find((e) => e.id === id);
}

/* ------------------------------------------------------------------ */
/* Builder 3D                                                          */
/* ------------------------------------------------------------------ */

function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function mesh(
  geo: THREE.BufferGeometry,
  color: THREE.ColorRepresentation,
  outline = 0,
  opts?: { basic?: boolean; opacity?: number; emissive?: string }
): THREE.Mesh {
  const mat = opts?.basic
    ? new THREE.MeshBasicMaterial({
        color,
        transparent: (opts.opacity ?? 1) < 1,
        opacity: opts.opacity ?? 1,
      })
    : makeCelMaterial(color, {
        transparent: (opts?.opacity ?? 1) < 1,
        opacity: opts?.opacity ?? 1,
        emissive: opts?.emissive ?? 0x000000,
        emissiveIntensity: opts?.emissive ? 0.55 : 0,
      });
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  if (outline > 0) addInkOutline(m, outline);
  return m;
}

function box(w: number, h: number, d: number, color: string, outline = 0): THREE.Mesh {
  return mesh(new THREE.BoxGeometry(w, h, d), color, outline);
}
function ball(r: number, color: string, outline = 0): THREE.Mesh {
  return mesh(new THREE.SphereGeometry(r, 14, 12), color, outline);
}
function cyl(
  rt: number, rb: number, h: number, color: string, outline = 0, seg = 14
): THREE.Mesh {
  return mesh(new THREE.CylinderGeometry(rt, rb, h, seg), color, outline);
}
function capsule(r: number, len: number, color: string, outline = 1.07): THREE.Mesh {
  return mesh(new THREE.CapsuleGeometry(r, len, 6, 12), color, outline);
}
function place<T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T {
  o.position.set(x, y, z);
  return o;
}

/** Stetoskop melingkar leher (dipakai dokter/bidan/perawat/apoteker). */
function buildStethoscope(accent: string): THREE.Group {
  const g = new THREE.Group();
  const tube = mesh(new THREE.TorusGeometry(0.17, 0.022, 8, 20, Math.PI * 1.25), '#2b2f38', 1.06);
  tube.rotation.set(0.5, 0, Math.PI * 0.87);
  g.add(place(tube, 0, 1.34, 0.1));
  const drop = cyl(0.018, 0.018, 0.24, '#2b2f38');
  drop.rotation.z = 0.25;
  g.add(place(drop, 0.13, 1.12, 0.26));
  const chest = cyl(0.055, 0.055, 0.035, '#c8d2e0', 1.08);
  chest.rotation.x = Math.PI / 2;
  g.add(place(chest, 0.16, 0.98, 0.28));
  const chestFace = cyl(0.04, 0.04, 0.012, accent);
  chestFace.rotation.x = Math.PI / 2;
  g.add(place(chestFace, 0.16, 0.98, 0.3));
  return g;
}

function buildHairOrHat(e: CharacterVariantEntry, head: THREE.Group): void {
  const { hairStyle: hs, hairColor: hc } = e;
  const accent = e.uniform.accent;
  const top = e.uniform.top;
  const dome = (r: number, color: string, arc = 0.6, y = 0.05, z = -0.02) => {
    const m = mesh(
      new THREE.SphereGeometry(r, 16, 12, 0, Math.PI * 2, 0, Math.PI * arc),
      color, 1.045
    );
    head.add(place(m, 0, y, z));
    return m;
  };
  switch (hs) {
    case 'hijab':
    case 'kerudung': {
      const col = hs === 'hijab' ? accent === '#ffffff' ? '#e6dcc8' : accent : '#d8c8a8';
      const hood = mesh(
        new THREE.SphereGeometry(0.315, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.85),
        col, 1.05
      );
      hood.rotation.x = 0.18;
      head.add(place(hood, 0, 0.02, -0.035));
      const drape = mesh(new THREE.ConeGeometry(0.33, 0.44, 14), col, 1.05);
      head.add(place(drape, 0, -0.17, -0.02));
      break;
    }
    case 'caping': {
      dome(0.295, hc, 0.55);
      const cone = mesh(new THREE.ConeGeometry(0.47, 0.27, 16), '#c9a86a', 1.05);
      head.add(place(cone, 0, 0.27, 0));
      const band = cyl(0.2, 0.24, 0.06, '#a8895a');
      head.add(place(band, 0, 0.17, 0));
      break;
    }
    case 'peci': {
      const peci = cyl(0.24, 0.27, 0.17, '#23262e', 1.06);
      peci.rotation.x = -0.06;
      head.add(place(peci, 0, 0.26, -0.01));
      break;
    }
    case 'topi-pet': {
      dome(0.3, top, 0.5, 0.08);
      const brim = box(0.3, 0.035, 0.2, e.uniform.bottom, 1.06);
      brim.rotation.x = 0.12;
      head.add(place(brim, 0, 0.17, 0.3));
      break;
    }
    case 'topi-peaked': {
      const crownCol = e.profession === 'kapten kapal' ? '#f4f6f8' : top;
      const crown = cyl(0.23, 0.28, 0.15, crownCol, 1.06);
      head.add(place(crown, 0, 0.27, 0));
      const band = cyl(0.285, 0.285, 0.055, '#1c2333');
      head.add(place(band, 0, 0.2, 0));
      const visor = box(0.32, 0.03, 0.2, '#141824', 1.06);
      visor.rotation.x = 0.1;
      head.add(place(visor, 0, 0.17, 0.32));
      const badge = ball(0.035, '#f2c14e');
      badge.scale.set(1, 1, 0.45);
      head.add(place(badge, 0, 0.22, 0.29));
      break;
    }
    case 'topi-pelaut': {
      const cap = cyl(0.27, 0.29, 0.13, '#f4f6f8', 1.06);
      head.add(place(cap, 0, 0.27, 0));
      const band = cyl(0.295, 0.295, 0.05, '#1f3a5f');
      head.add(place(band, 0, 0.21, 0));
      break;
    }
    case 'topi-koki': {
      const band = cyl(0.28, 0.29, 0.12, '#f4f6f8', 1.05);
      head.add(place(band, 0, 0.24, 0));
      const puff = ball(0.26, '#ffffff', 1.05);
      puff.scale.set(1.05, 0.85, 1.05);
      head.add(place(puff, 0, 0.44, 0));
      break;
    }
    case 'helm':
    case 'helm-proyek': {
      const col = hs === 'helm-proyek' ? '#f2c14e' : e.profession === 'pemadam kebakaran' ? '#c0392b' : '#3e9e5f';
      const shell = dome(0.315, col, 0.62, 0.06, -0.01);
      shell.scale.set(1, 0.92, 1.05);
      const brim = cyl(0.36, 0.38, 0.035, col, 1.04);
      head.add(place(brim, 0, 0.13, 0));
      if (hs === 'helm') {
        const stripe = box(0.09, 0.05, 0.42, '#f2e3c8');
        head.add(place(stripe, 0, 0.34, 0));
      }
      break;
    }
    case 'topi-perawat': {
      dome(0.298, hc, 0.6);
      const cap = box(0.3, 0.16, 0.05, '#ffffff', 1.06);
      cap.rotation.x = -0.35;
      head.add(place(cap, 0, 0.3, 0.16));
      const crossH = box(0.09, 0.03, 0.015, '#c0392b');
      crossH.rotation.x = -0.35;
      head.add(place(crossH, 0, 0.31, 0.195));
      const crossV = box(0.03, 0.09, 0.015, '#c0392b');
      crossV.rotation.x = -0.35;
      head.add(place(crossV, 0, 0.31, 0.195));
      break;
    }
    case 'kupluk': {
      const k = dome(0.3, '#3b5978', 0.58, 0.06, -0.01);
      k.rotation.x = -0.12;
      const pom = ball(0.075, '#e59a54', 1.08);
      head.add(place(pom, 0, 0.37, -0.05));
      break;
    }
    case 'topi-rimba': {
      head.add(place(cyl(0.24, 0.28, 0.16, '#4b5d4e', 1.06), 0, 0.25, 0));
      head.add(place(cyl(0.41, 0.43, 0.035, '#3e4e41', 1.04), 0, 0.17, 0));
      break;
    }
    case 'bandana': {
      dome(0.3, accent, 0.52, 0.07);
      const knot = ball(0.06, accent, 1.08);
      head.add(place(knot, 0.24, 0.14, -0.12));
      break;
    }
    case 'sanggul': {
      dome(0.298, hc, 0.62, 0.04);
      const bun = ball(0.11, hc, 1.06);
      head.add(place(bun, 0, 0.2, -0.26));
      break;
    }
    case 'kuncir': {
      dome(0.298, hc, 0.62, 0.04);
      const tail = capsule(0.07, 0.26, hc, 1.06);
      tail.rotation.x = 0.35;
      head.add(place(tail, 0, 0.02, -0.32));
      const tie = ball(0.045, accent);
      head.add(place(tie, 0, 0.18, -0.27));
      break;
    }
    case 'panjang': {
      dome(0.3, hc, 0.72, 0.03, -0.03);
      const back = box(0.42, 0.55, 0.12, hc, 1.04);
      head.add(place(back, 0, -0.22, -0.24));
      break;
    }
    case 'ikal': {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const puff = ball(0.115, hc, 1.05);
        head.add(place(puff, Math.cos(a) * 0.17, 0.2 + (i % 2) * 0.05, Math.sin(a) * 0.17 - 0.02));
      }
      break;
    }
    case 'belah-tengah': {
      const hair = dome(0.3, hc, 0.6, 0.05, -0.03);
      hair.scale.set(1.02, 1, 1.02);
      const fringe = box(0.05, 0.14, 0.04, e.skin);
      head.add(place(fringe, 0, 0.2, 0.27));
      break;
    }
    case 'botak': {
      const shine = ball(0.09, '#ffffff');
      shine.scale.set(1.2, 0.35, 1);
      (shine.material as THREE.MeshToonMaterial).transparent = true;
      (shine.material as THREE.MeshToonMaterial).opacity = 0.35;
      head.add(place(shine, -0.1, 0.24, 0.14));
      break;
    }
    case 'cepak': {
      dome(0.292, hc, 0.5, 0.07, -0.02);
      break;
    }
    default: {
      dome(0.298, hc, 0.62, 0.04, -0.02);
    }
  }
  // Kumis untuk sebagian laki-laki dewasa/tua (deterministik dari seed).
  if (e.gender === 'laki-laki' && (e.age === 'dewasa' || e.age === 'tua') && e.seed % 3 === 0) {
    const stache = box(0.15, 0.04, 0.035, hc, 1.07);
    head.add(place(stache, 0, -0.068, 0.275));
  }
  if (e.accessory === 'kacamata') {
    for (const gx of [-0.095, 0.095]) {
      const frame = mesh(
        new THREE.TorusGeometry(0.057, 0.008, 6, 16),
        '#1e293b', 0, { basic: true }
      );
      head.add(place(frame, gx, 0.03, 0.275));
    }
  }
}

export function createVariantCharacter(
  entryOrId: CharacterVariantEntry | string
): VariantRig {
  const e =
    typeof entryOrId === 'string' ? getVariantEntry(entryOrId) : entryOrId;
  if (!e) throw new Error(`Entri varian tidak ditemukan: ${String(entryOrId)}`);
  const rand = rng(e.seed);
  const isChild = e.age === 'anak';
  // Badan diskalakan per umur, kepala TIDAK: radius tetap 0.285 (patokan).
  const s = isChild ? (e.profession === 'murid SMP' ? 0.7 : 0.62) : e.age === 'muda' ? 0.96 : e.age === 'tua' ? 0.95 : 1.0;
  const widthBoost = 0.94 + rand() * 0.14; // variasi gemuk deterministik
  const stoop = e.age === 'tua' ? 0.13 : 0; // bungkuk halus
  const { top, bottom, accent } = e.uniform;
  const attrs = e.uniform.attributes;
  const has = (a: string) => attrs.includes(a);
  const female = e.gender === 'perempuan';
  const skirtProf =
    female &&
    ['guru', 'ibu rumah tangga', 'nenek', 'murid SD', 'murid SMP', 'murid SMA', 'pedagang'].includes(e.profession);

  const root = new THREE.Group();
  root.name = `variant:${e.id}:${e.profession}`;
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const legPivotY = 0.72 * s;
  const torsoY = legPivotY + 0.34 * s;
  const torsoH = 0.68 * s;
  const headY = torsoY + 0.5 * s;
  const armPivotY = torsoY + 0.26 * s;
  const armX = 0.31 * Math.max(s, 0.8);

  /* Kaki + sepatu/sandal/boot */
  const makeLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.14 * Math.max(s, 0.75), legPivotY, 0);
    const skinLeg = skirtProf || has('sarung') || e.outfit.style === 'daster';
    const limb = capsule(0.095, 0.38 * s, skinLeg ? e.skin : bottom);
    limb.position.y = -0.24 * s;
    leg.add(limb);
    const bootProf = has('sepatu-boot');
    const sandal = has('sandal') || e.profession === 'pasien';
    const shoeCol = sandal ? '#8a6a4a' : bootProf ? '#2b2320' : '#3a2d28';
    const shoe = box(0.17, sandal ? 0.05 : 0.13, 0.25, shoeCol, 1.08);
    shoe.position.set(0, -0.58 * s - (sandal ? 0.03 : 0), 0.04);
    leg.add(shoe);
    if (bootProf) {
      const shaft = cyl(0.105, 0.11, 0.22 * s, '#2b2320', 1.05);
      shaft.position.y = -0.44 * s;
      leg.add(shaft);
    }
    bodyGroup.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  /* Torso */
  const torso = mesh(
    new THREE.CylinderGeometry(
      0.24 * widthBoost, 0.28 * widthBoost, torsoH, 14
    ),
    top, 1.055
  );
  torso.position.y = torsoY;
  bodyGroup.add(torso);
  const frontZ = 0.26 * widthBoost;
  const relY = (adultY: number) => torsoY + (adultY - 1.06) * s;

  // Rok / sarung / daster melebar di pinggul
  if (skirtProf || e.outfit.style === 'daster' || e.outfit.style === 'kebaya') {
    const skirt = mesh(
      new THREE.CylinderGeometry(0.27 * widthBoost, 0.38 * widthBoost, 0.38 * s, 14),
      e.outfit.style === 'daster' ? top : bottom, 1.05
    );
    skirt.position.y = legPivotY + 0.02 * s;
    bodyGroup.add(skirt);
  }
  if (has('sarung')) {
    const sarung = mesh(
      new THREE.CylinderGeometry(0.29 * widthBoost, 0.33 * widthBoost, 0.34 * s, 14),
      accent, 1.05
    );
    sarung.position.y = legPivotY + 0.04 * s;
    bodyGroup.add(sarung);
    for (let i = 0; i < 3; i++) {
      const stripe = cyl(0.335 * widthBoost, 0.335 * widthBoost, 0.03, '#f1d299');
      stripe.position.y = legPivotY - 0.08 * s + i * 0.11 * s;
      bodyGroup.add(stripe);
    }
  }

  // Detail gaya pakaian
  if (e.outfit.style === 'jas-putih') {
    const inner = box(0.2, 0.44 * s, 0.04, accent);
    bodyGroup.add(place(inner, 0, relY(1.14), frontZ - 0.01));
    for (const sx of [-1, 1]) {
      const lapel = box(0.13, 0.5 * s, 0.035, '#ffffff', 1.05);
      lapel.rotation.z = sx * 0.16;
      bodyGroup.add(place(lapel, sx * 0.15, relY(1.1), frontZ));
      const pocket = box(0.11, 0.09, 0.03, '#e8edf2');
      bodyGroup.add(place(pocket, sx * 0.16, relY(0.9), frontZ - 0.02));
    }
  }
  if (e.outfit.style === 'piyama') {
    for (let i = 0; i < 4; i++) {
      const ring = cyl(
        (0.265 - i * 0.008) * widthBoost, (0.275 - i * 0.008) * widthBoost,
        0.045, '#ffffff'
      );
      ring.position.y = relY(0.84 + i * 0.15);
      bodyGroup.add(ring);
    }
    for (let i = 0; i < 3; i++) {
      bodyGroup.add(place(ball(0.022, accent), 0, relY(1.24 - i * 0.16), frontZ + 0.01));
    }
  }
  if (e.outfit.style === 'batik') {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      const dot = ball(0.032, accent);
      dot.scale.set(1, 1, 0.4);
      bodyGroup.add(place(
        dot,
        Math.sin(a) * 0.26 * widthBoost,
        relY(0.9 + (i % 3) * 0.16),
        Math.cos(a) * 0.26 * widthBoost
      ));
    }
  }
  if (e.outfit.style === 'kebaya' || e.profession === 'nenek') {
    const sash = box(0.13, 0.62 * s, 0.04, accent, 1.05);
    sash.rotation.z = 0.6;
    bodyGroup.add(place(sash, 0, relY(1.08), frontZ));
  }
  if (e.outfit.style === 'overall') {
    const bib = box(0.3, 0.34 * s, 0.04, bottom, 1.05);
    bodyGroup.add(place(bib, 0, relY(1.02), frontZ - 0.01));
    for (const sx of [-1, 1]) {
      const strap = box(0.07, 0.3 * s, 0.035, bottom);
      bodyGroup.add(place(strap, sx * 0.12, relY(1.3), frontZ - 0.03));
    }
  }

  // Atribut seragam terbaca
  if (has('celemek') || has('celemek-dapur')) {
    const apron = box(0.36, 0.48 * s, 0.035, has('celemek-dapur') ? '#f2e3c8' : accent, 1.05);
    bodyGroup.add(place(apron, 0, relY(0.98), frontZ));
    const strap = box(0.36, 0.05, 0.04, accent);
    bodyGroup.add(place(strap, 0, relY(1.24), frontZ - 0.02));
  }
  if (has('rompi-reflektif') || has('rompi-pelampung') || e.outfit.style === 'rompi') {
    const vestCol = has('rompi-pelampung') ? '#e8734a' : accent;
    for (const sx of [-1, 1]) {
      const panel = box(0.17, 0.5 * s, 0.04, vestCol, 1.05);
      bodyGroup.add(place(panel, sx * 0.13, relY(1.08), frontZ));
      const refl = box(0.17, 0.05, 0.045, '#e8f2f8');
      bodyGroup.add(place(refl, sx * 0.13, relY(0.96), frontZ));
    }
  }
  if (has('garis-reflektif') || has('jaket-reflektif')) {
    for (const yy of [0.92, 1.16]) {
      const band = cyl(0.285 * widthBoost, 0.29 * widthBoost, 0.055, '#f2e38a');
      band.position.y = relY(yy);
      bodyGroup.add(band);
    }
  }
  if (has('loreng-polos')) {
    for (let i = 0; i < 9; i++) {
      const a = rand() * Math.PI * 2;
      const blotch = ball(0.06 + rand() * 0.04, i % 2 ? '#4a553c' : '#77875c');
      blotch.scale.set(1.3, 0.7, 0.35);
      blotch.rotation.y = a;
      bodyGroup.add(place(
        blotch,
        Math.sin(a) * 0.26 * widthBoost,
        relY(0.86 + rand() * 0.42),
        Math.cos(a) * 0.26 * widthBoost
      ));
    }
  }
  const tieAttr = attrs.find((a) => a.startsWith('dasi'));
  if (tieAttr) {
    const tieCol = tieAttr === 'dasi-merah' ? '#c0392b'
      : tieAttr === 'dasi-biru' ? '#2f4a7d'
      : tieAttr === 'dasi-abu' ? '#4b5563' : '#24365a';
    const knot = box(0.07, 0.07, 0.04, tieCol, 1.06);
    bodyGroup.add(place(knot, 0, relY(1.33), frontZ));
    const tie = box(0.075, 0.34 * s, 0.03, tieCol, 1.05);
    bodyGroup.add(place(tie, 0, relY(1.12), frontZ + 0.005));
  }
  if (has('epaulet') || has('epaulet-emas')) {
    for (const sx of [-1, 1]) {
      const ep = box(0.16, 0.035, 0.11, has('epaulet-emas') ? '#f2c14e' : accent, 1.06);
      bodyGroup.add(place(ep, sx * 0.26, relY(1.38), 0));
    }
  }
  if (has('lencana-generik')) {
    const badge = ball(0.045, '#f2c14e', 1.07);
    badge.scale.set(1, 1.15, 0.4);
    bodyGroup.add(place(badge, -0.15, relY(1.22), frontZ));
  }
  if (has('salib-medis')) {
    const patch = box(0.13, 0.13, 0.025, '#ffffff', 1.05);
    bodyGroup.add(place(patch, 0.15, relY(1.24), frontZ));
    const col = e.profession === 'perawat' ? '#c0392b' : '#2f9e6e';
    bodyGroup.add(place(box(0.085, 0.028, 0.015, col), 0.15, relY(1.24), frontZ + 0.02));
    bodyGroup.add(place(box(0.028, 0.085, 0.015, col), 0.15, relY(1.24), frontZ + 0.02));
  }
  if (has('name-tag')) {
    bodyGroup.add(place(box(0.12, 0.045, 0.02, '#f2e3c8', 1.05), 0.14, relY(1.28), frontZ));
  }
  if (has('sabuk') || has('sabuk-alat') || has('tas-pinggang')) {
    const belt = cyl(0.29 * widthBoost, 0.295 * widthBoost, 0.07, '#2b2320');
    belt.position.y = relY(0.8);
    bodyGroup.add(belt);
    const buckle = box(0.09, 0.055, 0.03, '#f2c14e');
    bodyGroup.add(place(buckle, 0, relY(0.8), frontZ + 0.03));
    if (has('sabuk-alat') || has('tas-pinggang')) {
      const pouch = box(0.14, 0.16, 0.07, '#6b4a2f', 1.06);
      bodyGroup.add(place(pouch, 0.24, relY(0.74), 0.12));
    }
  }
  if (has('syal') || has('syal-leher') || has('selendang')) {
    const scarf = mesh(new THREE.TorusGeometry(0.19, 0.055, 8, 16), accent, 1.06);
    scarf.rotation.x = Math.PI / 2;
    bodyGroup.add(place(scarf, 0, relY(1.38), 0.01));
    const tail = box(0.11, 0.26 * s, 0.035, accent, 1.05);
    tail.rotation.z = -0.15;
    bodyGroup.add(place(tail, 0.1, relY(1.18), frontZ));
  }
  if (has('meteran-leher')) {
    const tape = mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 18), '#f2e38a', 1.05);
    tape.rotation.x = Math.PI / 2 - 0.25;
    bodyGroup.add(place(tape, 0, relY(1.3), 0.06));
  }
  if (has('tas-ransel')) {
    const pack = box(0.36, 0.44 * s, 0.19, accent, 1.06);
    bodyGroup.add(place(pack, 0, relY(1.08), -0.28));
    const flap = box(0.3, 0.16, 0.04, top, 1.05);
    bodyGroup.add(place(flap, 0, relY(1.24), -0.39));
  }
  if (has('stetoskop')) {
    const st = buildStethoscope(accent);
    st.scale.setScalar(Math.max(s, 0.85));
    st.position.y = torsoY - 1.06 * Math.max(s, 0.85);
    bodyGroup.add(st);
  }

  /* Kepala besar manis — radius 0.285 persis patokan */
  const headGroup = new THREE.Group();
  headGroup.position.set(0, headY, 0);
  bodyGroup.add(headGroup);
  const headMesh = ball(0.285, e.skin, 1.055);
  headMesh.scale.set(1.03, 1.0, 0.98);
  headGroup.add(headMesh);
  const nose = ball(0.042, '#e5a47d');
  headGroup.add(place(nose, 0, -0.02, 0.28));
  const eyeGeo = new THREE.SphereGeometry(0.042, 10, 10);
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#181a24' });
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.scale.set(0.85, 1.15, 0.5);
  leftEye.position.set(-0.095, 0.03, 0.258);
  headGroup.add(leftEye);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.scale.set(0.85, 1.15, 0.5);
  rightEye.position.set(0.095, 0.03, 0.258);
  headGroup.add(rightEye);
  for (const sx of [-1, 1]) {
    const shine = mesh(new THREE.SphereGeometry(0.015, 6, 6), '#ffffff', 0, { basic: true });
    headGroup.add(place(shine, sx * 0.095 + 0.013, 0.05, 0.278));
    const blush = mesh(
      new THREE.CircleGeometry(0.04, 10), '#ef7b7b', 0,
      { basic: true, opacity: 0.45 }
    );
    blush.rotation.y = sx * 0.4;
    headGroup.add(place(blush, sx * 0.155, -0.045, 0.252));
    const brow = box(0.07, 0.016, 0.015, e.hairColor);
    brow.rotation.z = sx * -0.12;
    headGroup.add(place(brow, sx * 0.095, 0.115, 0.265));
  }
  const mouth = mesh(
    new THREE.BoxGeometry(0.08, 0.025, 0.02), '#6e2d2d', 0, { basic: true }
  );
  mouth.position.set(0, -0.11, 0.268);
  headGroup.add(mouth);
  buildHairOrHat(e, headGroup);

  /* Lengan kapsul berporos + jangkar tangan */
  const makeArm = (side: -1 | 1): { arm: THREE.Group; anchor: THREE.Group } => {
    const arm = new THREE.Group();
    arm.position.set(side * armX, armPivotY, 0);
    const sleeveCol =
      e.outfit.style === 'kaos' || e.outfit.style === 'daster' ? e.skin : top;
    const limb = capsule(0.075, 0.36 * s, sleeveCol);
    limb.position.y = -0.21 * s;
    arm.add(limb);
    if (sleeveCol === e.skin) {
      const cuff = cyl(0.085, 0.09, 0.12 * s, top, 1.05);
      cuff.position.y = -0.08 * s;
      arm.add(cuff);
    }
    const hand = ball(0.075, e.skin, 1.08);
    hand.position.y = -0.45 * s;
    arm.add(hand);
    const anchor = new THREE.Group();
    anchor.position.set(0, -0.47 * s, 0.03);
    arm.add(anchor);
    bodyGroup.add(arm);
    return { arm, anchor };
  };
  const L = makeArm(-1);
  const R = makeArm(1);

  /* Tongkat untuk kakek/nenek */
  if (has('tongkat')) {
    const cane = cyl(0.022, 0.018, 0.95 * s, '#6b4423', 1.07);
    cane.position.set(0, -0.3 * s, 0.08);
    cane.rotation.x = 0.1;
    R.anchor.add(cane);
  }

  const height = headY + 0.285;
  let action: VariantAction = 'idle';
  let blinkTimer = 0.8 + rand() * 3.5;
  const blinkRand = rng(e.seed * 31 + 7);

  const rig: VariantRig = {
    id: e.id,
    entry: e,
    root,
    group: root,
    bodyGroup,
    headGroup,
    head: headGroup,
    leftArm: L.arm,
    rightArm: R.arm,
    leftLeg,
    rightLeg,
    leftHandAnchor: L.anchor,
    rightHandAnchor: R.anchor,
    leftEye,
    rightEye,
    mouth,
    blinkTimer,
    baseY: 0,
    headHeight: height,
    height,
    action,
    setAction: (a) => {
      action = a;
      rig.action = a;
    },
    animate: (t, dt = 1 / 30, opts) => {
      if (opts?.action) rig.setAction(opts.action);
      // Kedip deterministik (timer 2,6–5,6 dtk, tutup 0,12 dtk — patokan).
      blinkTimer -= dt;
      if (blinkTimer <= 0) blinkTimer = 2.6 + blinkRand() * 3.0;
      rig.blinkTimer = blinkTimer;
      const eyeY = blinkTimer < 0.12 ? 0.15 : 1.15;
      leftEye.scale.y += (eyeY - leftEye.scale.y) * 0.45;
      rightEye.scale.y += (eyeY - rightEye.scale.y) * 0.45;

      // Mulut: bicara / envelope audio dari luar / diam.
      if (opts?.mouthOpen !== undefined) {
        const o = Math.max(0, Math.min(1, opts.mouthOpen));
        mouth.scale.set(1 + o * 0.2, 0.7 + o * 2.6, 1);
      } else if (action === 'talk') {
        mouth.scale.set(1.1, 0.8 + Math.abs(Math.sin(t * 13)) * 2.2, 1);
      } else {
        mouth.scale.set(1, 1, 1);
      }

      let bodyY = 0;
      let bodyRotX = stoop;
      let headRotX = stoop * 0.5;
      let headRotY = 0;
      let lArmX = 0, lArmZ = 0.08, rArmX = 0, rArmZ = -0.08;
      let lLegX = 0, rLegX = 0;

      switch (action) {
        case 'walk':
        case 'run': {
          const speed = action === 'run' ? 11.5 : 7.2;
          const amp = action === 'run' ? 0.78 : 0.52;
          const wave = Math.sin(t * speed);
          bodyY = Math.abs(Math.cos(t * speed)) * 0.075 * s;
          bodyRotX += action === 'run' ? 0.14 : 0.06;
          lLegX = wave * amp;
          rLegX = -wave * amp;
          lArmX = -wave * amp * 0.85;
          rArmX = wave * amp * 0.85;
          break;
        }
        case 'sit':
          bodyY = -0.3 * s;
          lLegX = -1.3;
          rLegX = -1.3;
          lArmX = -0.35;
          rArmX = -0.35;
          break;
        case 'talk':
          bodyY = Math.sin(t * 2.2) * 0.015;
          lArmX = -0.45 + Math.sin(t * 6.5) * 0.25;
          rArmX = -0.55 + Math.cos(t * 5.8) * 0.28;
          lArmZ = 0.25;
          rArmZ = -0.25;
          headRotX += Math.sin(t * 4.5) * 0.08;
          headRotY = Math.sin(t * 1.7) * 0.12;
          break;
        case 'wave':
          rArmZ = 2.55 + Math.sin(t * 7) * 0.35;
          rArmX = -0.15;
          lArmX = Math.sin(t * 2.2) * 0.05;
          headRotY = Math.sin(t * 2) * 0.1;
          bodyY = Math.abs(Math.sin(t * 3.5)) * 0.02;
          break;
        case 'point':
          rArmX = -1.5;
          rArmZ = -0.05;
          lArmX = 0.15;
          headRotY = 0.18;
          bodyRotX += 0.05;
          break;
        case 'work': {
          // Ayunan alat dua tangan: angkat tinggi lalu hantam ke bawah-depan.
          const ph = (t % 1.9) / 1.9;
          const swing = Math.sin(ph * Math.PI * 2 - Math.PI / 2); // -1..1
          const arm = -1.15 + swing * 0.85;
          lArmX = arm;
          rArmX = arm - 0.12;
          lArmZ = -0.18;
          rArmZ = 0.18;
          bodyRotX += 0.3 - swing * 0.18;
          bodyY = -0.04 + Math.max(0, -swing) * 0.05;
          headRotX += 0.28 - swing * 0.12;
          lLegX = 0.18;
          rLegX = -0.22;
          break;
        }
        case 'lie':
          // Telentang: kepala ke -Z, wajah ke atas, badan di atas root.
          bodyRotX = -Math.PI / 2 + 0.04;
          bodyY = 0.34;
          headRotX = 0.1;
          lArmX = 0.08;
          rArmX = 0.08;
          lArmZ = 0.22;
          rArmZ = -0.22;
          break;
        default: // idle: napas halus + lihat sekitar
          bodyY = Math.sin(t * 2.2) * 0.018 * s;
          lArmX = Math.sin(t * 2.2) * 0.04;
          rArmX = -Math.sin(t * 2.2) * 0.04;
          headRotY = Math.sin(t * 0.6) * 0.14;
      }

      const k = Math.min(1, dt * (action === 'lie' ? 5 : 14));
      const lerp = THREE.MathUtils.lerp;
      bodyGroup.position.y = lerp(bodyGroup.position.y, bodyY, k);
      bodyGroup.rotation.x = lerp(bodyGroup.rotation.x, bodyRotX, k);
      headGroup.rotation.x = lerp(headGroup.rotation.x, headRotX, k);
      headGroup.rotation.y = lerp(headGroup.rotation.y, headRotY, k);
      L.arm.rotation.x = lerp(L.arm.rotation.x, lArmX, k);
      L.arm.rotation.z = lerp(L.arm.rotation.z, lArmZ, k);
      R.arm.rotation.x = lerp(R.arm.rotation.x, rArmX, k);
      R.arm.rotation.z = lerp(R.arm.rotation.z, rArmZ, k);
      leftLeg.rotation.x = lerp(leftLeg.rotation.x, lLegX, k);
      rightLeg.rotation.x = lerp(rightLeg.rotation.x, rLegX, k);
    },
  };
  return rig;
}
