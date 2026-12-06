# FX-52: small twitches of things, and shadows that grow long, for the deliriant draft

> **Status 2026-12-06:** designed by the main session, rewritten the same night from a fact-finder's reading of the
> code ("What the code does today", below), then read by a reader and its findings written in. Ready. Two page prototypes.

**Branch:** `fx-52`, from the commit this order is on.

**Why.** Two things that viewers of deliriant replications single out as true to what they saw, and that the draft
does not have (`docs/research/outside-searches/gemini-chat.md`; described by a model that watched the works and by
their viewers; nobody here has watched them): ordinary things in the room give small sudden twitches, and a shadow
slowly grows long ("the fans shadow becoming long is too accurate"). Neither is of the psychedelic kind: nothing
flows and nothing is patterned. They are among the "new things to see" for the deliriant draft (DR-11). Every figure
is guessed. Request 048's part C asks the second model to time both in two works.

## What the code does today (fact-finder, 2026-12-06)

- `jolts` (`web/effects/jolts.js`) moves the whole picture at moments from `Schedule` in `web/effects/blinks.js`
  (`gap` and `Schedule.event(seconds, every, uneven, least, first)`, from `grainHash` in `web/lib/hash.js`), reading
  it at `here - uMove` with `sampleMirrored`. It is a Python effect too, held to the Python by
  `web/tests/blinks-jolts.test.mjs`: change neither `jolts` nor `blinks`.
- The blur of the deliriant draft (`web/effects/visual-acuity-suppression.js`) reads along a line in two passes. It
  averages; nothing on the page takes the darkest value along a line.
- `apparitions` finds dark places from a coarse grid of the picture's light, about 36 rows high, blurred and read back
  to the processor (`coarseLight`, about lines 647 to 672; `limitOf` and `placeOf`, about lines 266 and 282). No
  effect finds the strongest edge; `transformations` has a structure tensor in a shader.
- A prototype is a module `web/effects/NAME.js` with `export const prototype = true` and a default export that
  carries its own entry (`name`, `prototype`, `title`, `summary`, `flicker`, `built_to`, `params`, `create`), listed
  in `web/effects/index.js`, `web/prototypes.json` (`tests/test_prototypes.py` holds it to the flagged modules),
  `docs/EFFECTS.md`'s prototype table and `web/README.md`'s "Prototypes" table. `web/tests/prototype.test.mjs` runs
  the generic checks on every prototype. `web/tests/projections.test.mjs` is a model for an effect's own tests.
- The deliriant draft's order: drifting, the blur (`visual-acuity-suppression`), `projections`, loss of colour,
  dimming, contrast, haze, `apparitions`, the dark edge, `jolts`, `blinks`. `web/tests/draft-deliriants.test.mjs`
  holds its strengths in a `STRENGTHS` map.

## Both prototypes

- Each is a module `web/effects/NAME.js` with the exact line `export const prototype = true;` and an entry that
  holds `index: null` beside the fields above. `web/prototypes.json` stays sorted and reads `apparitions, geometry,
  long-shadows, projections, transformations, tunnel, twitches`; the imports and the array in `web/effects/index.js`
  follow the same order. Add rows to `docs/EFFECTS.md`'s prototype table, `web/README.md`'s "Prototypes" table and
  `docs/TESTS.md`. `web/effects.json` does not change.
- `web/tests/seeing.test.mjs` (about line 124) lists the prototypes' `index`: add `'long-shadows': null` and
  `twitches: null`.
- Each has one strength parameter, `amount`, from 0 to 1, default 0: 0 draws nothing, and it scales the effect's
  size (`far` for twitches, `reach` for long shadows).
- You may make one change to `web/effects/apparitions.js`: export a factory `coarseLightOf(gpu)` built from its
  private `coarseLight`, with no change to what `apparitions` draws (`web/tests/apparitions.test.mjs` must pass
  unchanged). Both new effects read their coarse grid with it.
- A place chosen for an event or a cycle is chosen from the first frame drawn in it and kept for the rest of it, as
  `apparitions` keeps its places: a redraw (`repeat` true) uses the kept place. A seek into the middle of an event can
  therefore give another place; "the same seed and seconds give the same pixels" is tested on fresh clips. The place
  follows the camera with `createFollow` (`web/lib/follow.js`), as `apparitions`' places do.

## Twitches (`twitches`)

Now and then a small part of the picture jumps and comes back.

- When: a `Schedule` of `blinks.js`, `new Schedule(seed)` with the effect's own seed, `every` (default 5 seconds,
  so that the generic check at 2.5 seconds meets a twitch), `uneven` 0.6, `least` 1.0, and the first event at
  `every / 2`. Where `seconds - start` is under 0 (the schedule returns its first event before it has begun), draw
  nothing.
- Where: at each event, read the coarse grid once, take 16 candidate places chosen by the seed, and keep the one with
  the largest change of light between neighbouring cells. Around it, a patch `size` of the frame's height across
  (default 0.12) with a soft edge.
- What: for `hold` seconds (default 0.1) the patch's pixels are read from a point `amount * far` away (`far` default
  0.012 of the height, in a direction the seed chooses for the event) with `sampleMirrored`, then from their own place
  again. No easing in or out.
- A still picture (`info.repeat` undefined) is left as it is. At `amount` 0 nothing is drawn.

## Long shadows (`long-shadows`)

The dark of one shadow slowly reaches out in one direction.

- The cycle starts at 0 seconds: the length grows over `grow` seconds (default 14), holds 4, draws back over 3, rests
  5, and begins again (26 seconds at the defaults). A still picture is drawn at the hold.
- Where: at each cycle, read the coarse grid once and take the darkest of 16 candidate places chosen by the seed among
  the cells under the grid's 30th percentile. Around it a soft disc of radius `room` of the height (default 0.3). With
  no candidate under it, draw nothing for that cycle. A new place and a new direction at each cycle; the direction is
  one of straight down, 30 degrees either side of down, straight left and straight right, by the seed.
- The shadow mask, each frame: the linear luminance blurred at half size (two passes, sigma 0.02 of the height); a
  pixel is shadow to the degree `smoothstep(dark, 0.5 * dark, lum) * smoothstep(0, -0.02, lum - blurred)`, with `dark`
  default 0.12. Check that `testFrame(60)` of the generic checks has shadow pixels at that default; if not, raise it
  until it has, and say the figure.
- The pass, one fragment with 24 reads of the mask and the luminance along the line back toward the direction's start,
  over a length `L = amount * reach * phase` (`reach` default 0.18 of the height, `phase` from 0 to 1 by the cycle):
  for each read i at distance `d_i` with shadow weight `s_i` and luminance `v_i`,
  `c_i = own - s_i * (own - min(own, v_i)) * (1 - d_i / L)`, and the new luminance is `min(own, min_i c_i)`. The
  pixel's colour is scaled by the new luminance over its own. Read the mask from its blurred copy so thin shadows do
  not flicker as the length grows.
- It never brightens a pixel.

## The draft

Both go into the deliriant draft after drifting and before the blur, `long-shadows` first, with `amount` 0 up to 0.5
of the slider and 1 at 1, and twitches' `every` 6. The seed of each effect is taken from its place in the list, so
the effects after them (the blur, `projections`, `apparitions`, `jolts`, `blinks`) take other seeds than today, as
another version would: the side-by-side clip will differ in more than the two new effects. Say so in the draft's
`source` lines. `draft-deliriants.test.mjs`'s `STRENGTHS` map names both `amount`s (0 at 0.2, above 0 at 1, as its
loop checks).

## Checks

1. The generic prototype checks pass for both. Each at `amount` 0, and the draft at 0, is the input.
2. The same seed and seconds give the same pixels on two fresh clips.
3. Twitches: the schedule's starts up to 60 seconds number between 5 and 20, none under 1 second (counted from the
   schedule in Node). In a twitch frame at least one pixel and fewer than a twentieth of them differ from the frame at
   `amount` 0; `hold` seconds later none do. Broken on purpose (the jump removed), the test fails.
4. Long shadows: no pixel is brighter than at `amount` 0; at 14 seconds more pixels are darker than at 1 second.
   Broken on purpose (the growth removed), the test fails.
5. `web/tests/apparitions.test.mjs` and `web/tests/seeing.test.mjs` pass.

## The look

A 20-second clip of the deliriant draft at 1 over the room scene and over a dim hand-held clip, today's draft on the
left, with its flash count. The main session looks before a merge. The owner is sent the clip.
