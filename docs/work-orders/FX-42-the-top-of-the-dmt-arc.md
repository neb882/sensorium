# FX-42: the top of the DMT arc, a wheel of nested pods and a being that never holds still

> **Status 2026-12-04:** done. Round 2 (8ff1a99) passed the look check (12:27 UTC) and is merged into the session branch at a45346a. Before it: round 2 asked for at 12:13 UTC. The wheel passes the look. The being does not yet: its head is one egg with one fill at every `nest`, its large shapes hold still across the strip, most looks are one family of hue, and two round eyes on an egg read as a cartoon. The builder was asked to fold the whole head into smaller heads, move the outline and the lattice, give the filled drawing three or more hues, and make the eyes smaller, almond-shaped and of a changing number.
> **2026-12-04:** written by the main session from the owner's word of 2026-12-04 and a second reference. For a builder.

**Branch:** `fx-42`, from `ccr-3336c323-o8d9o0`.

**Why.** The owner saw the DMT draft's top on a phone, the golden mandala with a face (`geometry`'s `face`, DR-05), and
said: "this face graphic should be a lot more fractal, moving and disorienting". With it they shared a second, longer
replication. Read `docs/REFERENCES.md`, "A second, longer Symmetric Vision DMT replication", before anything else: its
rows for 58 to 158 seconds are what this order builds to. The file itself is not in the repository and you do not need
it. Build to the description, in the project's own drawing. Copy nobody's picture and draw nobody's likeness.

What is wrong with today's top, in one line: it is one clean emblem that only glows. The reference's top is made of
parts within parts, changes its colours and its drawing several times a second, and is never the same picture twice.

## Do

All of it in `web/effects/geometry.js`, a page prototype. Every new parameter leaves the picture as it was at 0.

1. **A wheel of nested pods** (a new parameter, `wheel`, 0 to 1). `folds` pods stand round the centre. Inside that ring is
   a ring of smaller pods, and inside that a smaller one, down to a star at the centre: the same shape at every size.
   Each pod is filled with a pattern of its own, chosen by its ring and its place: a grid of dots, a lattice of cells or
   fine curved stripes. A thin bright line edges every pod. The wheel turns, flows towards the centre, and its pods swell
   and shrink.
2. **A being in place of the emblem.** `face` keeps its name and now draws this.
   - It is the same left and right, and it is not the same all round.
   - It is made of parts within parts. Fold and shrink the plane several times, so that every part holds smaller
     copies of the parts (a new parameter, `nest`, the number of levels). More levels must show as more fine detail.
   - It never holds still. The folds' places and angles move with time, at rates that do not line up, so that the parts
     swell, slide and turn into other parts (a new parameter, `morph`, how fast). Two frames half a second apart are
     plainly different pictures, and no frame comes back within 30 seconds.
   - It still reads as a being. Keep these while the rest changes: an eye or a pair of eyes high in the middle, with an
     iris and a pupil that wanders; an arch over it; a band of square spirals at each side; a lattice of diamonds
     behind. Smaller eyes sit in the smaller copies.
   - No flat areas: every region carries one of the three patterns of the wheel.
3. **The drawing changes whole** (a new parameter, `restyle`, changes a second, 0 to 4), for the wheel and the being
   both. At each change the colours are new (two or three hues, drawn from the seed and the count of changes, never
   `Math.random`) and the drawing is one of three: filled shapes, bright outlines alone on black, or one colour only.
   A change takes about a tenth of a second. Gold on black is one of the looks it passes through.
4. **The DMT draft** (`web/profiles/dmt-draft.json`). After the white field: the wheel from about 0.86, the being from
   about 0.93, both changing two to three times a second at 1. Nothing comes down over the top half of the slider
   (`web/tests/` holds that for every page profile). The being's light still follows the sound, as `shine` does today.
5. **Flashing.** This will flash, as the reference does (6.0 a second at its worst). That is allowed: flashing is warned
   of, not capped, and no test holds it (`CLAUDE.md`). `geometry` slows its travel and turn so that no point swings more
   than 1.5 times a second (`FEATURES`). Lift that hold for the new parts if it makes them sluggish, and say what you
   did. Measure and report, do not test: the page's count at intensity 1 in both of the page's modes, "Show as made" and
   "Reduce flashing". If "Reduce flashing" reads over 3 a second, say so plainly in the report.

## Files

`web/effects/geometry.js`, `web/profiles/dmt-draft.json`, `web/tests/geometry.test.mjs`, `web/tests/draft-dmt.test.mjs`,
`web/tests/geometry-before.mjs` only if a test needs a newer "before", `web/README.md`, the `geometry` rows of
`docs/EFFECTS.md`, the rows of `docs/TESTS.md`, and `docs/reports/FX-42.md` with `docs/reports/FX-42/`.

## Checks

Page tests only, sized to what a person would see:

- With `wheel` 0 and `face` 0 the picture is today's, pixel for pixel, in each form.
- The being is the same left and right.
- The same seed and time give the same pixels twice. Two frames half a second apart differ by more than the grain does.
- `nest` at its top shows more fine detail than at 1 (say how you measured it).
- `restyle` changes the colours between two changes and not within one.
- CI passes on your head.

For the look check, in `docs/reports/FX-42/`, each a JPEG under 400,000 bytes:

- two strips of 16 frames at 4 frames a second, one of the wheel and one of the being, on `web/photo.png` or the test
  video at intensity 1;
- one sheet of the being at `nest` 1, 3 and its top.

Draw a 20-second clip with `tools/page_clip.mjs` (`--height 540`, `--rise 16`) on a CC0 clip, do not commit it, and give
its flash count and its loudness figures in the report, with the command that made it.

Say in the report what each strip shows. Do not say whether it is plausible.
