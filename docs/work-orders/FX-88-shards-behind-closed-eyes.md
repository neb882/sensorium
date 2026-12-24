# FX-88: behind closed eyes on DMT, the lower half is sharp shards and petals

> **Status 2026-12-24:** read against the code, mended from what the reader found, built and merged into the session branch. What it measured is in `docs/reports/`.

**Branch:** `fx-88`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** three
hours. Stop and report when the look is reached or the time is out.

## Decides

The draft blinks from 0.35 up, so this is among the first things a visitor sees of DMT. Between 0.15 and 0.55 it is one soft rainbow
net, out of focus, and versions 0 and 3 differ by 0.16 of 255 levels at most. At 0.55 it is that net and a wheel laid over each other
half clear. `docs/REFERENCES.md`, "Behind closed eyes", describes the clip its maker calls DMT as sharp shards streaming outward from a
dark oval with coloured fringes, at 0.25 to 0.45 heights a second, with a swell about every 7 seconds; the draft's own note says the
shards are not drawn. Closed eyes may be any colour (the owner, 2026-12-06).

## Files

May touch: `web/effects/shards.js` (new), `web/effects/index.js`, `web/prototypes.json`, `web/tests/shards.test.mjs` (new),
`web/tests/seeing.test.mjs` (its table), `web/tests/closed-eyes.test.mjs` and `web/tests/draft-dmt.test.mjs` only where they name what
this draft's closed list holds, the `closed` list of `web/profiles/dmt-draft.json`, `docs/EFFECTS.md`, `docs/page/prototypes.md`, `README.md`
(the count and the list of page-only effects: with `closed-forms` and this one it is seventeen, and no test holds the number), item 16 of the
header comment of `web/tests/geometry-space.test.mjs`, `docs/reports/FX-88.md` and
its folder.

May not touch: the draft's open list, `web/effects/geometry.js`, the renderer in `web/lib/`. Other orders add prototypes at the same time:
whoever brings the branch up to date second keeps both entries.

## Do

1. Read "A prototype" at the end of `docs/EFFECTS.md` and how a `closed` list is drawn (`docs/PROFILES.md`, "Closed eyes").
2. Build one flat page effect, `shards`, with `index: null` and a `built_to` line as `swarm` has. One shader program, no ray marching, over
   whatever it is given, which behind closed eyes is near black.
   - **Shards.** Hard-edged, faceted splinters of many sizes that stream outward from a dark oval, growing and speeding up as they
     come, each lit along one side, with the colours parted at their edges. Between them the dark is deep, not grey.
   - **`fill`,** 0 to 1. At 0, few and thin splinters. As it rises they widen and join edge to edge into petals and plates with
     small patterns inside, until at 1 the view is filled and the oval is a small bright opening. It is not a strength parameter, and
     its default is 0.5.
   - **By version.** The seed picks among at least four arrangements (a round stream, a fan from one side, a twisted stream, one
     with an even number of arms) and their colours. Two versions are two pictures.
   - **`amount`** (strength) builds without a jump. `pace`, in frame heights a second at the edge, has a default of 0.35 and does not
     depend on `amount`.
3. In the draft's `closed` list, put `shards` just after `geometry`: an effect's seed comes from its place in the list, so `visual-noise` and
   `geometry` keep theirs. Its `amount` goes from 0 at 0 to 1 at about 0.3, holds to 0.7999 and is 0 at 0.8; `fill` rises to 1 at
   about 0.7. `geometry`'s `amount` and `wheel` are 0 up to 0.7999 and have today's values from 0.8: a cut, and no moment of two pictures
   half clear on top of each other. The closed picture at 0.8 and up does not change by a pixel. Each figure guessed, each entry
   with its `source`.
4. Look as you go: `node tools/compare.mjs ... --eyes shut` draws the `closed` list by level, second and version.

## What would be wrong

A net or a honeycomb. Anything soft or out of focus. Glass from a broken window. Psilocybin's round petals: these are cut, not grown.

## Done when

- `node --test web/tests/shards.test.mjs` holds: the input exactly at `amount` 0, through a profile and by the module's own `apply`;
  repeatable, and the same reached at once or after others; frames a quarter of a second apart differ, the shards
  move away from the oval, and `pace` 0 holds them still; at least four arrangements reached by seeds (the module exports
  `arrangementOf(seed)`), and two seeds of one
  arrangement still two pictures; edges are hard: at 1280 by 720 over a flat level 4, seed 7, 2 seconds,
  `amount` 1 and `fill` 0.5, the 99th percentile of the step in luminance to the right and lower neighbour is at least 60 of 255
  levels; under the same, over `amount` in steps of 0.05 with `fill` 0.5, and over `fill` with `amount` 1, no step's mean change is more
  than three times the median step's; a portrait frame and a one-pixel frame draw without error.
- The same file holds the draft's `closed` list: at 0.45 on `web/sample.png` at 640 by 360, with `eyes: { p: 1, since: 10, seconds: 2 }` and
  `seconds` 2, versions 0 and 3 differ by at least 15 levels of 255 on average over red, green and blue; and at 0.8, 0.9 and 1 the
  picture is the one the same draft draws in the same tree with `shards` taken out and `geometry` as it was. Not a stored picture:
  other orders change what `geometry` draws there.
- `node --test` on `closed-eyes`, `prototype`, `seeing`, `prepare` and `draft-dmt` in `web/tests/`, and the quick Python tests in
  `CLAUDE.md`, "Checks". Break the code for the first check once, and say which test failed. CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`. Commit under `docs/reports/FX-88/` a sheet at 0.15, 0.3, 0.45, 0.6 and 0.75 for versions 0 to 4, a
strip of eight frames over four seconds at 0.45, and one full-size frame, each a JPEG under 400,000 bytes. Give the milliseconds a
frame at 640 by 360 and the count of `uv run sensorium flash FOLDER --fps 24` over 192 frames at 0.5, eyes shut. Say what still looks
wrong to you.
