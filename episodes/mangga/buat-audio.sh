#!/usr/bin/env bash
# Gabung suara dialog line1-6 pada timing lines.json + SFX ringan
# (kerumunan murmur pelan, klik HP, daun kebun, langkah) jadi
# out/audio.wav + out/audio.mp3 tepat 65,000 detik.
# Suara Indonesia id-ID asli gaya YouTuber Indonesia natural, beda orang jelas:
# guru cewek id-ID-GadisNeural (+2Hz), perangkat cowok id-ID-ArdiNeural (-3Hz),
# pitch/rate hanya halus, TANPA voice Malaysia/multilingual, TANPA echo/reverb/artefak, MUSIK NOL.
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p out
S=episodes/mangga/suara
# adelay ms sesuai start lines.json: 1.0, 7.5, 24.0, 36.0, 50.0, 57.0
ffmpeg -y -v error \
  -i "$S/line1.mp3" -i "$S/line2.mp3" -i "$S/line3.mp3" \
  -i "$S/line4.mp3" -i "$S/line5.mp3" -i "$S/line6.mp3" \
  -f lavfi -i "anoisesrc=color=pink:duration=12:amplitude=0.05:seed=11" \
  -f lavfi -i "anoisesrc=color=pink:duration=8:amplitude=0.05:seed=23" \
  -f lavfi -i "sine=frequency=2000:duration=0.08" \
  -f lavfi -i "anoisesrc=color=pink:duration=65:amplitude=0.02:seed=7" \
  -f lavfi -i "anoisesrc=color=brown:duration=3.2:amplitude=0.25:seed=5" \
  -f lavfi -i "anoisesrc=color=brown:duration=3.2:amplitude=0.25:seed=9" \
  -filter_complex "\
[0]adelay=1000|1000,volume=1.0[a0];\
[1]adelay=7500|7500,volume=1.0[a1];\
[2]adelay=24000|24000,volume=1.0[a2];\
[3]adelay=36000|36000,volume=1.0[a3];\
[4]adelay=50000|50000,volume=1.0[a4];\
[5]adelay=57000|57000,volume=1.0[a5];\
[6]lowpass=f=650,tremolo=f=6:d=0.55,volume=0.38,afade=t=in:st=0:d=1.2,afade=t=out:st=10.5:d=1.5,adelay=4500|4500[a6];\
[7]lowpass=f=650,tremolo=f=5:d=0.55,volume=0.38,afade=t=in:st=0:d=0.8,afade=t=out:st=6.5:d=1.5,adelay=41500|41500[a7];\
[8]volume=0.22,afade=t=out:st=0.03:d=0.05,adelay=34500|34500[a8];\
[9]highpass=f=2800,lowpass=f=8000,tremolo=f=0.4:d=0.6,volume=0.30,afade=t=in:st=0:d=2,afade=t=out:st=62:d=3[a9];\
[10]lowpass=f=260,tremolo=f=2.2:d=0.92,volume=0.55,afade=t=in:st=0:d=0.3,afade=t=out:st=2.7:d=0.5,adelay=18000|18000[a10];\
[11]lowpass=f=260,tremolo=f=2.2:d=0.92,volume=0.55,afade=t=in:st=0:d=0.3,afade=t=out:st=2.7:d=0.5,adelay=44500|44500[a11];\
[a0][a1][a2][a3][a4][a5][a6][a7][a8][a9][a10][a11]amix=inputs=12:duration=longest:normalize=0,\
loudnorm=I=-16:TP=-1.5:LRA=11,atrim=0:65,apad=whole_dur=65,atrim=0:65,asetpts=N/SR/TB[out]" \
  -map "[out]" -ar 48000 -ac 2 out/audio.wav
ffmpeg -y -v error -i out/audio.wav -t 65 -codec:a libmp3lame -b:a 192k out/audio.mp3
echo -n "audio.wav detik: "
ffprobe -v error -show_entries format=duration -of csv=p=0 out/audio.wav
echo -n "audio.mp3 detik: "
ffprobe -v error -show_entries format=duration -of csv=p=0 out/audio.mp3
echo "audio: out/audio.wav + out/audio.mp3"
