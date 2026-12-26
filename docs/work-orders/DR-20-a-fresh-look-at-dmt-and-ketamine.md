# DR-20: a fresh look at DMT and ketamine

> **Status 2026-12-26:** written and read, not started. It starts once FX-103 is on the session branch: both looks are at the drafts with it and FX-104 in.

**Branches:** `dr-20-dmt` and `dr-20-ketamine`, each from `ccr-3336c323-o8d9o0`. **For:** two builders, one a draft, each in a cloud session of its own, on Opus 5.6. **Budget:** five hours for DMT, three for ketamine.

## Decides

What is worth doing next to each of these two drafts. DR-19 (`docs/work-orders/DR-19-a-fresh-look-at-three-drafts.md`) did this for the other three, and what it found led to four orders (FX-105 to FX-108). These two were left out because they were being changed.

**Nothing lands from this order.** What comes out is a report with pictures, at most five findings a draft, the two best of them tried. The main session reads it and writes the orders. A finding may ask for a new effect or for new drawing: say what it would draw, and do not build it.

## How

**DR-19 is the brief.** Its parts "Do", "What would be wrong", "Done when" and "Report" hold here, with the differences below. Where the two differ, this order is right.

### 1. What to draw

The tool is the same: `docs/work-orders/DR-19/look.mjs`. Draw whole courses, never `--fresh 1`, which loses trails, the drift and what is there only at the top.

**Both drafts keep the lids shut for 3 to 8 seconds at a time at the top,** and no second from 10 to 20 is open at every level in versions 0 to 2. DMT's closed field looks like one of its places, so a frame of it is easily taken for the open eyes. So:

- For the rows marked *blinks off*, draw from a copy of the draft, saved as `DIR/dmt-draft.json` or `DIR/ketamine-draft.json` (a file must be named as the profile inside it), with the strength `closed` of `blinks` set to `[[0, 0]]`. Do not take `blinks` out of the list: every version would be dealt anew. Write "blinks off" on the sheet.
- The other rows are the draft as it is.
- A finding from a frame with blinks off holds only if one frame of the draft as it is shows it too. Name that frame.

| What | Level | Versions | Scenes | Seconds | Blinks |
|---|---|---|---|---|---|
| Versions | 1 | 0 to 11 | hillside, room | 3, 8, 15, 22, 27 | off |
| Levels, DMT | 0.3, 0.6, 0.7, 0.85, 0.95 (where it opens), 1 | 0 to 2 | hillside, room | 15 | off |
| Levels, ketamine | 0.3, 0.5, 0.7 (where it opens), 0.85, 1 | 0 to 2 | hillside, room | 15 | off |
| Other scenes | the opening level and 1 | 0, 1 | `web/scenes/dream/street.jpg`, `web/scenes/dream/living-room.jpg`, a dim room | 8, 15, 22 | off |
| Eyes shut by the button (`--shut 14`) | 1 | 0 to 3 | hillside | 14.5, 16, 20, 26 | as it is |
| Motion (`play:hillside`, `--run 6 --seconds 12`) | the opening level and 1 | 0, 1 | the page's own clip | 12 to 18 | as it is |
| The top (`play:hillside`, `--run 10 --seconds 10`) | 1 | DMT: 16, in which somebody comes. Ketamine: 0, 1 and 2, one of each place | the page's own clip | 10 to 20 | as it is, and once off |
| Large | the opening level and 1 | 0 | as in DR-19 | 15 | off |

Ketamine has three places, chosen by the version: the hall (0, 5, 8, 9, 11), the place of lights of FX-104 (1, 3) and the room adrift of FX-96 (2, 4, 6, 7, 10).

**What it costs.** A DMT frame takes about 2.8 seconds at 960 by 540 on a busy machine of four cores, and the table at twelve frames a second would take a day. Draw the stills with `--width 640 --fps 4 --between 2` (about 1.6 seconds a frame), keep `--fps 12` for the runs, and draw at 960 or larger only the frames that a finding rests on. If the time runs out, leave out versions 8 to 11 first, and say so.

### 2. What the look is held to

DR-19's order: the owner's words, then the references, then `docs/SUBSTANCES.md` and the draft's bar in `docs/PLAN.md`.

- **DMT, the owner's words:** much more colour. Its top is a fractal, moving and disorienting. Different versions show different things. The whole scene is not folded like a mirror, which the owner called tacky, save while somebody is there: that does not bother them. No level looks weaker than the one below it. A Symmetric Vision replication is among the most accurate references.
- **DMT, the references:** in `docs/REFERENCES.md` video 1, videos 10, 16 and 17, the two Symmetric Vision replications, "What written sources say of the way into the top of DMT", "Clips that show a way into the top of DMT", and "The published drafts beside the references".
- **Ketamine, the owner's words:** none on its look since it was rebuilt. That is an open question in `docs/PROGRESS.json`, so end the report with what they would most want to be shown.
- **Ketamine, the references:** in `docs/REFERENCES.md` video 1's ketamine state and videos 3, 9 and 13; `docs/reports/PR-01.md`; and part D of `docs/exchange/047`'s reply. PR-01 and part D.3 of the reply judge older drafts: the black oval and the hard slices they fault are gone. The bar is: grey, soft, hazy, slowed, trails, disconnection, slow swings.

DR-19's list of what the owner has turned down was written for the other drafts. For DMT its "neon" and its "hue that turns" do not hold: DMT's colours turn with the eyes open, and one of its worlds is called `neon`.

### 3. Known, and worth telling only with something new

- **DMT:** the first half second of somebody is a heap of beads (`docs/reports/FX-102.md`). Dark olive or plum discs in some versions (`docs/reports/FX-103.md`). Seen by the main session and in no report: at 0.7 twenty of 32 versions open on the same white ringed honeycomb; some stays have few hues; the gold place is yellow behind closed eyes.
- **Ketamine:** a dim room that is mostly bare lit wall goes black when a lamp is lit in it (`docs/reports/FX-104.md`). Seen by the main session and in no report: the hall's hard rim at 0.3 and 0.5; night pictures end nearly black.

### 4. Two questions of their own

- **DMT.** Version 1, hillside, second 15, blinks off, levels 0.5 to 1 in steps of 0.05, on one sheet. Is there a level where the scene is gone and the next thing has not come?
- **Ketamine.** The room at 0.7, version 0, seconds 3, 8, 15, 18 and 22, blinks off, beside the same five frames without its greys and colours. For those, set `greyness` of `colour-suppression` and `vividness` of `colour-enhancement` to `[[0, 0]]` in the copy, in `effects` and wherever an option under `choices` sets them again. Is it more than a grey filter with a slow swing? What in it reads as disconnection?

## Files

As in DR-19, under `docs/reports/DR-20/NAME.md` and `docs/reports/DR-20/NAME/` (`dmt`, `ketamine`), on your own branch only.

## Done when

DR-19's "Done when" holds, and the report answers the question of part 4 with its sheet. The ketamine report also says what the owner would most want to be shown.
