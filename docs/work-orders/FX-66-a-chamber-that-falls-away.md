# FX-66: a chamber that falls away

> **Status 2026-12-08:** written by the main session from the second model's look at the published page (reply 057, part B). Not read yet, not started.
> **2026-12-08:** for a builder on the page. Page tests. One round and a look: the sheets below are the main check. A small report file with the sheets: `docs/reports/FX-66.md`.

**Branch:** `fx-66`, from the commit this order is on.

## Why

The owner asked for more depth in the DMT draft (2026-12-06). FX-63 gave `geometry` a chamber (`rooms`, `chamberAt`
in `web/effects/geometry.js`): a room seen down its length, coils that dim with depth, an eye at the far end, and in
half of them two braided pillars. The second model watched a copy of the draft with `rooms` at 1
(`docs/exchange/057-the-page-after-one-follow-and-three-new-things.reply.md`, part B, 3). Its judgment is a proposal,
not evidence; what it measured is this:

- **The walls dim by about a third only.** The walls' mean light, pillars left out, fell from 142 at the frame's
  outside to 94 beside the eye at 0.5 seconds (127 to 89 at 2 seconds, 105 to 70 at 6 seconds). Bright ridges stay at
  full contrast right up to the eye's ring, so the far end reads bright and near.
- **The pillars do not stand in the room.** They run from top to bottom at one width and one darkness, with no taper,
  and read as two flat banners in front of a spiral.
- The eye at the far end is clear.

It reads as a spiral tunnel behind two bands, more than as a room with a far end.

## What to build

1. **The walls fall into the dark.** In a chamber stay of the draft as drawn (after every other effect of the draft),
   the walls beside the eye are no more than a quarter as bright, in linear light, as the walls at the frame's outside,
   and the ridges lose contrast with depth as well as light. The eye keeps its bright rim and its dark pupil.
2. **The pillars stand in the room.** In place of two bands of one width: columns that recede toward the far end,
   the near ones wider and lighter, the far ones narrower, dimmer and closer together, on both sides. How many, and
   whether they keep the braid, is yours to choose. `pillars` stays the seed's choice for half of the chambers.
3. **Optional, yours to judge:** a floor and a ceiling that differ from the walls (a lighter floor, a line where they
   meet), if it helps the room read and costs little. Say if you left it out and why.

## Bounds

- At `rooms` 0 `geometry` draws today's pixels, and the wheel, the being and the hall are untouched at any `rooms`
  (`geometry-rooms.test.mjs` and `geometry-worlds.test.mjs` hold this against the modules of before; they pass
  unchanged apart from the chamber's own figures).
- Which stays are chambers, and which have pillars, does not change: the seed's choices (streams 4411 and 4412) stay.
- The chamber takes its colours from the version's world, as today.
- Intensity 0 is the input unchanged. The same frames, seed and version draw the same pixels.
- Flashing is warned of, not capped: count the clips you make and give the counts. The reply's clip counted 3.5
  flashes a second in a wheel stay, not in the chamber.
- The draft's `rooms` share (0.35, in both lists) is not changed.

## Checks

Page tests in `web/tests/geometry-rooms.test.mjs`; change its row in `docs/TESTS.md`.

1. **Depth, measured.** Today's test asks that the ring 0.8 to 0.9 of the half-height is twice as bright in linear
   light as the ring 0.25 to 0.3. Raise it to four times or more, over the same seeds, and add: the spread of light
   within the inner ring (its ridges' contrast) is under half the spread within the outer ring. Today's chamber fails
   both.
2. **Pillars, measured.** With `info.pillars` true: the columns' drawn width near the frame's side is at least twice
   their width near the eye, and their mean light falls with depth. Today's pillars fail it.
3. **The eye** keeps its rim near full light and its pupil at 0, as today's test asks.
4. **`rooms` 0** and the other places draw today's pixels (the tests that exist).
5. **The look.** Over the forest frame the FX-63 sheets used, a chamber stay with pillars and one without, at three
   moments each, before your change and after, side by side. Then the same six from the DMT draft itself at 1 with
   `rooms` forced to 1 in a copy (not committed as a profile), so that the draft's other effects are over it. Commit
   under `docs/reports/FX-66/`, each sheet a JPEG under 400,000 bytes. Look at every sheet yourself and say in plain
   words what each shows. Do not say whether it is plausible.

## To report

`docs/reports/FX-66.md`: what you built for each of the three, the measured ring figures before and after (the reply's
way: the walls' mean light in rings, pillars left out, in the draft as drawn), the sheets with a line each, the flash
count of a 20-second clip of the draft copy, and what still reads flat.
