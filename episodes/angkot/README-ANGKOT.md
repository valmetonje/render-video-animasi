# Sopir Angkot Antar Anak Sekolah — 65 detik

720x1280, 30 fps, 1.950 frame, 13 adegan x 5 detik, gaya pesawat 3D.
Aktor BARU: sopir angkot perempuan (rompi toska, syal oranye, topi
kuning) + 4 anak sekolah berseragam merah-putih bertas. Angkot lucu
kuning `makeAngkot` (vehicles.ts) tulisan "ANGKOT SEKOLAH", interior:
jok sopir/penumpang, dashboard, setir, pedal, kaca depan transparan,
pintu geser sisi kamera. Watermark DUNIA BLOXE tengah, caption
kata-per-kata 2 kata dari `lines.json` (11 baris persis, start
0,5/6/11/16/21/27/33/39/45/51/57 dtk, durasi asumsi 4,2 dtk/baris
bila WordBoundary `suara/words-line*.json` belum ada), mulut speaker
(cewek=sopir, cowok=anak), musik nol (audio tugas lain).

Adegan: 1 hook bel sekolah hampir telat (menara bel+jam, angkot BERHENTI,
pintu dibuka, anak naik duduk, pintu ditutup, baru jalan); 2 interior anak duduk rapi pegangan; 3 DALAM angkot kaca depan
sawah hijau bergerak; 4 kaca depan jembatan sungai jernih + gerbang
lengkung melewati; 5 close-up sopir tangan setir lalu potong kaki di
pedal rem; 6 sapi lengkap melambai pinggir jalan; 7 kaca depan masuk
kampung; 8 berhenti pintu geser dibuka anak naik duduk; 9 orbit 360
atas-bawah angkot berjalan; 10 kaca depan gerbang sekolah membuka;
11 sampai tepat waktu anak turun memutari depan angkot ke gerbang;
12 lambang LIKE besar; 13 SUBSCRIBE + confetti, sapi ikut melambai.
Pemandangan kaca depan berurutan sawah -> jembatan -> kampung ->
sekolah, semua bergerak (scenery wrap deterministik).

Render GitHub Actions 5 komputer paralel (5 shard x 390 frame) oleh
kepala tim; paket ini TIDAK dispatch. Lokal: `npm install &&
npm run build`, `node render-range.mjs --probe`,
`node render-range.mjs --stills`, `node render-range.mjs --range=0,390`.

Aturan pintu (koreksi user 2026-12-29): kendaraan ada penumpang mau
naik/turun dilarang jalan; berhenti dulu, pintu dibuka, penumpang
naik duduk, pintu ditutup, baru jalan. Audit `__doorSafetySweep`
1.950 frame: 0 frame pintu terbuka sambil jalan, 0 frame penumpang
belum duduk sambil jalan. Adegan 8 (naik di kampung) dan 11 (turun
di sekolah) sudah berhenti (speed 0) sejak versi pertama.
