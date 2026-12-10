# KINETIK — "Drop 07 lands" (FOOH)

**Fictional sneaker brand · fake out-of-home (FOOH) social ad · AI-generated**

A giant sneaker crashes into a city plaza at golden hour, the crowd films it, and a drone pulls back to reveal the drop.

## Deliverables
| File | Format |
|---|---|
| `video/kinetik_fooh_12s_9x16.mp4` | 12.7 s hero FOOH film, 1080×1920, music + SFX + VO |
| `statics/billboard_4x5.jpg` | Billboard mockup |
| `statics/colourway_volt/ice/ember_1x1.jpg` | 3-colourway statics |
| `statics/carousel_01–05.jpg` | 5-slide carousel (4:5) |
| `process/kinetik_process_16x9.jpg` | "How it was made" breakdown |

## Pipeline
1. **Product lock:** one FLUX.2 reference sneaker (no lookalike marks), reused as an image reference for every scene and colourway.
2. **Start frames:** FLUX composites of the shoe in the plaza, one per shot (`flow-kit/`).
3. **Motion:** Google Flow frames-to-video, 720p 9:16, one take per shot.
4. **Edit:** kept the best 2–4 s of each clip. Hard cut from an empty plaza onto the impact, with a flash frame and camera shake added in the edit. Crowd reaction, then a drone reveal sped up 1.25×. End card.
5. **Sound:** ElevenLabs music (trap, 112 bpm), impact and crowd SFX, voiceover.

## Edit decisions
- Shot 1: used 0–2.6 s (impact + dust); the shoe drifts afterwards.
- Shot 2: used 0.2–3.0 s; the crowd dissolves after 3 s.
- Shot 3: **dropped**. It invented a brand-like side logo and cut to a different shoe.
- Shot 4: used in full (clean drone move).

Lessons fed into later kits: see `../FLOW_PROMPT_LESSONS.md`.
