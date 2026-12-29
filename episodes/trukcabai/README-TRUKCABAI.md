# Truk Cabai Ngebut ke Pasar — 65 detik

720x1280, 30 fps, 1.950 frame, 13 adegan x 5 detik, gaya pesawat 3D
(truk lucu livery cabai `makeTrukLucu`), watermark DUNIA BLOXE tengah,
caption kata-per-kata dari `lines.json` (11 baris dialog tetap, durasi
asumsi 4,2 dtk/baris; timing kata interpolasi merata dalam durasi baris
bila `suara/words-line*.json` WordBoundary tidak ada), mulut bicara
sesuai speaker, musik nol (audio dibuat tim lain).

Adegan: hook oleng tikungan cabai hampir tumpah tali kendor sapi kaget;
berhenti menepi; pintu dibuka naik duduk tangan setir kaki pedal; ikat
tali silang; jalan lagi; sapi melambai pinggir jalan; kamera orbit 360
mengelilingi truk berjalan; kamera atas ke bawah shot turun ke bak
cabai; masuk pasar lapak; bongkar cabai harga naik papan/timbangan;
pembeli senang; ending lapangan lambang LIKE besar + SUBSCRIBE, sapi
melambai.

Render GitHub Actions 5 komputer paralel (5 shard x 390 frame):
`.github/workflows/render-trukcabai-5-komputer.yml` (workflow_dispatch).
Lokal: `npm install && npm run build`, `node render-range.mjs --probe`,
`node render-range.mjs --stills`, `node render-range.mjs --range=0,390`.
