# FX-66: a chamber that falls away

> **Status 2026-12-08:** written by the main session from the second model's look at the published page (reply 057, part B). Read by a reader on 2026-12-08; its six findings are written in. Built by a builder on `fx-66` in two rounds and merged into the session branch on 2026-12-08 (`docs/reports/FX-66.md`); round 2 gave the columns level tops and feet. A floor and a ceiling were left out.
> **2026-12-08:** for a builder on the page. Page tests. One round and a look: the sheets below are the main check. A small report file with the sheets: `docs/reports/FX-66.md`.

**Branch:** `fx-66`, from the commit this order is on.

## Why

The owner asked for more depth in the DMT draft (2026-12-06). FX-63 gave `geometry` a chamber (`rooms`, `chamberAt`
in `web/effects/geometry.js`): a room seen down its length, coils that dim with depth, an eye at the far end, and in
half of them two braided pillars. The second model watched a copy of the draft with `rooms` at 1
(`docs/exchange/057-the-page-after-one-follow-and-three-new-things.reply.md`, part B, 3). Its judgment is a proposal,
not evidence; what it measured is this:

- **The walls dim by about a third only.** The walls' mean light, pillars left out, fell from 142 at the frame's
  outside to 94 beside the eye at 0.5 seconds (127 to 89 at 2 seconds, 105 to 70 at 6 seconds). Those are levels of
  255 as shown; in linear light it is about 2.5 times, which is what the module's own test measures today (2.25 to
  2.46 over seeds 1, 3 and 4). Bright ridges stay at
  full contrast right up to the eye's ring, so the far end reads bright and near.
- **The pillars do not stand in the room.** They run from top to bottom at one width and one darkness, with no taper,
  and read as two flat banners in front of a spiral.
- The eye at the far end is clear.

It reads as a spiral tunnel behind two bands, more than as a room with a far end.

## What to build

1. **The walls fall into the dark.** In a chamber stay of the draft as drawn (after every other effect of the draft),
   the walls beside the eye (the ring 0.25 to 0.3 of the half-height from the centre) are no more than a quarter as
   bright, in linear light, as the walls at the frame's outside (the ring 0.8 to 0.9), and the ridges lose contrast
   with depth as well as light. The eye keeps its bright rim and its dark pupil. The eye's glow
   (`0.025 * lookColour(0) * exp(...) * step(0.19, r)`, near line 1379) is not scaled by depth today and puts a floor
   under the inner ring: it dims with the walls or draws in, so that the bound can be met.
2. **The pillars stand in the room.** In place of two bands of one width: columns that recede toward the far end,
   the near ones wider and lighter, the far ones narrower, dimmer and closer together, on both sides. How many, and
   whether they keep the braid, is yours to choose. `pillars` stays the seed's choice for half of the chambers.
3. **Optional, yours to judge:** a floor and a ceiling that differ from the walls (a lighter floor, a line where they
   meet), if it helps the room read and costs little. Say if you left it out and why.

## Bounds

- At `rooms` 0 `geometry` draws today's pixels, and the wheel, the being and the hall are untouched at any `rooms`.
  `geometry-rooms.test.mjs` and `geometry-worlds.test.mjs` hold this against the module of before FX-63
  (`geometry-rooms-before.mjs`, held by its hash): those tests pass unchanged, no chamber figure is in them, and that
  file is not edited. Change the chamber's own shader code only, not code the other places share.
- Which stays are chambers, and which have pillars, does not change: the seed's choices (streams 4411 and 4412) stay.
- The chamber takes its colours from the version's world, as today.
- Intensity 0 is the input unchanged. The same frames, seed and version draw the same pixels.
- Flashing is warned of, not capped: count the clip you make and give the count. The reply's clip counted 3.5
  flashes a second in a wheel stay, not in the chamber.
- The rating set's copy of the draft (`web/rate/sets/dmt-1/`) is frozen, has no `rooms`, and is not touched.
- The draft's `rooms` share (0.35, in both lists) is not changed.

## Checks

Page tests in `web/tests/geometry-rooms.test.mjs`; change its row in `docs/TESTS.md`.

1. **Depth, measured.** Today's test asks that the ring 0.8 to 0.9 of the half-height is twice as bright in linear
   light as the ring 0.25 to 0.3. Raise it to four times or more, over the same seeds, pillars off. Add the ridges'
   contrast: the standard deviation of linear light in a ring over its mean. The inner ring's is under 0.7 of the
   outer ring's (both are about 0.8 today). Today's chamber fails both.
2. **The same bound in the draft as drawn.** With a copy of the DMT draft made in the test, `rooms` `[[0, 1]]` in
   both lists, drawn whole at 1 (`drawWith(NOW, profile, 1, { seconds, sinceTop, topLasts, version })`): find a
   chamber stay with `pillars` false (`placesOf`, `worldOf`) and a moment with the eyes open, and ask that the inner
   ring's mean linear light is no more than a quarter of the outer ring's. Today's draft fails it.
3. **Pillars, measured.** The existing test (near line 255) asks that pillars change the band `|ux| - cx < 0.15`
   (`cx = min(0.95, 0.85 w)`) by over 20 levels. Columns that recede will not stand there alone: rewrite it. A
   column's pixels are those that differ by more than 8 levels between a draw with `info.pillars` true and the same
   draw with it false. Along the row through the centre, at 16:9: the column pixels' run between 0.8 and 1.2 of the
   half-height from the centre is at least twice as wide as the innermost column's run between 0.25 and 0.4, on both
   sides, and the column pixels' mean linear light is higher in the first span than in the second. The eye's disc
   (`r < 0.19`) still changes by no more than 2 levels. Today's pillars fail the width.
4. **The eye** keeps its rim near full light and its pupil at 0, as today's test asks.
5. **`rooms` 0** and the other places draw today's pixels (the tests that exist).
6. **The look.** Over the forest frame (`docs/images/forest.png`, 640 by 360), a chamber stay with pillars and one
   without, at three moments each, before your change and after, side by side. Then the same six from the DMT draft
   itself at 1 with `rooms` forced to 1 in a copy (not committed as a profile), so that the draft's other effects are
   over it. **Draw the "before" frames first, at the branch's first commit, before you change anything,** with
   `tools/fx63_look.mjs` or a copy of it, and keep them in `out/`: the tool draws only the module as it stands, and
   `geometry-rooms-before.mjs` has no chamber. Commit
   under `docs/reports/FX-66/`, each sheet a JPEG under 400,000 bytes. Look at every sheet yourself and say in plain
   words what each shows. Do not say whether it is plausible.

## To report

`docs/reports/FX-66.md`: what you built for each of the three, the measured ring figures before and after (the reply's
way: the walls' mean light in rings, pillars left out, in the draft as drawn, in levels of 255 and in linear light),
the sheets with a line each, and what still reads flat. For the flash count: a 20-second clip of the draft copy with
`tools/page_clip.mjs` over a video made from the forest frame by a slow moving crop with ffmpeg (the repository holds
no video of a scene).
