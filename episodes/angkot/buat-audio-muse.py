#!/usr/bin/env python3
"""Mix dialog mesin Muse sopir angkot antar anak sekolah 65 detik, kering
tanpa echo, musik NOL, SFX prosedural ringan (klakson angkot, bel sekolah,
mesin pelan) di bawah dialog, loudnorm dua-pass I=-14 TP=-1
(meniru episodes/trukcabai). Suara: cewek avocado_v2:vg_id_f37 speed 102,
cowok avocado_v2:vg_id_m22 speed 108, bahasa id, via /opt/hatch/bin/tts."""
import json, re, shutil, subprocess
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
EP = Path(__file__).resolve().parent
OUT = ROOT / "out"; OUT.mkdir(exist_ok=True)
(EP / "out").mkdir(exist_ok=True)
lines = json.loads((EP / "lines.json").read_text())
inputs, filt = [], []
for i, ln in enumerate(lines):
    inputs += ["-i", str(EP / "suara-muse" / f"line{i+1}.mp3")]
    d = int(float(ln["start"]) * 1000)
    filt.append(f"[{i}]aresample=48000,adelay={d}|{d}[a{i}]")
# SFX prosedural pelan, ditaruh di jeda dialog / jauh di bawah dialog:
# klakson angkot dua nada 392+523 Hz, bel sekolah 1318+1975 Hz berdentang
# meluruh, mesin 65 Hz tremolo pelan.
sfx = [
    # klakson angkot berangkat, jeda setelah baris 1 (5.14-6.0)
    ("sine=frequency=392:duration=0.55", "volume=0.09,afade=t=out:st=0.35:d=0.2,adelay=5250|5250"),
    ("sine=frequency=523:duration=0.55", "volume=0.09,afade=t=out:st=0.35:d=0.2,adelay=5250|5250"),
    # mesin pelan jalan desa + jembatan, di bawah baris 3-5
    ("sine=frequency=65:duration=15", "tremolo=f=11:d=0.7,volume=0.05,afade=t=in:st=0:d=0.5,afade=t=out:st=13.5:d=1.5,adelay=10500|10500"),
    # klakson pendek jeda setelah baris 5 (25.60-27.0)
    ("sine=frequency=392:duration=0.45", "volume=0.08,afade=t=out:st=0.28:d=0.17,adelay=25800|25800"),
    ("sine=frequency=523:duration=0.45", "volume=0.08,afade=t=out:st=0.28:d=0.17,adelay=25800|25800"),
    # mesin pelan masuk kampung, di bawah baris 7-8
    ("sine=frequency=65:duration=10", "tremolo=f=11:d=0.7,volume=0.05,afade=t=in:st=0:d=0.5,afade=t=out:st=8.5:d=1.5,adelay=33000|33000"),
    # klakson manggil penumpang, jeda setelah baris 8 (41.75-45.0)
    ("sine=frequency=392:duration=0.55", "volume=0.09,afade=t=out:st=0.35:d=0.2,adelay=42200|42200"),
    ("sine=frequency=523:duration=0.55", "volume=0.09,afade=t=out:st=0.35:d=0.2,adelay=42200|42200"),
    # bel sekolah sampai gerbang, jeda setelah baris 9 (49.09-51.0), dua dentang
    ("sine=frequency=1318:duration=0.8", "volume=0.07,afade=t=out:st=0.05:d=0.75,adelay=49350|49350"),
    ("sine=frequency=1975:duration=0.8", "volume=0.035,afade=t=out:st=0.05:d=0.75,adelay=49350|49350"),
    ("sine=frequency=1318:duration=0.8", "volume=0.07,afade=t=out:st=0.05:d=0.75,adelay=50050|50050"),
    ("sine=frequency=1975:duration=0.8", "volume=0.035,afade=t=out:st=0.05:d=0.75,adelay=50050|50050"),
    # bel sekolah penutup setelah baris 11 (61.76-65.0)
    ("sine=frequency=1318:duration=1.4", "volume=0.07,afade=t=out:st=0.05:d=1.35,adelay=62200|62200"),
    ("sine=frequency=1975:duration=1.4", "volume=0.035,afade=t=out:st=0.05:d=1.35,adelay=62200|62200"),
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
      f":offset={m['target_offset']}:linear=true,alimiter=limit=0.89"
      # trim kalibrasi terukur: tanpa ini hasil -13.63 LUFS, target -14
      f",volume=-0.37dB")
subprocess.run(["ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex",
                ";".join(filt + [mix + "," + ln + "," + tail]),
                "-map", "[out]", "-ar", "48000", "-ac", "2",
                str(OUT / "audio-angkot.wav")], check=True)
shutil.copyfile(OUT / "audio-angkot.wav", EP / "out" / "audio-angkot.wav")
print("audio-angkot.wav selesai:", OUT / "audio-angkot.wav", "dan", EP / "out" / "audio-angkot.wav")
