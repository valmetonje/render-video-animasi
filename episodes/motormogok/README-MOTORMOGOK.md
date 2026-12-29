# Episode "Motor Mogok di Tanjakan" — DUNIA BLOXE

Film 65 detik, 30 fps, 1.950 frame, 720x1280 (ss=1,25), gaya patokan
pesawat 3D: karakter bulat halus mata besar (`app/src/three/character.ts`),
sapi 3D lengkap (`desaSets.ts` `makeCow`), caption kata-per-kata +
watermark "DUNIA BLOXE" transparan tengah (`overlay.ts`).
Terang tidak silau (ACES 0,95), shot dekat, anti-tembus, musik nol.
Tanjakan curam 15 derajat, motor 3D detail (stang/jok/tangki/pijakan),
tangan selalu pegang stang saat dorong/naik, duduk pas di jok.

## 13 adegan x 5 detik
1. 0-5 HOOK motor meluncur mundur, pengendara panik pegang stang +
   kaki menahan, sapi kaget minggir, kamera berputar atas ke bawah ·
2. 5-10 berhenti mogok, turun cek · 3. 10-15 starter gagal ditendang ·
4. 15-20 dorong pegang stang kaki melangkah ·
5. 20-25 kamera orbit 360 saat dorong ·
6. 25-30 cewek bantu dorong rak belakang ·
7. 30-35 cek tangki, kamera turun shot ke tangki ·
8. 35-40 bensin habis, bocor kecil menetes ·
9. 40-45 tambal sabun berbusa · 10. 45-50 isi bensin botol + corong ·
11. 50-55 starter hidup, lampu menyala ·
12. 55-60 naik motor jalan, kamera orbit 360 ·
13. 60-65 ending sapi mengintip lucu.

## Dialog 6 baris (suara/line1-6.mp3 + words-line*.json)
L1 cowok 2,0 · L2 cewek 12,0 · L3 cowok 22,0 · L4 cewek 32,0 ·
L5 cowok 42,0 · L6 cewek 54,0 (teks/end terukur di `lines.json`).
Caption sinkron timing kata asli dari words json (chunk 3 kata);
fallback timing baris merata bila words belum cocok teks lines.json.
Mulut mengikuti envelope kata.

## Render GitHub Actions (5 komputer)
Pecah rentang frame 0-1950 ke 5 shard x 390 frame:
`node render-range.mjs --range=0,390` dst (END eksklusif), gabung frame
+ `buat-audio.sh` (dialog + SFX motor/sapi, musik nol) jadi MP4 final
65,000 detik 720x1280 30fps. Push/dispatch dilakukan koordinator.

## Uji lokal ringan
```bash
npm install --no-audit --no-fund
npm run build            # vite singlefile -> app/dist/motormogok.html
npm run probe            # collision sweep 1.950 frame + oklusi + pantulan
npm run stills           # still audit hook + 13 adegan + sheet
bash buat-audio.sh       # dari root repo: out/audio-final.wav/mp3 65,000 dtk
```
