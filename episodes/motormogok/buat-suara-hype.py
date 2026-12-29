#!/usr/bin/env python3
"""Suara hype full Motor Mogok (setingan default user 2026-12-29).

Cowok: pria Indonesia muda energik crisp ekspresif gaya YouTuber
(generik, BUKAN kloning/suara asli Atta Halilintar), pitch natural muda
+3Hz (tidak turun -2 semitone), rate +12% (panik/klimaks +14%).
Cewek: setingan hype versi cewek tapi LEMBUT merdu tidak kasar/teriak:
rate +6%, pitch +2Hz, volume -3%.
Artikulasi jelas, jeda 0,3-0,5 detik di titik "..." (line5),
akhir kalimat tidak terpotong, angka kata penuh (tidak ada angka di dialog).
Mixing kering tanpa reverb/echo, musik nol (dialog DUNIA BLOXE),
SFX pelan di bawah dialog, loudnorm -14 LUFS true peak -1 dB.
Timing tiap baris dipaskan ke lines.json agar sinkron caption/mulut.
Output: out/audio-hype.wav + out/audio-hype.mp3 tepat 65,000 detik.
"""
import json, subprocess, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EP = Path(__file__).resolve().parent
OUT = ROOT / "out"; OUT.mkdir(exist_ok=True)
SUARA = EP / "suara-hype"; SUARA.mkdir(exist_ok=True)
lines = json.loads((EP / "lines.json").read_text())

# rate/pitch/volume per baris: cowok hype, cewek hype lembut
SETTING = {
    1: ("id-ID-ArdiNeural", "+14%", "+3Hz", "+0%"),   # panik tegang
    2: ("id-ID-GadisNeural", "+6%", "+2Hz", "-3%"),   # lembut
    3: ("id-ID-ArdiNeural", "+12%", "+3Hz", "+0%"),
    4: ("id-ID-GadisNeural", "+6%", "+2Hz", "-3%"),   # lembut menenangkan
    5: ("id-ID-ArdiNeural", "+14%", "+3Hz", "+0%"),   # klimaks, jeda ...
    6: ("id-ID-GadisNeural", "+6%", "+2Hz", "-3%"),   # lembut penutup
}

def dur(p):
    return float(subprocess.check_output(
        ["ffprobe","-v","error","-show_entries","format=duration",
         "-of","csv=p=0",str(p)], text=True).strip())

for i, ln in enumerate(lines, 1):
    voice, rate, pitch, vol = SETTING[i]
    raw = SUARA / f"line{i}-raw.mp3"; fit = SUARA / f"line{i}.mp3"
    for percobaan in range(6):
        r = subprocess.run([sys.executable, "-m", "edge_tts", "--voice", voice,
                        f"--rate={rate}", f"--pitch={pitch}", f"--volume={vol}",
                        "--text", ln["text"], "--write-media", str(raw)])
        if r.returncode == 0 and raw.exists() and raw.stat().st_size > 1000:
            break
        print(f"line{i} TTS gagal percobaan {percobaan+1}, ulang...")
        time.sleep(8)
    else:
        raise SystemExit(f"line{i} TTS gagal 6 kali")
    d, target = dur(raw), float(ln["duration"])
    tempo = max(0.85, min(1.15, d / target))
    # atempo halus ke durasi target; apad+atrim jaga akhir kalimat utuh di slot
    subprocess.run(["ffmpeg","-y","-v","error","-i",str(raw),
                    "-filter:a", f"atempo={tempo:.4f},apad,atrim=0:{target}",
                    "-codec:a","libmp3lame","-b:a","192k",str(fit)], check=True)
    print(f"line{i} {voice} rate={rate} pitch={pitch} vol={vol} "
          f"raw={d:.3f}s target={target:.3f}s atempo={tempo:.3f} fit={dur(fit):.3f}s")

# Mix dialog (adelay sesuai start) + SFX pelan, musik nol, loudnorm -14/-1
delays = [int(float(l["start"]) * 1000) for l in lines]
inputs, filt = [], []
for i in range(6):
    inputs += ["-i", str(SUARA / f"line{i+1}.mp3")]
    filt.append(f"[{i}]adelay={delays[i]}|{delays[i]},volume=1.0[a{i}]")
sfx = [
    ("sine=frequency=68:duration=3.2",
     "tremolo=f=9:d=0.92,volume=0.08,afade=t=in:st=0:d=0.15,afade=t=out:st=2.2:d=1.0"),
    ("anoisesrc=color=white:duration=3.2:amplitude=0.5:seed=17",
     "lowpass=f=420,tremolo=f=9:d=0.9,volume=0.07,afade=t=in:st=0:d=0.15,afade=t=out:st=2.2:d=1.0"),
    ("anoisesrc=color=white:duration=10:amplitude=0.4:seed=23",
     "bandpass=f=1900:width_type=h:width=700,tremolo=f=1.7:d=0.95,volume=0.08,afade=t=in:st=0:d=0.6,afade=t=out:st=8.5:d=1.5,adelay=21000|21000"),
    ("anoisesrc=color=white:duration=3:amplitude=0.4:seed=29",
     "bandpass=f=850:width_type=h:width=650,tremolo=f=3.4:d=0.8,volume=0.09,afade=t=in:st=0:d=0.3,afade=t=out:st=2.4:d=0.6,adelay=39500|39500"),
    ("sine=frequency=55:duration=2.6",
     "tremolo=f=7:d=0.9,volume=0.07,afade=t=in:st=0:d=0.2,afade=t=out:st=2.0:d=0.6,adelay=43500|43500"),
    ("sine=frequency=85:duration=18",
     "tremolo=f=13:d=0.55,volume=0.05,afade=t=in:st=0:d=0.5,afade=t=out:st=13.5:d=4.5,adelay=46200|46200"),
    ("sine=frequency=105:duration=2.2",
     "tremolo=f=4.5:d=0.35,volume=0.04,afade=t=in:st=0:d=0.35,afade=t=out:st=1.6:d=0.6,adelay=51500|51500"),
]
for j, (src, f) in enumerate(sfx):
    inputs += ["-f", "lavfi", "-i", src]
    filt.append(f"[{6+j}]{f}[a{6+j}]")
n = 6 + len(sfx)
filt.append("".join(f"[a{i}]" for i in range(n)) +
            f"amix=inputs={n}:duration=longest:normalize=0,"
            "loudnorm=I=-14:TP=-1:LRA=11,aresample=48000,"
            "asetpts=N/SR/TB,apad=whole_dur=66,atrim=0:65,asetpts=N/SR/TB[out]")
subprocess.run(["ffmpeg","-y","-v","error",*inputs,
                "-filter_complex",";".join(filt),"-map","[out]",
                "-ar","48000","-ac","2",str(OUT/"audio-hype.wav")], check=True)
subprocess.run(["ffmpeg","-y","-v","error","-i",str(OUT/"audio-hype.wav"),
                "-t","65","-codec:a","libmp3lame","-b:a","192k",
                str(OUT/"audio-hype.mp3")], check=True)
print("audio-hype.wav detik:", dur(OUT/"audio-hype.wav"))
print("audio-hype.mp3 detik:", dur(OUT/"audio-hype.mp3"))
