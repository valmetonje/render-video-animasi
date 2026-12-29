#!/usr/bin/env python3
"""Mix dialog mesin suara Muse (file audio dikirim ke repo, mesinnya tidak
pindah) Motor Mogok: cowok avocado_v2:vg_id_m22 speed108 energik,
cewek avocado_v2:vg_id_f37 speed102 lembut. Kering tanpa echo, musik nol,
SFX pelan, loudnorm -14 LUFS TP -1, mulai tiap baris persis timing lines.json,
suara natural tanpa atempo paksa. Output out/audio-muse.wav/.mp3 65 detik."""
import json, subprocess
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
EP = Path(__file__).resolve().parent
OUT = ROOT / "out"; OUT.mkdir(exist_ok=True)
lines = json.loads((EP / "lines.json").read_text())
def dur(p):
    return float(subprocess.check_output(["ffprobe","-v","error","-show_entries",
        "format=duration","-of","csv=p=0",str(p)], text=True).strip())
inputs, filt = [], []
for i, ln in enumerate(lines):
    p = EP / "suara-muse" / f"line{i+1}.mp3"
    print(f"line{i+1} {ln['who']} mulai {ln['start']}s durasi suara {dur(p):.3f}s slot {ln['duration']}s")
    inputs += ["-i", str(p)]
    d = int(float(ln["start"]) * 1000)
    filt.append(f"[{i}]aresample=48000,adelay={d}|{d},volume=1.0[a{i}]")
sfx = [
    ("sine=frequency=68:duration=3.2","tremolo=f=9:d=0.92,volume=0.08,afade=t=in:st=0:d=0.15,afade=t=out:st=2.2:d=1.0"),
    ("anoisesrc=color=white:duration=3.2:amplitude=0.5:seed=17","lowpass=f=420,tremolo=f=9:d=0.9,volume=0.07,afade=t=in:st=0:d=0.15,afade=t=out:st=2.2:d=1.0"),
    ("anoisesrc=color=white:duration=10:amplitude=0.4:seed=23","bandpass=f=1900:width_type=h:width=700,tremolo=f=1.7:d=0.95,volume=0.08,afade=t=in:st=0:d=0.6,afade=t=out:st=8.5:d=1.5,adelay=21000|21000"),
    ("anoisesrc=color=white:duration=3:amplitude=0.4:seed=29","bandpass=f=850:width_type=h:width=650,tremolo=f=3.4:d=0.8,volume=0.09,afade=t=in:st=0:d=0.3,afade=t=out:st=2.4:d=0.6,adelay=39500|39500"),
    ("sine=frequency=55:duration=2.6","tremolo=f=7:d=0.9,volume=0.07,afade=t=in:st=0:d=0.2,afade=t=out:st=2.0:d=0.6,adelay=43500|43500"),
    ("sine=frequency=85:duration=18","tremolo=f=13:d=0.55,volume=0.05,afade=t=in:st=0:d=0.5,afade=t=out:st=13.5:d=4.5,adelay=46200|46200"),
    ("sine=frequency=105:duration=2.2","tremolo=f=4.5:d=0.35,volume=0.04,afade=t=in:st=0:d=0.35,afade=t=out:st=1.6:d=0.6,adelay=51500|51500"),
]
for j,(src,f) in enumerate(sfx):
    inputs += ["-f","lavfi","-i",src]
    filt.append(f"[{len(lines)+j}]{f}[a{len(lines)+j}]")
n = len(lines)+len(sfx)
filt.append("".join(f"[a{i}]" for i in range(n)) +
    f"amix=inputs={n}:duration=longest:normalize=0,loudnorm=I=-14:TP=-1:LRA=11,volume=1.4dB,alimiter=limit=0.89,"
    "aresample=48000,asetpts=N/SR/TB,apad=whole_dur=81,atrim=0:80,asetpts=N/SR/TB[out]")
subprocess.run(["ffmpeg","-y","-v","error",*inputs,"-filter_complex",";".join(filt),
                "-map","[out]","-ar","48000","-ac","2",str(OUT/"audio-muse.wav")],check=True)
subprocess.run(["ffmpeg","-y","-v","error","-i",str(OUT/"audio-muse.wav"),"-t","80",
                "-codec:a","libmp3lame","-b:a","192k",str(OUT/"audio-muse.mp3")],check=True)
print("audio-muse.wav detik:", dur(OUT/"audio-muse.wav"))
