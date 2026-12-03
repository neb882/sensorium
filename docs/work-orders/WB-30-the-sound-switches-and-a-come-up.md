# WB-30: the sound switches when the settings change, and a come-up over the start of a video

> **Status 2026-12-03:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`.

**Branch:** `wb-30-switch-and-come-up`, from `ccr-3336c323-o8d9o0`. **For:** builder.
Files under `web/`, `web/README.md` and the rows of `docs/TESTS.md` for the test files touched.

**Why.** The owner said on 2026-12-03 that on the live page the sound does not change when the profile changes after
a video is loaded, until the page is reloaded, and asked for a way to bring the intensity up gradually over the first
part of a video ("however you want to implement it is fine").

## A. The sound switches within a second

**The fault.** The crossfade fix of 2026-12-03 (`web/lib/sound/compose.js`, commit 4f4e57a) raised `BEFORE` to 8.5 s and
`AFTER` to 9 s so that the guard of the stretch round a change sees every 8-second window of the tone step's held cap.
`LEAD` in `web/lib/sound/player.js` is `BEFORE + 0.25`, so a new track is asked to come in 8.75 s ahead of the place
playing. `at` is held to the clip's end, so on a clip with less than 8.75 s left `from` falls behind the place playing
and `bringIn` gives up after 8 tries without switching. A looping clip under about 17.8 s waits for its loop 8 times
(`seconds + FADE + AFTER > length`) and never switches. Where it does switch, it is heard 8.75 s after the change. The
test "playing, the track keeps in step ... after a change of the settings" (`web/tests/sound-page.test.mjs`) checks the
timing only, not that the new track is heard.

**The fix (the orchestrator's design).**

1. `BEFORE` back to 0.5 s and `AFTER` back to 1.0 s, so `LEAD` is 0.75 s again. The guard of that stretch holds the
   level, the peak and the high band's 0.4-second windows as before AU-06b.
2. A forward-only hold of the 8-second windows, in `compose.js`, after the guard of the stretch. Call the first block
   that may change `f`: the block that starts at `from` (blocks of `blockLength(rate)` samples). For every 8-second
   window of the high band (the windows `toneLevels` reads: `HELD_BLOCKS` blocks, ending on block 1599 and after, or one
   window of the whole clip when it is shorter than 8 seconds) that holds a block after `f`, and for each channel, take
   `O`, the band energy of its blocks up to and including `f`, and `N`, that of its blocks after `f`, measured on the
   sound as heard (the old track before `from`, the guarded stretch, the new track after `to`), with
   `bandEnergies(..., highBandCoefficients(rate))` run over the whole clip. Where the window is over `heldCap`, its gain
   is `sqrt(max(0, T - O) / N)`, with `T` the window's allowed total (`heldCap` squared times its length in blocks), the
   smallest over the channels; elsewhere 1. Each block after `f` takes the smallest gain of the windows that hold it
   (`smallestOver` over `HELD_BLOCKS`, as the tone step does). Apply the gain line from block `f` on, with block `f` itself
   ramping from 1 down to the next block's gain, so that no sample before `from` changes. Then measure again, all caps
   (level, channel, ceiling, tone and held): if any window after `f` is still over (the filter's memory), repeat, at most
   three times, and then multiply everything after block `f` by the one constant that brings the worst under.
   [The old track's own windows are under the held cap, so `O` alone is under it, and every window can be met by
   lowering only what comes after the change. After a change from one held high tone to another, the new sound may
   come in quieter for up to 8 seconds; nothing heard is ever over a cap.]
3. Export what this needs from `guard.js` (`bandEnergies` and `highBandCoefficients` are exported; `applyGains`,
   `smallestOver` and `heldWindows` are not) without changing what the guard computes: `sound.test.mjs` holds the guard
   to the Python.
4. `player.js` needs no other change than the constants it imports. Check that `bringIn`'s loop wait still reads right.
5. The comment at the top of `compose.js` says what it does now, and `web/README.md`'s crossfade paragraph too (it
   says 8.5 s and 9 s).

**Tests.**

- `web/tests/sound.test.mjs`: the test "a crossfade holds an 8-second window of the high band that straddles the change
  to the held cap" keeps its sound and now holds: the result is under every cap (`assertUnderCaps`,
  `assertUnderToneCaps`); every sample before `from` is the old track's exactly; `from` is no more than 0.5 s and one
  block before `at`. Drop its comparison with the guard of the whole, which a forward-only hold cannot match. Add a case
  where the old track's held high tone runs right up to `at` and the new track's starts at `at`.
- `web/tests/sound-page.test.mjs`: a new test that fails on the code as it is now. Load the 6-second clip with
  `SOUND_PROFILE`, play from 0.5 s, then choose another profile with a sound list (the voices profile the file already
  makes from `dph-datura-8`), and hold that within 2 seconds the track heard is the one made for the new profile (add
  to `window.sensorium.soundState()` what tells which made track was last committed in `bringIn`), and the track is
  still in step with the video. Do the same with the intensity slider. A looping clip: the same on the test video, with
  the change made at 6 s of its 10.
- Break check (`CLAUDE.md`, "Checks"): with `BEFORE` and `AFTER` at 8.5 and 9 the new page test must fail; with step 2
  taken out, the crossfade test must fail.

## B. A come-up over the start of a video

The command line already has it: `sensorium render --rise SECONDS` climbs from intensity 0 to the intensity asked for
over the first `rise` seconds, along `s(x) = x * x * (3 - 2 * x)`, with steady parameters held at the render's own
intensity (`sensorium/render.py`, `_render`). The page's sound already takes it (`web/lib/sound/render.js`, `rise`);
the worker does not pass it yet. The page's picture has `valuesOf(..., hold)`, but `profileValues` does not take `hold`.

1. **The control.** Beside Intensity, a list "Come up": None (the default), Over the first fifth, Over the first third,
   Over the first half. It shows for a video, the test video included, and not for a still picture. `rise` is that share
   of the video's length in seconds. A short line under it says what it does: the effects start from nothing and
   climb to the intensity set over that part of the video, and the rest plays at the intensity set.
2. **The picture.** Each frame is drawn at `intensity * s(min(t / rise, 1))` for its own time `t`, steady parameters
   at the intensity set, as the Python's. A looping video climbs again from its start each time round. The sliders show
   the values of the frame drawn.
3. **The sound.** The track is made with the same `rise` (the worker passes it to `renderSound`). Changing the come-up
   is a change of the settings, switched in as part A switches any other.
4. **Save video** writes what is seen and heard: the come-up is in the file, picture and sound. The flash count of the
   saved file and the live guard work as now.
5. **Checks.** A browser test holds a frame drawn with a come-up to the Python's render of the same frame with
   `--rise` (as the other page-against-Python tests do), at a time inside the climb and one after it; and the page's
   track with a come-up to `render_sound` with `rise`, within the tolerance the sound tests already use. Intensity 0 is
   still the input unchanged.
6. **Documents.** `web/README.md`: a short section on the come-up, with its standing (the shape is the command line's;
   the shares offered are guessed).

## Report

`docs/reports/WB-30.md`: what changed, the tests added and the breaks that failed them, the CI run on the head with
its conclusion and SHA, and anything left undone. Push the branch and report back; the orchestrator merges.
