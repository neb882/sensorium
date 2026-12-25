# FX-106: psilocybin, clear to the edges and round behind the lids

> **Status 2026-12-25:** written, not started.

**Branch:** `fx-106`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** five hours. Commit after each step.

## Decides

DR-19 looked at the draft afresh (`docs/reports/DR-19/psilocybin.md`). Read it first and open its pictures. It names the version, the second, the level and the scene of every frame. The owner's word is that mushrooms are organic, round and earthy, with the eyes open or closed, and that angles are LSD's.

| # | What a visitor sees today | After this order |
|---|---|---|
| 1 | Away from the middle the picture is smeared by faint copies, and dark trunks go pale | Coils, eyes and furniture keep their edges out to the border, and dark things are dark |
| 2 | Half the scenes behind closed eyes are sharp stars, hexagons and bars | Rings and round openings |
| 3 | Bits of hill float loose in the sky with white rims, and stems break off their feet | The skyline is one line, bent but whole |
| 4 | Pale squares, rings and wedges stick to dark edges like faults of the drawing | They are gone. Rosettes in moss, leaves and bark stay |
| 5 | With the eyes open one version looks like the next | The width of the ridges differs from version to version |
| 6 | At 0.5, where the slider opens, closed eyes may show clouds with pieces of pattern (seen on LSD, not yet looked for here) | A whole pattern, dimmer than at 1 |

Every value is guessed and nobody has rated it. What the report calls good is not to be lost: the eyes in the coils, the colours that stay their own, the way behind the lids, the petals, and coils that keep to the ground as the camera moves.

## Files

May touch:

- `web/profiles/psilocybin-draft.json`: only the values the steps name, their `source` lines, and `about`
- `web/effects/closed-forms.js`: the soft look only. LSD's crisp look stays equal to the byte
- `web/effects/surface-relief.js`: the round ridges only. With `corners` 1 it stays equal to the byte
- `sensorium/effects/symmetrical_texture_repetition.py`, `web/effects/symmetrical-texture-repetition.js`, `web/effects.json` by its command: one new parameter
- their tests: `web/tests/closed-forms.test.mjs`, the relief's, the page's test against the Python, `tests/test_effects.py` and the effect's own Python test, `tests/test_profile.py` and `tests/test_draft_bars.py` only where a step changes what they hold
- `docs/EFFECTS.md`, `docs/PROFILES.md` (the table of spreads must equal the drafts), `README.md`, only what this makes untrue
- `docs/reports/FX-106.md` and its folder

May not touch: the other drafts, `stepped-copies`, `chromatic-aberration`, `drifting`, `brightness-alteration` (FX-108 has those three), `surface-geometry`, `web/lib/render.js`, `web/app.js`, `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`. The order of the list stays, because an effect's seed comes from its place.

## Do

Draw the "before" frames first with `docs/work-orders/DR-19/look.mjs`. It draws the draft as the page plays it. A lone still from `tools/compare.mjs` does not.

1. **The copies.** Apply `docs/reports/DR-19/psilocybin/trial-1.diff`: `stepped-copies.clear` 0.33, `solidity` 0.15 at 0.5 and 0.2 at 1. If the frame at 1 no longer pulls outward at all on a clip, say so, and leave it.
2. **Round behind the lids.** Apply `trial-2.diff`. Then mend what it left. The small three-cornered figure where the thick walls meet should be a soft hollow with no straight edge. Cells and petals should stay two kinds of picture: let the cells differ from the petals' eyes by something round, such as a lobed edge of many small bumps, seeds inside, or cells of unequal size. Look at versions 0 to 7 with the eyes shut at 16, 20 and 26 seconds. No corner anybody could point at.
3. **The skyline.** Today a stroke of the relief at the sky's edge takes in hill and sky by turns.
   - Let the relief fade to nothing over the last ridge's width before a sky.
   - Leave out what is narrower than about two ridges and has sky on two opposite sides, as the straight ridges do since FX-92 (line 680 of `web/effects/surface-relief.js`).
   - The lamp post of `web/scenes/dream/street.jpg`, version 0, 15 seconds, must be there at 1.
   - Without the relief the skyline is whole, so the relief alone is to be mended. DMT's draft uses the round ridges too: draw it at 0.5 and 0.85 on the hillside before and after, and say what moved.
4. **The chips.** `symmetrical-texture-repetition` mirrors a piece of wall or sky onto a dark thing about as wide as a cell. Add a parameter `alike`, 0 by default, in the Python and on the page. Above 0 the mirrored picture's share falls where the light round the place and the light round the point it is read from differ. Work the difference out from the light averaged over about half a cell, in the logarithm the effect's gate uses, and let `alike` 1 leave nothing where they differ by a factor of about 2 (guessed). At 0 every pixel is as today, and no hash in `tests/golden/` moves. Set it in this draft to the least value at which the chips of `chips.jpg` are gone. Rosettes on the moss path must still be seen at 1: they are in this draft's bar (`docs/PLAN.md`).
5. **Versions.** Give `surface-relief.size` a spread by version, from about 0.017 to 0.036, with version 0 at 0.024 as it is. Read `docs/PROFILES.md` on `spread` and `choices` and take the one that fits. The rows of the relief's own copy go up as a ridge gets thinner (`FIELD_HEIGHTS`), so time each size. If the thinnest costs over 1.15 times today's frame, end the range where it does not.
6. **Closed eyes at 0.5.** Draw versions 0 to 4 at 0.5 with `--shut 14` at 17 seconds. If there are clouds with pieces of pattern, as `docs/reports/DR-19/lsd.md` finding 2 found on LSD, give `closed-forms.amount` the point 0.65 at 0.5.

After the six, draw versions 0 to 7 at 1 and the four levels again, look at every frame at full size, and say what is worst now. Do not mend it.

## Done when

1. **Dark things are dark.** The left and the second trunk of the hillside, by the report's table, before and after, versions 0 to 3 at 8 seconds and version 0 at 15. After is at least trial 1's figure in each.
2. **No corners behind the lids.** A test draws the soft look's cells and tiles and measures how far a cell's edge and its inner rings are from a circle, or from their own ellipse, at 6 times round: under 0.03 of the radius. The same measure on today's code gives far more; state it. Break: put the hexagon's share back.
3. **LSD's closed eyes and DMT's are as they were,** equal to the byte, on two versions each.
4. **The skyline.** A test draws a dark hill with stems before a bright sky and counts the pieces of ground that touch no other ground: none over 6 pixels at 640 by 360, in 8 versions at 1. State today's number. Break: take the fade out.
5. **The relief with `corners` 1** is equal to the byte before and after.
6. **`alike`.** At 0 the Python and the page give today's pixels. The page agrees with the Python at 0, 0.5 and 1 as closely as the effect's present test asks. A dark bar on a pale rough wall keeps its light within 5 levels at the draft's value, and does not today. Break: read the light at the pixel in place of the average.
7. **Versions 0 to 7 differ** in the size of their ridges, and version 0 is as today. The table in `docs/PROFILES.md` agrees.
8. **At intensity 0 the draft gives the input.** Nothing weakens from 0.5 to 1.
9. **The time a frame takes** in software, versions 0 to 7 at 1, hillside, not over 1.15 times today's. A machine six times slower must still pass each new test.
10. **The flash count** of `--scenes play:hillside --run 6`, versions 0 and 1. There is no limit to meet: count it and write it down.
11. **The tests that read this draft or these effects pass** (`grep -l 'psilocybin-draft\|closed-forms\|surface-relief\|symmetrical-texture' web/tests/*.mjs tests/*.py`), and the quick ones of `CLAUDE.md`.
12. **CI on your branch passed,** read by you on your head commit.

## Report

As `.claude/agents/sn-builder.md` has it, in `docs/reports/FX-106.md`. A sheet before and after for each of the six, at the frames of DR-19's report. Say what got worse. Draw LSD's room once with `alike` at your value and show it beside today's: whether LSD takes it is decided later. Do not say whether anything is like the real thing.
