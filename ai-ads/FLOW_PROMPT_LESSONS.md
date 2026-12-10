# Flow prompt lessons (applied to every kit from Campaign 3 on)

Learned from reviewing the KINETIK clips (Dec 2026, cheapest Flow model, 720p, 9:16).

## What went wrong, and the fix

| # | Problem seen | Fix for next kits |
|---|---|---|
| 1 | **Start frame already showed the end state.** Shot 1 was meant to "slam down", but the start frame had the shoe already on the ground, so there was no fall: just dust. | The start frame must show the *before* state (object in mid-air, product closed, model not yet turned). Or use the start frame as the **end frame** and an empty scene as the first frame. |
| 2 | **Only the first ~3 s are usable.** After about 3 s the model "runs out of action": the shoe slid, the crowd dissolved into an empty plaza. | Write **one action that fills about 4 s**, then a hold: "…then the camera holds steady, everyone stays in place." Plan the edit around 2–3 s per shot. Never rely on seconds 5–10. |
| 3 | **Crowds vanish or melt.** People faded out of shot 2. | Add "the same people stay in frame the whole time, nobody disappears". Prefer fewer, larger people in the foreground over big crowds. |
| 4 | **Invented brand-like logo + hidden cut.** Shot 3 grew a zigzag "N"-style side mark and cut to a different shoe at 5 s. | Prompt: "one continuous shot, no cuts, no scene change. Plain side panels with no letters, no symbols, no logos". Keep camera moves short (one move, not "tilt up to the laces"). Drop any clip with a lookalike real-brand mark. |
| 5 | **Small product details change** (lace pattern and upper lines morph). | Keep the product medium or small in frame for moving shots; use stills (FLUX, reference-locked) for close-ups instead of video. |
| 6 | **Drone and slow camera moves work best.** Shot 4 was clean from start to end. | Favour smooth, single-direction camera moves (drone rise, slow dolly, locked-off tripod). Avoid "handheld shaking": the model turns it into warping. Add camera shake in the edit instead. |
| 7 | Flow adds a small sparkle watermark at bottom right. | Leave it (it's AI disclosure). Keep important framing away from the bottom-right corner. |

## Prompt template (use for Campaign 3–5)

```
[Shot type, lens], one continuous shot, no cuts.
START: [what is in the first frame, matching the uploaded start frame exactly].
ACTION (first 4 seconds): [one clear action].
THEN: the camera holds steady and everyone stays in place until the end.
Camera: [one smooth move OR locked-off tripod]. Realistic, [light].
The [product] keeps exactly the same shape, colours and label. The same people stay in frame the whole time.
No text, no letters, no logos, no captions, no scene change.
```

## UGC-specific (LUMÉ)
- Talking-head: start frame is the creator mid-sentence, phone at arm's length. Prompt "locked selfie framing, natural blinking, small head movements" and keep each line ≤ 4 s.
- **Lip sync works (tested on LUMÉ):** put the exact spoken line in the prompt (she says: "…") and keep it under 4 s. All 4 lines came out word-perfect, with the speech landing between about 0.8 s and 4.2 s, so the native Flow voice was kept. Transcribe (ElevenLabs Scribe) to get word timings for captions.
- Product in hand: hold the jar still at chest height; no opening, twisting or squeezing (hands and packaging warp).

## Results log
- **KINETIK (v1 prompts):** 2 of 4 clips usable for about 3 s each, 1 dropped (invented logo), 1 fully clean.
- **LUMÉ (template above):** 8 of 8 clips usable on the first try. Faces, jar and label stayed stable; every clip held still after the action, which makes trimming easy. Keep using this template.
- Remaining small issue: Flow clips include pauses inside a line (e.g. "Two weeks of this. … Morning and night."). Cover them with a J-cut to B-roll or a jump cut.
