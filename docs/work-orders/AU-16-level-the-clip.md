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

## Settled by the sound lane after `sn-reader` (2026-12-03)

The reader found what the order left open. The lane settles it so:

1. **What levelling is.** Levelling is a change of volume, the same as the listener turning their own knob, not an
   effect. The rule "intensity 0 is the input unchanged" holds for every profile's effects: with levelling off the
   page and the command line give the input itself at intensity 0, as now. With the page's box on (the main
   session's order: on by default, at every intensity), intensity 0 gives the levelled input, with no effect applied.
   Say this in `CLAUDE.md`'s rule and in `web/README.md`, and change the page tests that assert the old behaviour at
   intensity 0 with the box on (`web/tests/sound-page.test.mjs`) to assert the levelled input; keep a test that with
   the box off the page plays the element's own sound as now. The page's `SoundPlayer.active` covers levelling.
2. **The gain, exactly.** Blocks of `round(0.4 * rate)` samples, side by side, not overlapping; the last part block is
   dropped unless the clip is shorter than one block, when the whole clip is one block. A block's power is the mean of
   the squares over its samples and all channels together. Blocks whose power is above -70 dB of full scale are kept;
   the level is the mean of their powers, in dB. No block kept, or a largest sample of 0: the gain is 1. Samples that
   are not finite count as 0. The gain is linear: `min(10 ** ((-23 - level) / 20), 10 ** (-1 / 20) / peak,
   10 ** (24 / 20))`, and never below 1. `level` returns the very array when the gain is 1.
3. **Order of work.** The command line cuts the sound to the picture first, then levels, then works out the caps from
   the levelled sound and runs `render_sound`. With `--level` the sound is written through the changed-sound path
   even at intensity 0 or with no `sound` list. `--level` with `--no-sound` or a folder of frames ends with status 2
   and a message. `sensorium loudness` takes `--level` too, to measure a file against the levelled input.
4. **The page.** The worker levels the decoded input before `caps()`, so the caps come from the levelled sound.
   Turning the box on or off makes the track again from the start (input, caps, track), with no crossfade across the
   change. Save video levels its own cut sound at its own rate with the same function, then applies the lossy margin;
   its gain is not held to the playing track's, since the span and rate differ. The page's gain is held to the
   Python's within 1e-9 on the same samples at the same rate.
5. **Checks, corrected.** A clip at -45 dB with its peak at -30 dB comes out at -23 dB within 0.01 dB; a clip whose
   peak is at -1 dB or above is not raised; a loud clip (-15 dB) is not lowered; a clip at -60 dB with its peak at
   -40 dB is raised by exactly +24 dB (break: lift the +24 dB cap, and it must fail); a clip that is silent for half its
   length is levelled by its loud half (break: drop the gate, and it must fail); silence gives gain 1. The guard's
   tests run on levelled input as well. Each break with `PYTHONDONTWRITEBYTECODE=1`.
6. **The guard's text.** Its reason ("the listener has set the volume for the input") becomes: the listener sets the
   volume for the levelled input where levelling is on, and for the input where it is off. Reword `docs/SOUND.md`
   and `sensorium/sound/guard.py` to match.
