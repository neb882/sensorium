# DR-20: a fresh look at DMT and ketamine

> **Status 2026-12-26:** written, not started. It starts once FX-103 is on the session branch: both looks are at the drafts with it and FX-104 in.

**Branches:** `dr-20-dmt` and `dr-20-ketamine`, each from `ccr-3336c323-o8d9o0`. **For:** two builders, one a draft, each in a cloud session of its own, on Opus 5.6. **Budget:** three hours each.

## Decides

What is worth doing next to each of these two drafts. DR-19 (`docs/work-orders/DR-19-a-fresh-look-at-three-drafts.md`) did this for the other three, and what it found led to four orders (FX-105 to FX-108). These two were left out because they were being changed.

**Nothing lands from this order.** What comes out is a report with pictures, at most five findings a draft, the two best of them tried.

## How

**DR-19 is the brief.** Its parts "Do", "What would be wrong", "Done when" and "Report" hold here word for word, with these differences.

1. **What to draw.** The tool is the same: `docs/work-orders/DR-19/look.mjs`.

   | What | DMT | Ketamine |
   |---|---|---|
   | Versions at 1, hillside and room, seconds 3, 8, 15, 22, 27 | 0 to 11: which place one flies through, and whether anybody is there, goes by the version | 0 to 11: about a third have the place of lights (FX-104), others the hall |
   | Levels, versions 0 to 2, second 15 | 0.3, 0.6, 0.7, 0.85, 0.95 (where it opens), 1 | 0.3, 0.5, 0.7 (where it opens), 0.85, 1 |
   | Other scenes | the street, a dim room, `web/scenes/dream/living-room.jpg` | the same |
   | Eyes shut at 14 | versions 0 to 3 | versions 0 to 3 |
   | Motion | `play:hillside` at 0.95 and 1, versions 0 and 1; and the whole ten seconds at the top (`--run 10`, from second 10) in one version with a being | `play:hillside` at 0.7 and 1, versions 0 and 1; and `--run 10` from second 10 in one version of each place |

   Draw whole courses for both: `--fresh 1` loses trails, the drift and what is there only at the top.
2. **What the look is held to,** in DR-19's order: the owner's words, then the references, then `docs/SUBSTANCES.md` and the draft's bar in `docs/PLAN.md`.
   - DMT, the owner's words: much more colour. Its top is a fractal, moving and disorienting. Different versions show different things. The whole scene is not folded like a mirror, which the owner called tacky, save while somebody is there (FX-102). No level looks weaker than the one below it. A Symmetric Vision replication is among the most accurate references.
   - DMT, the references: in `docs/REFERENCES.md` video 1, video 3, the two Symmetric Vision replications, "What written sources say of the way into the top of DMT", "Clips that show a way into the top of DMT", and "The published drafts beside the references".
   - Ketamine, the owner's words: none on its look since it was rebuilt. That is an open question in `docs/PROGRESS.json`, so say what they would most want to be shown.
   - Ketamine, the references: `docs/reports/PR-01.md`, video 1's dissociative state, and part D of `docs/exchange/047`'s reply. Its bar is: grey, soft, hazy, slowed, trails, disconnection, slow swings.
3. **Known, and worth telling only with something new.**
   - DMT: at 0.7 twenty of 32 versions open on the same white ringed honeycomb. Some stays have few hues. The first half second of a being is a heap of beads. The gold place is yellow behind closed eyes. Dark olive or plum discs in some versions (`docs/reports/FX-103.md`).
   - Ketamine: the hall's hard rim at 0.3 and 0.5. A dim room that is mostly bare lit wall goes black at the top. Night pictures end nearly black (`docs/reports/FX-104.md`).
4. **Two questions of their own.**
   - DMT: go up the slider in one version, a frame each 0.05 from 0.5 to 1. Is there a place where the scene is gone and the next thing has not come?
   - Ketamine: put five frames of it beside the same five with every colour effect off. Is it more than a grey filter with a slow swing? What in it says that one is leaving one's own body, and is that seen at 0.7?

## Files

As in DR-19, under `docs/reports/DR-20/NAME.md` and `docs/reports/DR-20/NAME/` (`dmt`, `ketamine`), on your own branch only.
