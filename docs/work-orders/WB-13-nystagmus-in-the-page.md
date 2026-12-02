# WB-13: nystagmus in the page

> **Status 2026-12-02:** written, read by `sn-reader` and mended. It is sent when a builder's place is free (WB-10
> and WB-12 are building).

**Branch:** `wb-13-nystagmus-in-the-page`, from `lane-page`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether the page can draw `nystagmus` (FX-12, `docs/reports/FX-12.md`), the eye movement the ketamine profile's
second version is to use. With it and WB-12 the page draws every effect the Python has.

## Files

May touch: a new `web/effects/nystagmus.js`, `web/effects/index.js`; a new `web/lib/` file for the lattice's hash in
script, if the module needs it (step 2); new test files and helpers in `web/tests/` (a Python helper must have
`run(argv)`); `web/tests/noise_seed.py` (add the class to `DRAWING`) and `web/tests/pyhelper.py` (add the class to
`_patchable`); `web/tests/ui.test.mjs` (only the list of effects with modules); `web/README.md` (the effects table;
its sentence on which effects the page has names none and gives no number: leave it so); `CLAUDE.md` (the count under "Start here", which becomes "fourteen of the fifteen effects, all but
symmetrical-texture-repetition", and the tests' table); `README.md` (only the sentence that counts the effects the
page draws, the same way). WB-12 changes the same count lines and the same lists (`index.js`, `ui.test.mjs`, where
`nystagmus` goes after `magnification`, `noise_seed.py`, `pyhelper.py`); the lane settles them at the merge;
`docs/reports/WB-13.md` and `docs/reports/WB-13/`.

May not touch: `web/lib/render.js`, `web/lib/api.js`, `web/lib/profile.js`, `web/lib/gpu.js`, `web/app.js`, any other
effect module, anything under `sensorium/`, `tests/`, `tools/`, `web/profiles/`, `.github/`, `docs/PROGRESS.json`.

## Do

`nystagmus`, built to the clinical sources its module names (`index_entry` False). In this project's words: the whole
picture slides slowly one way and snaps back, again and again, as through an eye that drifts and jerks. The reference
is `sensorium/effects/nystagmus.py`: read it whole, with its first lines on why the travel is a part of the fitted
height and how its speed is capped against the flash count, and do what it does, number for number.

1. **In script, once a frame:** `span` (`min(height, 9 * width / 16)`), `beat` (with its half and its `ALLOWANCE`),
   `place` (the beat's own speed from the hash), the blur's length, and `reads` (always odd, never more than a pixel
   apart). Copy each constant once, with a comment naming the Python one. The values go to the shader as single
   numbers and an `int` (`gpu.pass` sets no arrays).
2. **The hash in script.** `place` needs `grain_hash(0, 0, n, seed, 0)` of `sensorium/lattice.py` as a number in
   script. Port the whole five-argument function (not only the case with zeros: `Math.imul(0, M1)` would hide a wrong first
   term), with `Math.imul`, `>>>` for the shifts and a final `>>> 0`, every product wrapping at 32 bits as the
   Python's does, and call it as `(0, 0, n, seed, 0)`. Hold it to the five hashes pinned in `tests/test_visual_noise.py` (read from that file, as `web/tests/noise.test.mjs` does)
   and to the shader's own `HASH_GLSL` on a block of cells.
3. **In the shader:** the mean, in linear light, of `reads` reads of the picture with the mirrored edge
   (`sampleMirrored` after the to-linear pass, as `double-vision` does), each at the pixel less `(where + offset) *
   span` along the direction, `offset` running evenly from `-length / 2` to `+length / 2` (0 for a single read).
4. **Time.** The frame's `seconds`; a still picture is at 0 seconds, as in the Python. `rate` is steady.
5. **The seed:** the effect draws one; the module takes it from `create`'s `seed`, and the seed helper prints it.

## Measure

Milliseconds for one 1920 by 1080 frame at `speed` 0.03 and `exposure` 0.2 (median of five after two warm-ups, to the
end of `readPixels`). Name the browser and say it drew in software.

## Done when

`npm test` passes here and in CI's `browser` job; `uv run pytest` still passes. Each new test is checked by breaking
the code it covers, two ways for each parameter, and the report lists each break and what caught it. The bound is
WB-03's (2 levels, under 0.5 on average), with the Python's seed given.

At 0 seconds a beat is half way through and the picture is in its own place for every `rate`, `direction` and
`unevenness`, so a check at 0 seconds alone cannot see them. Each check below is at a time where the picture is moved.
For `rate` 2 the beats change at 0.25 seconds and every half second after; 0.25 and 5 / 24 seconds put the picture
1.08 pixels one way and 0.9 the other on a span of 144. For `rate` 0.5 the snap is at 1.0 seconds: use 0.9, 1.0 and
1.4.

- **Same as the reference** on `chart` and `scene` through `tests/profiles/nystagmus.json` at intensity 0.25, 0.5 and
  1, at 0, 5 / 24 and 0.25 seconds; at 1 and 0.25 seconds the page differs from the input somewhere.
- **A clip:** the frames of a folder of copies of `scene` through `nystagmus.json` at 1 at `--fps 24` (frames 0 to 48),
  against `clip` at `seconds` n / 24, every frame within the bound. It holds a snap (the frame on each side of a beat's
  start) and frames inside a beat.
- **Every parameter**, through profiles written at test time, at the times above: `rate` 0.5 (0.9, 1.0, 1.4 seconds)
  and 2; `direction` -180, 90 and 30; `exposure` 0 (one read) and 0.2; `unevenness` 0 and 0.5 (beats that travel
  differently, compared on a frame of each of two beats); `speed` 0.01.
- **The blur's reads past 3:** the test pictures give 3 reads at most. On a picture of 640 by 360 (`span` 360, 5 reads
  at `speed` 0.03 and `exposure` 0.2) and one of 1280 by 720 or larger (7 or 9 reads), at a time where the picture is
  moved, within the bound. And the script's `reads` equals the Python's for lengths at and just either side of each
  step from 1 to 9 reads (a small Python helper prints them).
- **Shapes:** 53 by 41, 41 by 53, 9 by 16 and 16 by 9 (the fitted height differs), 1 by 9, 9 by 1, 1 by 1, at a time
  where the picture is moved. On the smallest the travel is under a tenth of a pixel, so these hold that nothing
  breaks and the edges mirror, not the travel: say so. The travel on a tall frame is held by 41 by 53 and 9 by 16
  against 53 by 41 and 16 by 9, compared with the Python.
- **The hash in script** against the pinned five and against `HASH_GLSL`.
- **Seeds:** the default is the same on every run; two seeds give beats of different travel with `unevenness` 0.5.
- **The list** of effects with modules gains it; **no console errors.**
- For the orchestrator's look, under `docs/reports/WB-13/`: a strip of `scene` through `nystagmus.json` at 1 at frames 5, 6, 11 and 17 of the 24-a-second clip, page above
  Python, with a row below of each frame's difference from the input multiplied by 8 (the slide is about a pixel on
  the test picture and would not show), labelled. Say what it shows and not whether it is
  plausible.

Flashing: the effect moves the picture over time. Count the page's frames of the clip above (`clip` with
`blocks: true`, and the counter of `web/lib/flash.js`, or `sensorium flash` on the Python's frames) and give the worst
block a second; FX-12 measured 2.5 at most on stripes. The clips are not shown to a person.

## Report

`docs/reports/WB-13.md`, on the order's branch, in the builder's fixed form with the full tables.
