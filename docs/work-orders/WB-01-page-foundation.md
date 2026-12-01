# WB-01: the page's foundation

> **Status 2026-12-01:** done and merged after two rounds. Report: `docs/reports/WB-01.md`. An agent on the
> builders' model read the first draft and listed what it could not build from it, and this text decides
> those points. After the build a reviewer on a different model tested the tests; round 2 fixed what it
> found. Video, the phone layout and the look are split off into WB-02.

**Branch:** `wb-01-page-foundation`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one long sitting. One download: the browser test tool's package for `npm`, a few megabytes. The
browser itself is already on this machine. If the budget runs out, stop and report with what works. Drop the
slider tests before anything else.

## Decides

Whether a person can open a page, load a picture from their device, pick a profile and an intensity, and see
the render, with the page's pixels held to the Python reference. The owner chose a page as the primary
interface on 2026-12-01 (`docs/PROGRESS.json`, `decisions_in_force`).

`docs/PIPELINE.md` keeps foundations for the orchestrator, because before tests exist nothing can say whether
a builder's work is right. That reason does not hold here: the Python renderer exists, and the page's pixels
are checked against it. So this foundation goes to a builder, with the orchestrator's design below.

## Files

May touch: everything under `web/` except `web/profiles/`; a new `package.json` and `package-lock.json` at the
root; `sensorium/cli.py` (only to add the `--json` flag of step 2); `tests/test_cli.py` and a new
`tests/test_web_manifest.py`; `tests/test_rules.py` (only to add `package-lock.json` to its `SKIP` set, and
only if the lock file trips it); `.gitignore` (for `node_modules/`); `.github/workflows/test.yml` (only to add
the job of step 6); `CLAUDE.md` ("Commands" and the table of what the tests prove);
`docs/reports/WB-01.md` and `docs/reports/WB-01/`.

May not touch: `sensorium/` apart from that flag, `tests/golden/`, `web/profiles/`, `docs/` apart from the
report.

## Do

### 1. The rules the page lives by

- Plain files. No build step, no framework, no package loaded by the page. `npm` is for the test tool only.
- Relative URLs only. The page will be served from a subfolder.
- The page makes no request but for its own files, so nothing a visitor loads leaves their device. No script,
  style, font or picture from another site, and no analytics.
- `web/index.html` carries this content security policy in a `meta` tag: `default-src 'none'; script-src
  'self'; style-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self'`. Scripts
  are modules loaded with `<script type="module" src=...>`. Shaders are strings inside those modules. Styles
  are in a stylesheet file. From script, set styles with `element.style.x = ...` or classes, never with a
  `style` attribute.
- WebGL 2 with the `EXT_color_buffer_float` extension. If either is missing the page says, in plain words,
  that this browser cannot draw it, and does nothing else.
- A refusal (a bad profile, an effect that is not in the page yet, the flash box not ticked) is shown as a
  message on the page. It is never thrown to the console.
- Words on the page are plain. It says near the top that the output is an approximation built from people's
  reports, that nobody has rated it, and that the page gives no information on taking anything.

### 2. One list of the effects, written by the Python code

1. Add `--json` to `sensorium effects`. It prints `json.dumps(list, indent=2, ensure_ascii=False)` and a
   newline. The list is sorted by effect name. Each item has the keys `name`, `summary`, `flicker`,
   `built_to` (what `describes()` returns) and `params`. `params` keeps the declared order, and each has
   `name`, `low`, `high`, `default`, `does`, `strength`.
2. Commit its output as `web/effects.json`. The command is the only thing that writes that file.
3. `tests/test_web_manifest.py` fails when the file's text is not exactly what the command prints now.
4. The page reads `web/effects.json` for every name, range and default. It defines none of them itself.

### 3. How a render is computed in the page

1. A profile is the parsed JSON of a profile file (`docs/PROFILES.md`). Port `EffectUse.values` from
   `sensorium/profile.py`: each parameter's value at an intensity.
2. Port these refusals from `parse_profile`, each with a message that says what is wrong: `format` is not 1,
   an unknown key, `effects` is not a list, an unknown effect, an unknown parameter, a curve that is not a
   list of pairs of numbers, intensities outside 0 to 1 or not rising, a value outside the parameter's range,
   a strength parameter that does not start at its default. Also refuse a profile that names an effect the
   page has no module for, naming the effect.
3. The page's effects are modules in `web/effects/`, one per effect, named as the effect is
   (`colour-enhancement.js`). `web/effects/index.js` imports them and exports the list. An effect in
   `web/effects.json` with no module is "not in the page yet".
4. The effects run in the profile's order. The first reads the uploaded 8-bit picture. Each writes to an
   `RGBA16F` texture holding sRGB-encoded values from 0 to 1, as the Python frame is. An effect converts to
   linear light and back inside its own shaders where the Python effect does.
5. An effect whose strength parameters all equal their defaults exactly is skipped, as `Effect.off` decides
   in Python. When every effect is skipped, the output is a copy of the input pixels made without the
   graphics card, with every alpha set to 255.
6. The last step draws into an `RGBA8` framebuffer that is not the visible canvas, writing the colour clamped
   to 0 to 1 and alpha 1, and reads it back with `gl.readPixels`. The visible canvas is drawn from the same
   texture.
7. Upload pixels with `texImage2D` from a `Uint8Array`, with `UNPACK_PREMULTIPLY_ALPHA_WEBGL` false,
   `UNPACK_COLORSPACE_CONVERSION_WEBGL` set to `NONE` and no flip. Alpha in a loaded picture is ignored, as
   `sensorium/io.py` drops it.
8. A picture chosen from the device is decoded with `createImageBitmap(file, {colorSpaceConversion: 'none',
   premultiplyAlpha: 'none'})`, drawn once to a 2D canvas to get its raw pixels, and then goes the same way
   as raw pixels do.
9. An effect module may run more than one pass and may make its own textures between passes. It must also be
   possible, later, for an effect to keep textures from one frame to the next (tracers will need two). Leave
   room for that and say in the report how it would be added. Do not build it.
10. A profile with an effect whose `flicker` is true does not render until the visitor ticks a box beside
    exactly this warning: "This can flash. Flashing pictures can trigger seizures in people with
    photosensitive epilepsy."

### 4. Two effects

Each gives what its Python file gives. If the agreement in "Done when" cannot be met, stop and report the
largest difference found. Do not change the number.

- **`colour-enhancement`** (`sensorium/effects/colour_enhancement.py`): one pass. The Python divides by zero
  on purpose and sorts it out with `inf`. A shader must not: guard each division, keep `room` clamped to 0 to
  1e6, and make the move 0 where `room` is 0 or less. Test a grey pixel, the six pure colours and a pixel with
  one channel exactly at 0 and one at 1.
- **`visual-acuity-suppression`** (`sensorium/effects/visual_acuity_suppression.py`): two passes, across then
  down. Work out `sigma` and `radius = max(1, ceil(4 * sigma))` in script exactly as the Python does, and pass
  both as uniforms. Compute the weights in the shader from `sigma`, scaled by the same sum as the Python's.
  Read with `texelFetch` at coordinates clamped to the picture, which repeats the edge. Convert to linear
  light before the first pass and back after the second, and keep the picture between the two passes in
  linear light in an `RGBA16F` or `RGBA32F` texture. On the test pictures the radius reaches 24. At 1920 by
  1080 it is only measured, not compared.

### 5. What the page offers

- It starts with a sample picture, so that it is never empty: `web/sample.png`, made with
  `uv run sensorium synth scene web/sample.png`. `web/README.md` says that it is synthetic and how it is made.
- "Choose a picture" loads a picture file from the device. Video is WB-02.
- A list of profiles from `web/profiles/index.json`. That file is a list of names, empty today, and the
  profile for a name is `web/profiles/<name>.json`. Beside it, "Load a profile file" takes one from the
  device.
- With a profile: one intensity slider from 0 to 1, in steps of 0.01. Under it, one slider for each parameter
  of each effect the profile uses, from `low` to `high` in a hundredth of that span, showing the value the
  profile gives at this intensity, with the parameter's `does` text. Moving one replaces the profile's curve
  for that parameter with that fixed value at every intensity, until "Reset" is pressed.
- With no profile: no intensity slider. The visitor picks one of the page's effects from a list and its
  sliders act directly, starting at their defaults.
- "Save picture" saves the current render as a PNG.
- For tests and for people who script the page, on `window.sensorium`:
  - `render(imageData, profile, intensity, overrides)` returns a promise of an `ImageData` of the same size.
    `profile` is parsed JSON. `overrides` may be left out; it is an object from an effect's place in the
    profile (0, 1, 2) to an object of parameter values, for example `{0: {vividness: 0.4}}`. It rejects with
    an `Error` carrying the same message the page would show.
  - `values(profile, intensity)` returns a list with one object of parameter values for each effect in the
    profile, in order.
  - `effects` is the list from `web/effects.json`.
  - `register(effect)` adds an effect at run time: its entry in the shape of `web/effects.json` and its
    module. It exists so that a test can add a made-up effect.

### 6. Tests

Browser tests in `web/tests/`, run by `npm test`, which is `node --test web/tests/`. They are not part of
`uv run pytest`.

- A small server in `web/tests/` serves the `web/` folder as the site's root on a free port (port 0). The page
  is never opened as a file.
- Tests hand profiles to the page as parsed JSON through `window.sensorium`, or as files through the page's
  own file input. The page never fetches anything outside `web/`.
- Reference pictures and values are made at test time by running the Python code as a child process from the
  repository's root: `uv run sensorium synth`, `uv run sensorium render`, and a helper script in `web/tests/`
  that prints `EffectUse.values` as JSON. `uv` is taken from `PATH`. If it is missing the tests fail with a
  message that says so. None of these pictures is committed.
- Playwright: this machine has version 1.63.0 with its browser (`npm ls -g playwright` shows it). Pin exactly
  that version in `package.json`, commit `package-lock.json`, and do not run `playwright install` here. Launch
  the default way first. Only if that fails, take the browser's path from `CHROMIUM_EXECUTABLE`.
- The runner has no graphics card. Start from these browser flags and say in the report which you kept:
  `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`. A test fails,
  and does not skip, if the page reports that it cannot draw.
- Add a job `browser` to `.github/workflows/test.yml`, beside the existing one and not inside it: check out,
  set up Python, `uv sync --locked`, set up Node (look the action's version up, as `CLAUDE.md` says),
  `npm ci`, install the browser with `npx playwright install chromium` and its system packages the way the
  owner's other repositories do (a time limit, and a warning instead of a failure if the package mirrors
  cannot be reached), then `npm test`. It needs no `ffmpeg`.
- After making `package-lock.json`, run `uv run pytest tests/test_rules.py`.

## Measure

- Milliseconds for one 1920 by 1080 frame through each of the two effects in the page (the blur at `blur`
  0.01 and 0.05), timed to the end of `readPixels`, as the median of five runs after two warm-up runs. Say
  whether the browser was drawing in software.

## Done when

- `uv run pytest` passes, with the new manifest test and a test of `--json`, each checked by breaking the code
  it covers.
- `npm test` passes here and in CI's `browser` job, with these tests, each checked by breaking the code it
  covers:
  - **Same as the reference.** For `chart` and `scene`, through `tests/profiles/example.json` and
    `tests/profiles/acuity.json`, at intensity 0.25, 0.5 and 1: `window.sensorium.render` differs from
    `uv run sensorium render` by at most 2 levels in any channel of any pixel, and by under 0.5 on average.
  - **The awkward colours** of step 4, as a tiny picture through `colour-enhancement`, to the same bound.
  - **Intensity 0** gives the input back exactly, for both profiles and both pictures.
  - **Curves.** `window.sensorium.values` matches `EffectUse.values` to within 1e-9 at intensities 0, 0.1,
    0.5, 0.75 and 1 for three profiles written to a temporary folder at test time: `tests/profiles/example.json`
    as it is, one whose `vividness` starts late (`[[0.4, 0], [1, 0.8]]`), and one that names
    `colour-enhancement` and sets no parameter.
  - **Refusals.** Each refusal of step 3.2 shows its message on the page and draws nothing new. A profile
    naming `tracers`, which the page does not have yet, is refused by name.
  - **A file from the device.** A PNG of `scene` chosen through the file input renders the same pixels as the
    same picture given as raw pixels.
  - **Sliders.** Moving the intensity slider changes the picture. Moving a parameter's slider overrides it at
    every intensity, and "Reset" restores the profile's value.
  - **The flash box.** A made-up effect with `flicker` true, added with `register`, draws nothing until the
    box is ticked, and the warning's words are exactly those of step 3.10.
  - **No request leaves the page.** With a picture loaded and rendered, every request the browser made is for
    a file under the site's root. `blob:` and `data:` addresses are not requests.
  - **No console errors** during any test, the refusal tests included.
- For the orchestrator's look, save under `docs/reports/WB-01/` two screenshots of the page with the sample
  picture and `tests/profiles/example.json` at intensity 0.5: at 1280 by 800 and at 360 by 640. They show only
  the synthetic sample. The phone layout is WB-02's to get right; this only records how it stands.

## Report

`docs/reports/WB-01.md`, on the order's branch. A table of each check with its command and last lines of
output, the measurements, the browser flags kept, how an effect would keep textures between frames, the
largest and the average difference from the reference for each profile, picture and intensity, the CI run's
result and head commit for both jobs, and the screenshots by path with what each shows. Verified and not
verified are kept apart.
