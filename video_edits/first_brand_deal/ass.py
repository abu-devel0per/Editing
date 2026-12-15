import json,re
W=json.load(open("final_words.json"))
for x in W:
    if x["w"]=="$400": x["w"]="$400."
    if x["w"]=="thinking": x["w"]="thinking,"
CUTS=[2.40,4.37,6.37,8.34,9.88,15.65,20.65,23.09,28.26]
KEY={"$400.","HOLY","CRAP,","SIX-FIGURE","DREAM","BRANDS","BIG","FOLLOWING","100%.","BALLS","MONEY","QUALITY"}
def ts(t):
    t=max(t,0);h=int(t//3600);m=int(t%3600//60);s=t%60;return f"{h}:{m:02d}:{s:05.2f}"
# chunking
chunks=[];cur=[]
for i,x in enumerate(W):
    if cur and (len(cur)>=3 or sum(len(c["w"]) for c in cur)+len(x["w"])>15 or any(cur[-1]["e"]<=c<=x["s"]+0.05 for c in CUTS) or x["s"]-cur[-1]["e"]>0.35):
        chunks.append(cur);cur=[]
    cur.append(x)
    if re.search(r"[.?!,]$",x["w"]): chunks.append(cur);cur=[]
if cur: chunks.append(cur)
hdr="""[Script Info]
ScriptType: v4.00+
PlayResX: 720
PlayResY: 1280
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Inter Display Black,72,&H00FFFFFF,&H00FFFFFF,&H00000000,&H90000000,-1,0,0,0,100,100,0,0,1,5,3,5,30,30,0,1
Style: Hook,Inter Display ExtraBold,46,&H00101010,&H00101010,&H00FFFFFF,&H00FFFFFF,-1,0,0,0,100,100,0,0,3,16,0,8,40,40,70,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
ev=[]
YEL="&H0000D7FF&";GRN="&H007AFF3C&"
for ci,ch in enumerate(chunks):
    end=ch[-1]["e"]+0.12
    nxt=chunks[ci+1][0]["s"] if ci+1<len(chunks) else end+0.5
    end=min(max(end,ch[-1]["s"]+0.3),nxt)
    for wi,w in enumerate(ch):
        s=w["s"] if wi else w["s"]
        e=ch[wi+1]["s"] if wi+1<len(ch) else end
        parts=[]
        for wj,v in enumerate(ch):
            t=v["w"].upper().rstrip(",.?") if not v["w"].endswith("%.") else v["w"].upper().rstrip(".")
            if v["w"]=="$400.": t="$400"
            if wj==wi: parts.append(r"{\c"+YEL+r"\fscx112\fscy112}"+t+r"{\r}")
            elif v["w"].upper() in KEY or v["w"].upper().rstrip(",.") in KEY: parts.append(r"{\c"+GRN+"}"+t+r"{\r}")
            else: parts.append(t)
        pop=r"{\fscx85\fscy85\t(0,90,\fscx100\fscy100)}" if wi==0 else ""
        ev.append(f"Dialogue: 0,{ts(s)},{ts(e)},Cap,,0,0,0,,{{\\pos(360,800)}}{pop}"+" ".join(parts))
ev.append(r"Dialogue: 1,0:00:00.00,0:00:04.30,Hook,,0,0,0,,{\fad(150,200)\fscx80\fscy80\t(0,150,\fscx100\fscy100)}OUR FIRST BRAND DEAL\NPAID US HOW MUCH?")
open("captions.ass","w").write(hdr+"\n".join(ev)+"\n")
for ch in chunks: print(f"{ch[0]['s']:.2f} "+" ".join(c["w"] for c in ch))
