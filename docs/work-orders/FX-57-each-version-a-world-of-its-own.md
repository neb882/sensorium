# FX-57: each version of the top a world of its own, not one visit shuffled

> **Status 2026-12-07:** written by the main session from the second model's replies 045 (part C) and 047 (part E),
> and from a fact-finder's reading of `web/effects/geometry.js`; then read by `sn-reader` and its nine findings written
> in. Ready. Branch `fx-57`, from the commit the main session names when it starts the builder. A page prototype
> (`geometry`), page tests only. A report file is not needed: the last message is the record.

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

From a fact-finder's and a reader's reading of `web/effects/geometry.js` (line numbers approximate):

- `placeAt(values, info, ownSeed)` (about 272 to 299) returns null at `places` 0. Its seed is `info.placeSeed` where the
  info has one (the closed list's session is given it), else the instance's own seed (which, for the open list, is the
  same number). Before the hold (`sinceTop` under 0) it returns stay 0 with no cover. The count of stays is
  `max(2, round(topLasts / visits))`.
- `placesOf(seed, places, count)` (about 207 to 230) draws each stay's `who` (wheel, being, hall, being over hall), a
  factor of the folds (`FOLD_FACTORS = [0.75, 1, 1.25, 1.5]`), a hall family and two signs, from hash streams 4400 to
  4406. **The first stay is fixed:** the wheel with the profile's own `folds`. Stay 0's draws are unused.
- `staysOf` (about 234 to 242, stream 4407) gives each stay a share of the hold from 0.7 to 1.4, scaled to the hold.
- `coveredAt` (about 302 to 318) covers each change with a flare or a fall to black, half and half (stream 4408), over
  `min(1.2, length / 3)` seconds, by `coverShape` (a hump: up by 0.4 of the ease, whole to 0.6, down by 1). The place
  switches at the middle, where the frame is a flat field.
- The colour looks (`lookOf`, `looksAt`, about 331 to 357) are drawn from the instance's own seed, `restyle` times a
  second through the whole clip, whatever the stay: filled (one in two), outlines on black (one in three) or one colour
  (one in six); the fixed gold look one time in five, never twice running; else three hues a third of a turn apart at
  any base hue, in `hsvLinear` (each channel to the power 2.2). The hall's colours read the same looks.
- **The being:** `wheelPaint` is mixed in by `uWheel` for a wheel or being stay, then `beingPaint` over everything by
  `uFace` (about 1169 to 1177). `Paint` has no alpha. The draft's `face` is 1 from 0.92 of its slider, so at the top the
  being covers the wheel or the hall behind it whole.
- The opening's rim (FX-48) is drawn by `uWheel`; the DMT draft opens the iris before `places` is above 0, so nothing in
  the come-up assumes a hall.

## The changes

Every figure below is guessed. Mark each so in the code's comments and in `web/README.md`'s `geometry` row. New hash
streams are 4409 onward; name them in the code and in the README row.

1. **A world for each version.** With `places` above 0, `placeAt` draws one world for the run from the place seed
   (stream 4409), from a list `WORLDS` of five, and returns it with the place. At `places` 0 there is no world and
   every frame is today's. A world sets three things:
   - **Its looks**, which only the open list takes (where the frame's info has no `placeSeed`; the closed list keeps
     its own looks). `lookOf` and `looksAt` take the world as an argument; with none, they are today's. Hues are in
     turns (0 red, 1/12 orange, 1/6 yellow, 1/3 green, 2/3 blue, 3/4 violet), measured by a test from each channel to
     the power 1/2.2.
   - **Its pace**, through the count of stays: `count = max(2, round(topLasts / (visits * pace)))`. Stays stay as
     `staysOf` shares them. Tests that copy the count's formula (about `web/tests/closed-eyes.test.mjs` 713 and
     `web/tests/draft-dmt.test.mjs` 597) call the world's instead.
   - **Its changes:** the share of each kind (change 4).

   | World | Hues of a look | Looks | Gold look | Pace | Changes |
   | --- | --- | --- | --- | --- | --- |
   | `gold` | the fixed gold look only | filled 0.5, outlines 0.5 | always | 1.4 | dissolve 0.75, black 0.25 |
   | `ember` | all three within -0.04 to 0.12 (crimson to ochre), saturation 0.8 to 1 | filled 0.7, outlines 0.2, one colour 0.1 | never | 1.2 | dissolve 0.75, flare 0.25 |
   | `neon` | any base, three a third apart as today, saturation 1 | outlines 0.8, filled 0.1, one colour 0.1 | never | 0.8 | flare 0.5, dissolve 0.5 |
   | `cold` | all three within 0.55 to 0.78 (blue to violet) | one colour 0.4, outlines 0.4, filled 0.2 | never | 1.6 | dissolve 0.5, black 0.5 |
   | `rainbow` | as today | as today | as today | 1.0 | flare 0.5, black 0.5 |

   At short holds several paces give the same count of stays; that is accepted.
2. **The first stay is drawn too, at the start of the hold.** Before the hold the picture is the wheel, as today. With
   `places` at 1, stay 0's who is drawn (from its unused draws) from the wheel, the being and the hall, never the being
   over the hall. Where it is not the wheel, the hold opens with a change from the wheel into it, of the world's kinds,
   timed as any other change at the start of a stay. With `places` under 1, stay 0 is the wheel, as today. So nothing
   switches as the slider passes through `places`'s rise.
3. **No hall under 12 folds.** In `stayValues`, a hall stay (`form` not null) has at least 12 folds
   (`HALL_LEAST_FOLDS`), and at most 16 as today. `foldsOf`, which the wheel and the being share, is not changed. A hall
   of 12 folds becomes twice as likely, and a profile with `folds` under 12 has its halls raised to 12.
4. **A dissolve between places.** A third kind of change, `dissolve`:
   - Its ease is twice a cover's: `2 * min(1.2, length / 3)` seconds.
   - Over it, with `x` from 0 to 1, the frame is the place before and the place after drawn whole and mixed in linear
     light as `a + t * (b - a)`, with `t = smoothstep(0, 1, x)` (0.5 at the middle). There is no flat field.
   - `placeAt` returns, for a dissolve, `place` as today (the place before until the middle, then the place after),
     and beside it `other` (the other of the two) and `mix` (the share of the place after). For a flare or black
     change it returns what it returns today. Tests that compare `.place` whole keep passing.
   - The frame draws the two places in two passes, each with its own stay's uniforms, and a third pass mixes them into
     the output. Where both passes give the input (intensity 0, or nothing drawn), the mix gives the input exactly.
   - Which kind a change takes is drawn from the world's shares (stream 4408, as today's draw). With no world (in a
     profile whose `places` is above 0, there always is one), it is today's half and half.
5. **The being shows what is behind it,** in a stay of the being over the wheel or over the hall, and only where
   `places` is above 0 (so the turns of FX-44 and every frame without places stay as they are). Mix the being over
   what is behind it by `uFace` times a coverage made from the light of the being's own looked paint: 0 where the paint
   is near black, 1 where it is lit (a smoothstep over a range of luminance you choose and name in the header). So at
   `face` 1 the being alone shows the wheel through its dark ground, and the being over a hall shows the hall.
6. **The words:** the header of `geometry.js`, and the `does` text of the `places` parameter, say all of this. Drop
   the sentences that the first stay is the wheel, that every change is a flare or black, and that the two beings draw
   the same pixels.

Not in this order: rooms with volume (vaults, colonnades, stairs); the sound following the places; a way in that
differs by version; things that float inside a hall.

## The rules

- Intensity 0 is the input unchanged. The same frames, values, seed and version give the same pixels. A redraw gives
  the same pixels.
- With `places` at 0 every frame is the same as today, pixel for pixel. Before you change anything, save the bytes (or
  hashes) of the frames checks 6 needs, at the commit the branch starts from.
- The closed list follows the open list's places, stays and change kinds, as `web/tests/closed-eyes.test.mjs` holds
  for places today, and keeps its own looks.
- Tests that pin today's choice change in the commit that changes the choice, each with its reason in the commit
  message. The reader found these: `web/tests/geometry.test.mjs` about line 164 (the first stay is the wheel) and about
  231 (the cover is 1 at the middle; the kinds are black and flare); `web/tests/draft-dmt.test.mjs` about 611 (a flat
  field at the middle, seeds 3, 4 and 5), 641 (the cover is 1) and 654; `web/tests/closed-eyes.test.mjs` about 742.

## Checks

Use the page's API (`window.sensorium.clip` with `sinceTop`, `topLasts`, `version`); `seconds` and `sinceTop` may be
set apart, so two places can be drawn at the same `seconds`. Each test that guards intensity 0 or repeatability must
fail when the code it covers is broken: break it, see it fail, restore it, and run with `PYTHONDONTWRITEBYTECODE=1`.

1. **Worlds:** over seeds 1 to 200, each of the five worlds is drawn at least 20 times. Over each world's seeds, every
   look's three hues lie in the world's range (measured as the rule says), the gold world's looks are all the gold
   look, and the `ember`, `neon` and `cold` worlds have no gold look.
2. **First stays:** over seeds 1 to 200 at `places` 1, stay 0 is each of the wheel, the being and the hall at least 40
   times, and never the being over the hall. At `places` under 1 it is always the wheel. Before the hold the frame is
   the wheel's whatever the seed.
3. **Folds:** no hall stay has under 12 folds, over seeds 1 to 200.
4. **Dissolve:** with a hold of 84 seconds and `visits` 14, find a seed whose second change is a dissolve. At the
   middle of the change the frame is not a flat field, and it equals, within 2 levels at every pixel, the sRGB encoding
   of the mean in linear light of the two places' own frames, each drawn at the same `seconds` with `sinceTop` in the
   middle of its stay. A flare or black change is still a flat field at its middle.
5. **The two beings differ:** at intensity 1 (`face` 1) and `restyle` 0, find a seed with a stay of the being over the
   wheel and a stay of the being over the hall. Draw both at the same `seconds` (each with `sinceTop` in its stay). They
   differ by more than 12 levels on average. Without change 5 they differ by under 2.
6. **Today kept:** at `places` 0, a run of the draft at 0.8, and a profile with `face` 1 and `visits` above 0 (the turns
   of FX-44), give the same pixels as the saved frames from before this order.
7. **Repeatable:** two runs of the same version give the same frames; a redraw gives the same frame.

Breaks to try, each of which must fail a test: the first stay forced back to the wheel (check 2); `HALL_LEAST_FOLDS`
removed (check 3); the dissolve drawn as a flat field (check 4); the being mixed by `uFace` alone (check 5); change 5
not gated to `places` (check 6).

**Look** (for the main session; you need only make them): a sheet of versions 0 to 5 of the DMT draft at intensity 1
over the forest scene, one row a version, one frame at the middle of each stay of a 120-second hold, up to eight a row,
each labelled with its world, who and folds. Say how you made it. Give the page flash count of a two-minute clip of
version 0 at 1 before and after.

## Documents

- `web/README.md`, the `geometry` row: the worlds, the first stay, the folds of a hall, the dissolve, the being's
  ground and the new streams, with their standing.
- `docs/EFFECTS.md`: one line to the same effect.
- `docs/TESTS.md`: the rows of the test files you change or add.
