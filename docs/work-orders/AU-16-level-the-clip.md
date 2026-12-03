# AU-16: level the clip's sound before the effects

> **Status 2026-12-03:** written by the main session (`docs/PLAN.md`, item 1). Touches loudness: `sn-reader` reads it first.

**Branch:** `au-16-level`, from `ccr-3336c323-o8d9o0`. **For:** the sound lane.

**Why.** The guard holds the output to the input's loudest 0.4-second window, with a floor of -30 dB. The CC0 clips
here average -41 to -47 dB. So every added sound is held to the level of quiet wind, and the listener has turned
their volume up to hear the clip. Levelling the clip first makes everything audible. The guard's promise stays: the
output is never louder than the (levelled) clip.

## Do

1. **`level(samples, rate) -> (samples, gain)`, in `sensorium/sound/guard.py` and the page.** One gain for the whole
   clip:
   - the gain that brings the clip's level to -23 dB;
   - no more than the gain that puts its largest sample at -1 dB;
   - no more than +24 dB;
   - never below 1.
   - The clip's level is the mean power of its 400 ms blocks above -70 dB (a simple gate, so that silence does not
     count).
2. **The command line:** `--level` on `render` (off by default, so that intensity 0 stays the input) levels the
   input's sound before `render_sound`, and the caps are worked out from the levelled sound.
3. **The page:** a tick box "Level the sound", on by default and remembered. With it on, the page always plays the
   levelled track, at every intensity, and the caps come from it. With it off, the page plays as today.
   Save video writes what is heard.
4. `docs/SOUND.md` (the guard's section), `web/README.md` ("Sound"), `CLAUDE.md` (the loudness rule names the
   levelling), `docs/TESTS.md`.

## Checks

- A clip at -45 dB comes out at -23 dB; a clip whose peak is already at -2 dB is not raised; a loud clip is not
  lowered.
- With levelling, every render is still under caps worked out from the levelled input (the guard tests, run on
  levelled input).
- The page's gain equals the Python's to 1e-9.
- Break check: let the gain pass +24 dB, and a test must fail.
