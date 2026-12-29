// Katalog 100 latar film 3D cel/toon (patokan Lawu).
// Setiap entri dibangun prosedural oleh buildBackground() di buildings.ts:
// variasi nyata datang dari seed + palet + gaya atap + jumlah jendela/pintu +
// properti khas kind, bukan sekadar nama. Skala bangunan dijaga di builder:
// dinding >= 2,2x tinggi karakter (1,85), pintu >= 1,15x karakter.

export type BackgroundCategory = 'eksterior' | 'interior';
export type BackgroundTime = 'pagi' | 'siang' | 'senja' | 'malam';
export type RoofStyle =
  | 'pelana' // atap segitiga dua sisi
  | 'limasan' // atap piramida empat sisi
  | 'joglo' // limasan bertingkat khas Jawa
  | 'datar' // dak beton + parapet
  | 'miring' // satu sisi miring (seng warung/bengkel)
  | 'kerucut' // menara musholla / gazebo
  | 'melengkung' // barrel roof terminal/stasiun/pasar
  | 'tanpa'; // interior & ruang terbuka tanpa atap bangunan utama

export type BackgroundKind =
  // eksterior: bangunan publik & usaha
  | 'kantor_desa' | 'kantor' | 'balai_desa' | 'musholla' | 'sekolah'
  | 'puskesmas' | 'pos_ronda' | 'perpustakaan' | 'pasar' | 'warung'
  | 'toko' | 'bengkel' | 'terminal' | 'stasiun'
  // eksterior: rumah & jalan
  | 'rumah' | 'rumah_panggung' | 'jalan_desa' | 'jalan_kota'
  // eksterior: alam & air
  | 'sawah' | 'sungai' | 'danau' | 'pantai' | 'pelabuhan' | 'dermaga'
  | 'kebun' | 'hutan' | 'gunung' | 'lapangan' | 'taman'
  // eksterior: kapal
  | 'kapal' | 'yacht' | 'pesiar'
  // interior
  | 'ruang_kantor' | 'aula' | 'ruang_tamu' | 'dapur' | 'kamar'
  | 'kelas' | 'ruang_guru' | 'laboratorium' | 'ruang_dokter' | 'ruang_tunggu'
  | 'warung_dalam' | 'dapur_warung' | 'toko_dalam' | 'bengkel_dalam'
  | 'ruang_musholla' | 'gudang' | 'studio' | 'kamar_mandi'
  | 'ruang_kapal' | 'dapur_kapal' | 'kabin_yacht' | 'kabin_pesiar'
  | 'restoran_kapal';

export interface BackgroundPalette {
  wall: string;
  roof: string;
  trim: string;
  ground: string;
}

export interface BackgroundEntry {
  id: string;
  /** Nama latar Bahasa Indonesia. */
  name: string;
  category: BackgroundCategory;
  kind: BackgroundKind;
  palette: BackgroundPalette;
  roofStyle: RoofStyle;
  /** Jumlah jendela interaktif di bangunan/ruang utama. */
  windows: number;
  /** Jumlah pintu interaktif di bangunan/ruang utama. */
  doors: number;
  /** Properti khas yang benar-benar dibangun builder (nama kunci prop). */
  props: string[];
  time: BackgroundTime;
  /** Seed deterministik untuk variasi prosedural. */
  seed: number;
}

const P = {
  kayu: { wall: '#b08968', roof: '#7c4a2d', trim: '#f3e5cf', ground: '#6a994e' },
  bata: { wall: '#e8dcc8', roof: '#a44a3f', trim: '#ffffff', ground: '#7fb069' },
  joglo: { wall: '#8a6243', roof: '#5d4037', trim: '#d7b98a', ground: '#5f8d4e' },
  modern: { wall: '#f1faee', roof: '#457b9d', trim: '#1d3557', ground: '#a7c957' },
  kantor: { wall: '#fefae0', roof: '#606c38', trim: '#283618', ground: '#90a955' },
  sekolah: { wall: '#fff3b0', roof: '#bc4749', trim: '#386641', ground: '#6a994e' },
  medis: { wall: '#e0fbfc', roof: '#3a86c8', trim: '#ffffff', ground: '#95d5b2' },
  musholla: { wall: '#e9f5db', roof: '#2d6a4f', trim: '#f4d35e', ground: '#74c69d' },
  warung: { wall: '#ffe5d9', roof: '#c1666b', trim: '#fff1d6', ground: '#d4a373' },
  toko: { wall: '#caf0f8', roof: '#0077b6', trim: '#ffffff', ground: '#adb5bd' },
  pasar: { wall: '#f4e1c1', roof: '#e76f51', trim: '#264653', ground: '#c9a87c' },
  kota: { wall: '#dee2e6', roof: '#495057', trim: '#f8f9fa', ground: '#868e96' },
  kotaMalam: { wall: '#8d99ae', roof: '#2b2d42', trim: '#edf2f4', ground: '#4a4e69' },
  pantai: { wall: '#fff8e7', roof: '#e9c46a', trim: '#2a9d8f', ground: '#f0dcb2' },
  sawah: { wall: '#e9edc9', roof: '#7f5539', trim: '#fefae0', ground: '#588157' },
  hutan: { wall: '#d8f3dc', roof: '#40916c', trim: '#1b4332', ground: '#38694c' },
  gunung: { wall: '#e6e2d3', roof: '#6d6875', trim: '#b5838d', ground: '#5c7a5e' },
  kapal: { wall: '#f8f9fa', roof: '#023e8a', trim: '#ffb703', ground: '#0077b6' },
  yacht: { wall: '#ffffff', roof: '#caf0f8', trim: '#023e8a', ground: '#00b4d8' },
  bengkel: { wall: '#e9ecef', roof: '#6c757d', trim: '#e63946', ground: '#9a8c7a' },
  dalamHangat: { wall: '#f6e7d8', roof: '#b08968', trim: '#7f5539', ground: '#c9a87c' },
  dalamSejuk: { wall: '#e3f2fd', roof: '#90caf9', trim: '#1565c0', ground: '#b0bec5' },
  kelas: { wall: '#fff8e1', roof: '#8d6e63', trim: '#2e7d32', ground: '#d7ccc8' },
  dokter: { wall: '#e8f6f3', roof: '#48c9b0', trim: '#117a65', ground: '#d5dbdb' },
  kayuDalam: { wall: '#e5cfa8', roof: '#8a6243', trim: '#5d4037', ground: '#a98467' },
  kapalDalam: { wall: '#fdf0d5', roof: '#669bbc', trim: '#003049', ground: '#b08968' },
} satisfies Record<string, BackgroundPalette>;

type Pal = keyof typeof P;

function bg(
  id: string, name: string, category: BackgroundCategory, kind: BackgroundKind,
  palette: Pal, roofStyle: RoofStyle, windows: number, doors: number,
  props: string[], time: BackgroundTime, seed: number,
): BackgroundEntry {
  return { id, name, category, kind, palette: P[palette], roofStyle, windows, doors, props, time, seed };
}

export const BACKGROUND_CATALOG: BackgroundEntry[] = [
  // ---- Rumah kampung & varian (1-10) ----
  bg('rumah-kampung-kayu-pagi', 'Rumah Kampung Kayu Pagi Hari', 'eksterior', 'rumah', 'kayu', 'pelana', 3, 1, ['pohon', 'pagar', 'pot_bunga', 'jemuran'], 'pagi', 101),
  bg('rumah-kampung-bata-siang', 'Rumah Kampung Bata Siang Hari', 'eksterior', 'rumah', 'bata', 'limasan', 4, 1, ['pohon', 'bangku', 'pot_bunga', 'sepeda'], 'siang', 102),
  bg('rumah-panggung-senja', 'Rumah Panggung Senja', 'eksterior', 'rumah_panggung', 'kayu', 'pelana', 3, 1, ['pohon', 'tangga', 'gerobak', 'lampu'], 'senja', 103),
  bg('rumah-joglo-pagi', 'Rumah Joglo Pagi Hari', 'eksterior', 'rumah', 'joglo', 'joglo', 4, 2, ['pohon', 'pagar', 'bangku', 'pot_bunga'], 'pagi', 104),
  bg('rumah-limasan-siang', 'Rumah Limasan Siang Hari', 'eksterior', 'rumah', 'bata', 'limasan', 4, 1, ['pohon', 'sumur', 'jemuran', 'bangku'], 'siang', 105),
  bg('rumah-modern-minimalis', 'Rumah Modern Minimalis', 'eksterior', 'rumah', 'modern', 'datar', 4, 1, ['pohon', 'lampu', 'pot_bunga', 'pagar'], 'siang', 106),
  bg('rumah-kontrakan-petak', 'Rumah Kontrakan Petak', 'eksterior', 'rumah', 'bata', 'miring', 4, 3, ['jemuran', 'sepeda', 'pot_bunga', 'bangku'], 'senja', 107),
  bg('rumah-nelayan-pantai', 'Rumah Nelayan di Tepi Pantai', 'eksterior', 'rumah', 'pantai', 'pelana', 3, 1, ['perahu', 'peti', 'jaring', 'pohon_kelapa'], 'pagi', 108),
  bg('rumah-tepi-sawah', 'Rumah di Tepi Sawah', 'eksterior', 'rumah', 'sawah', 'pelana', 3, 1, ['pohon', 'pagar', 'gerobak', 'orang_orangan'], 'senja', 109),
  bg('rumah-pegunungan-kabut', 'Rumah Pegunungan Berkabut', 'eksterior', 'rumah', 'gunung', 'pelana', 3, 1, ['pinus', 'kayu_bakar', 'bangku', 'lampu'], 'pagi', 110),

  // ---- Kantor & bangunan publik (11-22) ----
  bg('kantor-desa-pagi', 'Kantor Desa Pagi Hari', 'eksterior', 'kantor_desa', 'kantor', 'limasan', 4, 2, ['pohon', 'papan_pengumuman', 'bangku', 'lampu', 'pagar'], 'pagi', 201),
  bg('kantor-kecamatan', 'Kantor Kecamatan', 'eksterior', 'kantor', 'kantor', 'datar', 6, 2, ['pohon', 'bangku', 'lampu', 'motor'], 'siang', 202),
  bg('balai-desa', 'Balai Desa', 'eksterior', 'balai_desa', 'kantor', 'joglo', 4, 2, ['pohon', 'bangku', 'papan_pengumuman', 'lampu'], 'siang', 203),
  bg('musholla-kampung', 'Musholla Kampung', 'eksterior', 'musholla', 'musholla', 'kerucut', 4, 2, ['pohon', 'tempat_wudhu', 'bangku', 'lampu'], 'senja', 204),
  bg('masjid-kecil-sore', 'Masjid Kecil Sore Hari', 'eksterior', 'musholla', 'musholla', 'limasan', 5, 2, ['pohon', 'tempat_wudhu', 'pagar', 'lampu'], 'senja', 205),
  bg('sekolah-dasar-pagi', 'Sekolah Dasar Pagi Hari', 'eksterior', 'sekolah', 'sekolah', 'pelana', 6, 2, ['pohon', 'bangku', 'papan_pengumuman', 'sepeda', 'tiang_bendera_polos'], 'pagi', 206),
  bg('sekolah-menengah', 'Sekolah Menengah', 'eksterior', 'sekolah', 'sekolah', 'limasan', 6, 3, ['pohon', 'bangku', 'motor', 'lampu'], 'siang', 207),
  bg('puskesmas-desa', 'Puskesmas Desa', 'eksterior', 'puskesmas', 'medis', 'datar', 5, 2, ['pohon', 'bangku', 'ambulans', 'lampu'], 'pagi', 208),
  bg('pos-ronda-malam', 'Pos Ronda Malam Hari', 'eksterior', 'pos_ronda', 'kayu', 'pelana', 2, 1, ['bangku', 'lampu', 'kentongan', 'pohon'], 'malam', 209),
  bg('perpustakaan-desa', 'Perpustakaan Desa', 'eksterior', 'perpustakaan', 'kantor', 'pelana', 4, 1, ['pohon', 'bangku', 'sepeda', 'pot_bunga'], 'siang', 210),
  bg('kantor-pos-kecil', 'Kantor Pos Kecil', 'eksterior', 'kantor', 'toko', 'pelana', 3, 1, ['kotak_pos', 'motor', 'bangku', 'pohon'], 'siang', 211),
  bg('bank-desa', 'Bank Desa', 'eksterior', 'kantor', 'modern', 'datar', 4, 1, ['lampu', 'bangku', 'motor', 'pohon'], 'siang', 212),

  // ---- Pasar, warung, toko, bengkel (23-34) ----
  bg('pasar-tradisional-pagi', 'Pasar Tradisional Pagi Hari', 'eksterior', 'pasar', 'pasar', 'melengkung', 4, 2, ['lapak', 'peti', 'gerobak', 'payung_pasar'], 'pagi', 301),
  bg('pasar-malam', 'Pasar Malam', 'eksterior', 'pasar', 'pasar', 'melengkung', 3, 2, ['lapak', 'lampu_gantung', 'gerobak', 'bangku'], 'malam', 302),
  bg('warung-kopi-pagi', 'Warung Kopi Pagi Hari', 'eksterior', 'warung', 'warung', 'miring', 3, 1, ['bangku', 'meja_luar', 'motor', 'pot_bunga'], 'pagi', 303),
  bg('warung-makan-siang', 'Warung Makan Siang Hari', 'eksterior', 'warung', 'warung', 'pelana', 3, 2, ['bangku', 'meja_luar', 'etalase_luar', 'sepeda'], 'siang', 304),
  bg('warung-sembako', 'Warung Sembako', 'eksterior', 'warung', 'warung', 'miring', 2, 1, ['peti', 'karung', 'bangku', 'motor'], 'siang', 305),
  bg('toko-kelontong', 'Toko Kelontong', 'eksterior', 'toko', 'toko', 'pelana', 3, 1, ['peti', 'sepeda', 'bangku', 'pot_bunga'], 'pagi', 306),
  bg('toko-pakaian', 'Toko Pakaian', 'eksterior', 'toko', 'toko', 'datar', 3, 1, ['manekin', 'bangku', 'lampu'], 'siang', 307),
  bg('toko-elektronik', 'Toko Elektronik', 'eksterior', 'toko', 'kota', 'datar', 3, 1, ['etalase_luar', 'motor', 'lampu'], 'senja', 308),
  bg('bengkel-motor', 'Bengkel Motor', 'eksterior', 'bengkel', 'bengkel', 'miring', 2, 1, ['motor', 'ban', 'drum', 'bangku'], 'siang', 309),
  bg('bengkel-mobil', 'Bengkel Mobil', 'eksterior', 'bengkel', 'bengkel', 'melengkung', 3, 1, ['mobil', 'ban', 'drum', 'peti'], 'siang', 310),
  bg('apotek-desa', 'Apotek Desa', 'eksterior', 'toko', 'medis', 'pelana', 3, 1, ['bangku', 'motor', 'pot_bunga', 'lampu'], 'senja', 311),
  bg('kios-bunga', 'Kios Bunga', 'eksterior', 'toko', 'pasar', 'miring', 2, 1, ['pot_bunga', 'ember_bunga', 'bangku', 'sepeda'], 'pagi', 312),

  // ---- Transportasi & kapal luar (35-45) ----
  bg('terminal-bus', 'Terminal Bus', 'eksterior', 'terminal', 'kota', 'melengkung', 6, 3, ['bus', 'bangku', 'lampu', 'peti'], 'siang', 401),
  bg('halte-bus-senja', 'Halte Bus Senja', 'eksterior', 'terminal', 'kota', 'datar', 3, 1, ['bangku', 'lampu', 'pohon'], 'senja', 402),
  bg('stasiun-kereta', 'Stasiun Kereta Api', 'eksterior', 'stasiun', 'kota', 'melengkung', 5, 2, ['kereta', 'bangku', 'lampu', 'peti'], 'pagi', 403),
  bg('stasiun-kecil-desa', 'Stasiun Kecil Desa', 'eksterior', 'stasiun', 'kayu', 'pelana', 3, 1, ['kereta', 'bangku', 'pohon', 'sepeda'], 'senja', 404),
  bg('pelabuhan-nelayan', 'Pelabuhan Nelayan', 'eksterior', 'pelabuhan', 'pantai', 'pelana', 3, 2, ['perahu', 'peti', 'jaring', 'dermaga'], 'pagi', 405),
  bg('pelabuhan-penyeberangan', 'Pelabuhan Penyeberangan', 'eksterior', 'pelabuhan', 'kapal', 'datar', 5, 2, ['kapal_feri', 'peti', 'derek', 'lampu'], 'siang', 406),
  bg('dermaga-kayu-senja', 'Dermaga Kayu Senja', 'eksterior', 'dermaga', 'pantai', 'pelana', 2, 1, ['perahu', 'peti', 'lampu', 'bangku'], 'senja', 407),
  bg('kapal-nelayan', 'Kapal Nelayan', 'eksterior', 'kapal', 'kapal', 'datar', 4, 1, ['jaring', 'peti', 'tiang_kapal', 'pelampung'], 'pagi', 408),
  bg('yacht-di-dermaga', 'Yacht di Dermaga', 'eksterior', 'yacht', 'yacht', 'datar', 4, 1, ['kursi_santai', 'pelampung', 'lampu'], 'siang', 409),
  bg('dek-kapal-pesiar', 'Dek Kapal Pesiar', 'eksterior', 'pesiar', 'kapal', 'datar', 6, 2, ['kolam', 'kursi_santai', 'payung_pantai', 'cerobong'], 'siang', 410),
  bg('kapal-feri', 'Kapal Feri', 'eksterior', 'kapal', 'kapal', 'datar', 5, 2, ['pelampung', 'peti', 'tiang_kapal', 'bangku'], 'senja', 411),

  // ---- Jalan & alam (46-65) ----
  bg('jalan-desa-pagi', 'Jalan Desa Pagi Hari', 'eksterior', 'jalan_desa', 'bata', 'pelana', 3, 1, ['pohon', 'pagar', 'tiang_listrik', 'sepeda'], 'pagi', 501),
  bg('jalan-desa-senja', 'Jalan Desa Senja', 'eksterior', 'jalan_desa', 'kayu', 'limasan', 3, 1, ['pohon', 'lampu', 'gerobak', 'pagar'], 'senja', 502),
  bg('jalan-kota-siang', 'Jalan Kota Siang Hari', 'eksterior', 'jalan_kota', 'kota', 'datar', 5, 2, ['mobil', 'lampu', 'pohon', 'halte'], 'siang', 503),
  bg('jalan-kota-malam', 'Jalan Kota Malam Hari', 'eksterior', 'jalan_kota', 'kotaMalam', 'datar', 5, 2, ['mobil', 'lampu', 'halte', 'motor'], 'malam', 504),
  bg('gang-kampung', 'Gang Kampung', 'eksterior', 'jalan_desa', 'warung', 'miring', 3, 2, ['jemuran', 'pot_bunga', 'sepeda', 'bangku'], 'siang', 505),
  bg('sawah-terasering', 'Sawah Terasering', 'eksterior', 'sawah', 'sawah', 'pelana', 2, 1, ['orang_orangan', 'pohon', 'gerobak'], 'pagi', 506),
  bg('sawah-musim-panen', 'Sawah Musim Panen', 'eksterior', 'sawah', 'sawah', 'pelana', 2, 1, ['orang_orangan', 'karung', 'gerobak', 'pohon'], 'senja', 507),
  bg('sungai-jembatan-kayu', 'Sungai dengan Jembatan Kayu', 'eksterior', 'sungai', 'hutan', 'pelana', 2, 1, ['jembatan', 'batu', 'pohon', 'perahu'], 'pagi', 508),
  bg('sungai-bebatuan', 'Sungai Bebatuan', 'eksterior', 'sungai', 'hutan', 'pelana', 2, 1, ['batu', 'pohon', 'semak'], 'siang', 509),
  bg('pantai-pasir-putih', 'Pantai Pasir Putih', 'eksterior', 'pantai', 'pantai', 'pelana', 3, 1, ['pohon_kelapa', 'payung_pantai', 'perahu', 'bangku'], 'siang', 510),
  bg('pantai-nelayan-senja', 'Pantai Nelayan Senja', 'eksterior', 'pantai', 'pantai', 'miring', 2, 1, ['perahu', 'jaring', 'peti', 'pohon_kelapa'], 'senja', 511),
  bg('kebun-sayur', 'Kebun Sayur', 'eksterior', 'kebun', 'sawah', 'pelana', 2, 1, ['pagar', 'ember', 'gerobak', 'pohon'], 'pagi', 512),
  bg('kebun-kopi', 'Kebun Kopi', 'eksterior', 'kebun', 'hutan', 'pelana', 2, 1, ['pohon', 'karung', 'bangku', 'semak'], 'siang', 513),
  bg('hutan-pinus', 'Hutan Pinus', 'eksterior', 'hutan', 'hutan', 'pelana', 2, 1, ['pinus', 'batu', 'bangku', 'api_unggun'], 'pagi', 514),
  bg('hutan-bambu', 'Hutan Bambu', 'eksterior', 'hutan', 'hutan', 'miring', 2, 1, ['bambu', 'batu', 'semak', 'bangku'], 'siang', 515),
  bg('gunung-pos-pendakian', 'Pos Pendakian Gunung', 'eksterior', 'gunung', 'gunung', 'pelana', 3, 1, ['pinus', 'papan_pengumuman', 'api_unggun', 'bangku'], 'pagi', 516),
  bg('danau-tepi-desa', 'Danau di Tepi Desa', 'eksterior', 'danau', 'hutan', 'pelana', 2, 1, ['perahu', 'dermaga', 'pohon', 'bangku'], 'senja', 517),
  bg('lapangan-desa', 'Lapangan Desa', 'eksterior', 'lapangan', 'sekolah', 'pelana', 2, 1, ['gawang', 'pohon', 'bangku', 'sepeda'], 'senja', 518),
  bg('taman-kota', 'Taman Kota', 'eksterior', 'taman', 'modern', 'kerucut', 3, 1, ['pohon', 'bangku', 'air_mancur', 'lampu', 'pot_bunga'], 'siang', 519),
  bg('bendungan-kecil', 'Bendungan Kecil', 'eksterior', 'sungai', 'gunung', 'datar', 3, 1, ['jembatan', 'batu', 'lampu', 'pohon'], 'siang', 520),

  // ---- Interior: kantor, rumah, sekolah, medis (66-82) ----
  bg('ruang-kantor-desa', 'Ruang Kantor Desa', 'interior', 'ruang_kantor', 'dalamHangat', 'tanpa', 3, 1, ['meja', 'kursi', 'lemari_arsip', 'papan_pengumuman'], 'siang', 601),
  bg('ruang-kepala-desa', 'Ruang Kepala Desa', 'interior', 'ruang_kantor', 'kayuDalam', 'tanpa', 2, 1, ['meja_besar', 'kursi', 'rak_buku', 'sofa'], 'pagi', 602),
  bg('aula-balai-desa', 'Aula Balai Desa', 'interior', 'aula', 'dalamHangat', 'tanpa', 4, 2, ['kursi_baris', 'panggung', 'meja', 'lampu'], 'siang', 603),
  bg('ruang-tamu-kampung', 'Ruang Tamu Kampung', 'interior', 'ruang_tamu', 'dalamHangat', 'tanpa', 3, 1, ['sofa', 'meja', 'lemari', 'pot_bunga'], 'pagi', 604),
  bg('ruang-tamu-modern', 'Ruang Tamu Modern', 'interior', 'ruang_tamu', 'dalamSejuk', 'tanpa', 3, 1, ['sofa', 'meja', 'rak_buku', 'lampu'], 'senja', 605),
  bg('dapur-kampung', 'Dapur Kampung', 'interior', 'dapur', 'kayuDalam', 'tanpa', 2, 1, ['kompor', 'meja', 'rak_piring', 'wastafel'], 'pagi', 606),
  bg('dapur-modern', 'Dapur Modern', 'interior', 'dapur', 'dalamSejuk', 'tanpa', 2, 1, ['kompor', 'kulkas', 'meja', 'wastafel'], 'siang', 607),
  bg('kamar-tidur-anak', 'Kamar Tidur Anak', 'interior', 'kamar', 'dalamSejuk', 'tanpa', 2, 1, ['ranjang', 'meja_belajar', 'lemari', 'mainan'], 'malam', 608),
  bg('kamar-tidur-utama', 'Kamar Tidur Utama', 'interior', 'kamar', 'dalamHangat', 'tanpa', 3, 1, ['ranjang_besar', 'lemari', 'meja_rias', 'lampu'], 'senja', 609),
  bg('kamar-kost', 'Kamar Kost', 'interior', 'kamar', 'dalamHangat', 'tanpa', 1, 1, ['ranjang', 'meja_belajar', 'lemari', 'kipas'], 'malam', 610),
  bg('ruang-keluarga', 'Ruang Keluarga', 'interior', 'ruang_tamu', 'dalamHangat', 'tanpa', 3, 1, ['sofa', 'meja', 'televisi', 'rak_buku'], 'malam', 611),
  bg('kelas-sekolah-dasar', 'Kelas Sekolah Dasar', 'interior', 'kelas', 'kelas', 'tanpa', 4, 1, ['papan_tulis', 'meja_kursi_siswa', 'meja_guru', 'rak_buku'], 'pagi', 612),
  bg('kelas-sekolah-menengah', 'Kelas Sekolah Menengah', 'interior', 'kelas', 'kelas', 'tanpa', 4, 1, ['papan_tulis', 'meja_kursi_siswa', 'meja_guru', 'lemari'], 'siang', 613),
  bg('perpustakaan-dalam', 'Ruang Perpustakaan', 'interior', 'perpustakaan', 'kayuDalam', 'tanpa', 3, 1, ['rak_buku', 'meja', 'kursi', 'lampu'], 'siang', 614),
  bg('ruang-dokter-puskesmas', 'Ruang Dokter Puskesmas', 'interior', 'ruang_dokter', 'dokter', 'tanpa', 2, 1, ['meja_dokter', 'ranjang_periksa', 'lemari_obat', 'kursi'], 'pagi', 615),
  bg('ruang-tunggu-puskesmas', 'Ruang Tunggu Puskesmas', 'interior', 'ruang_tunggu', 'dokter', 'tanpa', 3, 1, ['kursi_baris', 'meja', 'pot_bunga', 'papan_pengumuman'], 'siang', 616),
  bg('apotek-dalam', 'Dalam Apotek', 'interior', 'toko_dalam', 'dokter', 'tanpa', 2, 1, ['etalase', 'rak_obat', 'meja_kasir'], 'siang', 617),

  // ---- Interior: usaha, musholla, gudang, kapal (83-100) ----
  bg('warung-dalam', 'Dalam Warung Makan', 'interior', 'warung_dalam', 'dalamHangat', 'tanpa', 3, 1, ['etalase', 'meja', 'bangku', 'meja_kasir'], 'siang', 701),
  bg('dapur-warung', 'Dapur Warung', 'interior', 'dapur_warung', 'kayuDalam', 'tanpa', 2, 1, ['kompor_besar', 'meja', 'rak_piring', 'panci'], 'pagi', 702),
  bg('toko-kelontong-dalam', 'Dalam Toko Kelontong', 'interior', 'toko_dalam', 'dalamHangat', 'tanpa', 2, 1, ['rak_barang', 'etalase', 'meja_kasir', 'peti'], 'siang', 703),
  bg('toko-pakaian-dalam', 'Dalam Toko Pakaian', 'interior', 'toko_dalam', 'dalamSejuk', 'tanpa', 3, 1, ['rak_pakaian', 'manekin', 'meja_kasir', 'cermin'], 'siang', 704),
  bg('bengkel-dalam', 'Dalam Bengkel', 'interior', 'bengkel_dalam', 'bengkel', 'tanpa', 2, 1, ['motor', 'meja_kerja', 'ban', 'rak_alat'], 'siang', 705),
  bg('ruang-musholla', 'Ruang Musholla', 'interior', 'ruang_musholla', 'musholla', 'tanpa', 4, 1, ['sajadah', 'rak_kitab', 'mimbar', 'lampu'], 'senja', 706),
  bg('ruang-kapal-nelayan', 'Ruang Kapal Nelayan', 'interior', 'ruang_kapal', 'kapalDalam', 'tanpa', 2, 1, ['ranjang_susun', 'meja', 'peti', 'pelampung'], 'malam', 707),
  bg('kabin-yacht', 'Kabin Yacht', 'interior', 'kabin_yacht', 'kapalDalam', 'tanpa', 3, 1, ['ranjang_besar', 'sofa', 'meja', 'lampu'], 'siang', 708),
  bg('kabin-kapal-pesiar', 'Kabin Kapal Pesiar', 'interior', 'kabin_pesiar', 'dalamSejuk', 'tanpa', 3, 1, ['ranjang_besar', 'sofa', 'meja_rias', 'televisi'], 'senja', 709),
  bg('restoran-kapal-pesiar', 'Restoran Kapal Pesiar', 'interior', 'restoran_kapal', 'kapalDalam', 'tanpa', 4, 2, ['meja', 'kursi', 'etalase', 'lampu'], 'malam', 710),
  bg('ruang-rapat-kantor', 'Ruang Rapat Kantor', 'interior', 'ruang_kantor', 'dalamSejuk', 'tanpa', 3, 1, ['meja_panjang', 'kursi', 'papan_tulis', 'lemari_arsip'], 'siang', 711),
  bg('gudang-pasar', 'Gudang Pasar', 'interior', 'gudang', 'kayuDalam', 'tanpa', 1, 1, ['peti', 'karung', 'rak_barang', 'gerobak'], 'pagi', 712),
  bg('gudang-pelabuhan', 'Gudang Pelabuhan', 'interior', 'gudang', 'bengkel', 'tanpa', 2, 2, ['peti', 'drum', 'rak_barang', 'gerobak'], 'siang', 713),
  bg('ruang-guru', 'Ruang Guru', 'interior', 'ruang_guru', 'kelas', 'tanpa', 3, 1, ['meja', 'kursi', 'lemari_arsip', 'rak_buku'], 'siang', 714),
  bg('laboratorium-sekolah', 'Laboratorium Sekolah', 'interior', 'laboratorium', 'dalamSejuk', 'tanpa', 3, 1, ['meja_lab', 'kursi', 'lemari', 'papan_tulis'], 'siang', 715),
  bg('studio-musik-kecil', 'Studio Musik Kecil', 'interior', 'studio', 'dalamHangat', 'tanpa', 2, 1, ['gitar', 'meja', 'sofa', 'lampu'], 'malam', 716),
  bg('kamar-mandi', 'Kamar Mandi', 'interior', 'kamar_mandi', 'dalamSejuk', 'tanpa', 1, 1, ['bak_mandi', 'wastafel', 'cermin', 'ember'], 'pagi', 717),
  bg('dapur-kapal', 'Dapur Kapal', 'interior', 'dapur_kapal', 'kapalDalam', 'tanpa', 2, 1, ['kompor', 'meja', 'rak_piring', 'peti'], 'senja', 718),
];

export function getBackgroundById(id: string): BackgroundEntry {
  const found = BACKGROUND_CATALOG.find((e) => e.id === id);
  if (!found) throw new Error(`Latar tidak ada di katalog: ${id}`);
  return found;
}

export function listBackgroundsByCategory(category: BackgroundCategory): BackgroundEntry[] {
  return BACKGROUND_CATALOG.filter((e) => e.category === category);
}

export function listBackgroundsByKind(kind: BackgroundKind): BackgroundEntry[] {
  return BACKGROUND_CATALOG.filter((e) => e.kind === kind);
}
