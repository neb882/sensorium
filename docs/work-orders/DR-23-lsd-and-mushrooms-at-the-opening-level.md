# DR-23: LSD and mushrooms show what they are where the page opens

> **Status 2026-12-26:** written, not started.

**Branch:** `dr-23`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own. **Step 1 is built to last.** **Step 2 is a trial:** drawn and reported, and the main session chooses. Every figure here is guessed.

## Why

Three agents drew the five profiles as a first-time visitor sees them, and a fourth tried to refute what they said. For these two, this is what was left:

- **At 0.5, where both open, the eyes-open picture is nearly the photograph.** The two are hard to tell apart on the opening hillside: a grey hill with a faint texture, once slightly soft and once slightly sharp. The owner's word is that LSD's patterns are angular, electric and sharply defined and psilocybin's organic, round and earthy (`docs/PROGRESS.json`, 2026-12-24).
- **One psilocybin course in six never shows its closed-eye pattern at 0.5,** and one in five shows it only after second 18. Counted over 2,000 versions from the page's own schedule. It is the best part of the profile. For LSD it is 2.5 and 24 in a hundred.
- **LSD's hillside at 1 is a tangle of fine lines,** with hexagons only in the corners. The room at 1 is good.

`DR-23/lsd-today.jpg` and `lsd-tried.jpg`, `psilocybin-today.jpg` and `psilocybin-tried.jpg` are the pairs the figures below come from: hillside and room, versions 12 and 13, at 0.5, second 17 (version 13 of psilocybin at 8 and 9). Look at them first.

## Step 1: the figures

Only these change. Everything else in an entry stays: its `spread`, `hears` and `waves`, and its place in the list.

**`web/profiles/lsd-draft.json`**

| Effect | Parameter | Today | New |
|---|---|---|---|
| `surface-relief` | `amount`, its curve | 0 to 0.12, 0.4 at 0.5, 0.6 at 0.75, 0.8 at 1 | 0 to 0.12, 0.7 at 0.5, 0.75 at 0.75, 0.8 at 1 |
| | `size` | 0.016 | 0.026 |
| | `texture` | 0.8 at 0, 0.7 at 0.5, 0.5 at 1 | 0.2 to 0.5, 0.45 at 1 |
| | `tint` | 0.3 at 0, 0.45 at 1 | 0.6 to 0.5, 0.45 at 1 |
| `surface-geometry` | `amount` | 0.5 at 0.5, 0.75 at 0.75, 1 at 1 | 0.3 at 0.5, 0.65 at 0.75, 1 at 1 |
| `chromatic-aberration` | `spread`, its curve | 0.008 at 0.5, 0.009 at 1 | 0.004 at 0.5, 0.007 at 1 |
| `colour-enhancement` | `vividness`, its curve | 1.0 at 0.5, 1.5 at 0.75, 2.0 at 1 | 1.4 at 0.5, 1.7 at 0.75, 2.0 at 1 |
| | `spare` | 0.85 | 0.65 |
| `blinks` | `first` | not set | 12, with a `spread` of 0.15 |

**`web/profiles/psilocybin-draft.json`**

| Effect | Parameter | Today | New |
|---|---|---|---|
| `surface-relief` | `amount`, its curve | 0.5 at 0.5, 0.8 at 0.75, 1 at 1 | 0.85 at 0.5, 0.95 at 0.75, 1 at 1 |
| | `texture` | 0.8 at 0, 0.75 at 0.5, 0.6 at 1 | 0.8 at 0, 0.6 from 0.5 |
| `colour-enhancement` | `vividness`, its curve | 1.0 at 0.5, 1.4 at 0.75, 1.9 at 1 | 1.4 at 0.5, 1.65 at 0.75, 1.95 at 1 |
| | `spare` | 0.85 | 0.65 |
| `blinks` | `first` | not set | 12, with a `spread` of 0.15 |

The tried LSD draft had `amount` flat at 0.7 from 0.5 up. Here it still climbs, so that no part of the top half stands still.

**Two decisions this touches, and what they allow.**

- Each colour keeps its own hue with the eyes open (2026-12-06). `spare` was set at 0.85 so that a pale wall and a grey sky keep their colour, after a wall had turned pink. A bolder pair (`spare` 0.35, `vividness` 1.7) was tried and turned the white wall pink: it is refused. At 0.65 and 1.4 the wall looked as it does today. **Measure it:** the bedroom's bare wall and the hillside's sky at 0.5 and 1, their mean colour today and new. If the wall's strongest and weakest channel come more than 3 levels further apart, keep `spare` 0.85 in both drafts and say so.
- The owner said of LSD's angular room and hillside that they seem fine (2026-12-24). So nothing of this goes on the live page before the owner has seen the pair. That is the main session's to do, not yours.

Done when:

| Check | How it is held |
|---|---|
| Every course at 0.5 and at 1 reaches the closed-eye pattern by second 18, in versions 0 to 255, for both | a test on the page's own `Schedule`, `closedness` and `firstStart` with the drafts' own figures, without a browser; it fails without `first` |
| No level loses against the one before it from 0.5 to 1 | `tests/test_profile.py` and `node tools/sweep.mjs lsd-draft` and `psilocybin-draft`: read the sheets, the step from 0.25 to 0.5 above all, since the new figures raise it |
| At 0.5, version 0, the two are told apart with the eyes open | a sheet for the report, and no test: LSD beside psilocybin on the hillside, the room, the street and the shop |
| The tests that hold the old figures | `grep -l 'lsd-draft\|psilocybin-draft' tests/*.py web/tests/*.mjs`, and those that name `lsd` or `psilocybin` in a list. `lsd-sharp`, `draft-lsd`, `draft-psilocybin`, `surface-relief`, `surface-geometry`, `tests/test_draft_bars.py` are the likely ones. Where a test holds a figure this order changes, it takes the new one, with the reason. Where one holds a **quality** (no more coloured edges than the scene, no beads on trunks, a ridge that does not flip), the draft must still pass it: report it if not, and do not move the limit |
| The documents | each changed entry's `source` says what was changed, why, and that it is guessed; `docs/PROFILES.md`'s table of spreads has the two new ones |

**Draw** with `docs/work-orders/DR-19/look.mjs`, always with `--profile`, `--scenes`, `--versions` and `--levels`: `play:hillside`, `play:room`, and the photographs `web/scenes/dream/street.jpg` and `shop.jpg`; versions 0, 3 and 7; levels 0.25, 0.5, 0.75 and 1; one second with the eyes open. And **in motion,** since all of this was judged from stills: 6 seconds of each profile at 0.5 on `play:hillside` with `--run 6`, at `--fps 24`, watched frame by frame. Say whether the ridges crawl, swim or shimmer. Count the flashes of both whole courses at 0.5 and 1 (`sensorium flash`), before and after. There is no limit to meet: count it and write it down.

**Commit and push step 1 by itself, and read its CI run.**

## Step 2, a trial: LSD on rough ground at 1

At 1 the ridges and the tiles stand in the same places at nearly the same scale, over ground full of twigs, and it reads as noise. On walls and furniture the same figures are good, so lowering either loses the inlaid tiles that `docs/PLAN.md` asks for. Tried and not enough: the ridges larger, the tiles at half, the fringe off, the sharpening off.

**Try that one pattern leads in each patch.** In a patch where the tiles stand, the ridges give way, and the other way round, with a soft border between, so that no place has both. The effects are `web/effects/surface-geometry.js` and `web/effects/surface-relief.js`. A second way is larger tiles where the ground is rough. Behind a parameter that is 0 today, and with the default every frame has today's bytes.

Draw `play:hillside`, the moss path and `play:room` at 1 and 0.75, versions 0, 1, 2 and 11, today and tried, each at least 640 wide. Say whether you can pick out a hexagon or a star on the hill from two metres away, and what the room loses. Then stop: the main session looks and answers in the same session.

## Report

`docs/reports/DR-23.md`, at most a page and a half, with at most eight sheets under 400,000 bytes each in `docs/reports/DR-23/`: each check with its figure, the wall's and the sky's colour, the flash counts, what you saw in motion, what is worse than today, and the trial at its best and at its worst.
