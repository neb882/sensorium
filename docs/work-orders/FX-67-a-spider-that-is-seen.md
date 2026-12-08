# FX-67: a spider that is seen

> **Status 2026-12-08:** written by the main session from what FX-65 left unmet. Not read yet, not started.
> **2026-12-08:** for a builder on the page. Page tests. One round and a look: the sheet below is the main check. A small report file with the sheet: `docs/reports/FX-67.md`.

**Branch:** `fx-67`, from the commit this order is on.

## Why

The deliriant draft's `peripheral-information-misinterpretation` (FX-61) takes a dark thing at the edge of the view
for a head and shoulders or for a spider's legs. FX-65 made the head and shoulders show at the draft's own brightness
(`docs/reports/FX-65.md`). Its report says what was not met: no spider was seen in the clip after the change, and in
the made test scene the spider was drawn over a dark patch of the edge's smoke at the left border, its middle 30
pixels from the border and much of it outside the frame. The second model could not see the spider's legs before
FX-65 either (`docs/exchange/057-the-page-after-one-follow-and-three-new-things.reply.md`, part B, 2; a proposal, not
evidence). The spider is one of the two things this effect is for. Every figure below is guessed.

## What to build

1. **A spider stands inside the frame.** `margin` keeps a shape's reach off the top and bottom borders only
   (`windowOf` and `reachOf` in `web/effects/peripheral-information-misinterpretation.js`). A spider's legs reach to
   both sides as well: hold a spider's reach off the left and right borders too. Whether that is the same `margin` or
   a parameter of its own is yours to choose; at the default the module draws today's pixels. A head and shoulders may
   still stand at a side border, as today.
2. **A spider is drawn over a real dark thing, not over the edge's own smoke.** Since FX-65 the entry draws after
   `dark-edge`, so the light it reads has the edge's smoke in it, and a patch of smoke can pass for a dark thing.
   How to tell the two apart is yours to choose and to say: the smoke is soft and has no edge, so a window that asks
   for a sharp enough step between the thing and its ground is one way; reading the scene before the edge and the
   ground after it is another, if the module can be given both without touching the renderer. Whatever you take
   comes in by a parameter whose default is today's behaviour, and applies to both shapes unless you find a reason it
   should not.
3. **The spider reads as legs.** At 360 lines, at the draft's own brightness, a viewer sees a small dark body with
   legs bent at the knee coming from a dark thing, not a blot. If `thick` 2.5 makes a blot of it, change the draft's
   figure, or let the legs thin toward the tip more; say what you took.
4. **The draft** (`web/profiles/deliriants-draft.json`) takes what you chose. No entry moves. The rating set's copy
   (`web/rate/sets/deliriants-1/`) is frozen and is not touched.

## Bounds

- A misreading still clears when the view brings it to the middle, nothing is drawn inside the clear middle, and
  nothing of FX-65's is undone: the least light of the ground, the margin from the top and bottom, the head and
  shoulders as it shows now.
- The module's defaults draw today's pixels. Its existing tests, `moved-and-misread`, `one-follow` and
  `draft-deliriants` pass unchanged, apart from a test of the draft's own values.
- Intensity 0 is the input unchanged. The same frames, seed and version draw the same pixels.
- Flashing is warned of, not capped: count the clip you make and give the count.
- `web/effects.json` is not touched. Bring the effect's row in `web/README.md` and the test file's row in
  `docs/TESTS.md` up to date.

## Checks

Page tests in `web/tests/moved-and-misread.test.mjs` or the effect's own file.

1. **Inside the frame.** Over the made scene of FX-65's second check, in the draft's order and at its values: with
   `legs` at 1 in a copy of the entry, no pixel of a spider (the pixels that differ from a draw with `amount` 0) is
   within a margin you set of any of the four borders. With today's module and draft the test fails.
2. **Not over smoke.** Over a made scene that is one even wall with the draft's `dark-edge` over it and no dark
   thing: no misreading is drawn, for the numbers of misreading the test tries. Over the same wall with a dark thing
   on it: one is. With today's module and draft the first half fails, if the smoke passes for a dark thing there; if
   it does not, say so and show the case that does.
3. **Seen.** The spider's pixels' median light in the drawn frame is below the drawn ground's beside them by at
   least the figure FX-65's check asks of a shape (12 levels of 255).
4. **Break checks** for intensity 0 and repeatability where you add code paths that draw.
5. **The look.** The dim made room that pans, as FX-65 made it (`docs/reports/FX-65.md`, "The look"), drawn with
   `tools/page_clip.mjs` at 640 by 360, the deliriant draft at 1. A version's seed chooses which misreadings are
   spiders: draw versions until a spider falls in open eyes (say which version; if none of the first eight has one,
   draw a copy of the draft with `legs` at 1, not committed as a profile, and say so). One sheet, a JPEG under
   400,000 bytes, at the clip's own brightness with nothing raised, under `docs/reports/FX-67/`: the spider at full
   growth, the same moment with the effect's `amount` at 0, and the frame a second after it has snapped back. Look at
   it yourself and say in plain words what it shows. Do not say whether it is plausible.

## To report

`docs/reports/FX-67.md`: what you chose for each of the three, the figures, the sheet with a line on it, the flash
count of the clip, and what you could not make read.
