# FX-106: psilocybin, clear to the edges and round behind the lids

> **Status 2026-12-26:** built in two rounds and merged (`docs/reports/FX-106.md`). Not met: rosettes that can be made out on the moss path.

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
- `web/effects/surface-relief.js`: one new parameter. With it at 0 every pixel is as today, whatever `corners` is
- `sensorium/effects/symmetrical_texture_repetition.py`, `web/effects/symmetrical-texture-repetition.js`, `web/effects.json` by its command: one new parameter
- their tests: `web/tests/closed-forms.test.mjs`, `web/tests/surface-relief.test.mjs`, `web/tests/cost.test.mjs` only as step 4 says, the page's test against the Python, `tests/test_effects.py` and the effect's own Python test, `tests/test_profile.py` and `tests/test_draft_bars.py` only where a step changes what they hold
- `docs/EFFECTS.md`, `docs/PROFILES.md` (the table of spreads must equal the drafts), `README.md`, only what this makes untrue
- `docs/reports/FX-106.md` and its folder

May not touch: the other drafts, `stepped-copies`, `chromatic-aberration`, `drifting`, `brightness-alteration` (FX-108 has those three), `surface-geometry`, `web/lib/render.js`, `web/app.js`, `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`. The order of the list stays, because an effect's seed comes from its place.

## Do

Draw the "before" frames first with `docs/work-orders/DR-19/look.mjs`. It draws the draft as the page plays it. A lone still from `tools/compare.mjs` does not.

1. **The copies.** Apply `docs/reports/DR-19/psilocybin/trial-1.diff`: `stepped-copies.clear` 0.33, `solidity` 0.15 at 0.5 and 0.2 at 1. If the frame at 1 no longer pulls outward at all on a clip, say so, and leave it.
2. **Round behind the lids.** Apply `trial-2.diff`. Then mend what it left. The small three-cornered figure where the thick walls meet should be a soft hollow with no straight edge. Cells and petals should stay two kinds of picture: let the cells differ from the petals' eyes by something round, such as a lobed edge of many small bumps, seeds inside, or cells of unequal size. Look at versions 0 to 7 with the eyes shut at 16, 20 and 26 seconds. No corner anybody could point at.
3. **The skyline.** Today a stroke of the relief at the sky's edge takes in hill and sky by turns.
   - Give the relief a new parameter, 0 to 1 and 0 by default, which this draft alone sets. [`surface-relief.test.mjs` holds the round ridges to the bytes of `surface-relief-before.mjs` at psilocybin's and DMT's values, and that stands. DMT is not to move.]
   - Above 0 the round ridges fade to nothing over the last ridge's width before a sky.
   - A thing narrower than two ridges with sky on both sides is within a ridge of sky all through, so the fade takes the relief off it too. In a trial the rule for thin things that the straight ridges have changed nothing on top of the fade: it is not needed here.
   - The lamp post of `web/scenes/dream/street.jpg`, version 0, 15 seconds, must be there at 1.
   - Most of the tearing is the relief's, and the relief alone is to be mended here. `stepped-copies` tore a little of its own in the reader's trial, and step 1 takes most of that away.
4. **The chips.** `symmetrical-texture-repetition` mirrors a piece of wall or sky onto a dark thing about as wide as a cell. Add a parameter `alike`, 0 by default, in the Python and on the page. Above 0 the mirrored picture's share falls where the light round the place and the light round the point it is read from differ. Work the difference out from the light averaged over a box half a cell wide (a quarter of the cell to either side), in the logarithm the effect's gate uses. The effect has no such average yet: it needs two small passes, which run only with `alike` above 0. Psilocybin reads 773.5 texels a pixel now, and `cost.test.mjs` allows 851. That limit stays. Let `alike` 1 leave nothing where they differ by a factor of about 2 (guessed). At 0 every pixel is as today, and no hash in `tests/golden/` moves. Set it in this draft to the least value at which the chips of `chips.jpg` are gone. Rosettes on the moss path must still be seen at 1: they are in this draft's bar (`docs/PLAN.md`).
5. **Versions.** Let the versions differ in `surface-relief.size`, from 0.024 up to 0.036, by a `choices` of three options (`docs/PROFILES.md`, "Versions: spreads and choices"): the first as written, 0.024; the second about 0.029; the third about 0.036. The second may hold a small `spread`; the first and the third hold none, so that no version falls under 0.024 or passes 0.036. [Under 0.02396 the relief's own copy goes from 288 rows to 360, and the draft reads 1.14 to 1.22 times as much. A `spread` alone is even to both sides, so it cannot give this.] Look at whether the eyes in the coils still open at 0.036. If they do not, end the range where they do.
6. **Closed eyes at 0.5.** Draw versions 0 to 4 at 0.5 with `--shut 14` at 17 seconds. If there are clouds with pieces of pattern, as `docs/reports/DR-19/lsd.md` finding 2 found on LSD, give `closed-forms.amount` the point 0.65 at 0.5.

After the six, draw versions 0 to 7 at 1 and the four levels again, look at every frame at full size, and say what is worst now. Do not mend it.

## Done when

1. **Dark things are dark.** The hillside at 960 by 540, level 1, versions 0 to 3 at 8 seconds and version 0 at 15, drawn after step 1 and before the others. In each row from 60 to 200: the darkest pixel between columns 90 and 180 (the left trunk), and between 200 and 280 (the second), against the middle value of the row between those columns. Give the mean over the rows, before and after. After is darker than before for both trunks in every one of the five, and the report says by how much. Give the same once more at the end, with all six steps in.
2. **No corners behind the lids.** A test draws the soft look's cells and tiles and measures how round a cell's edge and its inner rings are, in the cell's own coordinates and not on the screen, where the arrangements stretch it: the largest distance of the radius from its own mean over the round, divided by that mean, less what a lobed edge of many small bumps adds if step 2 took one. Under 0.03. In a trial it was 0.018 with trial 2 and 0.15 today. Break: put the hexagon's share back to 0.45, which gave 0.042.
3. **LSD and DMT are as they were,** equal to the byte: LSD with the eyes shut, and DMT with the eyes open at 0.5 and 0.85, on two versions each, with the new parameters at 0.
4. **The skyline.** A test draws `surface-relief` alone, with the draft's values at 1, on a picture of 640 by 360 made for it: a hill of 60 levels with a wavy edge, eight stems 3 pixels wide standing on it, and a sky of 220. It counts the dark pieces that touch no other dark: none over 6 pixels, in 8 versions. Dark is under 140 levels, and the stems are 60 pixels tall. Today every version has some: 4 to 8 in a trial, of up to 176 pixels. Beside it, with no bar: the same for the whole draft. Break: take the fade out.
5. **The relief with its new parameter at 0** is equal to the byte before and after, with `corners` 0 and 1.
6. **`alike`.** At 0 the Python and the page give today's pixels. The page agrees with the Python at 0, 0.5 and 1 as closely as the effect's present test asks. A dark bar 6 to 9 pixels wide on a pale rough wall, `cell` 0.05, `solidity` 0.2: the mean change over the bar's pixels is under 5 levels at the draft's value, and is 16 to 20 today. A pale rough wall with no bar keeps at least 0.9 of the change it has today. Break: read the light at the pixel in place of the average, which leaves the wall 0.14 to 0.74 of it.
7. **Versions 0 to 7 show all three sizes,** and version 0 is as today. The table in `docs/PROFILES.md` agrees.
8. **At intensity 0 the draft gives the input.** Nothing weakens from 0.5 to 1.
9. **The time a frame takes** in software, versions 0 to 7 at 1, hillside, not over 1.15 times today's, and the reads a pixel by `tools/count_reads.mjs` under the 851 of `cost.test.mjs`. A machine six times slower must still pass each new test.
10. **The flash count** of `--scenes play:hillside --run 6`, versions 0 and 1. There is no limit to meet: count it and write it down.
11. **The tests that read this draft or these effects pass** (`grep -l 'psilocybin-draft\|closed-forms\|surface-relief\|symmetrical-texture' web/tests/*.mjs tests/*.py`, `web/tests/cost.test.mjs`, which builds the draft's name, and `tests/test_document_words.py`, which wants each option's name in `docs/PROFILES.md`), and the quick ones of `CLAUDE.md`.
12. **CI on your branch passed,** read by you on your head commit.

## Report

As `.claude/agents/sn-builder.md` has it, in `docs/reports/FX-106.md`. A sheet before and after for each of the six, at the frames of DR-19's report. Say what got worse. Draw LSD's room once with `alike` at your value and show it beside today's: whether LSD takes it is decided later. Do not say whether anything is like the real thing.
