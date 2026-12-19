# English reel: recreation of the OtoCriativo-style ad

A 27.7 s vertical reel (1080×1920, 30 fps) that rebuilds the Portuguese OtoCriativo ad shot for shot in English: same scenes, elements, word-by-word text style and transitions, timed to a new English voiceover.

## Open it in Alight Motion

`alight/AbuReel.zip` holds one folder, `AbuReel`, with:

| File | What it is |
|---|---|
| `Reel_English_Abu.xml` | the Alight scene: 115 native text layers + 1 elements video layer + 2 audio layers |
| `abu_reel_elements.mp4` | every moving element of the reel (cards, coins, icons, backgrounds, ground changes), with the text left out |
| `abu_reel_voiceover.mp3` | English voiceover |
| `abu_reel_music_sfx.mp3` | original music + sound effects |

Every word on screen is a real Alight text layer (Poppins, from Alight's own font list): you can retype it, recolour it or
move it. Each one has its own keyframes for position, scale, rotation, opacity and colour, plus a Gaussian Blur effect
where the word blurs in or out. They were sampled frame by frame from the animation, so the timing matches the video.
The text sits on top of the elements video. Five faint echo copies ("Creatives" ×3 behind the play card and the last
"Professional" behind the speech bubble) pass behind an element, so they stay part of the elements video.

1. On the phone, extract `AbuReel.zip` into **Internal storage → Download**, so the files sit in
   `Download/AbuReel/` (full path `/storage/emulated/0/Download/AbuReel/`). Keep the file names unchanged.
2. In Alight Motion, import `Download/AbuReel/Reel_English_Abu.xml`.
3. The XML points its media at `file:///storage/emulated/0/Download/AbuReel/<file>`. If Alight still marks the video or
   an audio layer as missing, relink it once: select the layer, then **Color & Fill → Media** (for audio, the layer's
   media/replace option), and pick the file with the same name from `Download/AbuReel`. There are only 3 media files.

`alight/Reel_English_Abu.xml` is a copy of the same XML.
Rebuild after changing the animation:
`node tools/render.cjs video && node tools/export_alight.cjs && python3 tools/make_alight_xml.py && python3 tools/make_timeline.py`.

## Open it in a desktop editor

| Editor | File |
|---|---|
| Adobe Premiere Pro, DaVinci Resolve | `timeline/reel_premiere_resolve.xml` (File → Import) |
| Final Cut Pro | `timeline/reel_finalcut.fcpxml` (File → Import → XML) |

Keep the `timeline/` and `media/` folders side by side. The XML uses paths relative to this folder: if your editor shows the media as offline, point it at any file in `media/` and it finds the rest by name.
To write absolute paths instead (Final Cut needs these), run `python3 tools/make_timeline.py --no-cut "/full/path/to/reel_otocriativo_en"`.

### What's on the timeline

| Track | Content |
|---|---|
| V1 | 22 scene clips (`media/video/NN_<scene>.mp4`), cut on the original's scene changes. Each clip already contains its own animation and its transition out (blur zoom, grey dip, shrink). A marker at every scene names its English text. |
| A1–A2 | English voiceover (`media/audio/vo_english_48k.wav`) |
| A3–A4 | Music and sound-effects bed from the original, with the Portuguese voice removed (`music_sfx_bed_48k.wav`) |
| A5–A10 | The 19 sound effects as separate clips at their original moments, **switched off**: the bed already contains them. Turn them on only if you replace the bed with clean music. |

`out/REEL_english_final.mp4` is the finished reel with sound. `out/compare_original_vs_english.mp4` plays the original and the English version side by side.

## Scenes

| # | Time | English on screen | Original (PT) | Transition out |
|---|---|---|---|---|
| 01 | 0:00.00 | Need ad (zoom-settle 157%→100%, slow shrink) | Tá precisando | blur out |
| 02 | 0:00.68 | Creatives echo stack · play card → pause → green square → pill → dash → check · Payment sent R$0→R$91 · About this transaction | Criativos · Pix enviado · Sobre a transação | fade to white |
| 03 | 0:02.30 | Then you're in the | Então você chegou no | ground through grey to black |
| 04 | 0:02.79 | right place (black, loader arc) | lugar certo | blur out |
| 05 | 0:03.80 | Creatives · Starting at: · R$180,00 (green glow, grid) | Criativos · A partir de: · R$180,00 | dip to grey |
| 06 | 0:05.74 | You get ads (ghost phones) | Você garante anúncios | blur zoom |
| 07 | 0:06.62 | With editing | Com edição | shrink + blur |
| 08 | 0:07.20 | Professional · Dynamic · Top quality (carousel, 66→80 SALES) | Profissional · Dinâmica · Extrema qualidade (VENDAS) | blur zoom |
| 09 | 0:09.46 | All in Apple style | Tudo no estilo Apple | blur zoom |
| 10 | 0:10.50 | EXCLUSIVE · Sound effects (toggles) | Efeitos sonoros exclusivos | blur zoom |
| 11 | 0:11.80 | Script by: Abu · PDF | Roteiro por: OtoCriativo · PDF | blur zoom |
| 12 | 0:12.27 | and voiceover included (waveform) | e narração já inclusos | blur zoom |
| 13 | 0:13.26 | To make your project / even more.. | Pra deixar o seu projeto ainda mais.. | dip to grey |
| 14 | 0:14.62 | Professional (echo stack + speech bubble) | Profissional | blur zoom |
| 15 | 0:15.43 | And the best part | E o melhor | blur zoom |
| 16 | 0:16.05 | iMessage: Uploading now.. · ALREADY? WOW · Finished_Creative.mp4 | Upando agr.. · MAIS JÁ? OXE · Criativo Completo.mp4 | shrink out |
| 17 | 0:18.30 | Affordable price 💸 · Quality ✅ · Reliability 🔒🔑 | Preço acessível · Qualidade · Segurança | blur |
| 18 | 0:20.40 | Learn more (button, ring, tap) | Saiba mais | blur zoom |
| 19 | 0:21.16 | And come get / your creative made (arrow) | E venha fazer o seu criativo | blur zoom |
| 20 | 0:22.56 | I'll be waiting for you here 👀 | Tô te esperando aqui 👀 | cut |
| 21 | 0:23.64 | Brand mark | OtoCriativo eyes logo | cut |
| 22 | 0:25.60 | Brand wordmark, fade to black | OtoCriativo | end |

## Change the text, brand or price

The animation is an HTML page (`src/reel.html`); `src/config.js` holds the brand name, currency, price and payment amounts. After editing:

```bash
node tools/render.cjs video          # renders out/reel_silent.mp4 (about 40 s)
python3 tools/make_timeline.py       # re-cuts the scene clips and rewrites both XML files
```

`node tools/render.cjs stills 1.5,7.7,20.9` renders single frames to `out/stills/` for a quick look.
The voiceover comes from `tools_vo.py` (needs the Kokoro TTS model files; it also rewrites `src/vo_timing.json`, the word timings the text follows).

## Motion rules used (from the OtoCriativo reference, measured at 30 fps)

- **Word arrival:** a word appears at about 60% size, raised and faint, pops to 108% while dropping onto the line, settles by frame 7, and its grey hands over to ink when the next word lands. The whole line keeps shrinking slowly while it holds.
- **Zoom-settle:** 157% → 100% in 6 frames, blur 12 → 0 and opacity 35% → 100% in 5, then a slow shrink; blur-out exit in 4 frames.
- **Object chain:** frames 21–69 match the original frame for frame, including the counter climbing 2 to 4 per frame and coins at three depths.
- **Pop:** 37% → 130% in 5 frames, back to 100% in 6, falling into place as it grows (bubbles, emoji circles, check, logo).
- **Speech-bubble swing:** −13°, +17° peak, −2°, rest, with a 2-frame 3D flip and a sideways slide.
- **Wave settle** on "Creatives" and **letter rise** on "And the best part" (one letter per frame).
- **Grounds change through grey** (white → mid grey → dark grey → black in 4 frames) instead of flashes.

## Notes

- Brand: the original creator's name and eyes logo are replaced with the wordmark "Abu" and a neutral two-eye mark. Change `brand` in `src/config.js`.
- Price: kept as R$180,00 to match the original. Set `currency`, `price` and `cents` in `src/config.js` for another market. The voiceover says "starting at just 180" with no currency word.
- Voiceover line 3 is reworded from the earlier kit ("…ads with editing that's professional, dynamic, and top quality") so the spoken order matches the order the cards appear.
- Fonts: Poppins (close to the original's geometric sans, and one of Alight Motion's built-in fonts, so the text layers match) and Noto Color Emoji, both bundled in `src/fonts/` under the SIL Open Font License.
