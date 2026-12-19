"""Builds the Alight Motion scene XML with native, editable text layers.

  node tools/export_alight.cjs      (samples every text element of src/reel.html and renders out/plates.mp4 without text)
  python3 tools/make_alight_xml.py

Writes alight/AbuReel/ and alight/AbuReel.zip, holding:
  Reel_English_Abu.xml        the scene: 1 video layer (all the moving elements, no text), 2 audio layers, and one native
                              Alight text layer per word/line, with its keyframed position, scale, rotation, opacity,
                              colour and blur.
  abu_reel_elements.mp4       the elements video the XML points to
  abu_reel_voiceover.mp3      English voiceover
  abu_reel_music_sfx.mp3      original music + sound effects bed

The media URIs point at the phone's internal storage: file:///storage/emulated/0/Download/AbuReel/<file>.
Extract the zip so the folder sits at Internal storage > Download > AbuReel, then import the XML in Alight Motion.
"""
import json, os, shutil, subprocess, time, zipfile
from xml.sax.saxutils import escape, quoteattr

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FPS, TOTAL, W, H = 30, 832, 1080, 1920
TITLE = "Reel English (Abu)"
FOLDER = "AbuReel"
DEVICE_DIR = f"/storage/emulated/0/Download/{FOLDER}"
OUT = os.path.join(ROOT, "alight", FOLDER)
AM, AMVER, FFVER = "com.alightcreative.motion/5.0.161.106019", "106019", "106"
FONT_DIV = 3.0          # Alight draws text at size x 3 scene pixels
BLUR_DIV = 30.0         # gaussian blur strength 1.0 ~ 30 px of CSS blur

def ms(frame): return (frame * 1000) // FPS
def uri(name): return f"file://{DEVICE_DIR}/{name}"
def duration_us(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", path],
                         capture_output=True, text=True).stdout
    return round(float(json.loads(out)["format"]["duration"]) * 1_000_000)

# ---------- keyframe reduction (Ramer-Douglas-Peucker on frame-indexed tracks, linear interpolation) ----------
def reduce(vals, tol):
    """vals: list of tuples (one per frame). Returns indices to keep so linear interpolation stays within tol."""
    n = len(vals)
    if n <= 2: return list(range(n))
    keep = {0, n - 1}
    stack = [(0, n - 1)]
    while stack:
        a, b = stack.pop()
        worst, wi = 0.0, -1
        for i in range(a + 1, b):
            u = (i - a) / (b - a)
            err = max(abs(vals[a][k] + (vals[b][k] - vals[a][k]) * u - vals[i][k]) / tol[k] for k in range(len(tol)))
            if err > worst: worst, wi = err, i
        if worst > 1.0:
            keep.add(wi); stack += [(a, wi), (wi, b)]
    return sorted(keep)

def is_const(vals, tol):
    return all(abs(v[k] - vals[0][k]) <= tol[k] for v in vals for k in range(len(tol)))

def f6(x): return f"{x:.6f}"

def track(tag, vals, tol, fmt, t_of, indent="      "):
    """One animatable property: static value when it never changes, keyframes otherwise."""
    if is_const(vals, tol):
        return f'{indent}<{tag} value="{fmt(vals[0])}" />'
    keys = reduce(vals, tol)
    rows = "\n".join(f'{indent}  <kf t="{t_of(i):.6f}" v="{fmt(vals[i])}" />' for i in keys)
    return f"{indent}<{tag}>\n{rows}\n{indent}</{tag}>"

# ---------- text layers from the samples ----------
elements = json.load(open(os.path.join(ROOT, "out/alight_text.json")))
layers_txt, preview = [], []
next_id = 30000001

def segments(frames):
    """Runs of consecutive visible frames with the same text."""
    runs, cur = [], None
    for f, s in enumerate(frames):
        if s and cur and cur["text"] == s["text"] and cur["f1"] == f - 1:
            cur["f1"] = f
        elif s:
            cur = {"text": s["text"], "f0": f, "f1": f}; runs.append(cur)
        else:
            cur = None
    return runs

def hexc(c, a=255): return "#%02x%02x%02x%02x" % (a, *[max(0, min(255, round(v))) for v in c])

for el in elements:
    for run in segments(el["frames"]):
        f0, f1 = run["f0"], run["f1"]
        S = el["frames"][f0:f1 + 1]
        st, en = ms(f0), ms(f1 + 1)
        dur = max(1, en - st)
        t_of = lambda i, f0=f0, st=st, dur=dur: min(1.0, max(0.0, ((f0 + i) * 1000 / FPS - st) / dur))
        s0 = S[0]
        size = s0["size"]
        weight = s0["weight"]
        # The engine scales text with CSS transforms; Alight scale is applied on top of the font size the same way.
        loc = [(s["x"], s["y"]) for s in S]
        scl = [(s["sx"], s["sy"]) for s in S]
        rot = [(s["rot"],) for s in S]
        opa = [(s["op"],) for s in S]
        col = [tuple(s["color"]) for s in S]
        blr = [(s["blur"] / BLUR_DIV,) for s in S]
        parts = [
            track("location", loc, (0.5, 0.5), lambda v: f"{f6(v[0])},{f6(v[1])},0.000000", t_of),
            track("scale", scl, (0.003, 0.003), lambda v: f"{f6(v[0])},{f6(v[1])}", t_of),
        ]
        if not is_const(rot, (0.2,)) or abs(rot[0][0]) > 0.05:
            parts.append(track("rotation", rot, (0.2,), lambda v: f6(v[0]), t_of))
        if not (is_const(opa, (0.01,)) and opa[0][0] > 0.99):
            parts.append(track("opacity", opa, (0.01,), lambda v: f6(v[0]), t_of))
        lock = ' lockAspectRatio="false"' if not is_const([(a / max(b, 1e-6),) for a, b in scl], (0.002,)) else ""
        body = [f"    <transform{lock}>"] + parts + ["    </transform>"]
        body.append(track("fillColor", col, (2.0, 2.0, 2.0), lambda v: hexc(v), t_of, indent="    "))
        if max(b[0] for b in blr) > 0.3 / BLUR_DIV:
            body.append('    <effect id="com.alightcreative.effects.gaussianblur" locallyApplied="true">\n'
                        + track("property", blr, (0.005,), lambda v: f6(v[0]), t_of, indent="      ")
                          .replace("<property", '<property name="strength" type="float"', 1)
                        + "\n    </effect>")
        text = run["text"]
        if text == "EXCLUSIVE":   # its wide CSS tracking (0.42em) as plain spaces, so it needs no spacing effect
            text = " ".join(text)
        natural_w = max(s["w"] / max(s["sx"], 1e-6) for s in S)
        wrap = int(max(1080, natural_w * 1.4))
        label = f"T{f0:03d} {text}"[:60]
        layers_txt.append(
            f'  <text id="{next_id}" label={quoteattr(label)} startTime="{st}" endTime="{en}" fillType="color" '
            f'size="{f6(size / FONT_DIV)}" font="googlefonts?name=Poppins&amp;weight={weight}" wrapWidth="{wrap}" align="center">\n'
            + "\n".join(body) + f"\n    <content>{escape(text)}</content>\n  </text>")
        next_id += 1
        # for the preview renderer: the reduced keyframes, evaluated back per frame
        preview.append(dict(f0=f0, f1=f1, text=text, size=size, weight=weight,
                            keys={k: [(i, list(v[i])) for i in (range(len(v)) if False else reduce(v, tol))]
                                  for k, v, tol in [("loc", loc, (0.5, 0.5)), ("scl", scl, (0.003, 0.003)),
                                                    ("rot", rot, (0.2,)), ("op", opa, (0.01,)),
                                                    ("col", col, (2.0, 2.0, 2.0)), ("blur", blr, (0.005,))]}))

# ---------- media ----------
if os.path.isdir(OUT): shutil.rmtree(OUT)
os.makedirs(OUT)
now = int(time.time() * 1000)
media, layers = [], []

vid = "abu_reel_elements.mp4"
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", os.path.join(ROOT, "out/plates.mp4"), "-c", "copy",
                "-movflags", "+faststart", os.path.join(OUT, vid)], check=True)
media.append(f'  <media uri="{uri(vid)}" filename="{vid}" title="{vid}" type="video/mp4" '
             f'duration="{duration_us(os.path.join(OUT, vid))}" size="{os.path.getsize(os.path.join(OUT, vid))}" '
             f'fps="{FPS:.2f}" orientation="0" infoUpdated="{now}" width="{W}" height="{H}" />')
layers.append(f'  <shape id="20000001" label="Elements (all scenes, no text)" startTime="0" endTime="{ms(TOTAL)}" '
              f'fillType="media" fillVideo="{uri(vid)}" outTime="{ms(TOTAL)}" s=".rect">\n'
              f'    <transform>\n      <location value="{f6(W / 2)},{f6(H / 2)},0.000000" />\n    </transform>\n'
              f'    <property name="size" type="vec2" value="{f6(W / 2)},{f6(H / 2)}" />\n  </shape>')

for i, (src, name, label) in enumerate([("media/audio/vo_english.wav", "abu_reel_voiceover.mp3", "English voiceover"),
                                        ("media/audio/music_sfx_bed.wav", "abu_reel_music_sfx.mp3", "Music + SFX")]):
    dst = os.path.join(OUT, name)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", os.path.join(ROOT, src), "-ar", "44100", "-ac", "2",
                    "-c:a", "libmp3lame", "-b:a", "256k", dst], check=True)
    d_us = duration_us(dst)
    media.append(f'  <media uri="{uri(name)}" filename="{name}" title="{name}" type="audio/mpeg" duration="{d_us}" '
                 f'size="{os.path.getsize(dst)}" orientation="0" infoUpdated="{now}" />')
    d = min(d_us // 1000, ms(TOTAL))
    layers.append(f'  <audio id="{20000002 + i}" label="{label}" startTime="0" endTime="{d}" src="{uri(name)}" outTime="{d}" />')

xml = ("<?xml version='1.0' encoding='UTF-8' ?>\n"
       f'<scene title="{escape(TITLE)}" width="{W}" height="{H}" exportWidth="{W}" exportHeight="{H}" precompose="dynamicResolution" '
       f'bgcolor="#ffffffff" totalTime="{ms(TOTAL)}" fps="{FPS}" modifiedTime="{now}" amver="{AMVER}" ffver="{FFVER}" am="{AM}" '
       'amplatform="android" retime="freeze" retimeAdaptFPS="false">\n'
       + "\n".join(media) + "\n" + layers[0] + "\n" + "\n".join(layers_txt) + "\n" + "\n".join(layers[1:]) + "\n</scene>\n")
xml_name = "Reel_English_Abu.xml"
open(os.path.join(OUT, xml_name), "w", encoding="utf-8").write(xml)
shutil.copy(os.path.join(OUT, xml_name), os.path.join(ROOT, "alight", xml_name))
json.dump(preview, open(os.path.join(ROOT, "out/alight_preview_layers.json"), "w"))

zpath = os.path.join(ROOT, "alight", FOLDER + ".zip")
with zipfile.ZipFile(zpath, "w") as z:
    for name in sorted(os.listdir(OUT)):
        z.write(os.path.join(OUT, name), f"{FOLDER}/{name}",
                compress_type=zipfile.ZIP_DEFLATED if name.endswith(".xml") else zipfile.ZIP_STORED)
print(f"{len(layers_txt)} text layers, 1 video layer, 2 audio layers -> {zpath} ({os.path.getsize(zpath) / 1e6:.1f} MB)")
