#!/usr/bin/env bash
# Gabung frame dari 5 komputer + audio jadi MP4 final 30 fps.
set -euo pipefail
mkdir -p out
ffmpeg -y -framerate 30 -i out/frames-all/frame-%05d.jpg \
  -i out/audio.wav \
  -c:v libx264 -crf 15 -preset medium -pix_fmt yuv420p \
  -c:a aac -b:a 192k out/final.mp4
ffprobe -v error -show_entries format=duration -of csv=p=0 out/final.mp4
echo "MP4 final: out/final.mp4"
