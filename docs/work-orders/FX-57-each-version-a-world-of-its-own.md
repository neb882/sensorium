# FX-57: each version of the top a world of its own, not one visit shuffled

> **Status 2026-12-07:** written by the main session from the second model's replies 045 (part C) and 047 (part E),
> and from a fact-finder's reading of `web/effects/geometry.js` ("What the code does today"). Not yet read. Branch
> `fx-57`, from the commit the main session names when it starts the builder. A page prototype (`geometry`), page tests
> only. A report file is not needed: the last message is the record.

## Why

The DMT draft's top (FX-49, FX-50) lets the seed of the page's version choose what each stay at the top shows. The
second model watched versions 0 to 5 for two minutes each (reply 045, part C). Its findings are its own readings, and
nobody here has checked them:

- **Two versions feel like one visit shuffled.** Every version opens on the same wheel of 12 folds. The places are the
  same three: the wheel, the being, and a hall. The being over a hall looks the same as the being alone. The stays keep
  one rhythm of about 14 seconds. Colour looks and hall families vary, but "switching versions still reads as
  reshuffling the same three rooms rather than entering a different world".
- **Low folds look sparse.** Halls of 8 folds (a cobweb, a tunnel) "look sparse and screensaver-like". Halls of 12 to
  16 folds hold the eye.
- **The being holds the eye most.** The wheel turns familiar after repeat visits.

In a reference that goes from a church into the top and back (reply 047, part E.2), every change of place is a morph
in place or a dissolve, with no flare and no fall to black. Each part of the visit has its own colours and light. The
reply's first suggestion: "give each version its own visual world, lighting mood, and colour palette".

## What the code does today

From a fact-finder's reading of `web/effects/geometry.js` (line numbers as of `2c648a6`):

- `placesOf(seed, places, count)` (about 207 to 230) draws each stay's `who` (wheel, being, hall, being over hall:
  `WHOS`, 183), a factor of the folds (`FOLD_FACTORS = [0.75, 1, 1.25, 1.5]`), a hall family (honeycomb, tunnel, spiral
  or cobweb, equal chances) and two signs. **The first stay is fixed:** the wheel with the profile's own `folds` (209).
  `foldsOf` (196 to 200) gives 8, 12, 14 or 16 folds for the draft's 12.
- `staysOf` (234 to 242) gives each stay a share of the hold from 0.7 to 1.4 times the same length (`SHARE_RANGE`),
  about `visits` (14) seconds.
- `coveredAt` (302 to 318) covers each change with a flare or a fall to black, half and half (`COVERS`, 192), eased over
  up to 1.2 seconds, a flat field at the middle, where the place switches.
- Colour looks (`lookOf`, `looksAt`, 331 to 357) change `restyle` times a second through the whole clip, whatever the
  stay. Each look is filled, outlines on black or one colour, gold one time in five, or three hues a third of a turn
  apart at any base hue. The version changes only the seed.
- **The being:** the shader mixes the being over everything by `uFace` (1173 to 1177), and the draft's `face` is 1 from
  0.92 of its slider. So at the top the being covers the wheel or the hall behind it whole. The header says so (44 to 45).

## The changes

Every figure below is guessed. Mark each so in the code's comments and in `web/README.md`'s `geometry` row.

1. **A world for each version.** The place seed (`info.placeSeed`, or the instance's own seed) draws one world for the
   run, from a list `WORLDS` of five. A world sets:
   - its colour looks: the base hues the looks draw from (a range of hue), and its shares of filled, outlines and one
     colour;
   - its pace: a factor on the length of its stays, from 0.8 to 1.6;
   - its changes: the share of each kind of change of place (change 4).

   The five, as a start (each line a guess, after the second model's descriptions of the references):

   | World | Hues | Looks | Pace | Changes |
   | --- | --- | --- | --- | --- |
   | gold | gold, red and near-black only (today's gold look) | filled half, outlines half | 1.4 | dissolve 0.75, black 0.25 |
   | ochre and crimson | ochre to crimson, with one dark blue | filled mostly | 1.2 | dissolve 0.75, flare 0.25 |
   | neon | any hue, at full saturation | outlines on black mostly | 1.0 | flare 0.5, dissolve 0.5 |
   | cold | blue to violet, with one pale gold | one colour and outlines | 1.6 | dissolve 0.5, black 0.5 |
   | rainbow (today's looks) | any hue, as today | as today | 1.0 | flare 0.5, black 0.5 |

   A world chooses only among what the looks and changes can do today, and the dissolve of change 4. With the draft's
   `places` at 0 (below 0.84 of its slider) nothing changes from today: no world is drawn.
2. **The first stay is drawn too.** With `places` at 1, the first stay's who is drawn from the wheel, the being and the
   hall (not the being over the hall), with the world deciding nothing about it. At `places` under 1 it keeps the wheel
   with the chance of one less `places`, as later stays keep today's turn.
3. **No hall under 12 folds.** A hall stay (who 2 or 3) has at least 12 folds (`HALL_LEAST_FOLDS`), and at most 16 as
   today. The wheel and the being keep `foldsOf` as it is.
4. **A dissolve between places.** A third kind of change, `dissolve`: over the change's ease, the frame is the place
   before mixed into the place after, the mix following `coverShape`'s rise (0 at the start, 1 at the end), with no
   flat field. Both places are drawn at once while it lasts, so the frame costs about twice as much for that second.
   Its ease is twice a flare's (up to 2.4 seconds). Which kind a change takes is drawn from the world's shares.
5. **The being over a hall shows the hall.** In a stay of the being over the hall, and of the being over the wheel,
   the being is mixed over what is behind it by its own coverage. Its ground, the parts of its paint that are near
   black, show the hall or the wheel behind it, at any `face`. Define the coverage from the being's paint (its light, or
   a mask its drawing already has), and say which in the header. So the being alone (over the wheel) and the being over
   a hall now differ at `face` 1.
6. **The header** of `geometry.js` says all of this, and drops the sentence that the two beings draw the same pixels.

Not in this order: rooms with volume (vaults, colonnades, stairs); the sound following the places; a way in that
differs by version; things that float inside a hall; the closed list's own colours (it keeps its own looks, and follows
the open list's places as today).

## The rules

- Intensity 0 is the input unchanged. The same frames, values, seed and version give the same pixels. A redraw gives
  the same pixels.
- With `places` at 0 every frame is the same as today, pixel for pixel.
- The closed list follows the open list's places, as `web/tests/closed-eyes.test.mjs` holds today, and its stay and
  change kind too (it reads the same seed).
- Tests that pin today's choice of places change in the commit that changes the choice, each with its reason in the
  commit message. The fact-finder found these: `web/tests/geometry.test.mjs` near line 155 (the first stay is the wheel;
  this order changes it on purpose) and near line 221; `web/tests/draft-dmt.test.mjs` near lines 613, 634 and 654;
  `web/tests/closed-eyes.test.mjs` near line 742.

## Checks

Each test that guards intensity 0 or repeatability must fail when the code it covers is broken: break it, see it fail,
restore it, and run with `PYTHONDONTWRITEBYTECODE=1`.

1. **Worlds:** over seeds 1 to 200, each of the five worlds is drawn at least 20 times. A world's looks keep to its
   hues: over its seeds, every look's three hues lie in the world's range.
2. **First stays:** over seeds 1 to 200 at `places` 1, the first stay is each of the wheel, the being and the hall at
   least 40 times, and never the being over the hall. At `places` 0 it is always the wheel.
3. **Folds:** no hall stay has under 12 folds over seeds 1 to 200.
4. **Dissolve:** for a seed whose second change is a dissolve, the frame at the middle of the change is neither place's
   own frame and is not a flat field, and its mean differs from the mean of the two places' frames by under 3 levels.
   A flare or black change is a flat field at its middle, as today.
5. **The two beings differ:** at intensity 1 (`face` 1), a frame of the being over the wheel and a frame of the being
   over a hall, same looks, differ by more than 12 levels on average. Without change 5 they do not.
6. **Today kept:** at `places` 0, a clip of the draft at 0.8 gives the same pixels as before this order.
7. **Repeatable:** two runs of the same version give the same frames; a redraw gives the same frame.

Breaks to try, each of which must fail a test: the first stay forced back to the wheel (check 2); `HALL_LEAST_FOLDS`
removed (check 3); the dissolve drawn as a flat field (check 4); the being mixed by `uFace` alone (check 5).

**Look** (for the main session; you need only make them): a sheet of versions 0 to 5 of the DMT draft at intensity 1,
one row a version, one frame at the middle of each of its first six stays, over the forest scene. Use
`tools/page_clip.mjs` or the page's `clip` with `sinceTop` and `topLasts`, and say how you made it. Give the page flash
count of a two-minute clip of version 0 at 1 before and after.

## Documents

- `web/README.md`, the `geometry` row: the worlds, the first stay, the folds of a hall, the dissolve and the being's
  ground, with their standing.
- `docs/EFFECTS.md`: one line to the same effect.
- `docs/TESTS.md`: the rows of the test files you change or add.
