# WB-03: seven more effects in the page

> **Status 2026-12-01:** done and merged after two rounds. Report: `docs/reports/WB-03.md`. A reviewer on another model
> read each shader beside its Python and found no blocker.

**Branch:** `wb-03-port-seven-effects`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one long sitting. No download. If the budget runs out, stop after an effect that passes and report
which are done.

## Decides

Whether the page can draw every built effect but tracers. The page has two of ten effects
(`docs/reports/WB-01.md`). With these seven it has nine, and only tracers, which needs to remember earlier
frames, stands between it and the ketamine profile.

## Files

May touch: new modules in `web/effects/` and `web/effects/index.js`; new shader helpers in `web/lib/` (new
files only); `web/lib/api.js` (only for step 2); `web/lib/render.js` (only to pass a seed and the time to an
effect, step 2); new test files in `web/tests/` and its helper files; `CLAUDE.md` (the table of what the tests
prove); `docs/reports/WB-03.md` and `docs/reports/WB-03/`.

May not touch: `web/app.js`, `web/index.html`, `web/style.css`, `web/lib/image.js`, `web/lib/profile.js`,
`web/lib/gpu.js` (ask if it lacks something), anything under `sensorium/`, `tests/`, `web/profiles/`. Another
builder is changing `web/app.js`, `web/index.html` and `web/style.css` at the same time.

## Do

### 1. Port these seven, each to give what its Python file gives

| Effect | Python file | What the port must match |
|---|---|---|
| `colour-suppression` | `colour_suppression.py` | one pass in linear light |
| `visual-haze` | `visual_haze.py` | one pass; the veil's grey is `lightness` read as sRGB |
| `dark-edge` | `dark_edge.py` | `rho` from the frame's centre `((width - 1) / 2, (height - 1) / 2)` and the same smooth step; a pixel with no weight keeps the input's own numbers |
| `brightness-alteration` | `brightness_alteration.py` | work the level out in script from the seconds, as the Python does, and pass the gain to the shader |
| `double-vision` | `double_vision.py` | two reads of the picture in linear light at shifted places, mirrored at the frame's edge |
| `chromatic-aberration` | `chromatic_aberration.py` | green is the input's own; red and blue are read at shifted places in linear light, mirrored at the edge |
| `visual-noise` | `visual_noise.py` | the same whole-number hash, on unsigned 32-bit numbers in the shader; the time step worked out in script with the same small allowance |

- A read at a shifted place must do what `sensorium.warp.sample` does with `edge="mirror"`: the mix of the
  four pixels around the point by closeness, with the coordinate folded back at each edge as many times as it
  takes. Write it once as a shader helper and use it in both effects. Read with `texelFetch`, not with the
  graphics card's own smoothing.
- An effect whose strength parameters are at their defaults is skipped, as now.

### 2. A seed and a time for effects that need them

- `window.sensorium.render` gains two things in its last argument, beside `allowFlicker`: `seconds` (the time
  of this frame, default 0) and `seeds` (a list with one whole number, or nothing, for each effect in the
  profile). An effect's module receives its seed and the frame's time.
- With no seed given for an effect, the page makes one of its own: a whole number below 2**31 worked out from
  the effect's place in the profile and its name, the same on every run. The Python draws its seed from a
  generator the page does not have, so the two differ unless a seed is given. Say so in `web/README.md`.
- Only `visual-noise` uses its seed and only it and `brightness-alteration` use the time.

### 3. Tests, in new files under `web/tests/`

Python gives the reference at test time, as in WB-01's tests. For `visual-noise`, a helper script prints the
seed the Python effect drew, by making the effect the way `sensorium/render.py` does for render seed 0, and
the test hands that number to the page.

## Measure

- Milliseconds for one 1920 by 1080 frame through each of the seven in the page, as in WB-01 (median of five
  after two warm-ups, timed to the end of `readPixels`). Say that the browser drew in software.

## Done when

- `npm test` passes here and in CI's `browser` job, and `uv run pytest` still passes. Each new test is checked
  by breaking the code it covers, in two different ways where the effect has more than one parameter.
  - **Same as the reference.** For each of the seven, on `chart` and `scene`, through its test profile
    (`tests/profiles/suppression.json`, `haze.json`, `edge.json`, `brightness.json`, `double.json`,
    `fringes.json`, `noise.json`) at intensity 0.25, 0.5 and 1: the page differs from
    `uv run sensorium render` by at most 2 levels in any channel of any pixel, and by under 0.5 on average.
    If that cannot be met for an effect, stop and report the largest difference and where it is. Do not
    change the number.
  - **Every parameter moves the page as it moves the Python.** The test profiles move one parameter each.
    For each parameter they leave alone (`darkening`, `lightness`, `reach`, `swell`, `period`, `angle`,
    `balance`, `outward`, `size`, `rate`, `colour`), one more comparison with the Python through a profile
    written at test time that sets it away from its default.
  - **Time.** `brightness-alteration` with `swell` 1 and `period` 4, and `visual-noise` with `rate` 2: the
    page at `seconds` 0, 1 and 2 against the Python's frames 0, 1 and 2 of a three-frame folder rendered with
    `--fps 1`, to the same bound.
  - **The hash.** The five numbers pinned in `tests/test_visual_noise.py` come out of the page's own
    arithmetic, read through a test shader or a script function that the shader's text is built from.
  - **The mirrored edge.** A bright line at each edge of a small picture is not smeared into a band by
    `double-vision` or `chromatic-aberration`, as `tests/test_double_vision.py` checks for the Python.
  - **Odd shapes.** Each effect on pictures 53 by 41 and 41 by 53, to the same bound.
  - **No console errors** during any test.
- `web/profiles/index.json` still lists `ketamine`, and the page still marks it as needing an effect it lacks,
  now naming only `tracers`.
- For the orchestrator's look, save under `docs/reports/WB-03/` one picture per effect: the page's render of
  the `scene` through that effect's test profile at intensity 1, beside the Python's, labelled.

## Report

`docs/reports/WB-03.md`, on the order's branch. A table of each check with its command and last lines of
output, the largest and the average difference from the reference for each effect, picture and intensity, the
measurements, how the seed is made, the CI run's result and head commit for both jobs, and the pictures by
path. Verified and not verified are kept apart.
