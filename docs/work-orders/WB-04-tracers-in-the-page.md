# WB-04: tracers in the page

> **Status 2026-12-02:** written, not started. The page lane's first order.

**Branch:** `wb-04-tracers-in-the-page`, from `lane-page`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one long sitting. No download. If the budget runs out, stop after a part that passes and report
which parts are done. The parts are in the order to build them.

## Decides

Whether the page can draw an effect that remembers earlier frames, and with it the ketamine profile. Tracers is
the one effect of the first ten without a module in the page (`web/README.md`, "The effects in the page"), and
`web/profiles/ketamine.json` names it, so the page marks ketamine as one it cannot draw. With this order the page
draws every effect the ketamine profile uses, and the goal "a page the owner can open" (`docs/PROGRESS.json`,
G4) can close once the owner has opened it.

## Files

May touch:

- a new `web/effects/tracers.js`, and `web/effects/index.js`;
- `web/lib/render.js` (the hook of step 2), `web/lib/api.js` (the clip of step 3), `web/app.js` (the jump of
  step 4);
- `web/README.md`;
- new test files in `web/tests/` and new helper files there (Python helpers included);
- the two existing tests that say ketamine lacks tracers (`web/tests/ported.test.mjs` near line 286,
  `web/tests/ui.test.mjs` near line 341), and nothing else in those files;
- `CLAUDE.md`: the table of what the tests prove, and the line under "Start here" that counts the page's effects;
- `docs/reports/WB-04.md` and `docs/reports/WB-04/`.

May not touch: `web/lib/gpu.js`, `web/lib/profile.js`, `web/lib/video.js`, `web/index.html`, `web/style.css`,
any other effect module, `web/effects.json`, anything under `sensorium/`, `tests/`, `tools/`, `web/profiles/`,
`.github/`, and `docs/PROGRESS.json`. If one of them must change, stop and report. Another builder may be adding
effect modules at the same time (`web/effects/index.js` and the `CLAUDE.md` table are the only files you share;
keep your lines there apart from the others).

## Do

### 1. The effect

`tracers`, built to <https://effectindex.com/effects/tracers>. The reference is `sensorium/effects/tracers.py`:
read its first lines and its `apply`, and do what it does, number for number. In this project's words: things
that move leave a fading trail of their own colour behind them, as in a long-exposure photograph.

- Keep the ground and the trail in `rgba32f` textures, in linear light, on the instance. A texture cannot be read
  and written in one pass, so keep two of each and swap them, acquired with `gpu.acquire` and given back in
  `dispose`. The trail's fourth channel can hold whether the trail kept its faded value at each pixel (step 5
  needs it).
- `GROUND_HALF_LIFE` is 4 seconds, as in the Python. Write it once in the module, with a comment that names the
  Python constant it copies.
- The step of time is the frame's `seconds` minus the `seconds` of the last frame the effect took in. In a Python
  render that step is `1 / fps` for every frame; in the page it is the time that really passed, so frames that
  the page skipped while it was busy make the fade larger and not wrong.
- The first frame an instance takes in, and the first after a restart (below), sets ground and trail to the frame
  and comes back unchanged.
- The effect starts its memory again, as at a first frame, when a new frame's `seconds` is not above the last one
  it took in. Time only goes back when the visitor moves the position back, and this is the effect's own guard;
  step 4 is the page's.
- Where the trail did not keep its faded value, the output is the input's own texel, not a round trip through
  linear light. A pixel that has been still is never touched.
- A still picture, drawn through `window.sensorium.render`, is one first frame, so it comes back unchanged, as
  the Python's does with no frame rate.

### 2. An effect that is off still sees the frame

The Python gives an effect every frame even while it is off (`sensorium/render.py`, `_render`), and tracers
needs that: its memory is the same whether `opacity` is 0 or not. The page's `Session` skips an effect that is
off. Add one hook:

- An instance may have `observe({ input, values, info, width, height })`. `Session.frame` calls it, in place of
  `apply`, for each effect that is off, with `input` the texture at that effect's place in the chain (what the
  effects before it made, or the uploaded picture). It draws nothing to the output.
- This holds when every effect is off too: the output is still the processor's copy of the input, and each
  instance with `observe` still gets the frame.
- An instance without `observe` is skipped while off, as now. No other effect gets one.

### 3. A clip through the API

The tests need to hand the page a clip of exact frames. Add to `window.sensorium`:

`clip(profile, options)` returns an object `{ frame(image, intensity, overrides, { seconds, repeat }),
dispose() }`. `options` takes `allowFlicker` and `seeds`, as `render` does. One `Session` serves every frame of
the clip; it is made at the first frame's size, and a frame of another size is refused with a message. Each call
of `frame` returns an `ImageData`. `seconds` and `repeat` (default `false`) reach the effects in `info`, with an
`index` that counts the new frames from 0. It refuses what `render` refuses, with the same messages.

### 4. The page's video

- A redraw (`info.repeat` is `true`, `web/README.md`, "Video") takes nothing in: the effect draws the frame it is
  given over what it remembers, with the values it is given, and its memory is as it was. So a redraw with the
  same settings gives the same picture as the draw before it, and a redraw with a stronger `opacity` gives a more
  solid trail over the same frame. A redraw when nothing has been taken in yet gives the input back.
- A jump of the position slider, forward or back, starts every effect's memory again: the first new frame drawn
  after a jump comes out of tracers unchanged, and trails build from there. The plain way is to give up the
  session when the video starts seeking, as `dropSession` in `web/app.js` does. Make sure no draw of the frame
  from before the jump is taken in by the new session (a draw that was already scheduled, or the redraw a pause
  asks for).
- Playing on from the end, which starts the video again from 0, is a jump.

### 5. The documents

- `web/README.md`: the effects table gains tracers; "Keeping pictures from one frame to the next" says what is
  built (the two pairs of textures, `observe`, the step of time, the restarts) in place of "Not built yet"; the
  "Video" section says what a jump does in place of "not handled yet"; `clip` is described beside `render`; the
  sentence that says ketamine is marked as needing an effect goes.
- `CLAUDE.md`: the tests' table gains this order's tests, and the line that counts the page's effects says ten of
  the twelve, all but drifting and magnification.

## Measure

- Milliseconds for one 1920 by 1080 frame through tracers in the page (median of five after two warm-ups, timed
  to the end of `readPixels`, as WB-03 did), with the browser named. Say that it drew in software.
- The bytes of textures tracers holds at 1920 by 1080.

## Done when

`npm test` passes here and in CI's `browser` job, and `uv run pytest` still passes. Each new test is checked by
breaking the code it covers, and the report lists each break and which test caught it. Every comparison with the
Python is held to the bound of WB-03: at most 2 levels in any channel of any pixel, and under 0.5 on average,
for every frame of the clip, each frame compared on its own.

The Python reference of a clip is `uv run sensorium render <folder of frames> -p <profile> -i <intensity> --fps
<rate> -o <folder>`, and the page is given the same frames through `clip` at `seconds` n / rate. The clips are
made at test time by Python: `uv run sensorium synth disc <folder>` (24 frames), the same frames with every
channel inverted (a helper of your own), and a pan of the scene (a helper that writes 24 frames of 160 by 120 cut
from `synth.scene(320, 120)`, moved 2 pixels to the left each frame). None of them is committed.

- **Same as the reference, every frame.** Through `tests/profiles/tracers.json`: `disc` at intensity 0.3, 0.6
  and 1 at 24 frames a second; the inverted disc at 1; the pan at 1; `disc` at 1 at 12 frames a second. Through
  `web/profiles/ketamine.json`: `disc` and the pan at intensity 0.5 and 1 at 24 frames a second (here tracers is
  first, and the effects after it read its 16-bit output). At intensity 1 at least one frame differs from its
  input by more than 2 levels, so that the comparison is of trails.
- **Off still sees the frames.** Through a profile written at test time with `opacity` 0.9 and `persistence` 2 at
  every intensity: the page's frames 12 to 23 of `disc`, after frames 0 to 11 drawn with `opacity` held at 0 by an
  override, match the Python's frames 12 to 23 of the same clip drawn at 0.9 throughout. Once more with
  intensity 0 for frames 0 to 11 and 1 after, so that every effect is off and the processor's copy is used.
  `web/tests/` cannot know this from the Python run alone: say in the test why the two must agree (the trail and
  the ground do not depend on `opacity`).
- **Repeat.** Through `clip`: a redraw with the same settings is the same pixels as the draw before it; redraws
  of frame 12 (five of them, with `opacity` changed between them) leave frames 13 to 23 matching the Python; a
  redraw with a stronger `opacity` gives a mark at the disc's place of frame 9 that is closer to the disc's
  colour; a redraw before any frame was taken in gives the input back.
- **Time.** A new frame whose `seconds` is not above the last one's starts the memory again: its picture is the
  input, and the frames after it match the Python's render of a clip that starts at that frame.
- **Memory is the instance's own.** Two clips through the same profile one after the other: the second starts
  with no trail. Two clips side by side, frames given in turn: neither's trails reach the other.
- **A still picture** through `tests/profiles/tracers.json` and `web/profiles/ketamine.json` at 1, with
  `render`, matches `uv run sensorium render` of the picture (no frame rate), on `chart` and `scene`.
- **The page's video**, with a clip recorded at test time as the video tests make them (`web/tests/videotools.mjs`):
  - ketamine can be chosen from the list, and draws;
  - with a profile of tracers alone at `opacity` 1 and `persistence` 5, after playing for a second, the canvas
    differs from the same frame drawn with no profile (trails are drawn), and after a jump of the position
    slider, paused, the canvas is the frame drawn with no profile, to within 2 levels;
  - paused part-way, with a trail on show: moving `persistence` away and back ten times leaves the canvas as it
    was before, to within 2 levels (a redraw took nothing in);
  - no request leaves the page, and no console errors.
- **The list:** ketamine is no longer marked as needing effects, in both tests that said it was.
- **No console errors** during any test.
- For the orchestrator's look, save under `docs/reports/WB-04/`: for `disc` and the inverted disc through
  `tests/profiles/tracers.json` at intensity 1, and for the pan through `web/profiles/ketamine.json` at 1, one
  strip each of frames 0, 6, 12 and 18 with the page's above the Python's, labelled. They show only the synthetic
  pictures. Say in the report what each strip shows, and not whether it is plausible.

Flashing: tracers is not marked as able to flash, and these strips are stills. Say in the report whether any
frame of the comparisons gets brighter and darker in turn at a place; if one does, stop and report.

## Report

`docs/reports/WB-04.md`, on the order's branch. A table of each check with its command and last lines of output;
for each clip, profile and intensity, the largest and the mean difference from the reference over its frames and
the frame where the largest is; the breaks and what caught them; the measurements; the CI run's result and head
commit for both jobs; and the strips by path. Verified and not verified are kept apart.
