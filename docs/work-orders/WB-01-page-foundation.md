# WB-01: the page's foundation

> **Status 2026-12-01:** written, being read before it is sent.

**Branch:** `wb-01-page-foundation`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one long sitting. One download: the browser test tool's package for `npm`, a few megabytes. The
browser itself is already on this machine.

## Decides

Whether a person can open a page, load a picture or a video from their device, pick a profile and an
intensity, and see the render. The owner chose a page as the primary interface on 2026-12-01
(`docs/PROGRESS.json`, `decisions_in_force`).

This order builds the skeleton and two effects. The other effects, publishing the page, saving a video and
sound are later orders.

`docs/PIPELINE.md` keeps foundations for the orchestrator, because before tests exist nothing can say whether
a builder's work is right. That reason does not hold here: the Python renderer exists, and the page's pixels
are checked against it. So this foundation goes to a builder, with the orchestrator's design below.

## Files

May touch: everything under `web/` except `web/profiles/`; a new `package.json` and `package-lock.json` at the
root; `sensorium/cli.py` (only to add the `--json` flag of step 2); `tests/test_cli.py` and a new
`tests/test_web_manifest.py` (step 2); `.gitignore` (for `node_modules/`); `.github/workflows/test.yml` (only
to add the browser tests' job); `CLAUDE.md` ("Commands" only); `docs/reports/WB-01.md`.

May not touch: `sensorium/` apart from that flag, `tests/golden/`, `web/profiles/`, `docs/` apart from the
report.

## Do

### 1. The rules the page lives by

- Plain files. No build step, no framework, no package loaded by the page. `npm` is for the test tool only.
- Relative URLs only. The page will be served from a subfolder.
- No script, style, font or picture from another site. No analytics.
- No inline script or style. `web/index.html` carries a content security policy that allows only the page's
  own files, plus `blob:` and `data:` for pictures and video the visitor loads.
- Nothing a visitor loads leaves their device. The page makes no request but for its own files.
- WebGL 2. If the browser has none, the page says so in plain words and does nothing else.
- Words on the page are plain. It says near the top that the output is an approximation built from people's
  reports, that nobody has rated it, and that the page gives no information on taking anything.
- It must be usable on a phone: one column, controls large enough for a finger.
- Light and dark by the device's setting. Keep the look quiet: the picture is the subject.

### 2. One list of the effects, written by the Python code

1. Add `--json` to `sensorium effects`. It prints a list with, for each effect: `name`, `summary`, `flicker`,
   the entry's address, and its parameters as `name`, `low`, `high`, `default`, `does`, `strength`. Sorted by
   name, indented by two, with a newline at the end.
2. Commit its output as `web/effects.json`.
3. `tests/test_web_manifest.py` fails when `web/effects.json` is not exactly what the command prints now.
4. The page reads `web/effects.json` for every name, range and default. It defines none of them itself.

### 3. How a render is computed in the page

A profile, an intensity and a picture go in, and a picture comes out, as in `sensorium/render.py`:

1. A profile is the same JSON as the command line reads (`docs/PROFILES.md`). Port `EffectUse.values` from
   `sensorium/profile.py`: each parameter's value at an intensity, in straight lines between its points, level
   outside them, and the default where the profile leaves a parameter out.
2. The effects run in the profile's order. Between effects the picture is held in a texture with 16-bit float
   channels, sRGB-encoded, 0 to 1, as the Python frame is. An effect converts to linear light and back inside
   its own shader where the Python effect does.
3. An effect whose strength parameters are all at their defaults is skipped. At intensity 0 the output is the
   input, pixel for pixel.
4. The last step writes to the canvas in 8 bits.
5. An effect is one module in `web/effects/`, named as the Python file is with hyphens (`colour-enhancement.js`).
   It gives its name and its shader or shaders. It must be able to run more than one pass. It must also be
   possible, later, for an effect to keep textures from one frame to the next (tracers will need two): leave
   room for that and say in the report how it would be added. Do not build it.
6. Read loaded pictures and video frames without the browser changing their colours or multiplying by
   transparency.
7. A profile with an effect whose `flicker` is true does not render until the visitor ticks a box beside this
   warning: "This can flash. Flashing pictures can trigger seizures in people with photosensitive epilepsy."
   No built effect flashes yet, so test it with a made-up effect in the test.

### 4. Two effects

Port these two, each to give what its Python file gives:

- `colour-enhancement` (`sensorium/effects/colour_enhancement.py`): one pass.
- `visual-acuity-suppression` (`sensorium/effects/visual_acuity_suppression.py`): two passes, across then
  down, in linear light, with the same cut of the bell curve at 4 standard deviations, the same weights scaled
  to sum to 1, and the edge pixels repeated.

### 5. What the page offers

- Choose a file, or drop one on the page: a picture or a video. Until then the page shows one of the test
  pictures so that it is never empty. Commit that picture as `web/sample.png`, made with
  `uv run sensorium synth scene web/sample.png`, and say in `web/README.md` that it is synthetic and how it is
  made.
- A list of profiles from `web/profiles/index.json`, which may be empty, and a way to load a profile file from
  the device. With no profile chosen, the page offers the built effects one by one with their sliders.
- One intensity slider, 0 to 1.
- Under it, a slider for each parameter of each effect in use, built from `web/effects.json`, showing the
  value the profile gives at this intensity. Moving one overrides the profile for that parameter until
  "reset". Each slider shows the parameter's `does` text.
- A video plays through the render. Play, pause and a position slider.
- "Save picture" saves the current render as a PNG.
- A part of the page, for tests and for people who script it: `window.sensorium.render(imageData, profile,
  intensity, overrides)` takes raw pixels and gives raw pixels of the same size, and
  `window.sensorium.effects` is the list from `web/effects.json`.

### 6. Tests

Browser tests in `web/tests/`, run with Node's own test runner and the Playwright package, against the page
served from the repository's root by a small server written in the test folder.

- Find the installed Playwright with `node -e "console.log(require('playwright/package.json').version)"` and
  pin exactly that version in `package.json`. Do not run `playwright install` on this machine. Where the
  installed browser is not the one the package expects, the tests take its path from `CHROMIUM_EXECUTABLE`.
- The reference pictures are made at test time by the Python code (`uv run sensorium synth`, `uv run sensorium
  render`). None is committed.
- CI gets a second job that installs Node, the package and the browser, then runs these tests. They must run
  there and not be skipped. The runner has no graphics card: find the browser flags that give it WebGL 2 in
  software, and say in the report which you used.

## Measure

- Milliseconds for one 1920 by 1080 frame through each of the two effects in the page, on this machine's
  browser, and say whether that browser was drawing in software.

## Done when

- `uv run pytest` passes, with the new manifest test, checked by breaking the code it covers.
- `npm test` passes here and on CI, with these tests, each checked by breaking the code it covers:
  - **Same as the reference.** For `chart` and `scene`, through `tests/profiles/example.json` and
    `tests/profiles/acuity.json`, at intensity 0.25, 0.5 and 1: the page's `window.sensorium.render` differs
    from `uv run sensorium render` by at most 2 levels in any channel of any pixel, and by under 0.5 on
    average.
  - **Intensity 0** gives the input back exactly, for both profiles and both pictures.
  - **Curves.** The page's parameter values match `EffectUse.values` at intensities 0, 0.1, 0.5, 0.75 and 1
    for a profile with three points, one with a late start (`[[0.4, 0], [1, 0.8]]`) and one that leaves a
    parameter out. Take the Python values at test time by running Python.
  - **A file from the device.** A PNG chosen through the file input renders the same pixels as the same
    picture given as raw pixels.
  - **Sliders.** Moving the intensity slider changes the canvas. Moving a parameter's slider overrides it and
    "reset" restores the profile's value.
  - **The flash box.** A profile with a made-up flashing effect draws nothing until the box is ticked.
  - **No request leaves the page.** With a picture loaded and rendered, the only requests the browser made
    are for files under the page's own folder.
  - **Small screen.** At 360 by 640 the page has no sideways scroll and every control is at least 40 pixels
    high.
  - **No console errors** during any test.
- A video is not tested in this order beyond: a short clip made by `ffmpeg` at test time loads, plays, and the
  canvas changes from frame to frame.
- For the look check, save under `docs/reports/WB-01/` screenshots of the page at 1280 by 800 and at 360 by
  640, in light and in dark, with the sample picture and `tests/profiles/example.json` at intensity 0.5. They
  show only the synthetic sample.

## Report

`docs/reports/WB-01.md`, on the order's branch. A table of each check with its command and last lines of
output, the measurements, the browser flags used on CI, how an effect would keep textures between frames, the
largest difference from the reference found for each profile and picture, the CI run's result and head commit
for both jobs, and the screenshots by path with what each shows. Verified and not verified are kept apart.
