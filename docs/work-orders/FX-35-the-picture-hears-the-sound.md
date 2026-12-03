# FX-35: any picture parameter can follow the sound

> **Status 2026-12-03:** written by the main session (`docs/PLAN.md`, item 6). Changes the profile format and the render loop: `sn-reader` reads it first, and the lane asks `sn-adviser` if its design differs from this one.

**Branch:** `fx-35-hears`, from `ccr-3336c323-o8d9o0`, after AU-13. **For:** the deliriant lane (AU-13 runs the
other way, picture to sound).

**Why.** Synaesthesia (<https://effectindex.com/effects/synaesthesia>) is among the most reported psychedelic
effects, and it is what makes a replication feel alive: the surfaces breathe with the music, and colour bursts
come on each new sound. Today every wave has its own period and the picture ignores what is heard.

## Do

1. **A third part of a parameter's entry, beside `curve` and `waves`:**

   ```json
   "vividness": {"curve": [[0, 0], [1, 0.5]],
                 "hears": [{"feature": "onset", "depth": [[0, 0], [0.5, 0.1], [1, 0.25]]}]}
   ```

   - The value at a frame is the curve plus its waves plus, for each `hears`, the depth at the intensity times the
     feature at the frame's seconds, held to the parameter's range.
   - At most 2 `hears` a parameter. `depth` may be below 0.
2. **Four features of the input's sound** (before any sound effect, after AU-16's levelling if that is on), each
   from 0 to 1, worked out 100 times a second in float64, the same in Python and in the page:
   - `level`: the loudness of 50 ms blocks, set between the clip's 10th and 99th percentile in dB and smoothed
     over 100 ms.
   - `onset`: the rise of block energy over its recent mean, falling back over 0.3 seconds.
   - `low`: the level under 300 Hz, set and smoothed as `level` is.
   - `high`: the level over 2.5 kHz, set and smoothed as `level` is.
   - A clip with no sound, or a still, has every feature at 0.
3. **The renders.**
   - Python: `render` reads the input's sound once when any parameter `hears`, and hands each effect's values the
     features at the frame's seconds. A frame between two feature samples takes the straight line between them.
   - The page: the sound worker works out the features from the decoded samples and posts them. The draw reads
     them at the video's time.
4. **Flashing.** `sensorium check` warns when `hears` is on a parameter of an effect in `docs/EFFECTS.md`,
   "Effects that can flash", or on any brightness or contrast parameter. The render's flash count and the page's
   guard hold the rest.
5. **A test profile `tests/profiles/hears.json`:** colour-enhancement's `vividness` and drifting's `amount` hearing
   `onset` and `level`. Its hashes, after the frames are looked at. Profile docs in `docs/PROFILES.md`.

## Checks

- A profile without `hears` gives the same hashes as before. Repeatable. Intensity 0 unchanged.
- The page's features equal the Python's within 1e-9.
- On the synthetic clip with a click at 2 seconds, `onset` is above 0.9 within 30 ms of the click and under 0.4
  by 0.5 seconds after it.
- Break check: read the features 0.1 s late in the page, and the held-to-Python test must fail.
