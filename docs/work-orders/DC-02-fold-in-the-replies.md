# DC-02: fold the second model's newer replies into the documents

> **Status 2026-12-02:** done and merged into `main` (`docs/reports/DC-02.md`). Documents only.

**Branch:** `dc-02-fold-replies`, from `main`. **Worktree:** given in the brief. **For:** builder. **Budget:**
one sitting. No download.

## Decides

Nothing about the code. Seven replies of the second model are merged but only pointed to
(`docs/PROGRESS.json`, the entry that begins "The second model has answered every question"). What they found
is to be where a reader of the project looks for it, in the project's own words, with each figure's standing.

## Files

May touch: `docs/REFERENCES.md`, `docs/EFFECTS.md` (a new section "Faults seen by a second model", and the
"known limits" lines of the effects it names, if the file has them), `docs/research/README.md`,
`docs/research/neural-models/report.md` (only where reply 007 corrects a figure: change the figure and mark
it "corrected against the source, 2026-12-02", with the source), `docs/research/geometry/README.md` (reply 007's
cortical constants), a new `docs/research/tools-checked.md` (reply 009), a new
`docs/research/dream-family.md` (reply 010), a new `docs/references/more-references.md` (reply 013), and
`docs/reports/DC-02.md`. Not `docs/PROGRESS.json`, not `CLAUDE.md`, nothing outside `docs/`.

## Do

For each reply, read it whole, then write what it adds, in plain words, one statement a sentence, figures
with their standing ("described by a second model", "measured by a second model", "checked at the source"),
following `CLAUDE.md`, "Writing the documents". Shorter than the reply: keep what a reader needs to act on,
point to the reply for the rest.

| Reply | Where it goes |
|---|---|
| 007, the research figures checked | the corrections into the report as said above; a short list of what was confirmed, corrected and not openable at the top of `docs/research/README.md`'s entry; the cortical map's equation and constants into the geometry README |
| 008, the tunnel (video 3) and the talk (video 6) | `docs/REFERENCES.md`, beside what it already says of videos 3 and 6 |
| 009, outside tools checked | `docs/research/tools-checked.md`: the table, cut to the rows that matter, with licences and the blockers |
| 010, the family of methods | `docs/research/dream-family.md` |
| 012, each built effect watched | `docs/EFFECTS.md`, a new section "Faults seen by a second model (2026-12-02)": each fault with the effect, the strength, what is seen, and the figure, worst first; and its rows on the rise |
| 013, more references | `docs/references/more-references.md`: the tables as they are, with addresses and makers as the pages credit them, and the three first picks for each class. Copy no text of any work beyond a title. |
| 017, the dreams beside the references | `docs/REFERENCES.md`, a section "Dreamed pictures beside the references", and a line in `docs/research/README.md` |

Replies 018 and 019 are being used by another order and are not yours. The rules hold: no amount of any
substance, no personal detail, no copied text beyond a short marked quotation, every address a public one
the reply gives.

## Done when

`uv run pytest tests/test_rules.py` passes, every reply above has its place, and the report lists for each
reply what went where in a line, and what was left in the reply only, and why.

## Report

`docs/reports/DC-02.md`, on the order's branch.
