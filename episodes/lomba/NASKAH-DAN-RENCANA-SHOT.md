# Lomba Paling Heboh — persiapan produksi (ide Space id 9)

Status: PERSIAPAN RINGAN SELESAI, BELUM RENDER. Render frame menunggu "Atap Baru Bocor Saat Hujan" selesai (CPU penuh).
Format: 2D Kartun (skill 2d_super_animation), 70 detik, 30 fps, vertikal 9:16, target 1080x1920 (gambar 2x desain 540x960), crf 15, render paralel segmen.
Tokoh: Dokter puskesmas (cewek dewasa, tenang) + Bu Wati (cewek dewasa, hangat) + peserta santai (juara) + penonton bengkel.
Latar: interior `bengkel` (papan perkakas, meja kerja, ban tumpuk, motor, pintu gulung) + halaman depan bengkel untuk lintasan lomba. Kepala besar manis, kedip/gerak hidup, pop caption per kata, dilarang tembus benda (collision footprint ban/meja/motor), terang tidak silau, pixel tanah stabil.

## Naskah + timing 70 detik (dialog persis brief Space)
| Waktu | Adegan | Dialog |
|---|---|---|
| 0-3 | HOOK: peluit berbunyi, Dokter + Bu Wati melompat bersamaan di garis start depan bengkel, penonton bersorak | (peluit + sorak) |
| 3-8 | Close-up Dokter menunjuk piala di meja bengkel, percaya diri | Dokter (3,2): "Tahun ini saya yang juara. Lihat saja!" |
| 8-14 | Start lomba jalan cepat keliling bengkel: Dokter strategi aneh (langkah lebar + ayun lengan), Bu Wati melirik gang samping | (SFX langkah, sorak) |
| 14-22 | Peserta santai berjalan pelan menyapa penonton, melambai; Dokter + Bu Wati ngebut melewatinya | (sapaan penonton) |
| 22-28 | Bu Wati menyelinap ke gang samping bengkel, berbisik ke kamera | Bu Wati (23,0): "Jalan pintas ini rahasia saya. Jangan bilang-bilang!" |
| 28-38 | Gang ternyata buntu (tumpukan ban), Bu Wati putar balik; Dokter tertawa menunjuk | Dokter (33,0): "Hei, itu bukan jalan pintas, itu jalan buntu!" |
| 38-46 | Keduanya lomba lagi sengit, saling salip, hampir tabrakan lalu memantul (tidak tembus), penonton heboh | (SFX langkah cepat, sorak) |
| 46-53 | TWIST: peserta santai sudah di garis akhir menerima piala; Bu Wati melongo | Bu Wati (47,5): "Lho, yang santai itu kok sudah di garis akhir?" |
| 53-60 | Dokter + Bu Wati tiba ngos-ngosan, Dokter menepuk bahu Bu Wati | Dokter (55,5): "Pelan tapi pasti. Kita kalah sama yang santai." |
| 60-70 | ENDING: piala diserahkan sambil tertawa, foto bersama juara santai di depan bengkel, umbul-umbul | Bu Wati (63,0): "Tahun depan saya ikut jalan santai saja." |

## Suara (beda orang, tanpa echo/artefak, pitch halus saja)
- Dokter puskesmas: `id-ID-GadisNeural`, rate -4% (baris 3: +4%), pitch -2Hz — cewek dewasa tenang.
- Bu Wati: `ms-MY-YasminNeural`, rate +2% (baris 6: -2%), pitch +3Hz — cewek dewasa hangat, orang berbeda dari Dokter.
- File: `suara/line1.mp3` .. `line6.mp3` + `suara/words-lineN.json` (WordBoundary asli untuk mulut/caption sinkron terukur; kalibrasi onset waveform saat mix, target mulut 0-33ms, caption 0ms seperti bukti skill).
- SFX: peluit start, sorak penonton, langkah tepat kontak kaki, bunyi ban gang buntu, tepuk tangan ending. Musik synth lembut ducking di bawah dialog (gaya 2D, bukan DUNIA BLOXE).

## Rencana shot (cinema.ts)
1. 0-3 wide bengkel + push-in cepat ke garis start (hook).
2. 3-8 close-up Dokter + piala, over-shoulder Bu Wati.
3. 8-22 tracking menyamping mengikuti lomba, parallax bengkel/umbul-umbul, foreground pagar blur ringan.
4. 22-38 medium gang samping, kamera statis Bu Wati masuk-keluar gang buntu (komedi timing), close-up reaksi Dokter.
5. 38-46 tracking cepat saling salip, handheld halus.
6. 46-53 close-up Bu Wati melongo, rack ke peserta santai + piala di garis akhir.
7. 53-70 medium dua tokoh ngos-ngosan, lalu wide foto bersama, fade out hangat.

## Langkah render berikutnya (begitu Atap selesai)
1. Salin app skill ke folder proyek episode (jangan edit app bawaan), edit script.ts (SCENES/LINES/CAST: dokter, buwati, juara, penonton) + scenes bengkel.
2. Contact sheet dulu, cek visual nyambung dialog, wajah tidak terhalang, tidak tembus ban/meja/motor.
3. Render paralel segmen 1080x1920 30fps, mux suara line1-6 di start timing tabel + SFX, ukur sinkron (laporan ms) + collision 0.
4. ffprobe verifikasi 70,000 dtk, sampul 1080x1920, upload link https plain, lampirkan ke Space Video Selesai (lampirkanvideoselesai), kirim video+link+caption ke chat.
