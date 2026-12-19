# Generates the English voiceover for the reel, one line per original Portuguese line, and word timestamps.
import json, soundfile as sf, numpy as np, librosa, sys
from kokoro_onnx import Kokoro
M=sys.argv[1]; k=Kokoro(M+"/kokoro-v1.0.onnx",M+"/voices-v1.0.bin")
L=[(0.0,2.3,"Need ad creatives, and want to pay less?"),(2.3,3.8,"Then you're in the right place."),
(3.8,9.1,"Creatives, starting at just 180. You get ads with editing that's professional, dynamic, and top quality."),
(9.1,13.1,"All in Apple style, with exclusive sound effects, script and voiceover included,"),
(13.1,15.5,"to make your project even more professional."),(15.5,18.3,"And the best part? Your creative is ready in just two days."),
(18.3,20.4,"Affordable price, quality and reliability."),(20.4,22.6,"Tap Learn More, and come get your creative made."),(22.6,24.6,"I'll be waiting for you here.")]
out=24000; full=np.zeros(int(28*out),np.float32); end=-1; lines=[]
for i,(s,e,t) in enumerate(L,1):
    a,_=k.create(t,voice="af_heart",speed=1.15,lang="en-us"); a,_=librosa.effects.trim(a,top_db=40)
    start=max(s,end+0.08); slot=max(0.5,e-start-0.1); d=len(a)/out; r=min(1.12,d/slot) if d>slot else 1.0
    if r>1: a=librosa.effects.time_stretch(a,rate=r)
    end=start+len(a)/out; p=int(start*out); full[p:p+len(a)]+=a
    lines.append(dict(i=i,start=round(start,3),end=round(end,3),text=t,speed=round(r,3)))
full/=np.abs(full).max()/0.9; sf.write("media/audio/vo_english.wav",full,out)
from faster_whisper import WhisperModel
m=WhisperModel("small",device="cpu",compute_type="int8")
segs,_=m.transcribe(librosa.load("media/audio/vo_english.wav",sr=16000)[0],language="en",word_timestamps=True)
words=[dict(w=w.word.strip(),s=round(w.start,2),e=round(w.end,2)) for sg in segs for w in sg.words]
json.dump(dict(lines=lines,words=words),open("src/vo_timing.json","w"),indent=1)
for l in lines: print(l)
print(" ".join(f"{w['w']}@{w['s']}" for w in words))
