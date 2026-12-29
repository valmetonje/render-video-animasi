#!/usr/bin/env bash
# Gabung suara dialog line1-12 pada timing lines.json + SFX ringan
# (api/desir sekam, langkah gerobak, sapi pelan, burung desa) jadi
# out/audio.wav + out/audio.mp3 tepat 50,000 detik di root repo.
# Suara Indonesia id-ID: cowok ArdiNeural, cewek GadisNeural,
# tetangga GadisNeural pitch lebih rendah; TANPA echo/reverb, MUSIK NOL.
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p out
S=episodes/sekam3d/suara
# adelay ms sesuai start lines.json
ffmpeg -y -v error \
  -i "$S/line1.mp3" -i "$S/line2.mp3" -i "$S/line3.mp3" -i "$S/line4.mp3" \
  -i "$S/line5.mp3" -i "$S/line6.mp3" -i "$S/line7.mp3" -i "$S/line8.mp3" \
  -i "$S/line9.mp3" -i "$S/line10.mp3" -i "$S/line11.mp3" -i "$S/line12.mp3" \
  -f lavfi -i "anoisesrc=color=pink:duration=50:amplitude=0.02:seed=7" \
  -f lavfi -i "anoisesrc=color=brown:duration=4.5:amplitude=0.22:seed=5" \
  -f lavfi -i "anoisesrc=color=pink:duration=9:amplitude=0.06:seed=11" \
  -filter_complex "\
[0]adelay=500|500,volume=1.0[a0];\
[1]adelay=4400|4400,volume=1.0[a1];\
[2]adelay=8800|8800,volume=1.0[a2];\
[3]adelay=13300|13300,volume=1.0[a3];\
[4]adelay=17300|17300,volume=1.0[a4];\
[5]adelay=21300|21300,volume=1.0[a5];\
[6]adelay=26300|26300,volume=1.0[a6];\
[7]adelay=30400|30400,volume=1.0[a7];\
[8]adelay=35300|35300,volume=1.0[a8];\
[9]adelay=39300|39300,volume=1.0[a9];\
[10]adelay=43000|43000,volume=1.0[a10];\
[11]adelay=46200|46200,volume=1.0[a11];\
[12]highpass=f=2800,lowpass=f=8000,tremolo=f=0.4:d=0.6,volume=0.26,afade=t=in:st=0:d=2,afade=t=out:st=47:d=3[a12];\
[13]lowpass=f=300,tremolo=f=2.4:d=0.9,volume=0.5,afade=t=in:st=0:d=0.3,afade=t=out:st=3.9:d=0.6,adelay=8500|8500[a13];\
[14]bandpass=f=900:width_type=o:w=1.2,tremolo=f=9:d=0.7,volume=0.35,afade=t=in:st=0:d=0.8,afade=t=out:st=7.8:d=1.2,adelay=20500|20500[a14];\
[a0][a1][a2][a3][a4][a5][a6][a7][a8][a9][a10][a11][a12][a13][a14]amix=inputs=15:duration=longest:normalize=0,\
loudnorm=I=-16:TP=-1.5:LRA=11,atrim=0:50,apad=whole_dur=50,atrim=0:50,asetpts=N/SR/TB[out]" \
  -map "[out]" -ar 48000 -ac 2 out/audio.wav
ffmpeg -y -v error -i out/audio.wav -t 50 -codec:a libmp3lame -b:a 192k out/audio.mp3
echo -n "audio.wav detik: "
ffprobe -v error -show_entries format=duration -of csv=p=0 out/audio.wav
echo "audio: out/audio.wav + out/audio.mp3"
