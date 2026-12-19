"""Builds the Alight Motion project for the reel.

  python3 tools/make_alight.py      (run after tools/make_timeline.py, which cuts media/video/*.mp4)

Writes:
  alight/Reel_English_Abu.amproj    Alight Motion project package: the scene XML plus every clip and audio file inside it.
                                    Open it on the phone with Alight Motion (tap the file, or Projects > Import).
  alight/Reel_English_Abu.xml       The same scene XML on its own, for reading or hand edits. On its own it has no media,
                                    so Alight would ask to relink every layer; import the .amproj instead.

The XML follows what Alight Motion itself writes in a project package (checked against real exported .amproj files):
  <scene ... totalTime(ms) fps amver ffver am amplatform>, one <media> entry per file with an "amproj:<file>" uri and a SHA-1
  sig, video layers as <shape fillType="media" fillVideo=... s=".rect"> with a half-size "size" property, audio layers as
  <audio src=... outTime=...>, and a manifest.txt listing "SHA1:filename" for every packaged file.
"""
import hashlib, json, os, subprocess, uuid, zipfile, time
from xml.sax.saxutils import escape, quoteattr

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FPS, TOTAL, W, H = 30, 832, 1080, 1920
TITLE = "Reel English (Abu)"
OUT = os.path.join(ROOT, "alight")
STAGE = os.path.join(OUT, "_package")
# Header copied from a real Alight Motion 5 project export (release string, build number, file-format version).
AM, AMVER, FFVER = "com.alightcreative.motion/5.0.161.106019", "106019", "106"

def ms(frame): return (frame * 1000) // FPS           # floor, so every frame time falls inside exactly one layer
def sha1(path):
    h = hashlib.sha1()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""): h.update(chunk)
    return h.hexdigest().upper()
def duration_us(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", path], capture_output=True, text=True).stdout
    return round(float(json.loads(out)["format"]["duration"]) * 1_000_000)

import sys
SINGLE = "--single" in sys.argv
BASENAME = "Reel_English_Abu_one_layer" if SINGLE else "Reel_English_Abu"
scenes = json.load(open(os.path.join(ROOT, "timeline/scenes.json")))
if SINGLE:  # the whole reel as one video layer: if Alight asks for the media, there is only one file to relink
    scenes = [dict(f0=0, f1=TOTAL, rel="out/reel_silent.mp4", text="Reel (English, all scenes)")]
os.makedirs(STAGE, exist_ok=True)
for f in os.listdir(STAGE): os.remove(os.path.join(STAGE, f))

media, layers, files = [], [], []
now = int(time.time() * 1000)
next_id = 20000001

def add_media(path, name, mime, video):
    dst = os.path.join(STAGE, name)
    if video:   # same frames, moov atom up front so the phone can seek straight away
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", path, "-c", "copy", "-movflags", "+faststart", dst], check=True)
    else:       # 44.1 kHz stereo MP3, the most widely readable audio type on Android
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", path, "-ar", "44100", "-ac", "2", "-c:a", "libmp3lame", "-b:a", "256k", dst], check=True)
    sig = sha1(dst)
    attrs = [f'uri="amproj:{escape(name)}"', f'filename="{escape(name)}"', f'title="{escape(name)}"', f'type="{mime}"',
             f'duration="{duration_us(dst)}"', f'size="{os.path.getsize(dst)}"']
    if video: attrs += [f'fps="{FPS:.2f}"']
    attrs += ['orientation="0"', f'infoUpdated="{now}"']
    if video: attrs += [f'width="{W}"', f'height="{H}"']
    attrs += [f'sig="{sig}"']
    media.append("  <media " + " ".join(attrs) + " />")
    files.append((name, sig))
    return name

# ---- video: one full-frame layer per scene clip, back to back ----
starts = [ms(s["f0"]) for s in scenes] + [ms(TOTAL)]
for i, s in enumerate(scenes):
    name = add_media(os.path.join(ROOT, s["rel"]), "reel_english_video.mp4" if SINGLE else os.path.basename(s["rel"]), "video/mp4", True)
    st, en = starts[i], starts[i + 1] - 1 if i + 1 < len(scenes) else ms(TOTAL)
    layers.append(
        f'  <shape id="{next_id}" label={quoteattr(f"{i + 1:02d} " + s["text"][:60])} startTime="{st}" endTime="{en}" '
        f'fillType="media" fillVideo="amproj:{escape(name)}" outTime="{en - st}" s=".rect">\n'
        f'    <transform>\n      <location value="{W / 2:.6f},{H / 2:.6f},0.000000" />\n    </transform>\n'
        f'    <property name="size" type="vec2" value="{W / 2:.6f},{H / 2:.6f}" />\n  </shape>')
    next_id += 1

# ---- audio: English voiceover and the original music + SFX bed (voice removed) ----
for src, name, label in [("media/audio/vo_english.wav", "vo_english.mp3", "English voiceover"),
                         ("media/audio/music_sfx_bed.wav", "music_sfx_bed.mp3", "Music + SFX bed")]:
    add_media(os.path.join(ROOT, src), name, "audio/mpeg", False)
    dur = min(duration_us(os.path.join(STAGE, name)) // 1000, ms(TOTAL))
    layers.append(f'  <audio id="{next_id}" label="{label}" startTime="0" endTime="{dur}" src="amproj:{name}" outTime="{dur}" />')
    next_id += 1

xml = ("<?xml version='1.0' encoding='UTF-8' ?>\n"
       f'<scene title="{escape(TITLE)}" width="{W}" height="{H}" exportWidth="{W}" exportHeight="{H}" precompose="dynamicResolution" '
       f'bgcolor="#ffffffff" totalTime="{ms(TOTAL)}" fps="{FPS}" modifiedTime="{now}" amver="{AMVER}" ffver="{FFVER}" am="{AM}" '
       'amplatform="android" retime="freeze" retimeAdaptFPS="false">\n'
       + "\n".join(media) + "\n" + "\n".join(layers) + "\n</scene>\n")

xml_name = f"{uuid.uuid4()}.xml"
open(os.path.join(OUT, BASENAME + ".xml"), "w", encoding="utf-8").write(xml)
pkg = os.path.join(OUT, BASENAME + ".amproj")
media_dir = os.path.join(OUT, "media_for_relink")   # the same files, loose, to save to the phone's gallery if Alight asks to relink
os.makedirs(media_dir, exist_ok=True)
for name, _ in files:
    import shutil; shutil.copy(os.path.join(STAGE, name), os.path.join(media_dir, name))
with zipfile.ZipFile(pkg, "w") as z:
    z.writestr(zipfile.ZipInfo(xml_name, time.localtime()[:6]), xml.encode("utf-8"), compress_type=zipfile.ZIP_DEFLATED)
    z.writestr("manifest.txt", "".join(f"{sig}:{name}\n" for name, sig in files), compress_type=zipfile.ZIP_DEFLATED)
    for name, _ in files: z.write(os.path.join(STAGE, name), name, compress_type=zipfile.ZIP_STORED)
for f in os.listdir(STAGE): os.remove(os.path.join(STAGE, f))
os.rmdir(STAGE)
print(f"{len(scenes)} video layer(s), 2 audio layers -> {pkg} ({os.path.getsize(pkg) / 1e6:.1f} MB)")
