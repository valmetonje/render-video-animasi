#!/usr/bin/env bash
# Gabung suara dialog line1-6 pada timing lines.json + SFX peluit/sorak
# jadi out/audio.wav 70 detik. Suara beda orang, tanpa echo/artefak.
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p out
S=episodes/lomba/suara
# adelay ms sesuai start lines.json: 3.2, 23.0, 33.0, 47.5, 55.5, 63.0
ffmpeg -y -v error \
  -i "$S/line1.mp3" -i "$S/line2.mp3" -i "$S/line3.mp3" \
  -i "$S/line4.mp3" -i "$S/line5.mp3" -i "$S/line6.mp3" \
  -f lavfi -i "sine=frequency=2200:duration=0.7" \
  -f lavfi -i "anoisesrc=color=pink:duration=70:amplitude=0.05" \
  -filter_complex "\
[0]adelay=3200|3200,volume=1.0[a0];\
[1]adelay=23000|23000,volume=1.0[a1];\
[2]adelay=33000|33000,volume=1.0[a2];\
[3]adelay=47500|47500,volume=1.0[a3];\
[4]adelay=55500|55500,volume=1.0[a4];\
[5]adelay=63000|63000,volume=1.0[a5];\
[6]adelay=300|300,volume=0.35,tremolo=f=28:d=0.7[a6];\
[7]lowpass=f=900,volume=0.5[a7];\
[a0][a1][a2][a3][a4][a5][a6][a7]amix=inputs=8:duration=longest:normalize=0,\
loudnorm=I=-16:TP=-1.5,atrim=0:70,asetpts=N/SR/TB[out]" \
  -map "[out]" -ar 48000 -ac 2 out/audio.wav
ffprobe -v error -show_entries format=duration -of csv=p=0 out/audio.wav
echo "audio: out/audio.wav"
