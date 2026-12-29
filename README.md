# Lomba Paling Heboh — Build GitHub Actions 5 Komputer

Film 70 detik, 30 fps, 2.100 frame, 1080x1920, gaya 2D Kartun
(skill 2d_super_animation): Dokter puskesmas + Bu Wati lomba jalan
cepat di bengkel, jalan pintas ternyata buntu, juara justru peserta
paling santai. Di-build di 5 komputer GitHub paralel, bukan di satu
komputer. Muse kepala tim: membagi frame, memeriksa hasil, mengambil
MP4 final, mengirim ke user dan Space Ide Cerita (Video Selesai).

## Cara kerja
1. Push repo ini ke GitHub user.
2. Tab Actions → "Render Lomba Paling Heboh — 5 Komputer Paralel"
   → Run workflow (episode `lomba`, total frame `2100`).
3. 5 job render berjalan bersamaan, masing-masing 420 frame.
4. Job gabung membuat audio dialog (timing lines.json) lalu encode
   MP4 final 70 detik 30 fps crf 15.
5. MP4 final diunduh dari artifact `lomba-paling-heboh-mp4`.

## Isi paket
- `.github/workflows/render-lomba-5-komputer.yml` — workflow 5 komputer + gabung
- `render-shard.mjs` — membagi rentang frame per komputer
- `gabung-mp4.sh` — encode MP4 final
- `package.json` — dependensi renderer Canvas2D (tanpa browser/GPU)
- `episodes/lomba/app/src/engine/` — engine 2d_super_animation + episode
  (script.ts dialog/timing kata, scenes.ts bengkel/lomba/gang buntu)
- `episodes/lomba/render-range.mjs` — render rentang frame 1080x1920
- `episodes/lomba/buat-audio.sh` — gabung suara dialog + SFX
- `episodes/lomba/suara/` — line1-6.mp3 + words-line*.json (sinkron mulut/caption)
- `episodes/lomba/lines.json`, `caption-upload.txt`, naskah

## Aturan kualitas (tidak diturunkan demi cepat)
30 fps, 1080x1920 jernih tajam, terang tidak silau, pixel tanah stabil,
kepala besar manis, dilarang tembus benda, dialog beda orang tanpa echo,
mulut/caption sinkron timing kata asli, audit sebelum final.
