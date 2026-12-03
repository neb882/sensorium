# AU-15: the comb, the echo and the room keep the sound's level

> **Status 2026-12-03:** written by the main session (`docs/PLAN.md`, item 2). Touches loudness: `sn-reader` reads it first.

**Branch:** `au-15-keep-level`, from `ccr-3336c323-o8d9o0`. **For:** the deliriant lane.

**Why.** Measured on 2026-12-03: on `out/au08/room.mkv`, ketamine-draft at intensity 1 is 13.2 dB under its input,
with the comb at -5.1 dB and the room at -4.7 dB on their own. Its intended suppression is only -3.5 dB. Each part's
weights add up to at most 1, so that no sample can be larger than the input's largest. That holds the peaks, and
on broadband sound it costs the average level. The loudness guard holds every output anyway.

## Do

1. **`keep` on `auditory-distortion` (0 to 1, default 0: today's samples), Python and page.** At 1, the comb's, the
   echo's and the room's changed copies are each scaled so that their power for white noise equals their input's.
   - The comb and the echo have closed forms in their feedback.
   - The room's is the energy of its impulse response at the current `decay` and `damping`: work it out once for
     each setting met, and say in the docstring how.
   - The waver is left as it is. The guard then holds the peaks.
2. **`docs/drafts/ketamine-32.json`:** ketamine-31 with `keep` 1, retuned so that at intensity 1 its level is 3 to 5
   dB under the input on `out/au08/room.mkv` and `out/clips/bertram-snowfall.mp4`. Video 1's ketamine state is
   about 4 dB under its opening (`docs/REFERENCES.md`). Its muffling and comb stay plain. Copy it to the page.
3. Docstring ("No louder by itself" becomes what is true), `docs/SOUND.md`, `web/sound-effects.json` by the command,
   `docs/TESTS.md`.

## Checks

- At `keep` 1, each part alone at its top leaves the level of white noise and of the room clip within 1.5 dB of
  the input.
- `keep` 0 gives today's samples bit for bit. The page is held to the Python; under the caps.
- Break check: drop the room's scale, and the level test must fail.
- Report the guard's gains (`level_gain`, `peak_gain`) for ketamine-32 at 1 on both clips.
