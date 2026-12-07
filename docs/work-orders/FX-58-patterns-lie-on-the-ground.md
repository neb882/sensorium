# FX-58: patterns lie on the ground, smaller and flatter the further off, with no depth model

> **Status 2026-12-07:** written by the main session from the second model's reply 051 part B, then read by `sn-reader`
> (it built the order's tables for 540 rows in a script) and its twelve findings written in. Ready once FX-55 is
> merged. Branch `fx-58`, from the session branch once FX-55 is merged into it (the main session names the commit when
> it starts the builder). For a builder on the page. Page tests, and the Python loader's check of one new key. A report
> file is not needed: the last message is the record. The main session updates `docs/PROGRESS.json` and `docs/LOG.md`.

## Why

The owner's first pick of 2026-12-06 is that effects stick to the scene, first in motion and then in depth. FX-55 is the
motion half. This order is a first trial of the depth half, with no depth model: whether a model made by others may come
into the page is the owner's call, still open (reply 052 part A, about 37 to 49 MB with its runtime).

The second model watched works in which a pattern lies on the ground (reply 051 part B, `docs/REFERENCES.md`, "Effects
while the camera moves, and with depth"). Its figures are its own readings by eye, and nobody here has checked them:

- Patterns are 2.5 to 4 times smaller on far ground than on near ground: 0.08 to 0.11 of the height near the boots, 0.04
  to 0.06 mid-plateau, 0.02 to 0.03 at the far lip.
- They lie in the surface's plane, foreshortened on a floor that recedes, and not square to the screen.
- Nearer things hide them, and near things move faster than far ones. Neither is attempted here.

The guess this order makes: below a horizon the frame is a floor seen at a slant, nearer the lower it is. Above the
horizon nothing is known, so the pattern keeps the size it has at the horizon and stands square to the screen there.
Every figure below is guessed.

Accepted for a first trial: the table is read by the scene's row (the screen row less `info.moved`'s y), so the horizon
moves with the scene. After a tilt of about 0.4 of the height the horizon is off the frame, and the whole frame then sits
on rows of scale `far` or 1. A table by screen row would keep the horizon still but would break the sticking of FX-55.

## The rules for every change

- A profile with no `ground` draws exactly what it draws today, bit for bit, in every page test. Keep each effect's
  present shader expression, unchanged, in the branch taken with no `ground`; the ground path is a separate branch under
  a uniform flag (`uGround`), so that no rewrite of the old path changes the last bit.
- Intensity 0 is the input unchanged, with `ground` or without it.
- The same frames, profile, intensity, seed and frame rate give the same pixels.
- FX-55's sticking holds: the ground point is found from the scene's point (the screen pixel less `info.moved`).
- No new Python effect and no new effect parameter: `web/effects.json` does not change. `ground` is a profile key that
  only the page reads, as `settle` is (FX-51).

## The changes

1. **The key.** A profile may hold `ground`: `{"horizon": H, "far": F, "flat": L, "effects": [NAMES]}`.
   - `horizon`: 0.2 to 0.8, the row of the horizon as a part of the height from the top.
   - `far`: 0.1 to 1, the pattern's size at the horizon as a part of its size on the bottom row.
   - `flat`: 0 to 1, how far the pattern is flattened down the frame as the floor recedes: 0 not at all, 1 as far as a
     floor seen in perspective is.
   - `effects`: a list of one or more names, each `symmetrical-texture-repetition` or `drifting`, each named in the
     profile's `effects` list. Where the profile lists the same effect twice, both entries take the ground.
   The page's loader (`web/lib/profile.js`, beside `checkSettle`) and the Python loader (`sensorium/profile.py`) refuse,
   with the same words in each: `ground` not an object; a key missing; a key not known; `horizon`, `far` or `flat` not
   a number in its range; `effects` not a list, or empty; an item not a string; a name that is neither effect; a name
   not in the profile's `effects` list; a name given twice. Python's `Profile` is a frozen dataclass built by position:
   add a `ground` field and mend any test that builds `Profile(...)` by position. `sensorium check` (`sensorium/cli.py`,
   `_check`) adds `ground` to what it names as page only (`page only: ..., ground`). The Python render ignores it.
2. **The scale of each row.** Let `v` be 0 on the horizon's row and 1 on the bottom row, in a straight line between.
   - Below the horizon, the scale across is `s = far + (1 - far) * v`, and the scale down is `sd = s * (1 - flat + flat
     * s)`.
   - Above the horizon the scale across is `far`. The scale down goes from its value on the horizon's row to `far` over a
     band of 0.1 of the height above it, in a straight line, and is `far` above that band.
   - A scale of 1 is the pattern as it is drawn today. At `far` 1 and `flat` 0 every scale is 1.
3. **The ground row.** For rows `y` from 0 (top) to `H - 1` (bottom), the ground row is `g(H - 1) = H - 1` and `g(y) =
   (H - 1) - (the sum of 1 / sd(r) for r from y + 1 to H - 1)`. So `g(y) = y` where every scale is 1, and `g` rises
   strictly down the frame.
   - Between rows, `g` and `s` are read by a straight line between the two rows either side: the scene's row is not a
     whole number, since `info.moved` is not.
   - Beyond the frame, `g` goes on in a straight line: above the top row with the top row's slope (`1 / sd(0)`), below
     the bottom row with slope 1; `s` and `sd` take the nearest row's.
   - The inverse (the row of a ground row) is a search over the same table, with the same straight lines between rows
     and the same extension beyond the frame.
   - Store the table as a texture one column wide of floats (`r32f` or `rgba32f`), read with `texelFetch` and a straight
     line between the two rows in the shader; a float texture cannot be filtered (`web/lib/gpu.js`). Check what
     `gpu.upload` takes, and extend it for floats if it takes only bytes. A uniform array does not fit: 1,080 rows is over
     WebGL2's least count of fragment uniforms. The inverse may be a binary search in the shader (about 11 steps for
     1,080 rows). Build the table again only when the height or `ground` changes. Export the function that builds it, so
     that the tests can read it.
4. **Symmetry** (`web/effects/symmetrical-texture-repetition.js`). Where the effect is named in `ground`, its point is
   `((x - middle_x) / s(y), g(y) - middle_y) / uScale` for the scene point `(x, y)`, in place of `((x, y) - middle) /
   uScale`. The cell and its centre are found there. The folded point is taken back to the screen: its row through the
   table's inverse, its column as `middle_x + X * s` with `s` read at that row; then `info.moved` is added, as FX-55
   does. The gate, `outward`'s weight and the mirroring at the frame's edges stay on the screen.
5. **Drifting** (`web/effects/drifting.js`). Where the effect is named in `ground`, the flow is read at the ground point
   `(middle_x + (x - middle_x) / s(y), g(y))` of the scene point (so the eddies are smaller and flatter far off), and the
   carry and the stroke are multiplied by the scale across (for x) and the scale down (for y) of the scene point's row,
   so that far ground moves less on the screen. The edge weight (`reach`) stays on the screen. The pass that draws and
   the pass that finds the longest stroke (`LONGEST_FRAGMENT`) both read the flow through one shared GLSL function, so
   that the count of reads is worked out on the field that is drawn.
6. **From the profile to the effects.** `Session` (`web/lib/render.js`) has no profile today. Give it the parsed
   profile's `ground` (or null) by one route, chosen to fit the code (a constructor option, or an option of `frame`), and
   set it at every place that makes a `Session` or a frame for a profile: `web/app.js` (the live page), `web/lib/api.js`
   (`clip`, and `render` by way of `renderer.render`), and `web/lib/save-video.js`. `web/lib/sitting.js` reaches it
   through `api.render`. `chain` puts `info.ground` only on the effects named, by name, beside `info.moved`.
7. **The drafts are not changed.** The main session decides from the look whether a draft takes `ground`.

## Checks

New tests go in a new file, `web/tests/ground.test.mjs`. Where it needs the moving windows and helpers of
`web/tests/stick.test.mjs`, move those into `web/tests/followtools.mjs` and import them in both, rather than copy them.
Each test that guards intensity 0 or repeatability must fail when the code it covers is broken: break it, see it fail,
restore it, and run with `PYTHONDONTWRITEBYTECODE=1`. Where a bound below is a first guess, measure first and set the
bound with room, as FX-55 did, and say the measured figure in the last message.

The values for checks 3 to 5, each effect alone in a profile at intensity 1:

- **Drifting:** `amount` 0.02, `smear` 0, `size` 0.1, `speed` 0, `reach` 1, `breathe` 0. The picture is a ramp of light
  across the frame for sizes across (so that the change is the flow across times a constant), and a ramp down the frame
  for sizes down. Measure a size as the lag at which the autocorrelation of the change, along a row (or down a column),
  falls to a half.
- **Symmetry:** `solidity` 1, `share` 1, `scatter` 0, `texture` 0, `outward` 0, and a cell of 0.25 of the height. The
  picture is the `scene` of `sensorium synth` (or a picture made in the test with detail everywhere). Measure a size as
  the first peak of the autocorrelation of the change's size (`|output - input|`), along a row (or down a column).
- Before the ground checks, the same measure on a render with no `ground` must give the size the values set, within 10
  percent: else the measure is wrong, not the build.

1. **No `ground`, no change:** every page test of the two effects (`web/tests/symmetry.test.mjs`,
   `web/tests/drifting.test.mjs` and any other that draws them) and FX-55's stick tests pass unchanged.
2. **The identity:** `ground` with `far` 1 and `flat` 0 draws, frame for frame, what the same profile draws with no
   `ground`, within 1 level, for both effects, on a still and on a panning window.
3. **Smaller far off:** with `horizon` 0.4, `far` 0.3 and `flat` 0. The near band is `v` from 0.05 to 0.15, the bottom
   band `v` from 0.85 to 0.95. The size across in the near band over the size across in the bottom band is the mean of
   `s` over the near band over its mean over the bottom band (about 0.40, worked in the test from the formulas), within
   20 percent.
4. **Flatter far off:** with `horizon` 0.4, `far` 0.3 and `flat` 0.5 (at `flat` 1 the near cells are only a few rows
   tall). The size down the frame in the near band over the size down in the bottom band is the mean of `sd` over the
   near band over its mean over the bottom band, worked in the test, within 25 percent. Across it is as check 3 says.
5. **Above the horizon:** with `horizon` 0.4, `far` 0.3 and `flat` 0. The size across in rows 0.1 to 0.25 of the height
   over the size across in the bottom band is `far` over the mean of `s` over the bottom band (about 0.32), within 20
   percent.
6. **The table:** read the exported table for the corners (`horizon` 0.2 and 0.8, `far` 0.1 and 1, `flat` 0 and 1) at a
   height of 540 and of 1,080. `s` and `sd` have no step between neighbouring rows larger than 3 times the median step,
   across the horizon's row and the band's edge included; `g` rises strictly; and the inverse of `g(y)` is `y` within
   0.001 of a row, for every row and for rows 50 beyond each end of the frame.
7. **Sticking:** FX-55's check 2 (the correlation of a stuck pattern on a panning window) with `ground` on, at `horizon`
   0.4, `far` 0.5 and `flat` 0.5. Set the bound from the measurement with room, no lower than 0.8.
8. **Intensity 0** with `ground` on, on a panning run: every frame is the input.
9. **Repeatable:** two runs of the same panning clip with `ground` on give the same pixels.
10. **The loaders:** a test each in the page and in Python for every refusal of change 1, in the same words, and one that
    `sensorium check` says `page only: ` with `ground` among the names.

## Look

Draw with `tools/page_clip.mjs`, `--height 540 --seconds 16 --version 0`, the psilocybin and the LSD drafts at 0.7: each
once as it is and once from a copy with `"ground": {"horizon": 0.42, "far": 0.3, "flat": 0.6, "effects":
["symmetrical-texture-repetition", "drifting"]}` added. Write each copy under its own file name (`out/ground/
psilocybin-draft.json`, `out/ground/lsd-draft.json`), since `page_clip` holds a profile's `name` to its file name. Use two
public-domain clips, fetched into `out/`:

- the CC0 drone clip of the burnt slope (<https://archive.org/details/postfire15years>), from its start;
- the National Park Service's hand-held walk into a bedroom
  (<https://archive.org/details/nps-video-eise-red-guest-room>), with `--start 5` to pass its title card; its floor
  recedes.

If either cannot be fetched, say so. Give the paths and the page flash counts in the last message. Do not judge the
look: the main session does.

## Documents

- `docs/PROFILES.md`: the key, its ranges and refusals, and a section on the ground, each figure guessed, with the
  horizon that moves with the scene.
- `web/README.md`: a section, "Patterns that lie on the ground", and the two effects' rows.
- `docs/EFFECTS.md`: the two effects' rows say the page can lay them on the ground.
- `docs/TESTS.md`: a row for `web/tests/ground.test.mjs`, and the rows of any test file changed.
