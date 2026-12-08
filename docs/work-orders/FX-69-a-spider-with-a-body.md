# FX-69: a spider with a body

> **Status 2026-12-08:** written by the main session from FX-67's report; read by a reader (nine findings, written in below: the body sized from the legs' width, its axis, a measure that fails today, the twitch, the "before" file and the sheet's versions); built on `fx-69` (39acf36, 81204a6; CI passed) and merged into the session branch (58aaedb). Report: `docs/reports/FX-69.md`.
> **2026-12-08:** for a builder on the page. Page tests. One round and a look. A small report file with its sheet:
> `docs/reports/FX-69.md`.

**Branch:** `fx-69`, from the commit this order is on.

## Why

The deliriant draft's misreading (`peripheral-information-misinterpretation`, FX-61, FX-65, FX-67) now and then takes
a dark thing at the edge of the view for a spider. FX-67 held the spider inside the frame and made it read as legs.
Its report (`docs/reports/FX-67.md`, the sheet's table and "Not done") says what is left: the legs meet at a point and
no dark body shows at their middle (`docs/reports/FX-67/spider.jpg`). The dark thing found is often a corner or an
edge, not a blob, so nothing in the scene stands in for a body. Today the only thing at the middle is the legs' rounded
hips (each leg starts at the middle with a round cap of radius `uLegWidth.x`, 0.006 of the height times `thick`, 5.4
pixels at 360 lines and the draft's `thick` 2.5). Four to eight bent legs round a point read less as a spider than legs
from a body would.

## What to build

1. **A body at the legs' middle.** A spider's shape gains a dark body of two rounded parts in a line: a smaller front
   and a larger back, drawn as the legs are drawn (the same darkening, soft edge and `ground` of FX-65), joined with
   the legs by the same union (`min` or `smin` into the distance, then `cover`).
   - **Its axis** is the spider's own vertical: the direction (-sin turn, cos turn) in the frame's rows-down pixels,
     with the front toward the top (up the frame) and the back toward the bottom. `shapeOf` returns its `turn` (today a
     local of `shapeOf`; it is already drawn from hash field 3, so no new draw is needed).
   - **Its size is taken from the legs' width as well as the window**, so that it shows past the hips at every size: the
     back reaches at least 0.01 of the frame's height beyond the hips' caps on its own side (below the middle along the
     axis), and the front at least as far as the hips' caps. As a start (guessed): a front of radius the larger of 0.06
     of the window's side and 1.5 times the hip's radius, and a back of radius the larger of 0.1 of the side and 2.4
     times the hip's radius, the front's centre a little above the middle and the back's below it. Say what you chose.
   - **Its bound:** no pixel of the body lies farther from the middle than 0.4 of the window's side or than what
     `reachOf` counts. Where a small window cannot hold the body at its size, the body is made smaller to fit (and then
     may not show past the hips: say at what window size that starts, in heights).
2. **The body holds still while a leg twitches.** The one twitch of FX-65 stays a leg's.
3. **Nothing else moves.** A head and shoulders draws the same pixels as today. `amount` 0 draws the input. The
   windows found are the same (`windowOf`, `capOf`, `reachOf`, `groundOf` unchanged in what they give).
4. **The draft.** No figure of `web/profiles/deliriants-draft.json` changes, unless the body cannot be seen at the
   draft's `thick` 2.5 without one; then say which and why.

Every figure you choose is guessed; say so in the report.

## Before you change the code

Copy today's module to `web/tests/peripheral-information-misinterpretation-before.mjs` (its imports `./blinks.js` and
`./apparitions.js` become `../effects/blinks.js` and `../effects/apparitions.js`; `../lib/...` stays). Hold it by its
SHA-256 and swap it in under the effect's name as `web/tests/widen.test.mjs` does with `MODULE_BEFORE`.

## Checks

The made test scene is `web/tests/moved-and-misread.test.mjs`'s, with `legs` 1. Take every frame at a time when no leg
twitches (a twitch runs 0.2 seconds from `twitch.at`, 0.2 to 0.7 seconds into the hold), except in check 4.

1. **Sheet** (the main check), `docs/reports/FX-69/spider.jpg`, under 400,000 bytes, made over the dim room clip as
   FX-67's was (`dimmed(room(), 0.2)` resized by Lanczos to 960 wide, the pan, `tools/page_clip.mjs --input-crf 0`;
   the "before" from a worktree at this branch's first commit). Two spiders, before and after, each with a crop at
   about four times the size round it: version 3 at 9.5 s (found near 85, 145) and version 2 at 26.7 s (found near
   115, 135), or another pair whose counts of legs and turns differ if those are not drawn on your clip (say which).
   These are the spiders in open eyes in FX-67's second round (`docs/reports/FX-67.md`, its last table). A line beside
   each tile says what it shows.
2. **The body is there and shows:** the module exports a pure `bodyOf(shape, x, y, s, height, thick)` giving the two
   parts' centres and radii in pixels, and the drawing reports what it drew in `seen.drawn.body`. In a made scene where
   the back part falls on plain wall (move the dark thing or choose the spider so; say how), at least 80 percent of
   the back part's pixels that lie outside the hips' caps (farther than the hip's radius plus 2 pixels from the
   middle) are darkened: their linear light with the misreading is at most 0.7 of their light at `amount` 0. Leave out
   pixels whose light at `amount` 0 is under level 20. Fails today (those pixels are wall, darkened only where a leg
   crosses them).
3. **The figure and the placement are unchanged** (against the "before" file):
   - with `legs` 0, the frame equals the before's, pixel for pixel, at three times of a hold;
   - with `legs` 1, `seen.drawn`'s x, y and s equal the before's, and every pixel outside the body's two parts (grown by
     the soft edge and 2 pixels) equals the before's.
4. **The body holds still:** `seen.drawn.body` is the same at a time before the twitch, one during it and one after.
5. **Repeatable:** two runs of the same version and time give the same frame.
6. **Break check:** take the body out of the drawing (taken back after). Check 2 fails. Paste the failing line.
7. The existing tests of `web/tests/moved-and-misread.test.mjs` pass; a test that holds the spider's own pixels may
   change, and you say which and why.
8. The quick Python tests of CLAUDE.md, "Checks", pass. Read your own CI run on your pushed commit, its conclusion and
   its head SHA. Never run a failed job again.

## Bounds

`web/effects/peripheral-information-misinterpretation.js` (the spider's shape and its drawing, `shapeOf` returning
`turn`, `bodyOf`, `seen.drawn.body`), its tests and the "before" file, a look tool under `tools/` if you need one,
`web/README.md` (the effect's line, which says "a spider's legs"), `docs/TESTS.md` (the effect's row) and the report.
The deliriant draft only if item 4 says so. No personal details, session identifiers or model names in any file; no
deliriant substance named. `docs/LOG.md`, `docs/PROGRESS.json` and `CLAUDE.md` are left to the main session.
