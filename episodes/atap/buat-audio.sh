#!/usr/bin/env bash
# Audio final Atap: mix dialog 7 baris (Kakek cowok tua + Tukang cowok
# dewasa id-ID-ArdiNeural, beda orang, tanpa echo) + SFX hujan/talang,
# MUSIK NOL. mix.mp3 adalah mix terukur 65,000 detik dari produksi lokal.
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p out
ffmpeg -y -v error -i episodes/atap/suara/mix.mp3 -af "atrim=0:65,apad=whole_dur=65,atrim=0:65,asetpts=N/SR/TB" -ar 48000 -ac 2 out/audio.wav
ffmpeg -y -v error -i out/audio.wav -t 65 -codec:a libmp3lame -b:a 192k out/audio.mp3
ffprobe -v error -show_entries format=duration -of csv=p=0 out/audio.wav
