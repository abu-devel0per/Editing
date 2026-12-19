# English reel: recreation of the OtoCriativo-style ad

A 27.7 s vertical reel (1080×1920, 30 fps) that rebuilds the Portuguese OtoCriativo ad shot for shot in English: same scenes, elements, word-by-word text style and transitions, timed to a new English voiceover.

## Open it in your editor

| Editor | File |
|---|---|
| Adobe Premiere Pro, DaVinci Resolve | `timeline/reel_premiere_resolve.xml` (File → Import) |
| Final Cut Pro | `timeline/reel_finalcut.fcpxml` (File → Import → XML) |

Keep the `timeline/` and `media/` folders side by side. The XML uses paths relative to this folder: if your editor shows the media as offline, point it at any file in `media/` and it finds the rest by name.
To write absolute paths instead (Final Cut needs these), run `python3 tools/make_timeline.py --no-cut "/full/path/to/reel_otocriativo_en"`.

### What's on the timeline

| Track | Content |
|---|---|
| V1 | 23 scene clips (`media/video/NN_<scene>.mp4`), cut on the original's scene changes. Each clip already contains its own animation and its transition out (blur zoom, grey dip, shrink). A marker at every scene names its English text. |
| A1–A2 | English voiceover (`media/audio/vo_english_48k.wav`) |
| A3–A4 | Music and sound-effects bed from the original, with the Portuguese voice removed (`music_sfx_bed_48k.wav`) |
| A5–A10 | The 19 sound effects as separate clips at their original moments, **switched off**: the bed already contains them. Turn them on only if you replace the bed with clean music. |

`out/REEL_english_final.mp4` is the finished reel with sound. `out/compare_original_vs_english.mp4` plays the original and the English version side by side.

## Scenes

| # | Time | English on screen | Original (PT) | Transition out |
|---|---|---|---|---|
| 01 | 0:00.00 | Need ad | Tá precisando | blur zoom |
| 02 | 0:00.45 | Ad creatives (echo stack + pause card) | Criativos | blur zoom |
| 03 | 0:01.05 | Payment sent · R$11→R$91 · About this transaction | Pix enviado · Sobre a transação | blur zoom |
| 04 | 0:02.25 | Then you're in the | Então você chegou no | dip to dark grey |
| 05 | 0:02.79 | right place (black, loader arc) | lugar certo | blur out |
| 06 | 0:03.80 | Creatives · Starting at: · R$180,00 (green glow, grid) | Criativos · A partir de: · R$180,00 | dip to grey |
| 07 | 0:05.74 | You get ads (ghost phones) | Você garante anúncios | blur zoom |
| 08 | 0:06.62 | With editing | Com edição | shrink + blur |
| 09 | 0:07.20 | Professional · Dynamic · Top quality (carousel, 66→80 SALES) | Profissional · Dinâmica · Extrema qualidade (VENDAS) | blur zoom |
| 10 | 0:09.46 | All in Apple style | Tudo no estilo Apple | blur zoom |
| 11 | 0:10.50 | EXCLUSIVE · Sound effects (toggles) | Efeitos sonoros exclusivos | blur zoom |
| 12 | 0:11.80 | Script by: Abu · PDF | Roteiro por: OtoCriativo · PDF | blur zoom |
| 13 | 0:12.27 | and voiceover included (waveform) | e narração já inclusos | blur zoom |
| 14 | 0:13.26 | To make your project / even more.. | Pra deixar o seu projeto ainda mais.. | dip to grey |
| 15 | 0:14.62 | Professional (echo stack + speech bubble) | Profissional | blur zoom |
| 16 | 0:15.43 | And the best part | E o melhor | blur zoom |
| 17 | 0:16.05 | iMessage: Uploading now.. · ALREADY? WOW · Finished_Creative.mp4 | Upando agr.. · MAIS JÁ? OXE · Criativo Completo.mp4 | shrink out |
| 18 | 0:18.30 | Affordable price 💸 · Quality ✅ · Reliability 🔒🔑 | Preço acessível · Qualidade · Segurança | blur |
| 19 | 0:20.40 | Learn more (button, ring, tap) | Saiba mais | blur zoom |
| 20 | 0:21.16 | And come get / your creative made (arrow) | E venha fazer o seu criativo | blur zoom |
| 21 | 0:22.56 | I'll be waiting for you here 👀 | Tô te esperando aqui 👀 | cut |
| 22 | 0:23.64 | Brand mark | OtoCriativo eyes logo | cut |
| 23 | 0:25.60 | Brand wordmark, fade to black | OtoCriativo | end |

## Change the text, brand or price

The animation is an HTML page (`src/reel.html`); `src/config.js` holds the brand name, currency, price and payment amounts. After editing:

```bash
node tools/render.cjs video          # renders out/reel_silent.mp4 (about 40 s)
python3 tools/make_timeline.py       # re-cuts the scene clips and rewrites both XML files
```

`node tools/render.cjs stills 1.5,7.7,20.9` renders single frames to `out/stills/` for a quick look.
The voiceover comes from `tools_vo.py` (needs the Kokoro TTS model files; it also rewrites `src/vo_timing.json`, the word timings the text follows).

## Notes

- Brand: the original creator's name and eyes logo are replaced with the wordmark "Abu" and a neutral two-eye mark. Change `brand` in `src/config.js`.
- Price: kept as R$180,00 to match the original. Set `currency`, `price` and `cents` in `src/config.js` for another market. The voiceover says "starting at just 180" with no currency word.
- Voiceover line 3 is reworded from the earlier kit ("…ads with editing that's professional, dynamic, and top quality") so the spoken order matches the order the cards appear.
- Fonts: Urbanist (close to the original's geometric sans) and Noto Color Emoji, both bundled in `src/fonts/` under the SIL Open Font License.
