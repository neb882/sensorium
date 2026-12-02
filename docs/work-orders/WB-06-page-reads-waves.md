# WB-06: the page reads waves

> **Status 2026-12-02:** written, not started. It is sent once WB-04 is merged into `lane-page`: both change
> `web/lib/api.js` and `web/app.js`.

**Branch:** `wb-06-page-reads-waves`, from `lane-page`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether a profile with waves can be drawn in the page. The Python renderer reads waves on a parameter and marks
some parameters steady (order PF-01, `docs/PROFILES.md`, "Waves" and "Steady parameters"). The page's loader
(`web/lib/profile.js`) refuses a parameter's entry that is not a bare curve, so any profile with waves, such as
the ketamine profile's planned second version (`docs/PROGRESS.json`, `next`), cannot be chosen in the page.

## Files

May touch: `web/lib/profile.js`, `web/lib/api.js`, `web/app.js`, `web/README.md`, `docs/PROFILES.md` (the
section "What the format does not do yet", only the lines about the page), `web/tests/values.py` (keep its
present output for its present arguments), `web/tests/profile.test.mjs`, new test files and helpers in
`web/tests/`, `CLAUDE.md` (the table of what the tests prove), `docs/reports/WB-06.md` and `docs/reports/WB-06/`.

May not touch: any effect module, `web/lib/render.js`, `web/lib/gpu.js`, `web/lib/video.js`, `web/index.html`,
`web/style.css`, `web/effects.json`, anything under `sensorium/`, `tests/`, `tools/`, `web/profiles/`,
`.github/`, `docs/PROGRESS.json`. If one must change, stop and report.

## Do

The reference is `sensorium/profile.py`: `_param`, `_waves`, `_wave`, `_curve`, `_points`, `EffectUse.values`,
`MIN_PERIOD`, `MAX_PERIOD`, `MAX_WAVES`. Read `docs/PROFILES.md`, "Waves" and "Steady parameters", first.

1. **The loader.** A parameter's entry in `params` is a curve or an object of `curve` and `waves`, with every
   check the Python makes, in the same order, and each refusal with the Python's words. The constants are copied
   once, each with a comment naming the Python one. A steady parameter is one whose `steady` is `true` in
   `web/effects.json`; the page defines none itself. Like the Python, the loader goes on after a problem: a steady
   parameter's waves are still checked one by one after "takes no wave"; `waves` is still checked when `curve` is
   missing or broken; a depth that is not a curve gets no range check; a depth with two points out of range gets
   two problems. Copy each of these.
2. **The values.** `valuesOf(use, intensity, fixed = {}, seconds = 0)` and `profileValues(profile, intensity,
   overrides = {}, seconds = 0)`: `seconds` goes last, so the callers that pass three arguments today
   (`web/app.js`, `web/lib/api.js`) keep working. They take the frame's `seconds` and give what
   `EffectUse.values(intensity, seconds)` gives: the curve read at the intensity, plus each wave's depth read at
   the intensity times `sin(2 * pi * (seconds / period + phase))`, the sum held to the parameter's range only
   when the parameter has waves. A parameter with no waves is its curve's value to the last bit, as now. The page
   has no rise, so a steady parameter is read at the intensity.
3. **Overrides.** A parameter the visitor has set by hand (`overrides`, "fixed" on the page) is that value at every
   time: the hand's value replaces the curve and its waves.
4. **The API.** `window.sensorium.values(profile, intensity, seconds)` (seconds default 0), which refuses a
   `seconds` that is not a finite number from 0 up with the words `render` uses. `render` reads the
   values at its `seconds`, and `clip` (WB-04) at each frame's `seconds`.
5. **The page's video.** Each frame of a video is drawn with the values at that frame's own time (the `seconds`
   the session is given, `clip.frameTime`), whether it is a new frame or a redraw. A still picture is at 0
   seconds. The sliders and their numbers show the values of the frame on show, so a parameter with a wave moves
   while a video plays. Say in `web/README.md` what a slider shows.
6. **A profile's `sound` list.** Order AU-02a (on `main` soon, `docs/work-orders/AU-02a-sound-guard-and-render.md`,
   step 4) lets a profile hold one more top-level key, `sound`, a list of entries shaped like those of `effects`,
   for sound effects. The page draws no sound. It accepts the key and ignores its entries: a profile with a
   `sound` list loads and draws exactly as the same profile without it. It refuses `sound` that is not a list,
   with the Python's words (`sound must be a list`), and refuses nothing else in it. A profile without `sound`
   gets no new message. If AU-02a is not on `lane-page` when you start, build this step to its order's text and
   say so in the report; the test of step 6 runs the Python check only if `uv run sensorium check` accepts a
   `sound` list.
7. **Documents.** `web/README.md` says the page reads waves and how; `docs/PROFILES.md`'s line "The page does
   not read waves or a rise yet" becomes one that says the page reads waves and does not do a rise yet.

## Measure

Nothing beyond the checks. Say in the report that the flashing of the page's video was not counted: the waves'
shortest period (2 seconds) is the only guard, as in the Python (`docs/PROFILES.md`), and the test renders go to
no one.

## Done when

`npm test` passes here and in CI's `browser` job, and `uv run pytest` still passes. Each new test is checked by
breaking the code it covers, and the report lists each break and what caught it.

- **Values.** `tests/profiles/waves.json`, and profiles written at test time with two and four waves on one
  parameter, a wave whose low half is cut off at the range's edge, a wave on a character parameter (one with `strength` false, such as `lightness` of `visual-haze` or `swell` of
  `brightness-alteration`), and a wave
  next to a steady parameter's plain curve: the page's `values` equal the Python's `EffectUse.values` to within
  1e-9, at intensities 0, 0.3, 0.75 and 1 and at seconds 0, 0.4, 1.7, 2, 59.3 and 3600. (`web/tests/values.py` gains `--seconds 0,0.4,...`; with it, each key of its output is
  `<intensity>@<seconds>` as given, and without it its output is what it is today.) A parameter with no waves equals its curve's value exactly (`===`).
- **Refusals.** Each of these, through the page's API and through `uv run sensorium check`, is refused by both, and
  the problems listed are the same, compared after these, and only these, are made alike on both sides: every
  number written in its shortest form (Python's `2.0` reads as `2`); a string in either quote (Python's `'x'`, the
  page's `"x"`); `True` and `true`, `False` and `false`, `None` and `null`. Lists and objects as values are not
  compared. Say this rule in the test. The cases: a wave on a steady parameter (`period` of `brightness-alteration`, `rate` of
  `visual-noise`); `waves` that is not a list, empty, or five waves long; a wave that is not an object; a wave
  with an unknown key, without `period`, without `depth`; a period that is not a number, of 1.99 and of 600.01; a
  depth that is not a curve, with a value below 0 and one above the range's width; a strength parameter's depth
  that does not start at 0; a phase that is not a number, of -0.1 and of 1; an entry with an unknown key beside
  `curve`; an entry without `curve`; a curve inside the object that breaks a curve's rules. One profile with three
  of these at once lists all three, in the Python's order.
- **What is still accepted.** An object with only `curve` gives the same values and the same pixels as the bare
  curve. Every profile in `web/profiles/` and `tests/profiles/` loads in the page.
- **Pixels at a time.** `tests/profiles/waves.json` on `scene` at intensity 1, through `render` at seconds 0, 0.5,
  1 and 1.5, against the Python's frames 0 to 3 of a folder of copies of `scene` at `--fps 2`, within WB-03's
  bound (2 levels, under 0.5 on average). The four frames differ from one another.
- **Overrides.** A wave's parameter held by an override gives the override's value at every time.
- **The page's video.** With a clip recorded at test time (`web/tests/videotools.mjs`) and a profile loaded from a
  file with a wave of period 2 and phase 0 on `stops` of `brightness-alteration`, whose depth is above 0 at the
  page's starting intensity of 0.5 (for instance `[[0, 0], [1, 1]]`): paused at 0.5 and at 1.5 seconds, where the
  wave is at its highest and its lowest (the clip at least 2 seconds long), the
  canvas differs, and each matches the page's own `render` of the frame on show at that frame's time to within 2
  levels. With the same profile without the wave, the two canvases match each other as the frames do. The slider
  of `stops` shows a different number at the two times.
- **Sound.** A profile with a `sound` list of one entry (AU-02a's example) loads in the page, and its pixels and
  values are those of the same profile without it. `"sound": {}` is refused with `sound must be a list`.
- **No console errors** during any test, and no request leaves the page.

## Report

`docs/reports/WB-06.md`, on the order's branch. A table of each check with its command and last lines of output,
the largest difference of values from the Python's, the breaks and what caught them, the refusals with both
messages side by side, the CI run's result and head commit for both jobs. Verified and not verified are kept
apart.
