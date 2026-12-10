# LUMÉ — "I almost didn't post this…" (AI UGC)

**Fictional skincare brand · AI-generated creator content · 9:16 social**

One AI creator, one moisturiser jar, kept consistent across every shot, cut into creator-native ads for paid social.

## Deliverables
| File | What |
|---|---|
| `video/lume_testimonial_15s_captioned.mp4` | Selfie testimonial with word-timed burned-in captions |
| `video/lume_testimonial_15s_clean.mp4` | Same cut, no captions (for platform captions or dubbing) |
| `video/lume_hookA_almost-didnt-post.mp4` | Hook A: confession opener |
| `video/lume_hookB_pov-skin.mp4` | Hook B: "POV: your skin finally stops fighting you" over the skin close-up |
| `video/lume_hookC_one-jar.mp4` | Hook C: "the one jar I'd save in a fire" over the application shot |
| `video/lume_grwm_12s.mp4` | Get-ready-with-me cut to a beat with on-screen text |
| `statics/static_01_day14_4x5.jpg`, `static_02_onejar_4x5.jpg` | Creator-style statics |

## Pipeline
1. **Character + product lock:** one FLUX.2 creator portrait and one product shot, passed as image references into every start frame.
2. **Start frames:** 8 FLUX frames showing the moment *before* each action (`flow-kit/`).
3. **Motion + voice:** Google Flow frames-to-video with the spoken line in the prompt. All 4 lines came out word-perfect, so the native voice was kept.
4. **Edit:** speech-tight trims, a J-cut to the application B-roll ("…morning and night"), and captions timed from an ElevenLabs Scribe transcript. Lo-fi bed under the voice; a 110 bpm beat for the GRWM.

## What changed from KINETIK (prompt lessons applied)
"Before" start frames, one 4-second action and then "holds still", locked cameras, no jar handling. Result: all 8 clips were usable on the first try, with no hidden cuts, no melting faces and no invented logos. See `../FLOW_PROMPT_LESSONS.md`.
