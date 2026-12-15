import subprocess
F="/root/.claude/uploads/7aaef555-6724-5984-900a-ad20f9de733e/31b45337-118048.mp4"
D=35.5689
C=[0,2.40,4.37,6.37,8.34,9.88,15.65,20.65,23.09,28.26,D+1]
push="+".join(f"between(it,{a},{b-0.001})*0.05*(it-{a})/{b-a}" for a,b in zip(C,C[1:]))
P=[(5.20,6.37,.16),(12.40,13.10,.14),(18.70,20.65,.10),(25.60,26.65,.10),(28.55,29.20,.12),(32.45,33.25,.16)]
punch="+".join(f"between(it,{a},{b})*{z}" for a,b,z in P)
z=f"1+{push}+{punch}"
vf=(f"scale=1440:2560:flags=lanczos,"
    f"zoompan=z='{z}':x='iw/2-(iw/zoom/2)':y='ih*0.42-(ih/zoom*0.42)':d=1:s=720x1280:fps=30000/1001,"
    "eq=contrast=1.06:saturation=1.12:gamma=0.98,unsharp=5:5:0.4,"
    "ass=captions.ass,"
    f"drawbox=x=0:y=ih-8:w='iw*t/{D}':h=8:color=0xFFD700@0.95:t=fill,format=yuv420p")
cmd=["ffmpeg","-v","error","-stats","-y","-i",F,"-vf",vf,
     "-af","highpass=f=70,acompressor=threshold=-20dB:ratio=2.5:attack=10:release=150,loudnorm=I=-14:TP=-1.5:LRA=9",
     "-c:v","libx264","-preset","slow","-crf","18","-profile:v","high","-c:a","aac","-b:a","192k","-ar","48000","-movflags","+faststart",
     "/home/user/Editing/edited_first_brand_deal.mp4"]
subprocess.run(cmd,check=True)
