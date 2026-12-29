# Episode "Air Hujan di Genteng Jadi Air Bersih" — DUNIA BLOXE

Film 65 detik, 30 fps, 1.950 frame, 720×1280 (ss=1,25), gaya patokan
pesawat 3D: karakter bulat halus mata besar (`app/src/three/character.ts`),
latar desa Indonesia 3D + sapi lengkap (`desaSets.ts` `makeCow`), caption
kata-per-kata + watermark "DUNIA BLOXE" transparan tengah (`overlay.ts`).
Terang tidak silau (ACES 0,92), shot dekat, anti-tembus, musik nol.

## 12 adegan (berganti tiap ~5,5 detik)
1. 0–5,5 hujan deras hook genteng · 2. 5,5–11 ember air keruh ·
3. 11–16,5 tetangga tertawa tidak percaya · 4. 16,5–22 pasang talang ·
5. 22–27,5 susun saringan drum (kerikil, arang, pasir) ·
6. 27,5–33 air pertama keruh · 7. 33–38,5 air jernih keluar ·
8. 38,5–44 warga kaget · 9. 44–49,5 cuci piring ·
10. 49,5–55 siram tanaman · 11. 55–60,5 sapi minum ember jernih ·
12. 60,5–65 ending hemat air matahari + pelangi.

## Dialog 6 baris (suara/line1-6.mp3 + words-line*.json)
L1 cowok 2,0 · L2 cewek 12,0 · L3 cowok 22,0 · L4 cewek 32,0 ·
L5 cowok 42,0 · L6 cewek 54,0 (detail teks/end terukur di `lines.json`).
Caption sinkron timing kata asli dari words json; fallback timing baris
merata per kata bila words tidak ada. Mulut mengikuti envelope kata.

## Render GitHub Actions (5 komputer)
Workflow `.github/workflows/render-airhujan-5-komputer.yml`:
matrix shard 0–4 × 390 frame, encode segmen crf 15, job gabung concat +
`buat-audio.sh` (dialog+SFX hujan/air, musik nol) → `airhujan-final.mp4`
65,000 detik, artifact `airhujan-mp4` (+ caption-upload.txt).
Dispatch/push dilakukan koordinator, bukan dari paket ini.

## Uji lokal ringan
```bash
npm install --no-audit --no-fund
npm run build            # vite singlefile -> app/dist/airhujan.html
npm run probe            # collision sweep 1.950 frame + oklusi + pantulan
STILL_TIMES=2.8,24.8,57.8 npm run stills
bash buat-audio.sh       # dari root repo: out/audio-final.wav/mp3 65,000 dtk
```
