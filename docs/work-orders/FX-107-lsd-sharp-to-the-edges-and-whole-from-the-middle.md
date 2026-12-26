# FX-107: LSD, sharp to the edges and whole from the middle of the slider

> **Status 2026-12-26:** done and merged (`docs/reports/FX-107.md`).

**Branch:** `fx-107`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours. Commit after each step.

## Decides

DR-19 looked at the draft afresh (`docs/reports/DR-19/lsd.md`). Read it first and open its pictures. It names the version, the second, the level and the scene of every frame. The owner's words for LSD are "very angular, electric, defined", with the eyes open or closed.

| # | What a visitor sees today | After this order |
|---|---|---|
| 1 | At 1 the pattern is sharp in the middle third. Round it each line is a red, a green and a blue one that run together into a blur | Single clean lines out to the border. The scene's own edges keep their fringes |
| 2 | At 0.5, where the slider opens, closed eyes see coloured fog with pieces of pattern | A whole sharp pattern, dimmer than at 1 |
| 3 | At 0.5 ten to thirty separate stars lie on a plain wall, like stickers | A few joined patches of tiling, faint |

The report's findings 3 and 5, the fringe in upright pictures and the washed-out sky, are FX-108's. Do not touch them.

Every value is guessed and nobody has rated it. What the report calls good is not to be lost: the straight ridges with sharp corners, the woven chevrons behind closed eyes, the quiet low end, and colours that keep their hue. The owner found LSD's closed-eye colours too neon "a little bit", and they were softened for it: make none stronger than it is at 1 today.

## Files

May touch:

- `web/profiles/lsd-draft.json`: the place of `chromatic-aberration` in the list and its `spread`, `closed-forms.amount` in the closed list, `surface-geometry.amount`, their `source` lines, and `about`. Not `brightness-alteration`
- `web/effects/surface-geometry.js`: what `amount` does below 1. At 1 it stays equal to the byte
- `web/tests/surface-geometry.test.mjs` and the tests that hold seconds or figures of this draft, only where a step moves them
- `tests/test_profile.py`, only where a step changes what it holds, and the one test of `tests/test_draft_bars.py` that step 1 names
- `docs/EFFECTS.md`, `docs/PROFILES.md`, `README.md`, only what this makes untrue
- `docs/reports/FX-107.md` and its folder

May not touch: the other drafts, `chromatic-aberration`, `drifting` and `brightness-alteration` themselves (FX-108), `closed-forms.js` and `surface-relief.js` (FX-106), `web/lib/render.js`, `web/app.js`, the Python, `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`.

## Do

Draw the "before" frames first. `docs/reports/DR-19/lsd/look.mjs` is `docs/work-orders/DR-19/look.mjs` with one option more, `--seeds-of FILE`, which gives each effect the seed it has in another list. Both draw the draft as the page plays it. A lone still from `tools/compare.mjs` does not.

1. **The fringe goes under the pattern.** Apply `docs/reports/DR-19/lsd/trial-1.diff`: `chromatic-aberration` moves to before `surface-relief`.
   - This lifts a rule for LSD alone. DR-17 put the fringe after the ridges in all three drafts, since psilocybin's round ridges spread a fringe over a thin trunk until it was blue, red and purple. LSD's straight ridges do not: in a trial on dark trunks 3 to 14 pixels wide the colours were about the same either way. So `tests/test_draft_bars.py`, `test_colours_are_parted_after_the_ridges`, asks it of psilocybin and DMT, and of LSD the other way round, with the reason beside it.
   - What it costs: the fringe now parts the grain of rough ground before the ridges follow it, and fallen branches near the border get coloured edges. Lower `spread` at 1 until these are no stronger than today's, and say what is left.
   - The places of the fringe, the ridges, the tiling and the drift in the list change, and with them their seeds and their spreads by version. So every version but 0 is laid out anew, and `--seeds-of` makes like stand beside like in version 0 only. `blinks` and what comes after the fifth place stay. A test that holds a second or a place of this draft by its seed takes the new one, and the report names each.
2. **Whole forms from the middle.** Apply `trial-2.diff`: `closed-forms.amount` 0.65 at 0.5. Look at 0.3, 0.4, 0.5, 0.7, 0.85 and 1 in versions 0 to 4. The step from 0.5 to 1 should still be plain: if it is not, say so and try 0.6.
3. **Tiles that belong together.** Today a figure comes at a threshold drawn by lot, so that a small `amount` gives stars strewn over a wall. Apply `docs/work-orders/FX-107/patches.diff`: the threshold goes by how far the figure is from its patch's middle, so that a patch grows outward, ring by ring, and what stands is joined at every `amount`. At 1 every figure is whole either way, and nothing changes. `patches.jpg` shows it at 0.5 in version 0, on a grey wall and in the bedroom, with the draft's `amount` at 0.4 on the left and at 0.55 on the right.
   - Set the draft's curve so that 0.5 is a joined tiling over a part of the surfaces: begin at 0.5 for 0.5, and 0.75 for 0.75. At 0.3 a patch or two may be so small that nobody sees them. The low end is to stay quiet.
   - The draft's `amount` moves all the time: `settle` lets it rise and fall by about a tenth every five seconds. So the outer ring of a patch comes and goes with it. Look at 10 seconds of a still wall at 0.5. If it reads as flicker and not as breathing, widen the step over which a figure comes, and hold the bytes at `amount` 1.
   - No other draft uses this effect.
   - Mend the words at the top of the module and in `docs/EFFECTS.md` that say what `amount` does.

After the three, draw versions 0 to 7 at 1 and the levels 0.3, 0.5, 0.7, 0.85 and 1 again, look at every frame at full size, and say what is worst now. Do not mend it.

## Done when

1. **Single lines.** On a flat grey wall of 120 at 1, version 0, in the outer third of the frame: the mean difference between the red and the blue channel over the pixels of the lines. After is at most a third of before (0.24 in the reader's trial). A test holds it for the draft. Break: put the old order back.
   Beside it, with no bar: the same on a wall with a grain of 20 levels either way (0.4 to 0.56 in the trial), so that the report says how much of the clean line is left on rough ground.
2. **The scene's edges keep their fringes, and thin things their dark.** A black bar 40 pixels wide before a white wall near the border: the red and the blue edge lie as far apart as `spread` says. Dark trunks 4, 6 and 8 pixels wide before a sky of 230, near the left border and near the right: the difference between a trunk's largest and smallest channel, meant over the six trunks, is at most 1.1 times today's (0.97 to 1.05 with trial 1; a single trunk goes from 0.88 to 1.40).
3. **Closed eyes at 0.5.** For each pixel take the difference from the same closed view drawn with `closed-forms.amount` 0, at 0.5 and at 1. The share of the frame where the one is under half of the other, versions 0 to 4 at 17 seconds, is under 0.03 in each. Today it is 0.05 to 0.10, with 0.65 at most 0.013, with 0.6 at most 0.024. A test holds the draft's curve.
4. **Patches.** Read by a probe in the shader, as the test "every figure is whole" does: 40 versions at `amount` 0.3, 0.5 and 0.7 on a plain wall. Two figures are neighbours if their tiles share an edge. Of the figures that stand at over half of what the same figure has at `amount` 1, leaving out those beside a front or at their patch's border, each has at least two neighbours that stand at any strength. With the patch that held for all of 5,092 figures at 0.3, 21,181 at 0.5 and 22,916 at 0.7; today it fails for 1,923 of 3,177 at 0.3 and 274 of 9,436 at 0.5. At 0.5 a patch stands in view in every version, as today. Over 200 steps of `amount` from 0 to 1, the largest jump of a pixel between two steps is no larger than today's: state both. Break: put the lot back.
   "A small amount shows a first few figures, and 1 many more" may take new figures if 0.35 no longer suits it. Its two halves stay.
5. **`surface-geometry` at `amount` 1** is equal to the byte before and after.
6. **At intensity 0 the draft gives the input.** Nothing weakens from 0.5 to 1.
7. **The time a frame takes** in software, hillside and room at 1 and at 0.5, not over 1.1 times today's. A machine six times slower must still pass each new test.
8. **The flash count** of `--scenes play:hillside --run 6`, versions 0 and 1, at 0.5 and 1. There is no limit to meet: count it and write it down.
9. **The tests that read this draft or these effects pass** (`grep -l 'lsd-draft\|surface-geometry' web/tests/*.mjs tests/*.py`, and `web/tests/cost.test.mjs`, which builds the draft's name), and the quick ones of `CLAUDE.md`.
10. **CI on your branch passed,** read by you on your head commit.

## Report

As `.claude/agents/sn-builder.md` has it, in `docs/reports/FX-107.md`. A sheet before and after for each of the three, at the frames of DR-19's report. Say what got worse. Do not say whether anything is like the real thing.
