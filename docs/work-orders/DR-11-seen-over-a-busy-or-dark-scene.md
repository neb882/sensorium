# DR-11: what the deliriant draft draws can be seen over a busy scene and over a dark one

> **Status 2026-12-06:** written by the main session from its own look and a fact-finder's reading of the two effects,
> then read by a reader the same day: its findings are written in (the first draft named the wrong scene and the
> wrong cause, and three of its checks could not fail). Not started.
> **2026-12-06:** for a builder. Page only. A small report: the pictures, and your last message is the record.

**Branch:** `dr-11`, from the commit this order is on.

**Why.** The deliriant draft (`web/profiles/deliriants-draft.json`) at intensity 1 over a lit room draws writing on a
wall, a panel and a shadow figure. Over frame 96 of the page's test video (the moss photograph, `web/photo.png`: lit,
busy, no wall anywhere) it draws no page and no drawing, only dimming, a dark smudge and faint wire frames along the
bottom (`docs/LOG.md`, 2026-12-06). The second model says the same of its own dark outdoor clip
(`docs/REFERENCES.md`, "The published drafts beside the references"). A trial of profile figures changed nothing
there. Two causes are in the code of two page-only effects:

- **`projections` needs a wall.** A page or the drawing is placed only on a rectangle that passes the seam rule
  (`seamOf`, `MAX_SEAM`, `cheapest`, about lines 141 to 170 of `web/effects/projections.js`). Where none passes at any
  size, `fit` (about 206 to 211) returns null and the thing is not drawn (about 227 to 248). The reader ported the
  rule: frame 96 has no rectangle that passes (its least seam is 0.56 against 0.3). `projections` runs second in the
  draft, before the dimming, so it sees the lit frame: the scene is too busy, not too dark. Where a page is placed on
  ground that is dark, its light comes from the ground (`paper`, about line 202: 1.5 times the mean plus 0.012, from
  0.02 to 0.25 in linear light), so paper and ink are both near black. The scene's texture is also multiplied into
  the page (`grain`, about lines 716 to 717, 0.4 to 1.8 at a weight of 0.7), and over busy ground the writing is lost
  in it.
- **`apparitions` can only darken.** It runs after the draft's dimming (1.2 stops down, then contrast and haze), so
  its ground is dark. Figures, walkers and insects multiply the ground down (`lin *= 1.0 - share`, about line 526 of
  `web/effects/apparitions.js`) and are sent to the darkest ground (about lines 258 to 311). A darker shape on a dark,
  busy ground reads as a smudge.

This order is the first part of the plan's row DR-11. New things to see and the draft's sound are later orders.

## What to build

Do not edit the profile. Every new figure is guessed and says so beside it. Three small changes move a lit scene, on
purpose, and no other may: say in your last message if another did.

1. **A page with no wall is still drawn.** Where `fit` finds no place at any size, the page or the drawing goes on
   the cheapest free rectangle with the seam rule off (`flat: false`), at its smallest size. It never overlaps a place
   already taken: where no free rectangle is left it is not drawn, as today. A scene with a wall is placed as today.
2. **Writing can be read on busy ground.** The texture multiplied into a page, the drawing and the frames is weaker
   where the ground under the thing is busy, so that the writing or the lines are the strongest pattern inside it.
   Over a flat wall the multiply is as today (a lit scene moves only where its ground is busy).
3. **A page can be read on dark ground.** The floor of `paper` goes from 0.02 to 0.05 in linear light. (A lit scene
   moves only where a page's ground is darker than about 0.025.)
4. **A dark thing shows on dark ground.** A figure, a walker or an insect gets a faint pale rim just outside its body:
   light added to the scene (added, not multiplied, so that it shows on black), soft, from the body's edge out to
   about twice the thing's soft edge, scaled by the thing's share so that it fades in and out with it. Its strength
   follows the coarse light at the thing's place (`uLum`, fixed when it is placed): full where that is 0, nothing
   where it is 0.05 in linear light or more. At full it adds about 0.02 in linear light. Over ground lighter than
   0.05 the pixels are today's. Placement is not changed.

The profile's `closed` list uses both effects over a field of 0.03 to 0.08: the rim and the floor will show there a
little. Draw the closed view before and after (check 7) and say what changed.

## Checks (page tests, new cases in `web/tests/projections.test.mjs` and `web/tests/apparitions.test.mjs`)

Each new case fails on the code as it is today: run it before your change and say what it printed.

1. **No wall.** Frame 96 of the test video through `projections` alone at the draft's values at intensity 1
   (`panels` 1.5, `drawing` 0.9, `frames` 0.8, `solid` 0.35, `lean` 0.15, `scroll` 0.01): the first panel and the
   drawing are placed (`kept[0].places`, as the test at about line 102 reads them), and no two places overlap.
2. **Writing on busy ground.** The same draw: inside the first panel the mean difference from the input is at least
   10 of 255 levels, and the spread of light inside it (the 90th less the 10th percentile of luminance) is at least
   8 levels greater than the input's there. (Guessed. If the picture reads well and a figure is not met, say what you
   measured and stop for the main session.)
3. **A page on dark ground.** A picture made in the test, a mottle of levels 20 to 30 with no hard edge, through
   `projections` with `panels` 1 and `solid` 0.65: the first panel is placed, and the median light inside it is at
   least 22 levels above the median of the input there (today about 15, by the reader's sums; guessed).
4. **A rim on dark ground.** A picture made in the test, a mottle of levels 6 to 14, through `apparitions` with
   `figures` 1, the other kinds 0, `busy` 0, `dark` 0.5 and `blur` 0.01, through a clip (`repeat: true`) at a moment
   the figure is fully shown, found over seeds as `moving()` in that file does: within the figure's box (its place
   and `sizeOf`, widened by a tenth of the height) some pixels are lighter than the input by 8 levels or more (today
   none: the effect only darkens), and the mean of the lightened pixels is at least 20 levels above the mean of the
   darkened ones.
5. **No rim on lit ground.** The same with a mottle of levels 100 to 160: no pixel is lighter than the input, and
   outside the widened box the output is the input.
6. Every test now in the two files, `web/tests/draft-deliriants.test.mjs` and `web/tests/closed-eyes.test.mjs` passes
   untouched. The quick tests of `CLAUDE.md`; CI on your head, the whole run, read by you. A failed job is not run
   again.
7. **Pictures for the main session**, in `docs/reports/DR-11/` (JPEG, each under 400,000 bytes, looked at by you
   first). Draw the "before" rows first, before you change an effect. `tools/fx48_look.mjs` draws a still through the
   one-shot `render`, where `apparitions` shows its things as at 5 seconds whatever `seconds` says: give a cell an
   option `"clip": true` that draws through `api.clip` with `repeat: true`, and use it. The whole draft at 1, before
   and after, at four moments its eyes are open (say which), over: `test:96`; `docs/images/forest.png`; that picture
   at 0.15 of its linear light and a lit room made in code (a flat wall, a floor, a bright window), both written
   under `out/`; and one row of the closed view (the page's "Close your eyes"), before and after. Say in your last
   message, in plain words, what can now be seen over the moss and over the dark forest, and what still cannot.

## Files

`web/effects/projections.js`, `web/effects/apparitions.js`, `web/tests/projections.test.mjs`,
`web/tests/apparitions.test.mjs`, `tools/fx48_look.mjs` (the cell option only), `web/README.md` (the two effects'
lines, where they say how a thing is placed or mixed), `docs/EFFECTS.md` (the same, if it says), `docs/TESTS.md` (the
two rows), `docs/reports/DR-11/` (the pictures only). Do not edit a profile, another effect, anything under
`sensorium/`, `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.
