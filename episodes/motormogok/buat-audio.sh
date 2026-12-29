#!/usr/bin/env bash
# Gabung suara dialog line1-6 pada timing lines.json + SFX
# (motor mogok/mundur tanjakan awal, tetes bensin bocor, bensin botolan dituang,
#  starter crank, mesin hidup lagi lalu pergi, sapi melenguh pelan) jadi
# out/audio-final.wav + out/audio-final.mp3 tepat 65,000 detik.
# Suara Indonesia id-ID asli gaya YouTuber Indonesia natural, beda orang jelas:
# cowok id-ID-ArdiNeural (-3Hz), cewek id-ID-GadisNeural (+2Hz),
# pitch/rate hanya halus, TANPA echo/reverb/artefak, MUSIK NOL.
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p out
S=episodes/motormogok/suara
# adelay ms sesuai start lines.json: 2.0, 12.0, 22.0, 32.0, 42.0, 54.0
ffmpeg -y -v error \
  -i "$S/line1.mp3" -i "$S/line2.mp3" -i "$S/line3.mp3" \
  -i "$S/line4.mp3" -i "$S/line5.mp3" -i "$S/line6.mp3" \
  -f lavfi -i "sine=frequency=68:duration=3.2" \
  -f lavfi -i "anoisesrc=color=white:duration=3.2:amplitude=0.5:seed=17" \
  -f lavfi -i "anoisesrc=color=white:duration=10:amplitude=0.4:seed=23" \
  -f lavfi -i "anoisesrc=color=white:duration=3:amplitude=0.4:seed=29" \
  -f lavfi -i "sine=frequency=55:duration=2.6" \
  -f lavfi -i "sine=frequency=85:duration=18" \
  -f lavfi -i "sine=frequency=105:duration=2.2" \
  -f lavfi -i "sine=frequency=158:duration=2.2" \
  -filter_complex "\
[0]adelay=2000|2000,volume=1.0[a0];\
[1]adelay=12000|12000,volume=1.0[a1];\
[2]adelay=22000|22000,volume=1.0[a2];\
[3]adelay=32000|32000,volume=1.0[a3];\
[4]adelay=42000|42000,volume=1.0[a4];\
[5]adelay=54000|54000,volume=1.0[a5];\
[6]tremolo=f=9:d=0.92,volume=0.34,afade=t=in:st=0:d=0.15,afade=t=out:st=2.2:d=1.0[a6];\
[7]lowpass=f=420,tremolo=f=9:d=0.9,volume=0.30,afade=t=in:st=0:d=0.15,afade=t=out:st=2.2:d=1.0[a7];\
[8]bandpass=f=1900:width_type=h:width=700,tremolo=f=1.7:d=0.95,volume=0.34,afade=t=in:st=0:d=0.6,afade=t=out:st=8.5:d=1.5,adelay=21000|21000[a8];\
[9]bandpass=f=850:width_type=h:width=650,tremolo=f=3.4:d=0.8,volume=0.36,afade=t=in:st=0:d=0.3,afade=t=out:st=2.4:d=0.6,adelay=39500|39500[a9];\
[10]tremolo=f=7:d=0.9,volume=0.30,afade=t=in:st=0:d=0.2,afade=t=out:st=2.0:d=0.6,adelay=43500|43500[a10];\
[11]tremolo=f=13:d=0.55,volume=0.20,afade=t=in:st=0:d=0.5,afade=t=out:st=13.5:d=4.5,adelay=46200|46200[a11];\
[12]tremolo=f=4.5:d=0.35,volume=0.16,afade=t=in:st=0:d=0.35,afade=t=out:st=1.6:d=0.6,adelay=51500|51500[a12];\
[13]tremolo=f=4.5:d=0.35,volume=0.07,afade=t=in:st=0:d=0.35,afade=t=out:st=1.6:d=0.6,adelay=51500|51500[a13];\
[a0][a1][a2][a3][a4][a5][a6][a7][a8][a9][a10][a11][a12][a13]amix=inputs=14:duration=longest:normalize=0,\
loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,asetpts=N/SR/TB,apad=whole_dur=66,atrim=0:65,asetpts=N/SR/TB[out]" \
  -map "[out]" -ar 48000 -ac 2 out/audio-final.wav
ffmpeg -y -v error -i out/audio-final.wav -t 65 -codec:a libmp3lame -b:a 192k out/audio-final.mp3
echo -n "audio-final.wav detik: "
ffprobe -v error -show_entries format=duration -of csv=p=0 out/audio-final.wav
echo -n "audio-final.mp3 detik: "
ffprobe -v error -show_entries format=duration -of csv=p=0 out/audio-final.mp3
echo "audio: out/audio-final.wav + out/audio-final.mp3"
