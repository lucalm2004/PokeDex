#!/usr/bin/env python3
"""Monta el sonido y genera index.html a partir de src/template.html.

Cada frase de la voz empieza en un pulso de la base (150 pulsos por minuto, 0,4 s).
De las dos tomas de cada frase se usa la más corta; si no cabe en sus pulsos se acelera un poco.
Uso: python3 make.py   (necesita ffmpeg)
"""
import json, math, subprocess, pathlib

ROOT = pathlib.Path(__file__).parent
SRC, OUT = ROOT / "assets/src", ROOT / "assets"
BEAT = 0.4
MUSIC_OFFSET = 10.4   # la base rompe en su segundo 12,8: así cae justo en la segunda frase (2,4 s)
HOLD_BEATS = 10       # pulsos de cierre tras la última frase
LINES = [f"L{i:02d}" for i in range(1, 13)]
FORCE_BEATS = {"L01": 6}

takes = json.load(open(SRC / "takes.json"))
def spoken(k):
    w = [x for x in takes[k]["words"] if not x["text"].startswith("[")]
    return w, w[-1]["end"] - w[0]["start"]

cues, t, voices, inputs, filt, mix = {}, 0.0, [], [], "", ""
for i, line in enumerate(LINES):
    key = min((line + "a", line + "b"), key=lambda k: spoken(k)[1])
    words, length = spoken(key)
    beats = FORCE_BEATS.get(line) or math.ceil((length / 1.15 + 0.04) / BEAT)
    slot = beats * BEAT
    tempo = max(1.0, length / (slot - 0.04))
    trim = max(0.0, words[0]["start"] - 0.03)
    dur = round((takes[key]["duration"] - trim) / tempo + 0.05, 2)
    out = OUT / f"voz-{i+1:02d}.mp3"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{trim}", "-i", str(SRC / f"{key}.mp3"), "-af",
                    f"atempo={tempo:.4f},loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000", "-ac", "2", str(out)], check=True)
    real = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(out)],
                                capture_output=True, text=True).stdout)
    cues[line] = {"t": round(t, 3), "d": round(slot, 3), "take": key, "tempo": round(tempo, 3),
                  "w": [round(t + (w["start"] - trim) / tempo, 3) for w in words]}
    voices.append((i + 1, round(t, 3), round(min(real, dur), 2)))
    inputs += ["-i", str(out)]
    ms = int(round(t * 1000))
    filt += f"[{i+1}:a]adelay={ms}|{ms}[v{i}];"; mix += f"[v{i}]"
    t += slot
DUR = round(t + HOLD_BEATS * BEAT, 3)

# La base: recortada, y baja sola cuando habla la voz
subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(MUSIC_OFFSET), "-t", str(DUR), "-i", str(SRC / "beat150.mp3"), *inputs,
    "-filter_complex",
    f"{filt}{mix}amix=inputs={len(LINES)}:normalize=0,apad=whole_dur={DUR}[voz];"
    f"[0:a]volume=0.8[base];[base][voz]sidechaincompress=threshold=0.03:ratio=5:attack=10:release=220:makeup=1[duck];"
    f"[duck]afade=t=in:d=0.03,afade=t=out:st={DUR-1.2}:d=1.2[out]",
    "-map", "[out]", "-t", str(DUR), "-b:a", "192k", str(OUT / "musica.mp3")], check=True)

html = open(ROOT / "src/template.html").read()
starts = [cues[l]["t"] for l in LINES] + [DUR]
for i in range(12):
    end = DUR if i == 11 else starts[i + 1]
    html = html.replace(f'data-start="__S{i+1}__"', f'data-start="{starts[i]}" data-duration="{round(end - starts[i], 3)}"')
audio = "\n".join(f'      <audio id="voz-{n:02d}" class="clip" src="assets/voz-{n:02d}.mp3" data-start="{s}" data-duration="{d}" data-track-index="3" data-volume="1.25"></audio>' for n, s, d in voices)
html = html.replace("__VOICES__", audio).replace("__CUES__", json.dumps(cues, ensure_ascii=False)).replace("__DUR__", str(DUR))
open(ROOT / "index.html", "w").write(html)
print("duración", DUR)
for l in LINES: print(l, cues[l]["take"], "t", cues[l]["t"], "pulsos", round(cues[l]["d"] / BEAT), "tempo", cues[l]["tempo"])
