# DR-10: room at the top of DMT's arc, and a ketamine window that arrives gradually

> **Status 2026-12-04:** done by the main session, at the owner's word ("Anything you want to do yourself?"):
> `docs/reports/DR-10.md`. The clip of its checks is the owner's clip (the whole forest clip, 10 seconds up and 10 down).
> **2026-12-04:** written by the main session after a sweep of every draft's slider, and read by a reader, whose
> findings are written in.

**Branch:** the session branch. It was written for a builder on `dr-10`.

**Why.** `tools/sweep.mjs` (a sketch; TL-05 finishes it) drew each draft at 21 intensities on `docs/images/forest.png`
and measured the mean distance from the input at each, in levels:

| Draft | 0 to 1 in steps of 0.05 |
|---|---|
| dmt-draft | 0 7 12.1 14.6 18.3 23.5 30.4 23.8 26.9 29.7 32.6 33.5 34.6 34.8 37.3 40.2 81.2 133.3 84.7 78 87.6 |
| ketamine-draft | 0 6.8 11.5 12.5 13.5 15.6 16.1 16.5 15.9 30.5 46.2 48.8 51.5 53.9 56.1 58.1 60.1 62 63.9 65.7 67.6 |

- **DMT.** On the sheet, 0.35 to 0.65 looks like one picture: a third of the slider. The last quarter then holds four
  whole stages: the cells (0.7, 0.75), the white field (0.8, 0.85), the wheel (0.9, 0.95) and the being (1). `face` rises
  from 0.93, so the being has 0.07 of the slider and the wheel the 0.07 before it. In the owner's 30-second clip, with 10
  seconds up and 10 down, the wheel is on screen for about a second each way. The owner's second Symmetric Vision
  reference holds its wheel for about 36 seconds and its being for about 32 (`docs/REFERENCES.md`, "A second, longer
  Symmetric Vision DMT replication"; described).
- **DMT, 0.30 to 0.35.** The sky's colour changes at once, and the distance from the input falls (30.4 to 23.8). The
  cause is not found.
- **Ketamine.** Nothing changes from 0.25 to 0.4 (15.6 to 15.9). Then the window arrives in two steps (15.9 to 46.2 by
  0.5): `visual-disconnection`'s `distance` is 0 until 0.4 and 0.15 at 0.5, of 0.25 at 1. In a come-up that is a pause
  and then a slam. The reader found what holds the picture still before it: `contrast` surges to 0.5 by 0.225 and is
  back at 0 by 0.44, `colour-enhancement`'s vividness falls from 0.275 to 0.5, and `colour-suppression`'s greyness
  rises to 0.24 at 0.425 and is back at 0 by 0.5. Each is ketamine-7's curve squeezed into the lower half of the slider
  by DR-03, where it rose late and fell at the top.

Every figure of both drafts is a guess, before and after this order.

## Do

1. **DMT: move the stages along the slider** (`web/profiles/dmt-draft.json`, the picture's list and the sound's alike).
   A curve's value at a new intensity is the old curve's value at `f(new)`, where `f` is straight between these points:

   | New | 0 | 0.25 | 0.45 | 0.58 | 0.66 | 0.84 | 1 |
   |---|---|---|---|---|---|---|---|
   | Old | 0 | 0.30 | 0.62 | 0.76 | 0.86 | 0.95 | 1 |

   `geometry`'s `face` alone takes a second map that is the same to 0.84 and then reaches old 1 at new 0.92, so that the
   being is whole for the last 0.08 of the slider while everything else is still rising under it.

   | Stage | Old | New |
   |---|---|---|
   | Shimmer, sharpening, colour | 0 to 0.30 | 0 to 0.25 |
   | Veins, eyes, rosettes | 0.30 to 0.62 | 0.25 to 0.45 |
   | Cells arrive | 0.62 to 0.76 | 0.45 to 0.58 |
   | The white field | 0.76 to 0.86 | 0.58 to 0.66 |
   | The wheel arrives, whole from 0.74, then in neon | 0.86 to 0.95 | 0.66 to 0.84 |
   | The being arrives (`face` from old 0.93) | 0.93 to 1 | 0.80 to 0.92 |
   | The being | 1 | 0.92 to 1 |

   - Write the new knots exactly, with a short script kept in `docs/reports/DR-10/`. Each old knot moves to the new
     intensity that the map sends to it. Each corner of the map becomes a knot. Then every knot that lies on the
     straight line between its neighbours is dropped. A curve of one knot stays as it is. The `depth` curves under
     `hears` and under `waves` move the same way.
   - The drafts' rule is that no strength comes down over the top half of the slider. The map never turns back, so a
     curve that held the rule holds it still. `tests/test_profile.py` checks it for the Python's effects; `geometry` and
     `transformations` are checked by hand.
2. **DMT: the change at old 0.30 to 0.35** (new 0.25 to about 0.28). Draw the two intensities with each effect taken
   out of the draft in turn, and measure the step. If the cause is a knot of the draft, smooth it and say what was done.
   If it is in an effect's code, report it.
3. **Ketamine: the window arrives gradually** (`web/profiles/ketamine-draft.json`, the picture's list only).
   - `visual-disconnection`'s `distance` begins at about 0.2 and reaches its 0.15 no sooner than 0.55. Its value at 1
     stays 0.25. The wave's `depth` follows it.
   - `colour-suppression`'s `greyness` rises once and does not come back down. Its 0.2 at 1 stays.
   - `contrast`, `colour-enhancement`, `brightness-alteration`, `visual-haze`, `visual-acuity-suppression` and the rest
     move only as far as the bar needs. No knot lands on 0.63 (`web/tests/keep-settings.test.mjs` reads the draft there,
     off its knots).
   - The bar, by TL-05's rules on the sweep of the forest frame: no `back` (the distance from the input never falls by
     more than 1 level in a step), no `flat` (over three steps in a row it never ends within 1 level of where it began)
     and no `jump` (no step's change is over 2.5 times the median step change).
4. **Tests.** A test that names an intensity of these two drafts follows the stage it checks. The reader's list:
   `web/tests/draft-dmt.test.mjs` (0.25, 0.5, 0.75 and 1 must differ; tied to no stage), and for ketamine
   `web/tests/camera.test.mjs`, `comfort.test.mjs` (0.6), `come-up.test.mjs` (0.4, controls only) and
   `keep-settings.test.mjs` (0.63). None should need to move; all are run.
5. **Words.** Each draft's `about` for visitors (DMT's names its stages by intensity), the stale figure in
   `visual-disconnection`'s `source` (it says 0.35 at 1; the file has 0.25), and `docs/drafts/README.md`'s sentence on
   which of the page's drafts equal a numbered draft.

## Checks

- The sweep of both drafts before and after, as figures in the report (`docs/reports/DR-10.md`). The two sheets from
  after, committed in `docs/reports/DR-10/` as JPEGs under 400,000 bytes each (`docs/images/forest.png` is CC0 and
  committed).
- DMT: each stage of the table is on the sheet at its new place. At 0.75 and 0.8 the wheel, at 0.95 and 1 the being.
- DMT: one clip, `node tools/page_clip.mjs --profile web/profiles/dmt-draft.json --video out/clips/kelowna-winter-forest.webm
  --intensity 1 --start 8 --seconds 20 --rise 16 --height 540 --out out/dr-10/dmt.mp4`, on the forest clip of
  <https://archive.org/details/postfire15years> (CC0; `postfire2.webm`, kept in `out/`, no part of it committed). Its
  flash count and loudness figures go in the report. Flashing is measured and reported, never capped. One strip of it,
  a frame a second from 0 to 16 seconds, is committed as a JPEG under 400,000 bytes.
- Ketamine: one strip of nine frames at 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55 and 0.6 on the forest frame, committed
  the same way.
- The report says what each sheet and strip shows, in plain words, and not whether it is plausible.
- The page tests touched, the quick tests of `CLAUDE.md`, and CI on the head.
