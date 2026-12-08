# FX-67: a spider that is seen, and no misreading of the edge's own smoke

> **Status 2026-12-08:** written by the main session from what FX-65 left unmet. Read by a reader on 2026-12-08; its seven findings are written in. Round 1 built on `fx-67` (7d25289) and read; a second round is with the builder (the edge read on a small copy with its cost; `every` 4 at the top).
> **2026-12-08:** for a builder on the page. Page tests. One round and a look: the sheet below is the main check. A small report file with the sheet: `docs/reports/FX-67.md`.

**Branch:** `fx-67`, from the commit this order is on.

## Why

The deliriant draft's `peripheral-information-misinterpretation` (FX-61) takes a dark thing at the edge of the view
for a head and shoulders or for a spider's legs. FX-65 made the head and shoulders show at the draft's own brightness
and moved the entry to just after `dark-edge` (`docs/reports/FX-65.md`). Two things are wrong since:

- **The edge's own smoke passes for a dark thing.** The reader of this order drew the draft's dimming, its dark edge
  and the misreading over an even wall with nothing on it (levels 150 and 200 of 255, three seeds, 40 seconds): every
  misreading was drawn, 8 to 11 of them, all at the side borders over the smoke, both shapes. The effect is meant to
  misread a thing in the scene, and it now draws with no thing there.
- **No spider was seen.** In FX-65's clip both misreadings in open eyes were heads and shoulders, and in its made
  test scene the spider stood over smoke at the left border, its middle 30 pixels from it and much of it outside the
  frame. The second model could not see the spider's legs before FX-65 either (reply 057, part B, 2; a proposal, not
  evidence).

Every figure below is guessed.

## What to build

1. **A misreading is of a thing in the scene, not of the edge's smoke.** The module is given only the frame before
   it (`Session.chain` in `web/lib/render.js` hands each effect the last effect's output), so it cannot read the scene
   before the edge, and the renderer is not to be changed. The way left is to tell a thing from smoke in the frame it
   reads: the smoke is soft and has no edge, and a thing has one. The coarse light the window is found on
   (`coarseLightOf`, blurred by 0.05 of the height over cells of a thirty-sixth of it) is soft for a real thing too,
   so a test of sharpness on that grid may not tell them apart: read `input` more finely round a window that
   qualifies, or take the step across the window's boundary, as you find works. It comes in by a parameter whose
   default is today's behaviour, and applies to both shapes.
2. **A spider stands inside the frame.** `margin` keeps a shape's reach off the top and bottom borders only
   (`windowOf`, and `reachOf`, which gives the reach up and down). A spider's legs reach as far to each side: hold a
   spider's reach off the left and right borders too. A head and shoulders may still stand at a side border, and its
   placing does not change. At the default `clear` of 0.5 the band outside the clear middle is narrow (at 640 by 360
   about 160 pixels at mid-height), so with a side margin only small windows fit a spider whole, about 40 to 60
   pixels: a spider whose longest legs would cross the margin may have those legs drawn shorter, down to the shortest
   reach the module gives today (0.6 of the side), before its window is dropped. Say what you took.
3. **The spider reads as legs.** At 360 lines, at the draft's own brightness and at the size item 2 leaves it, a
   viewer sees a small dark body with legs bent at the knee coming from a dark thing, not a blot. If `thick` 2.5
   makes a blot of it at that size, change the draft's figure, or let the legs thin more toward the tip (a parameter,
   default today's); say what you took.
4. **The draft** (`web/profiles/deliriants-draft.json`) takes what you chose, and the entry's `source` says so with
   the new values. No entry moves. The rating set's copy (`web/rate/sets/deliriants-1/`) is frozen and is not touched.

## Bounds

- A misreading still clears when the view brings it to the middle, nothing is drawn inside the clear middle, and
  nothing of FX-65's is undone: the least light of the ground, the margin from the top and bottom, the head and
  shoulders as it shows now over a real dark thing.
- The module's defaults draw today's pixels. Its own tests, `one-follow` and `draft-deliriants` pass unchanged, apart
  from a test of the draft's own values. `moved-and-misread`'s second check draws a spider over a made scene
  (near lines 140 and 202: at least 12 levels, at least 400 pixels): its figures stay. If the made scene can give no
  spider once smoke is out and the sides are held (its one dark thing off the doorway is a box near the left border),
  move or add a dark thing farther in, in that scene, and say so.
- Intensity 0 is the input unchanged. The same frames, seed and version draw the same pixels.
- Flashing is warned of, not capped: count the clip you make and give the count.
- `web/effects.json` is not touched, and `web/prototypes.json` needs no change. Bring the effect's row in
  `web/README.md` (a new parameter needs its line) and the test file's row in `docs/TESTS.md` up to date.

## Checks

Page tests in `web/tests/moved-and-misread.test.mjs` or the effect's own file. A shape's pixels are those that differ
from the same frame drawn with the effect's `amount` at 0, as FX-65's check finds them.

1. **Not over smoke.** The draft's dimming, its dark edge and the misreading, in the draft's order and at its values,
   over an even wall at level 150 of 255 with nothing on it, for 40 seconds or more at intensity 1 (the edge's smoke
   loops in 10 seconds, and the draft's `every` is 7): no misreading is drawn (`tools.seen.drawn` stays null for
   every number tried). With today's module and draft it fails: the reader saw 8 to 11 drawn. Over the same wall with
   one dark thing with a sharp edge on it, outside the clear middle: a misreading is drawn, and its window's middle
   is on the thing.
2. **Inside the frame.** With `legs` at 1 in a copy of the entry, over the made scene: a spider is drawn, of at
   least 400 pixels, and none of its pixels is within a margin you set of any of the four borders. With today's
   module and draft it fails.
3. **Seen**, kept from FX-65: the spider's pixels' median light is at least 12 levels of 255 below the same pixels
   at `amount` 0.
4. **Break checks** for intensity 0 and repeatability where you add code paths that draw. A break check counts only
   if the break makes a test fail: FX-65's report lists two that passed. Where a break cannot fail a test, say why
   and write the test that it would fail.
5. **The look.** A dim made room that pans: `room` of `tools/scenes.py` at 0.2 of its linear light, drawn at 960 by
   540 and panned by a moving crop of 640 by 360 with ffmpeg, 30 seconds, no sound (FX-65's recipe; its report gives
   no crop expression, so write yours into `docs/reports/FX-67.md`). Draw the deliriant draft at 1 with
   `tools/page_clip.mjs`. A version's seed chooses which misreadings are spiders (`versionSeed(version, place, name)`
   in `web/lib/render.js` reaches `shapeOf` and `windowOf`; the entry's place is 12): find a version with a spider
   cheaply first, with `startsOf` and `shapeOf` at that seed, and draw only that version (`--version`). The draft's
   blinks follow the version too, so whether the eyes are open at that moment is read from the draw. If none of the
   first eight versions has a spider in open eyes over a real thing, draw a copy of the draft with `legs` at 1, not
   committed as a profile, and say so. One sheet, a JPEG under 400,000 bytes, at the clip's own brightness with
   nothing raised, under `docs/reports/FX-67/`: the spider at full growth, the same moment with the effect's `amount`
   at 0, and the frame a second after it has snapped back; and beside them one frame of the same clip where today's
   draft draws a misreading over smoke, before your change and after. Look at it yourself and say in plain words what
   it shows. Do not say whether it is plausible.

## To report

`docs/reports/FX-67.md`: what you chose for each of the three, the figures, how many misreadings the 30-second clip
has before and after (smoke no longer counts, so there will be fewer: say how many are left and over what), the sheet
with a line on it, the flash count of the clip, and what you could not make read.
