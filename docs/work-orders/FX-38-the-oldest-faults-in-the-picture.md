# FX-38: mend the oldest faults in the picture

> **Status 2026-12-03:** written by the main session. For Astra (`AGENTS.md`). It moves hashes: look at the frames before writing any again, and say in each commit why.

**Branch:** `astra-fx-38`, from `origin/main`.

**Why.** `docs/EFFECTS.md`, "Faults seen by a second model (2026-12-02)", lists nine faults with measurements. None
is mended. Every profile stacks these effects, so every profile carries them. Read that section whole first. One
commit a fault, Python and the page together.

## Do

1. **Mirrored bands at the borders (fault 4).** Where `double-vision`, `stepped-copies`, `chromatic-aberration` and
   `nystagmus` read beyond the frame, the picture folds back and a mirrored strip shows. Choose one remedy for all
   four and say why: hold the edge's pixel, or scale the picture up by just what the shift needs so nothing beyond
   the frame is read. The second hides the edge and loses a sliver of the picture.
2. **Grain that lifts the shadows (fault 5).** `visual-noise` is cut off at black and adds freely above it. Make its
   mean change of light 0 at every level of the picture, in linear light.
3. **Haze and blur that are spent at a quarter strength (faults 2 and 6).** `visual-haze` and
   `visual-acuity-suppression` do most of their work in the first quarter of their range. Reshape each parameter's
   response so that equal steps of the parameter are near-equal steps of what is seen (the fall of colourfulness
   for haze, the size of the blur for acuity). Keep the top of each range where it is. Then rescale the curves of
   every profile in `web/profiles/` and `tests/profiles/` that uses them, so no profile's look changes at its
   intensities 0.5 and 1 by more than 2 levels on the scene.
4. **Clipping (fault 7).** `brightness-alteration` at high stops goes to flat white with coloured clipped edges, and
   `colour-enhancement` pushes one hue far more than another. Roll the highlights off smoothly, and limit vividness
   by how much room each colour has left.
5. **The jolt at the end of a rise (fault 8) and tracers on a still (fault 9):** reproduce each. If it reproduces,
   say what causes it and mend it if the fix is a few lines. If it does not, say so with your render.
6. Faults 1 and 3 (patterns fixed to the screen while the picture slides) are not in this order. Say in the report
   how you would carry a pattern with the picture's movement, and what it would cost in the page.

## Checks

For each fault: a test that fails on the old code, using the section's own measurement where it has one (grain's
mean light within 1 percent of the input's; no mirrored strip at the borders of the chart at the effect's top).
Intensity 0 unchanged, repeatable, each effect's flash count as before. The page within 2 levels of the Python.
