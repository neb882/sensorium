# FX-48: the DMT passage, the scene bends into a tunnel that opens into the top

> **Status 2026-12-06:** written by the main session from a fact-finder's reading of the shader and the draft, then read
> by a reader the same day: its findings are written in. Not started.
> **2026-12-06:** for a builder. Page only (a prototype with page tests, HK-02). A short report, `docs/reports/FX-48.md`.
> **02:20 UTC:** a builder on the larger model began on the branch `fx-48`. **02:36 UTC:** reply 043's part A came in
> after the order was written (`docs/REFERENCES.md`, "What written sources say of the way into the top of DMT"): a tunnel
> is described, in about a tenth of written reports, as fast-changing coloured geometry lasting 10 to 20 seconds. The
> builder was sent a note to keep the walls coloured geometry and to look at the passage held for 5 seconds.

**Branch:** `fx-48`, from the commit this order is on.

**Why.** The owner's word of 2026-12-06: "for the transition effect into the breakthrough, should we make the scene
warp through a tunnel? that seems like a common account of DMT breakthrough... someone 'goes through a tunnel into
hyperspace'. right now the scene just turns into hexagons or whatever and then it goes to hyperspace". The main session
agreed.

**Standing of what this builds: guessed.** The draft's way in today follows two replications (`docs/REFERENCES.md`, "A
Symmetric Vision DMT replication" and the one after it): the scene streaks outward, cells cover it and whiten, then
the wheel. No document here cites a source for a tunnel yet. Exchange request 043 asks a second model for sources and
clips; its reply may change the figures below. Write "guessed" wherever a figure of this order is recorded.

## What is there today (read these first)

- `web/profiles/dmt-draft.json`, effects 12 (`recursion`) and 14 (`geometry`). Between 0.58 and 0.66 `recursion` lays
  nested copies of the scene, and over the same stretch `geometry` whitens the whole frame to a field of yellow cells
  (`bloom` 0 to 1, the same over the whole frame: `mix(drawn, field, uBloom)`), with flat cells fixed to the screen
  (`fine` 1 until 0.644). So the copies are covered as they arrive. `wheel` then comes in as one even mix over the
  frame from 0.66 to 0.74.
- `web/effects/geometry.js`: `main()` from about line 779, an early way out about line 787 where `wheel`, `face` and
  `burst` are all 0, and the final mix about lines 891 to 908 (the wheel at 894). It reads the scene only at the pixel
  itself. The travel of its pattern is `fract(speed * seconds)`.
- `web/lib/warp-glsl.js`: `sampleMirrored`, the read of a picture at a moved point with a mirrored edge, and
  `TO_LINEAR_FRAGMENT`. `web/effects/recursion.js` and `magnification.js` show its use.
- `web/lib/render.js` about lines 185 to 190: an effect that is off (`isOff`, `web/lib/profile.js` about line 574: every
  strength parameter at its default) is not drawn at all, so its `apply` is never called at `bend` 0.
- `web/tests/geometry-before.mjs` is geometry as it was before FX-42. Two tests of `web/tests/draft-dmt.test.mjs`
  (about lines 76 and 231) hold today's geometry to it pixel for pixel while the newer parameters are at their
  defaults.

## Part 1: a new page-only effect, `tunnel`

A plain name: the Effect Index has no entry under it (`index: null`, as `projections` has). It says what it is built
to: reported accounts of a tunnel on the way in, by the owner's word, with sources asked for in exchange request 043.
The module holds the exact line `export const prototype = true;` (`tests/test_prototypes.py` looks for it).

It bends the scene itself onto the walls of a tunnel that the view flies down.

| Parameter | Range, default | What it does |
|---|---|---|
| `bend` (the strength) | 0 to 1, 0 | How far the scene is bent into the tunnel |
| `speed` | 0 to 4, 0.6 | The flight: how many of the wall's lengths pass in a second (one length is the stretch of wall between one copy of the scene and the next). Not `steady` |
| `turn` | -30 to 30, 4 | The walls' turn about the centre, degrees a second |
| `far` | 0 to 1, 0.6 | How dark the walls get toward the far end (fog). At 0 they keep their light |
| `end` | 0.03 to 0.3, 0.08 | The far end's size at `bend` 1, across, as a part of the height |
| `x`, `y` | 0 to 1, 0.5 | The centre |

What the picture does:

1. **Low `bend` (to about 0.3):** the scene is still the scene. Its outer parts streak outward along lines from the
   centre, more toward the frame's edge, and its middle draws away from the viewer a little.
2. **Rising `bend`:** the middle shrinks toward a far point and the streaks lengthen until the outer picture is walls:
   the scene's own colours and textures stretched along the flight, streaming outward from the far end.
3. **`bend` 1:** the whole frame is a tunnel, round in cross-section. The walls are made of the scene, repeat along the
   depth with no line where one copy meets the next, and have no seam at any angle round the centre. The far end is
   `end` across.
4. **No memory, and no jump.** The flight's place is `fract(speed * seconds)`, at a rate that does not change with
   `bend`. What grows with `bend` is how far a pixel's read is moved for that place, so the walls stream slowly while the
   scene is nearly whole and fast when it is all walls, and a `bend` that changes from frame to frame moves nothing
   suddenly. At a low `bend` every copy lies almost on the scene itself, so no double picture shows. One way that does
   this: read the scene at the pixel's own angle and at a distance from the centre scaled by two zooms half a length
   apart, each `exp` of its place times a depth that grows from 0 with `bend`, and cross-fade the two so that each is
   at no weight where its place wraps. Choose another way if it looks better, and say which.
5. **The scene is not mirrored** left to right or top to bottom (the owner had the scene mirror taken out of this
   draft). Only a read that leaves the picture is mirrored at the edge it left (`sampleMirrored`).
6. A still picture, and a first frame, are drawn at `seconds` 0. The same frame at the same seconds gives the same
   pixels.
7. It sets no `flicker` unless your count of the test video through it at `bend` 1 says a quarter of a window flashes
   over the limit; either way give the count (`flash` figures, as `tools/page_clip.mjs` prints them). Flashing is
   warned of, not capped (`CLAUDE.md`).

## Part 2: an opening in `geometry`

One new parameter of `geometry`, `iris`, from 0 to 1, default 1, not a strength. At 1 nothing changes, pixel for pixel
(skip the new code path there, so the two tests against `geometry-before` pass untouched).

Below 1 the wheel, the being and the flare (`uWheel`, `uFace`, `uBurst`) are seen only inside a disc about `uCentre`.
With `H` the frame's height and `r` the disc's radius, `iris` times the distance from the centre to the frame's
farthest corner:

- Nearer the centre than `r - 0.03 H` the picture is what `iris` 1 gives.
- From `r - 0.03 H` to `r` the three fade out.
- A rim of white-gold light is brightest at `r`, reaches inward no further than `r - 0.03 H`, and fades outward to
  exactly nothing by `r + 0.1 H`. Its light is in proportion to `wheel`: with `wheel` 0 there is no rim, and the early
  way out stays as it is.
- Beyond `r + 0.1 H` the picture is exactly what `wheel`, `face` and `burst` at 0 give.
- The rim's light also scales with `iris` over its first 0.05 (none at 0, whole from 0.05), so that `iris` 0 is
  exactly the picture with the three at 0 and nothing jumps as it leaves 0.

So a small `iris` is a light at the end of the tunnel, and a growing one is the end opening over the viewer.

## Part 3: the draft

Change `web/profiles/dmt-draft.json` between 0.45 and 0.78 so that the way in reads, in order, as:

1. The cells grow in from the edges as today (to about 0.55).
2. The scene bends into the tunnel (`tunnel` `bend` from about 0.52, 1 by about 0.64) while the cells turn from flat
   screen-fixed cells to cells that lie along the walls: `fine` to 0 while `form` is still 0 (geometry's honeycomb
   about the centre), before the walls are whole. `form` rises later, as today. Geometry's own flow (`inward`, `turn`)
   must run the same way as the walls and not fight them: look, and say what you set. The frame is not whitened whole
   any more: keep `bloom` to what reads as light on the walls, or move its rise later, by your eye.
3. A light at the far end (`wheel` up, `iris` small, from about 0.62) that widens until it fills the frame (`iris` 1 by
   about 0.76). The top then goes on as today (`face`, `visits`, `burst`, `neon`, `restyle`).

`tunnel` takes `recursion`'s place in the list (the thirteenth effect, before `chromatic-aberration` and `geometry`),
and `recursion` leaves the draft: two tunnels of different kinds would fight, and the same place keeps the seeds of the
effects after it. Leave every curve below 0.45 and above 0.8 as it is unless the order of events needs it, and say each
change in the report. Leave the draft's `closed` list and its `sound` list alone. Rewrite the draft's `about` where it
describes this stretch. The figures above are starting points: tune by looking, and give the final curves.

**A test that reads `recursion` from this draft.** `tests/test_profile.py`,
`test_no_page_profile_weakens_an_effect_over_the_top_half_of_the_slider` (about line 171), takes the draft's `recursion`
entry to show that its check finds a falling curve. Make that half of the test stand on an entry it writes itself (a
`recursion` entry appended to the copy it writes to `tmp_path`), with the same two falling curves and the same answers.
Its comment keeps the history.

**How long the passage lasts.** In live play the page's default course over the 10-second test video is 30 seconds
(three passes), with a come-up of 10 seconds. At intensity 1 the slider then crosses 0.52 to 0.76 in about 1.7
seconds, which is short. Do not stretch the curves to mend that: a separate order gives a profile a way to slow a
stretch of its come-up. Report the seconds between the first frame with `bend` above 0 and the first frame with `iris`
1 in the clip of the pictures below.

## Checks

Page tests, in a new `web/tests/tunnel.test.mjs` and in `web/tests/draft-dmt.test.mjs`:

1. `tunnel`'s own `apply`, called directly with `bend` 0 (not through a profile, which would skip it), gives the input
   exactly, on the chart, the scene and a noisy picture, at seconds 0 and 3.
2. Repeatable, and no memory: the same picture at the same seconds drawn through two new sessions gives the same
   pixels, and a session that drew seconds 1 and then 9 gives at 9 the same pixels as a new session's first draw at 9.
3. No seam, at `bend` 1 on a smooth picture (a low-passed noise or a soft gradient of your making, with no people). Say
   in a comment where the angle wraps at `turn` 0 (which ray from the centre). Along that ray, between the far end and
   the frame's edge, the mean step between the pixels on its two sides is within twice the mean of the same measure
   on the three rays a quarter, a half and three quarters of a turn from it. And along the depth: the mean step between
   neighbouring pixels along a ray, taken over the rings where one copy meets the next, is within twice the mean step
   along the rest of the ray. Break the code once to see each half fail (a read at `fract` of the angle with no blend,
   a cross-fade left out), and say so in the report.
4. `geometry` with `amount` 0, `wheel` 1 and `iris` 0.5: every pixel further from the centre than `r + 0.12 H` equals
   the same draw with `wheel` 0, and every pixel nearer than `r - 0.05 H` equals the draw with `iris` 1. With `iris` 0
   the whole frame equals the draw with `wheel` 0.
5. The two tests against `geometry-before` and the draft's own tests (0 is the input; 0.25, 0.5, 0.75 and 1 differ
   from the input and from one another) pass. `web/prototypes.json` (sorted, so `tunnel` is last) and the prototype
   tests take the new module.
6. The quick tests of `CLAUDE.md`; CI on your head, the whole run, read by you. A failed job is not run again.

Pictures for the main session, in `docs/reports/FX-48/`, each a JPEG under 400,000 bytes, looked at by you first. No
tool makes these as asked: write a short script of your own over the page (`window.sensorium`, as
`tools/page_clip.mjs` and `tools/sweep.mjs` do) and leave it out of the commit or put it in `tools/` if it is worth
keeping.

- `tunnel` alone on `docs/images/forest.png` at `bend` 0.15, 0.3, 0.5, 0.75 and 1, at 2 seconds, in one row.
- The draft on frame 96 of the test video at a steady 0.5, 0.55, 0.6, 0.64, 0.68, 0.72, 0.76 and 0.8, each at 4
  seconds, in one sheet, over the same eight from the draft of the commit this order is on.
- A clip of the draft made with `node tools/page_clip.mjs --profile web/profiles/dmt-draft.json --video` (the test
  video looped to 30 seconds with ffmpeg, in `out/`) `--intensity 1 --rise 10 --fall 10 --seconds 30 --frames DIR`: a
  strip of every third frame from the first frame with `bend` above 0 to one second after `iris` reaches 1.
- The flash count of that clip, and of the same clip from the draft before your change.

## Files

`web/effects/tunnel.js` (new), `web/effects/index.js` (the import and the list), `web/lib/prototypes.js` and
`web/prototypes.json`, `web/effects/geometry.js`, `web/profiles/dmt-draft.json`, `web/tests/tunnel.test.mjs` (new),
`web/tests/draft-dmt.test.mjs`, `web/tests/prototype.test.mjs` if it needs it, `web/tests/seeing.test.mjs` (its map of
the prototypes' `index`, about lines 124 to 130, gains `tunnel: null`), `tests/test_profile.py` (the one test above),
`web/README.md` (the list of what the page draws), `README.md` (about line 36, "Four effects are drawn by the page
only", becomes five), `docs/EFFECTS.md` (a row for `tunnel` among the prototypes and `iris` in geometry's row),
`docs/TESTS.md`, `docs/reports/FX-48.md` and its pictures. Do not edit `web/tests/geometry-before.mjs`, `CLAUDE.md`,
`docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`, another profile, or the `closed` and `sound` lists of this one. No
sound in this order.
