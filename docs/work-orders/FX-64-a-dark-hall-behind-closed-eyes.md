# FX-64: a dark hall behind closed eyes

> **Status 2026-12-07:** Written by the main session from reply 044's design 3. To be read by `sn-reader` before it is
> sent. Branch `fx-64`, from the session branch (the main session names the commit when it starts the builder). For a
> builder on the page. Page tests. One round and a look: the sheets below are the main check. A report file is not
> needed: the last message is the record.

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
kept sorted), with no Effect Index entry (`index: null`, a plain name, as `tunnel` has) and `flicker: false`: a dark hall
of stone that the view glides down, drawn over the input by `amount`.

1. **The hall.** Drawn by marching rays through a scene of distances (at most 32 steps a ray, no other loop), from a
   view that moves down the hall's length at `speed` units a second (its place a pure function of the seconds):
   - a floor and a ceiling, and on each side a wall at 1.2 `scale` from the middle;
   - along each wall, every 2 `scale` units of length, a slab standing out from the wall or a pillar standing before it,
     by the hash of the seed, the side and the slab's number: slabs of differing heights and depths, some with a
     recessed doorway, pillars fluted (shallow grooves round them);
   - on the slabs' faces, shallow carved reliefs: grooves in a pattern of rectangles from the hash, `carve` of 0.04 units
     deep at 1, given to the light by the surface's normal;
   - one soft light from the far end of the hall, so the faces turned toward the view are dark and the edges facing the
     far end are lit; matte stone, no shine;
   - fog over distance: `colour = stone x f + fogColour x (1 - f)`, with `f = exp(-fog x distance / 4)`; the fog a murky
     slate, so the far end is fog and nothing that the hash lays down appears or goes within view (a slab comes out of
     the fog and passes the view).
2. **Its colour and light.** Grey, tinted toward a cold slate-teal by `tint` (0 is grey). The lit stone at most `light`
   in linear light, the fog about 0.06 to 0.10 in sRGB, recesses near black. No other colour, no pulsing.
3. **The roll.** The view sways: a roll of up to `roll` degrees, one sway every 23 seconds, and a pitch of half that,
   every 31 seconds. Never a spin.
4. **How it is laid over.** `out = mix(input, hall, amount)` in linear light. It is drawn at half the frame's height
   and scaled up smoothly (fog and dim stone have no fine detail), so that a frame stays cheap.
5. **Parameters** (name, low, high, default, strength, steady): `amount` 0, 1, 0, yes, no; `speed` 0, 0.6, 0.18 (units a
   second), no, yes; `scale` 0.5, 2.5, 1.2, no, yes; `carve` 0, 1, 0.55, no, no; `fog` 0.2, 1.5, 0.75, no, no; `roll`
   0, 12, 3.5 (degrees), no, yes; `tint` 0, 0.4, 0.14, no, no; `light` 0.05, 0.4, 0.2, no, no. Each with a plain `does`
   line. Steady parameters are read at the intensity set, so a come-up does not move the view's place.
6. **What holds.** `amount` 0 is the input, bit for bit. The same seed and seconds give the same pixels; another version
   lays other slabs. A still picture draws the hall at its seconds.

**Do not edit a profile.** The main session puts `corridor` into the ketamine draft's `closed` list in place of its
`geometry` when it merges, from design 3's first values: `amount` [[0, 0], [0.45, 0], [0.6, 0.85], [1, 0.85]], the rest
at their defaults.

## The look, which is the main check

Pictures in `docs/reports/FX-64/` (JPEG, each under 400,000 bytes), opened and looked at by you before reporting, drawn
by `tools/fx48_look.mjs` or a copy of it:

- one sheet over a black frame at `amount` 1: eight frames 1.5 seconds apart, at the defaults; then the same moment at
  `scale` 0.7 and 2, `carve` 0 and 1, `fog` 0.3 and 1.4, `roll` 0 and 10;
- one sheet of the ketamine draft with `corridor` written into a copy of its `closed` list in place of `geometry`, at
  intensity 0.6 and 1, four moments inside one of its own closed spells (over `room` of `tools/scenes.py`).

It passes the look when it reads at a glance as a dark hall of heavy stone that the view glides down, with depth: near
slabs large and lit at their edges, far ones small and lost in fog; and not as a tunnel of stripes or a flat pattern.
If the reliefs read as noise after two tries, leave them out (`carve` kept, drawing nothing) and say so.

## Tests, sized to what a person would see

In a new `web/tests/corridor.test.mjs`, over a black frame repeated as a clip at 24 frames a second, seed 7:

1. `amount` 0 and intensity 0 give the input, bit for bit.
2. At `amount` 1 over 10 seconds (every sixth frame): the mean light of a frame (sRGB, 0 to 1) is between 0.04 and 0.18,
   its 95th percentile at most 0.35, and at `tint` 0.14 no pixel's channels differ by more than 0.08.
3. It moves and does not jump: over 4 seconds the frame changes by more than 0.01 on average, and no two frames in a row
   differ by more than 0.04 on average, a slab coming out of the fog included.
4. Two draws of the same frames and seed are the same; versions 0 and 1 give other frames at the same seconds.
5. The prototype tests of `web/tests/prototypetools.mjs` pass unchanged.

Say in the last message how long one 640 by 360 frame takes in the test browser; there is no test of it.

## Rules

- Page only: a prototype (HK-02). No Python, no change to `web/effects.json`.
- Files you may change: the new module and test file, a look tool in `tools/` if `fx48_look.mjs` cannot draw the
  sheets, `web/effects/index.js`, `web/prototypes.json`, `web/tests/seeing.test.mjs` (its list of prototypes and their
  `index`: add `corridor: null`), and the documents below.
- Add the effect to `web/README.md` (a row of its "Prototypes" table), `docs/EFFECTS.md` (built, a plain name with no
  Index entry, guessed, nobody has rated it), and a row of `docs/TESTS.md` for the new test file. Leave
  `docs/PROGRESS.json`, `docs/LOG.md` and `docs/PLAN.md` to the main session.
- Stop and say so in the last message on anything this order does not settle.
