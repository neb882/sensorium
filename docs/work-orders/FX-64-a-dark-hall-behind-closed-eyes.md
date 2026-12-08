# FX-64: a dark hall behind closed eyes

> **Status 2026-12-08:** built and on `main` at b2ae8c3, with `corridor` in the ketamine draft's `closed` list (guessed). Written by the main session from reply 044's design 3 and read by `sn-reader`, whose
> findings are written in. Branch `fx-64`, from the session branch (the main session names the commit when it starts
> the builder). For a builder on the page. Page tests. One round and a look: the sheets below are the main check. A
> report file is not needed: the last message is the record.

## Why

The ketamine draft closes its eyes now and then from part-way up its slider (FX-47). What it draws behind them is a
stand-in: its `closed` list's `geometry` makes a grey tunnel, and the list's own `source` says so ("The clip's carved
slabs and pillars are not drawn (not built yet): a grey tunnel stands in for them"). A second model's description of an
eyes-closed clip its maker calls dissociative (`docs/exchange/041-what-is-behind-closed-eyes.reply.md`, part D) and of
reference video 3 (`docs/REFERENCES.md`) gives: a black void, then towering dark grey-teal slabs, stone reliefs and
corridors that the view glides through in depth, with no pulsing; a colourless corridor with fog in the middle, a slow
roll. Reply 044 (`docs/exchange/044-tune-and-design-the-five-drafts.reply.md`, part D, design 3) designs it. These are a
second model's words, a proposal and not evidence. Every figure below is guessed.

## What to build

A page prototype `corridor` (`web/effects/corridor.js`, listed in `web/effects/index.js` and in `web/prototypes.json`,
kept sorted: between `apparitions` and `geometry`), with no Effect Index entry (`index: null`, a plain name, as `tunnel`
has), `flicker: false`, and `export const prototype = true;` on its own line: a dark hall of stone that the view glides
down, drawn over the input by `amount`. It keeps no state: its seed comes from `create`, its picture from the values and
the seconds.

1. **The view.** At height 0 on the hall's middle line, looking down its length, with a field of view of 70 degrees
   across the frame's shorter side. It moves down the hall at `speed` units a second. Its place is worked out in script
   in 64-bit numbers and passed as a whole number of slab periods (an integer uniform, for the hash) and a fraction (a
   float), so that slab numbers stay right after an hour.
2. **The hall.** Drawn by marching rays through a scene of distances, at most 32 steps a ray. The distance function
   looks at the slab period the point is in and the one on each side (unrolled, no further loop). A ray that has not
   met a surface by the last step takes the stone at its last point, then the fog.
   - The floor at -0.8 `scale` and the ceiling at +1.0 `scale`; on each side a wall at `scale` from the middle.
   - Along each wall, every 2 `scale` units of length, a slab standing out from the wall or a fluted pillar standing
     before it, by the hash of the seed, the side and the slab's number: slabs of differing heights and depths, some
     with a recessed doorway.
   - On the slabs' faces, shallow carved reliefs: grooves in a pattern of rectangles from the hash, `carve` of 0.04 units
     deep at 1, given to the light by the surface's normal.
3. **Its light and colour.** One soft light from the far end, in half-Lambert: `stone = light x albedo x (0.5 + 0.5
   n.L)^2`, with `L` the unit vector toward the far end and albedo 1 (0.6 in a groove's floor). So a slab's face toward
   the view is black, the walls, floor and ceiling are about a quarter of `light`, and edges and grooves turned toward
   the far end are lit. Matte, no shine. Fog over distance, applied to the stone: `colour = stone x f + fogColour x
   (1 - f)` with `f = exp(-fog x distance / 4)`, the fog a murky grey of 0.007 in linear light (about 0.08 in sRGB), so the
   far end is fog and a slab comes out of the fog and passes the view. `tint` scales the channels of stone and fog by
   `(1 - 0.5 tint, 1, 1 + 0.3 tint)`. No other colour, no pulsing.
4. **The roll.** The view sways: a roll of up to `roll` degrees, one sway every 23 seconds, and a pitch of half that,
   every 31 seconds. Never a spin.
5. **How it is drawn and laid over.** The hall is drawn at `ceil(w / 2)` by `ceil(h / 2)` (at least 1 by 1) and scaled up
   by a four-texel mix of its own in the shader (`texelFetch`, clamped at the edge; the page's textures are read nearest),
   then `out = mix(input, hall, amount)` in linear light. A pass at `amount` 0 is a plain copy, as `tunnel` has one. In a
   closed list the input is a flat grey at the list's `light` (0 in the ketamine draft, so black), and the clock is the
   clip's seconds, or the seconds since the visitor's press while the button is held (`closedInfoOf`).
6. **Parameters** (name, low, high, default, strength, steady): `amount` 0, 1, 0, yes, no; `speed` 0, 0.6, 0.18 (units a
   second), no, yes; `scale` 0.5, 2.5, 1.2, no, yes; `carve` 0, 1, 0.55, no, no; `fog` 0.2, 1.5, 0.75, no, no; `roll`
   0, 12, 3.5 (degrees), no, yes; `tint` 0, 0.4, 0.14, no, no; `light` 0.05, 0.4, 0.2, no, no. Each with a plain `does`
   line. Steady parameters are read at the intensity set, so a come-up does not move the view's place.
7. **What holds.** `amount` 0 is the input, bit for bit. The same seed and seconds give the same pixels; another seed
   lays other slabs. A still picture draws the hall at its seconds.

**Do not edit a profile.** The main session puts `corridor` into the ketamine draft's `closed` list in place of its
`geometry` when it merges, from design 3's first values: `amount` [[0, 0], [0.45, 0], [0.6, 0.85], [1, 0.85]], the rest
at their defaults.

## The look, which is the main check

Pictures in `docs/reports/FX-64/` (JPEG, each under 400,000 bytes: cells 320 wide and `quality` 0.8), opened and looked at
by you before reporting, drawn by `tools/fx48_look.mjs` or a copy of it. Make `out/black.png` (640 by 360, black) with
Pillow, and `room` with `tools/scenes.py`.

- one sheet over the black picture at `amount` 1: eight frames 1.5 seconds apart, at the defaults; then the same moment
  at `scale` 0.7 and 2, `carve` 0 and 1, `fog` 0.3 and 1.4, `roll` 0 and 10;
- one sheet of the ketamine draft with `corridor` written into a copy of its `closed` list in place of `geometry`, at
  intensity 0.6 and 1, over `room`, four moments with the eyes held shut by an `eyes` cell (`{ p: 1, since: 3, seconds:
  S }`, which draws the closed picture whole once `since` passes the list's `arrive`).

It passes the look when it reads at a glance as a dark hall of heavy stone that the view glides down, with depth: near
slabs large with their edges lit, far ones small and lost in fog; and not as a tunnel of stripes or a flat pattern. If
the reliefs read as noise after two tries, leave them out (`carve` kept, drawing nothing) and say so.

## Tests, sized to what a person would see

In a new `web/tests/corridor.test.mjs`, with seed 7 unless said, light measured as the Rec. 709 luma of the 8-bit output
over 255:

1. `apply` called directly (as `tunnel.test.mjs`'s `applyDirectly` does) at `amount` 0 over the chart picture gives a
   plain copy, bit for bit; intensity 0 gives the input.
2. At `amount` 1 over black, over 10 seconds at 24 frames a second (every sixth frame): a frame's mean light is between
   0.04 and 0.18 and its 95th percentile at most 0.35; at `tint` 0.14 no pixel's channels differ by more than 0.08. Over a
   flat grey of 0.1 at `amount` 1 the same bounds hold.
3. **It moves and does not jump.** For each pair of frames in a row over 10 seconds, the largest mean change of a 16 by
   16 block; the largest of these is at most three times their median, or at most 0.05 if that is larger, a slab coming
   out of the fog included. Frame 0 against the frame 4 seconds on differs on average by more than half of what you
   measure, written into the test as a figure.
4. Two draws of the same frames and seed are the same. Version 0 against version 1, with no `seeds` given, draw other
   frames at the same seconds; so do `seeds: [7]` against `[8]`.
5. The prototype tests of `web/tests/prototypetools.mjs` pass unchanged.

Say in the last message how long one 640 by 360 frame takes in the test browser (timed with `performance.now()` around
`clip.frame` inside `page.evaluate`); there is no test of it.

## Rules

- Page only: a prototype (HK-02). No Python, no change to `web/effects.json`.
- Files you may change: the new module and test file, a look tool in `tools/` if `fx48_look.mjs` cannot draw the
  sheets, `web/effects/index.js`, `web/prototypes.json`, `web/tests/seeing.test.mjs` (its list of prototypes and their
  `index`: add `corridor: null`), and the documents below.
- Add the effect to `web/README.md` (a row of its "Prototypes" table), `docs/EFFECTS.md` (built, a plain name with no
  Index entry, guessed, nobody has rated it), and a row of `docs/TESTS.md` for the new test file. Leave
  `docs/PROGRESS.json`, `docs/LOG.md` and `docs/PLAN.md` to the main session.
- Stop and say so in the last message on anything this order does not settle.
