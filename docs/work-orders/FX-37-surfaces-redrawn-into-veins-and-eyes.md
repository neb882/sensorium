# FX-37: surfaces redrawn into crawling veins and eyes (DMT's middle)

> **Status 2026-12-03:** written by the main session (`docs/PLAN.md`, item 5). A page prototype first (HK-02). The owner allowed drawn eyes on 2026-12-03.

**Branch:** `fx-37`, from `ccr-3336c323-o8d9o0` (FX-36 is merged there). **For:** a builder.

**Why.** Video 1's DMT state redraws the forest in steps over 14 seconds, as measured by the second model
(`docs/REFERENCES.md`):
- edges sharpen and take coloured lines;
- shaded gaps round into eyes, growing from about 10 (0.03 to 0.08 of the height across) to about 40 (up to
  0.14), which stay where they formed;
- stems lengthen into veins 0.006 to 0.018 of the height wide that follow the footage's own edges and crawl.

The neural renders on the owner's card reach only part of this, and outside the page. Find the Effect Index entry
that names this (transformations, or geometry's embedded levels) and link it.

## Do

1. **Veins.**
   - Take the edges of the scene's light, blurred over 0.004 of the height.
   - Draw them as glowing lines of `width`. Their colour comes from a cycling palette (`hue`, turns a second).
   - They crawl: a noise is carried along each edge's direction by a few steps of line-integral convolution, and
     moved along it at `crawl` (fractions of the height a second, held by FX-36's flash rule).
2. **Eyes.**
   - Places: dark blobs of the scene's light (a difference of two blurs at `size`, 0.03 to 0.14 of the height), on
     a lattice of candidate places from the hash so the count is bounded (`eyes`, up to 40).
   - Each eye: an almond outline of two arcs, an iris ring in the palette, a dark pupil.
   - Each grows over `grow` seconds, holds its place on screen, and fades over 1 second if its blob leaves.
   - An eye's light never changes faster than FX-36's rule allows: no blinking.
3. **Parameters:** `veins` and `eyes` (each 0 to 1, its strength), `width`, `crawl`, `size`, `count`, `grow`, `hue`,
   `sharpen` (an edge-sharpening of the scene under them, 0 to 1).
4. Stills for the orchestrator on the test clip and a CC0 forest frame at 0.5 and 1.

## Checks

Page tests: unchanged at 0, repeatable, and one short, small clip (at most 2 seconds, 160 by 90) with no pixel crossing
its mean more than 6 times a second (the owner's decision of 2026-12-03: flashing is held by the guards at run time, and an
effect keeps one short flash test, not one per family or range). The eyes' count never passes `count`.
