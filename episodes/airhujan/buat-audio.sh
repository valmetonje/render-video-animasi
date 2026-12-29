#!/usr/bin/env bash
# Gabung suara dialog line1-6 pada timing lines.json + SFX
# (hujan deras awal, tetes air, air mengalir jernih, sapi melenguh pelan) jadi
# out/audio-final.wav + out/audio-final.mp3 tepat 65,000 detik.
# Suara Indonesia id-ID asli gaya YouTuber Indonesia natural, beda orang jelas:
# cowok id-ID-ArdiNeural (-3Hz), cewek id-ID-GadisNeural (+2Hz),
# pitch/rate hanya halus, TANPA echo/reverb/artefak, MUSIK NOL.
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p out
S=episodes/airhujan/suara
# adelay ms sesuai start lines.json: 2.0, 12.0, 22.0, 32.0, 42.0, 54.0
ffmpeg -y -v error \
  -i "$S/line1.mp3" -i "$S/line2.mp3" -i "$S/line3.mp3" \
  -i "$S/line4.mp3" -i "$S/line5.mp3" -i "$S/line6.mp3" \
  -f lavfi -i "anoisesrc=color=white:duration=14:amplitude=0.06:seed=31" \
  -f lavfi -i "anoisesrc=color=white:duration=12:amplitude=0.05:seed=41" \
  -f lavfi -i "anoisesrc=color=pink:duration=16:amplitude=0.06:seed=53" \
  -f lavfi -i "sine=frequency=105:duration=2.2" \
  -f lavfi -i "sine=frequency=158:duration=2.2" \
  -filter_complex "\
[0]adelay=2000|2000,volume=1.0[a0];\
[1]adelay=12000|12000,volume=1.0[a1];\
[2]adelay=22000|22000,volume=1.0[a2];\
[3]adelay=32000|32000,volume=1.0[a3];\
[4]adelay=42000|42000,volume=1.0[a4];\
[5]adelay=54000|54000,volume=1.0[a5];\
[6]highpass=f=500,lowpass=f=6500,volume=0.55,afade=t=in:st=0:d=0.4,afade=t=out:st=10.5:d=3.5[a6];\
[7]bandpass=f=2600:width_type=h:width=900,tremolo=f=2.6:d=0.92,volume=0.50,afade=t=in:st=0:d=0.8,afade=t=out:st=10.5:d=1.5,adelay=20000|20000[a7];\
[8]highpass=f=350,lowpass=f=2200,tremolo=f=0.7:d=0.45,volume=0.50,afade=t=in:st=0:d=1.2,afade=t=out:st=14:d=2,adelay=31000|31000[a8];\
[9]tremolo=f=4.5:d=0.35,volume=0.16,afade=t=in:st=0:d=0.35,afade=t=out:st=1.6:d=0.6,adelay=51500|51500[a9];\
[10]tremolo=f=4.5:d=0.35,volume=0.07,afade=t=in:st=0:d=0.35,afade=t=out:st=1.6:d=0.6,adelay=51500|51500[a10];\
[a0][a1][a2][a3][a4][a5][a6][a7][a8][a9][a10]amix=inputs=11:duration=longest:normalize=0,\
loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,asetpts=N/SR/TB,apad=whole_dur=66,atrim=0:65,asetpts=N/SR/TB[out]" \
  -map "[out]" -ar 48000 -ac 2 out/audio-final.wav
ffmpeg -y -v error -i out/audio-final.wav -t 65 -codec:a libmp3lame -b:a 192k out/audio-final.mp3
echo -n "audio-final.wav detik: "
ffprobe -v error -show_entries format=duration -of csv=p=0 out/audio-final.wav
echo -n "audio-final.mp3 detik: "
ffprobe -v error -show_entries format=duration -of csv=p=0 out/audio-final.mp3
echo "audio: out/audio-final.wav + out/audio-final.mp3"
