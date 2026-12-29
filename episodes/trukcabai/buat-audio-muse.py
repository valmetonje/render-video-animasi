#!/usr/bin/env python3
"""Mix dialog mesin Muse truk cabai 65 detik, kering tanpa echo,
musik nol, SFX klakson/mesin pelan di bawah dialog,
loudnorm dua-pass I=-14 TP=-1 (meniru episodes/bistruck)."""
import json, re, subprocess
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
    ("sine=frequency=392:duration=0.7", "volume=0.10,afade=t=out:st=0.45:d=0.25,adelay=4200|4200"),
    ("sine=frequency=523:duration=0.7", "volume=0.10,afade=t=out:st=0.45:d=0.25,adelay=4200|4200"),
    ("sine=frequency=65:duration=9", "tremolo=f=11:d=0.7,volume=0.06,afade=t=in:st=0:d=0.4,afade=t=out:st=7.5:d=1.5,adelay=21000|21000"),
    ("sine=frequency=440:duration=0.7", "volume=0.10,afade=t=out:st=0.45:d=0.25,adelay=25800|25800"),
    ("sine=frequency=65:duration=9", "tremolo=f=11:d=0.7,volume=0.06,afade=t=in:st=0:d=0.4,afade=t=out:st=7.5:d=1.5,adelay=33000|33000"),
    ("sine=frequency=440:duration=0.7", "volume=0.10,afade=t=out:st=0.45:d=0.25,adelay=49200|49200"),
]
for j, (src, f) in enumerate(sfx):
    inputs += ["-f", "lavfi", "-i", src]
    filt.append(f"[{len(lines)+j}]{f}[a{len(lines)+j}]")
n = len(lines) + len(sfx)
mix = "".join(f"[a{i}]" for i in range(n)) + f"amix=inputs={n}:duration=longest:normalize=0"
tail = "aresample=48000,asetpts=N/SR/TB,apad=whole_dur=66,atrim=0:65,asetpts=N/SR/TB[out]"

# Pass 1: ukur loudness mix (65 detik penuh, termasuk jeda)
meas = subprocess.run(
    ["ffmpeg", "-y", "-v", "info", *inputs, "-filter_complex",
     ";".join(filt + [mix + ",loudnorm=I=-14:TP=-1:LRA=11:print_format=json," + tail]),
     "-map", "[out]", "-f", "null", "-"],
    capture_output=True, text=True, check=True)
m = json.loads(re.search(r"\{\s*\"input_i\".*?\}", meas.stderr, re.S).group(0))
print("ukur:", {k: m[k] for k in ("input_i", "input_tp", "input_lra", "input_thresh")})

# Pass 2: loudnorm linear terukur -> I=-14, TP=-1, lalu limiter pengaman
ln = (f"loudnorm=I=-14:TP=-1:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}"
      f":measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}"
      f":offset={m['target_offset']}:linear=true,alimiter=limit=0.89")
subprocess.run(["ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex",
                ";".join(filt + [mix + "," + ln + "," + tail]),
                "-map", "[out]", "-ar", "48000", "-ac", "2",
                str(OUT / "audio-trukcabai.wav")], check=True)
print("audio-trukcabai.wav selesai")
