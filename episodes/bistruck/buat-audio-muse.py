#!/usr/bin/env python3
"""Mix dialog mesin Muse bis/truk lucu 30 detik, kering tanpa echo,
musik nol, SFX klakson/mesin pelan, loudnorm -14 LUFS TP -1."""
import json, subprocess
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
EP = Path(__file__).resolve().parent
OUT = ROOT / "out"; OUT.mkdir(exist_ok=True)
lines = json.loads((EP / "lines.json").read_text())
inputs, filt = [], []
for i, ln in enumerate(lines):
    inputs += ["-i", str(EP / "suara-muse" / f"line{i+1}.mp3")]
    d = int(float(ln["start"]) * 1000)
    filt.append(f"[{i}]aresample=48000,adelay={d}|{d}[a{i}]")
sfx = [
    ("sine=frequency=392:duration=0.7", "volume=0.10,afade=t=out:st=0.45:d=0.25,adelay=800|800"),
    ("sine=frequency=523:duration=0.7", "volume=0.10,afade=t=out:st=0.45:d=0.25,adelay=800|800"),
    ("sine=frequency=65:duration=9", "tremolo=f=11:d=0.7,volume=0.06,afade=t=in:st=0:d=0.4,afade=t=out:st=7.5:d=1.5,adelay=10000|10000"),
    ("sine=frequency=440:duration=0.7", "volume=0.10,afade=t=out:st=0.45:d=0.25,adelay=15500|15500"),
    ("sine=frequency=65:duration=9", "tremolo=f=11:d=0.7,volume=0.06,afade=t=in:st=0:d=0.4,afade=t=out:st=7.5:d=1.5,adelay=20000|20000"),
]
for j, (src, f) in enumerate(sfx):
    inputs += ["-f", "lavfi", "-i", src]
    filt.append(f"[{len(lines)+j}]{f}[a{len(lines)+j}]")
n = len(lines) + len(sfx)
filt.append("".join(f"[a{i}]" for i in range(n)) +
    f"amix=inputs={n}:duration=longest:normalize=0,loudnorm=I=-14:TP=-1:LRA=11,volume=1.2dB,alimiter=limit=0.89,"
    "aresample=48000,asetpts=N/SR/TB,apad=whole_dur=31,atrim=0:30,asetpts=N/SR/TB[out]")
subprocess.run(["ffmpeg","-y","-v","error",*inputs,"-filter_complex",";".join(filt),
                "-map","[out]","-ar","48000","-ac","2",str(OUT/"audio-bistruck.wav")], check=True)
print("audio-bistruck.wav selesai")
