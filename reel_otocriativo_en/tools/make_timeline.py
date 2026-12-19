"""Cuts the rendered reel into one clip per scene and writes the editing timelines.

  python3 tools/make_timeline.py                 # paths relative to this folder
  python3 tools/make_timeline.py /Users/me/reel  # absolute paths, so the editor links media with no relinking

Writes:
  media/video/NN_<scene>.mp4             one clip per scene (1080x1920, 30 fps)
  timeline/reel_premiere_resolve.xml    FCP7 XML (Adobe Premiere Pro, DaVinci Resolve, Avid via import)
  timeline/reel_finalcut.fcpxml         FCPXML 1.10 (Final Cut Pro)
"""
import json, os, subprocess, sys, urllib.parse
from xml.sax.saxutils import escape

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FPS, TOTAL = 30, 832
BASE = sys.argv[1] if len(sys.argv) > 1 else None

# scene id, start (s), English on-screen text, transition into the next scene (as built into the clips)
SCENES = [
    ("need_ad", 0.00, "Need ad (zoom-settle, blur-out)", "blur out"),
    ("creatives_echo_payment_chain", 0.68, "Creatives (echo stack) / play card -> pause -> green square -> pill -> dash -> check / Payment sent R$0->R$91", "fade out to white"),
    ("then_youre_in_the", 2.30, "Then you're in the", "ground through grey to black"),
    ("right_place", 2.79, "right place (black, loader arc)", "blur out"),
    ("creatives_starting_at_price", 3.80, "Creatives / Starting at: / R$180,00 (green glow)", "dip to grey"),
    ("you_get_ads", 5.74, "You get ads (ghost phones)", "blur zoom-in exit"),
    ("with_editing", 6.62, "With editing", "shrink + blur"),
    ("cards_professional_dynamic_top_quality", 7.20, "Professional / Dynamic / Top quality (carousel)", "blur zoom-in exit"),
    ("all_in_apple_style", 9.46, "All in Apple style", "blur zoom-in exit"),
    ("exclusive_sound_effects", 10.50, "EXCLUSIVE / Sound effects (toggles)", "blur zoom-in exit"),
    ("script_card", 11.80, "Script by: <brand> + PDF", "blur zoom-in exit"),
    ("and_voiceover_included", 12.27, "and voiceover included (waveform)", "blur zoom-in exit"),
    ("to_make_your_project_even_more", 13.26, "To make your project / even more..", "dip to grey (in-clip)"),
    ("professional_echo_bubble", 14.62, "Professional (echo stack + bubble)", "blur zoom-in exit"),
    ("and_the_best_part", 15.43, "And the best part", "blur zoom-in exit"),
    ("imessage_finished_creative", 16.05, "iMessage: Uploading now.. / ALREADY? WOW / Finished_Creative.mp4", "shrink out"),
    ("affordable_price_quality_reliability", 18.30, "Affordable price / Quality / Reliability", "blur"),
    ("learn_more_button", 20.40, "Learn more (button + tap)", "blur zoom-in exit"),
    ("and_come_get_your_creative_made", 21.16, "And come get / your creative made (arrow)", "blur zoom-in exit"),
    ("ill_be_waiting_for_you_here", 22.56, "I'll be waiting for you here 👀", "cut"),
    ("logo_mark", 23.64, "Brand mark", "cut"),
    ("wordmark_end", 25.60, "Brand wordmark, fade to black", "end"),
]
SFX = sorted(f for f in os.listdir(os.path.join(ROOT, "media/sfx")) if f.endswith(".wav"))

def frames(sec): return round(sec * FPS)

def url(rel):
    if BASE:
        p = os.path.join(BASE, rel).replace("\\", "/")
        if not p.startswith("/"): p = "/" + p  # Windows drive paths become file:///C:/...
        return "file://localhost" + urllib.parse.quote(p)
    return urllib.parse.quote(rel)

def probe_frames_audio(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", path], capture_output=True, text=True).stdout
    return frames(float(json.loads(out)["format"]["duration"]))

# ---------- 1. cut scene clips ----------
clips = []
os.makedirs(os.path.join(ROOT, "media/video"), exist_ok=True)
for i, (sid, start, text, trans) in enumerate(SCENES):
    f0 = frames(start); f1 = frames(SCENES[i + 1][1]) if i + 1 < len(SCENES) else TOTAL
    rel = f"media/video/{i + 1:02d}_{sid}.mp4"
    if "--no-cut" not in sys.argv:
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", os.path.join(ROOT, "out/reel_silent.mp4"),
                        "-vf", f"select='between(n\\,{f0}\\,{f1 - 1})',setpts=N/FRAME_RATE/TB", "-frames:v", str(f1 - f0),
                        "-c:v", "libx264", "-preset", "slow", "-crf", "14", "-pix_fmt", "yuv420p", "-r", str(FPS), "-an",
                        os.path.join(ROOT, rel)], check=True)
    clips.append(dict(i=i + 1, id=sid, rel=rel, f0=f0, f1=f1, text=text, trans=trans))

audio = [
    dict(rel="media/audio/vo_english_48k.wav", name="English voiceover", track=1, start=0, enabled=True),
    dict(rel="media/audio/music_sfx_bed_48k.wav", name="Music + SFX bed (from original, voice removed)", track=2, start=0, enabled=True),
]
for a in audio:
    src = os.path.join(ROOT, a["rel"].replace("_48k", ""))
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", src, "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", os.path.join(ROOT, a["rel"])], check=True)
    a["len"] = min(probe_frames_audio(os.path.join(ROOT, a["rel"])), TOTAL)
for k, f in enumerate(SFX):  # sfx_04_03.09s_whoosh.wav  -> placed at 3.09 s minus the 0.2 s pre-roll each clip was cut with
    t = float(f.split("_")[2].rstrip("s"))
    audio.append(dict(rel="media/sfx/" + f, name=f[:-4], track=3 + k % 3, start=frames(max(0, t - 0.2)), enabled=False,  # 3 tracks: 1 s clips never overlap
                      len=probe_frames_audio(os.path.join(ROOT, "media/sfx", f))))

# ---------- 2. FCP7 XML ----------
def rate(): return "<rate><timebase>30</timebase><ntsc>FALSE</ntsc></rate>"
def vfile(c):
    return (f'<file id="file-{c["id"]}"><name>{os.path.basename(c["rel"])}</name><pathurl>{escape(url(c["rel"]))}</pathurl>{rate()}'
            f'<duration>{c["f1"] - c["f0"]}</duration><media><video><samplecharacteristics>{rate()}<width>1080</width><height>1920</height>'
            f'<pixelaspectratio>square</pixelaspectratio></samplecharacteristics></video></media></file>')
def afile(a, fid):
    return (f'<file id="{fid}"><name>{os.path.basename(a["rel"])}</name><pathurl>{escape(url(a["rel"]))}</pathurl>{rate()}'
            f'<duration>{a["len"]}</duration><media><audio><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate>'
            f'</samplecharacteristics><channelcount>2</channelcount></audio></media></file>')

v_items = "".join(
    f'<clipitem id="clip-{c["id"]}"><name>{c["i"]:02d} {escape(c["text"])}</name><enabled>TRUE</enabled><duration>{c["f1"] - c["f0"]}</duration>{rate()}'
    f'<start>{c["f0"]}</start><end>{c["f1"]}</end><in>0</in><out>{c["f1"] - c["f0"]}</out>{vfile(c)}'
    f'<comments><mastercomment1>{escape(c["text"])}</mastercomment1><mastercomment2>Transition out: {escape(c["trans"])}</mastercomment2></comments></clipitem>'
    for c in clips)

a_tracks = ""
for tr in (1, 2, 3, 4, 5):  # each stereo source spans two timeline tracks: left channel, then right channel
    for ch in (1, 2):
        items = ""
        for n, a in enumerate([x for x in audio if x["track"] == tr]):
            end = min(a["start"] + a["len"], TOTAL)
            links = "".join(f'<link><linkclipref>a{tr}-{n}-{c}</linkclipref><mediatype>audio</mediatype><trackindex>{(tr - 1) * 2 + c}</trackindex><clipindex>{n + 1}</clipindex></link>' for c in (1, 2))
            items += (f'<clipitem id="a{tr}-{n}-{ch}"><name>{escape(a["name"])}</name><enabled>{"TRUE" if a["enabled"] else "FALSE"}</enabled>'
                      f'<duration>{a["len"]}</duration>{rate()}<start>{a["start"]}</start><end>{end}</end><in>0</in><out>{end - a["start"]}</out>'
                      + (afile(a, f"af-{tr}-{n}") if ch == 1 else f'<file id="af-{tr}-{n}"/>')
                      + f'<sourcetrack><mediatype>audio</mediatype><trackindex>{ch}</trackindex></sourcetrack>{links}</clipitem>')
        a_tracks += f'<track><enabled>TRUE</enabled><outputchannelindex>{ch}</outputchannelindex>{items}</track>'

markers = "".join(f'<marker><name>{c["i"]:02d} {escape(c["text"])}</name><comment>{escape(c["trans"])}</comment><in>{c["f0"]}</in><out>-1</out></marker>' for c in clips)
xml = f'''<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE xmeml>
<xmeml version="5">
<sequence id="reel-en"><name>Reel English (OtoCriativo style)</name><duration>{TOTAL}</duration>{rate()}
<timecode>{rate()}<string>00:00:00:00</string><frame>0</frame><displayformat>NDF</displayformat></timecode>
{markers}
<media>
<video><format><samplecharacteristics>{rate()}<width>1080</width><height>1920</height><pixelaspectratio>square</pixelaspectratio><fielddominance>none</fielddominance></samplecharacteristics></format>
<track>{v_items}</track></video>
<audio><format><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate></samplecharacteristics></format>
<outputs><group><index>1</index><numchannels>2</numchannels><downmix>0</downmix><channel><index>1</index></channel><channel><index>2</index></channel></group></outputs>
{a_tracks}</audio>
</media></sequence></xmeml>
'''
os.makedirs(os.path.join(ROOT, "timeline"), exist_ok=True)
open(os.path.join(ROOT, "timeline/reel_premiere_resolve.xml"), "w").write(xml)

# ---------- 3. FCPXML 1.10 ----------
def d(n): return f"{n}/30s"
res = '<format id="fmt" name="FFVideoFormat1080x1920p30" frameDuration="1/30s" width="1080" height="1920" colorSpace="1-1-1 (Rec. 709)"/>'
for c in clips:
    res += (f'<asset id="v{c["i"]}" name="{escape(os.path.basename(c["rel"]))}" start="0s" duration="{d(c["f1"] - c["f0"])}" hasVideo="1" format="fmt" videoSources="1">'
            f'<media-rep kind="original-media" src="{escape(url(c["rel"]))}"/></asset>')
for n, a in enumerate(audio):
    res += (f'<asset id="au{n}" name="{escape(os.path.basename(a["rel"]))}" start="0s" duration="{d(a["len"])}" hasAudio="1" audioSources="1" audioChannels="2" audioRate="48000">'
            f'<media-rep kind="original-media" src="{escape(url(a["rel"]))}"/></asset>')
spine = ""
for k, c in enumerate(clips):
    inner = f'<marker start="0s" duration="1/30s" value="{escape(c["text"])}"/>'
    if k == 0:  # audio rides as connected clips under the first clip
        for n, a in enumerate(audio):
            lane = -a["track"]
            inner += (f'<asset-clip ref="au{n}" lane="{lane}" offset="{d(a["start"])}" name="{escape(a["name"])}" duration="{d(min(a["len"], TOTAL - a["start"]))}"'
                      f'{"" if a["enabled"] else " enabled=\"0\""} audioRole="{"dialogue" if a["track"] == 1 else ("music" if a["track"] == 2 else "effects")}"/>')
    spine += f'<asset-clip ref="v{c["i"]}" offset="{d(c["f0"])}" name="{c["i"]:02d} {escape(c["text"])}" duration="{d(c["f1"] - c["f0"])}" tcFormat="NDF">{inner}</asset-clip>'
fcpx = f'''<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE fcpxml>
<fcpxml version="1.10">
<resources>{res}</resources>
<library><event name="Reel English"><project name="Reel English (OtoCriativo style)">
<sequence format="fmt" duration="{d(TOTAL)}" tcStart="0s" tcFormat="NDF" audioLayout="stereo" audioRate="48k"><spine>{spine}</spine></sequence>
</project></event></library></fcpxml>
'''
open(os.path.join(ROOT, "timeline/reel_finalcut.fcpxml"), "w").write(fcpx)
json.dump(clips, open(os.path.join(ROOT, "timeline/scenes.json"), "w"), indent=1, ensure_ascii=False)
print(len(clips), "scene clips;", len(audio), "audio items; timelines written")
