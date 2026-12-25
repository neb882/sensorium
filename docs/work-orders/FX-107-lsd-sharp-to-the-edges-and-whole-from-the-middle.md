# FX-107: LSD, sharp to the edges and whole from the middle of the slider

> **Status 2026-12-25:** written, not started.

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
- `tests/test_profile.py`, `tests/test_draft_bars.py`, only where a step changes what they hold
- `docs/EFFECTS.md`, `docs/PROFILES.md`, `README.md`, only what this makes untrue
- `docs/reports/FX-107.md` and its folder

May not touch: the other drafts, `chromatic-aberration`, `drifting` and `brightness-alteration` themselves (FX-108), `closed-forms.js` and `surface-relief.js` (FX-106), `web/lib/render.js`, `web/app.js`, the Python, `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`.

## Do

Draw the "before" frames first. `docs/reports/DR-19/lsd/look.mjs` is `docs/work-orders/DR-19/look.mjs` with one option more, `--seeds-of FILE`, which gives each effect the seed it has in another list. Both draw the draft as the page plays it. A lone still from `tools/compare.mjs` does not.

1. **The fringe goes under the pattern.** Apply `docs/reports/DR-19/lsd/trial-1.diff`: `chromatic-aberration` moves to before `surface-relief`. Compare with `--seeds-of` the old draft, so that like stands beside like. Then lower `spread` at 1 if the fringes on the mirror's post and the fallen trunks are stronger than today. This moves the place of `surface-relief`, `surface-geometry` and `drifting` by one, so their seeds move, and every version is laid out anew. `blinks` keeps its place. A test that holds a second or a place of this draft by its seed takes the new one, and the report names each.
2. **Whole forms from the middle.** Apply `trial-2.diff`: `closed-forms.amount` 0.65 at 0.5. Look at 0.3, 0.4, 0.5, 0.7, 0.85 and 1 in versions 0 to 4. The step from 0.5 to 1 should still be plain: if it is not, say so and try 0.6.
3. **Tiles that belong together.** `surface-geometry.amount` today says how many figures stand and how solid they are. Below 1 let whole patches stand or not, each patch complete, and let `amount` say how solid they are and how many patches there are. A patch keeps its rules: a star is never cut, two patches never meet. With `amount` moving, a patch comes and goes by the withdrawing and drawing its figures do already when a tiling changes, and never by a pop. Then set this draft's curve so that 0.5 is a faint joined tiling over a part of the surfaces, and nothing weakens from 0.5 to 1. DMT's draft uses this effect if `grep -l surface-geometry web/profiles/*.json` says so: draw it before and after, and say what moved.

After the three, draw versions 0 to 7 at 1 and the levels 0.3, 0.5, 0.7, 0.85 and 1 again, look at every frame at full size, and say what is worst now. Do not mend it.

## Done when

1. **Single lines.** On a grey rough wall at 1, in the outer third of the frame, the mean difference between the red and the blue channel over the lines of the tiling, before and after. After is under a third of before. A test holds it for the draft. Break: put the old order back.
2. **The scene's edges keep their fringes.** On a black bar before a white wall near the border the red and the blue edge lie as far apart as `spread` says, before and after.
3. **Closed eyes at 0.5.** The share of the frame in which the pattern stands at under half its strength at 1, versions 0 to 4 at 17 seconds, before and after. A test holds the draft's curve.
4. **Patches.** A test takes 40 versions at 0.3, 0.5 and 0.7 on a plain wall. Each figure that stands has at least two neighbours that stand, but at a patch's border. State how many stand alone today. As `amount` goes from 0 to 1 in 200 steps no pixel jumps by more than a figure drawing itself does today. Break: put the old rule back.
5. **`surface-geometry` at `amount` 1** is equal to the byte before and after.
6. **At intensity 0 the draft gives the input.** Nothing weakens from 0.5 to 1.
7. **The time a frame takes** in software, hillside and room at 1 and at 0.5, not over 1.1 times today's. A machine six times slower must still pass each new test.
8. **The flash count** of `--scenes play:hillside --run 6`, versions 0 and 1, at 0.5 and 1. There is no limit to meet: count it and write it down.
9. **The tests that read this draft or these effects pass** (`grep -l 'lsd-draft\|surface-geometry' web/tests/*.mjs tests/*.py`), and the quick ones of `CLAUDE.md`.
10. **CI on your branch passed,** read by you on your head commit.

## Report

As `.claude/agents/sn-builder.md` has it, in `docs/reports/FX-107.md`. A sheet before and after for each of the three, at the frames of DR-19's report. Say what got worse. Do not say whether anything is like the real thing.
