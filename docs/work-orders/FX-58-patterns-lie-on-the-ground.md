# FX-58: patterns lie on the ground, smaller and flatter the further off, with no depth model

> **Status 2026-12-07:** written by the main session from the second model's reply 051 part B. Not read yet. Branch
> `fx-58`, from the session branch once FX-55 is merged into it (the main session names the commit when it starts the
> builder). For a builder on the page. Page tests, and the Python loader's check of one new key. A report file is not
> needed: the last message is the record.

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

## The rules for every change

- A profile with no `ground` draws exactly what it draws today, bit for bit, in every page test.
- Intensity 0 is the input unchanged, with `ground` or without it.
- The same frames, profile, intensity, seed and frame rate give the same pixels.
- FX-55's sticking holds: the ground point is found from the scene's point (the screen pixel less `info.moved`).
- No new Python effect and no new effect parameter: `web/effects.json` does not change. `ground` is a profile key that
  only the page reads, as `settle` is (FX-51).

## The changes

1. **The key.** A profile may hold `ground`: `{"horizon": H, "far": F, "flat": L, "effects": [NAMES]}`. All four keys are
   needed and no other is taken.
   - `horizon`: 0.2 to 0.8, the row of the horizon as a part of the height from the top.
   - `far`: 0.1 to 1, the pattern's size at the horizon as a part of its size on the bottom row.
   - `flat`: 0 to 1, how far the pattern is flattened down the frame as the floor recedes: 0 not at all, 1 as far as a
     floor seen in perspective is.
   - `effects`: a list of one or more names, each `symmetrical-texture-repetition` or `drifting`, each named in the
     profile's `effects` list.
   The page's loader (`web/lib/profile.js`) and the Python loader (`sensorium/profile.py`) check it with the same refusals
   in the same words, as they check `settle`. `sensorium check` names `ground` among what is page only. The Python render
   ignores it.
2. **The scale of each row.** Let `v` be 0 on the horizon's row and 1 on the bottom row, in a straight line between.
   - Below the horizon, the scale across is `s = far + (1 - far) * v` and the scale down is `s * (1 - flat + flat * s)`.
   - Above the horizon the scale across is `far`. The scale down goes from its value on the horizon's row to `far` over a
     band of 0.1 of the height above it, in a straight line, and is `far` above that band.
   - A scale of 1 is the pattern as it is drawn today. At `far` 1 and `flat` 0 every scale is 1.
3. **The ground point.** A pixel's ground point is found from its scene point `(x, y)`: across, `(x - middle) / s` of its
   row; down, the sum over the rows from the bottom row up to it of one over the scale down. Build both as a table of one
   value a row (a texture one pixel wide, or a uniform array), made again only when the height or `ground` changes. Rows
   of the scene point that fall off the frame take the scale of the nearest row. The table's inverse (the row of a
   ground point) is read from the same table.
4. **Symmetry** (`web/effects/symmetrical-texture-repetition.js`). Where the effect is named in `ground`, the cell and its
   centre are found at the ground point, and the folded point is taken back to the screen through the table's inverse,
   then has `info.moved` added as FX-55 does. The gate, `outward`'s weight and the mirroring at the frame's edges stay
   on the screen. A pixel at a cell's centre reads itself.
5. **Drifting** (`web/effects/drifting.js`). Where the effect is named in `ground`, the flow is read at the ground point
   (so the eddies are smaller and flatter far off), and the carry and the stroke are multiplied by the row's scale across
   (for x) and scale down (for y), so that far ground moves less on the screen. The edge weight (`reach`) stays on the
   screen. The pass that finds the longest stroke works on the same field that is drawn.
6. **The session.** `lib/render.js` passes the profile's `ground` to the effects it names (in `info`, beside
   `info.moved`), for the live page, the saved video, `window.sensorium.clip` and `window.sensorium.render` alike.
7. **The drafts are not changed.** The main session decides from the look whether a draft takes `ground`.

## Checks

Use the windows of `web/tests/followtools.mjs` (960 by 540) for moving clips, and a still with texture everywhere (the
`scene` of `sensorium synth`, or a picture of noise made in the test) for the sizes. Each test that guards intensity 0 or
repeatability must fail when the code it covers is broken: break it, see it fail, restore it, and run with
`PYTHONDONTWRITEBYTECODE=1`.

1. **No `ground`, no change:** every page test of the two effects passes unchanged, and the stick tests of FX-55
   (`web/tests/stick.test.mjs`) pass unchanged.
2. **The identity:** `ground` with `far` 1 and `flat` 0 draws, frame for frame, what the same profile draws with no
   `ground`, within 1 level, for both effects, on a still and on a panning window.
3. **Smaller far off:** with `horizon` 0.4, `far` 0.3 and `flat` 0, each effect alone at values that show it plainly. In a
   band just below the horizon (`v` from 0.05 to 0.15) the pattern's size across is 0.3 times its size in the bottom band
   (`v` from 0.85 to 0.95), within 20 percent. Measure the size from the effect's change (output less input): for
   symmetry the spacing of the cells along a row, for drifting the width at which the change's correlation along a row
   falls to a half. Write the measure in the test and say why it measures size.
4. **Flatter far off:** the same with `flat` 1. Down the frame, just below the horizon, the pattern's size is the scale
   down there times its size in the bottom band, within 25 percent. Across it is as in check 3.
5. **Above the horizon:** with `horizon` 0.4, `far` 0.3 and `flat` 1, the size across in a band above the horizon's
   band (rows from 0.1 to 0.25 of the height) is within 20 percent of the size across just below the horizon.
6. **No seam:** in the same render, the change's mean along each row, taken row by row from 0.2 to 0.6 of the height,
   has no step between two neighbouring rows larger than 3 times the largest step between two neighbouring rows
   elsewhere in that span. Say what it found.
7. **Sticking:** FX-55's check 2 (the correlation of a stuck pattern on a panning window) holds with `ground` on, at the
   same bound.
8. **Intensity 0** with `ground` on, on a panning run: every frame is the input.
9. **Repeatable:** two runs of the same panning clip with `ground` on give the same pixels.
10. **The loaders:** a test each in the page and in Python for every refusal of change 1, in the same words, and one that
    `sensorium check` names `ground` among what is page only.

## Look

Draw with `tools/page_clip.mjs`, 16 seconds at 960 by 540, the psilocybin and the LSD drafts at 0.7: each once as it is
and once from a copy in `out/` with `"ground": {"horizon": 0.42, "far": 0.3, "flat": 0.6, "effects":
["symmetrical-texture-repetition", "drifting"]}` added (keep the copy's file name, so the seed is the same). Use two
public-domain clips, fetched into `out/`: the CC0 drone clip of the burnt slope
(<https://archive.org/details/postfire15years>, the first 16 seconds) and the National Park Service's hand-held walk
into a bedroom (<https://archive.org/details/nps-video-eise-red-guest-room>, 16 seconds from 5 seconds in, past its
title card), whose floor recedes. If either cannot be fetched, say so and use a panning run of the forest windows made
into a video. Give the paths and the page flash counts in the last message. Do not judge the look: the main session
does.

## Documents

- `docs/PROFILES.md`: the key, its ranges and refusals, and a section on the ground, each figure guessed.
- `web/README.md`: a section, "Patterns that lie on the ground", and the two effects' rows.
- `docs/EFFECTS.md`: the two effects' rows say the page can lay them on the ground.
- `docs/TESTS.md`: a row for each new test file.
