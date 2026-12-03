# DR-03: the bold line, on the page

> **Status 2026-12-02:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`.

**Branch:** `dr-03-bold`, from `ccr-3336c323-o8d9o0`. **For:** builder (the larger builder model at high effort).
Profiles only: no change to an effect's code.

**Why.** The owner decided on 2026-12-02 that the drafts aim bold: most replications they see are bold
(`docs/PROGRESS.json`, `decisions_in_force`). The second model's tuning against the references (replies 023, 033
and 034) made the drafts fainter and steadier. That tuning is kept, lower on the slider: a profile now runs from
the faint tuning near intensity 0.5 to bold at 1.

## Do

1. **Five new drafts,** one per substance, each from the newest draft named here:

   | New draft | From | Notes |
   |---|---|---|
   | `docs/drafts/lsd-11.json` | `lsd-9.json` | FX-27 is making `lsd-10`; the orchestrator folds `spare` in when it merges |
   | `docs/drafts/psilocybin-10.json` | `psilocybin-9.json` | |
   | `docs/drafts/dmt-5.json` | `dmt-4.json` | |
   | `docs/drafts/ketamine-8.json` | `ketamine-7.json` | |
   | `docs/drafts/dph-datura-9.json` | `dph-datura-6.json` | FX-27 and AU-05 are making 7 and 8; the orchestrator folds them in |

   - **Below 0.5,** each curve is the old draft's curve squeezed into half the range: the new value at intensity
     `i` is the old one at `2 i`. Write the curves out as points; do not add a new feature to the profile format.
   - **From 0.5 to 1,** each strength climbs from the old value at 1 to a bold one. Bold means that at intensity 1,
     on the photograph pan at its own size, every effect in the profile can be seen at a glance, as in the bolder
     replications. Use the upper part of each effect's range where the effect's own description and
     `docs/exchange/032-how-the-new-references-were-made.reply.md` (Part B, the measured figures) allow. Effects the
     profile leaves out stay out; you may add a built effect that a profile of the class lists in `docs/EFFECTS.md`
     when the bold look needs it, and say why in its `source`.
   - Waves on a strength (the 4.3-second swell and the like) are kept and grow with it.
   - The `sound` lists stay as they are.
   - Every figure is guessed: each `source` says so.
2. **Look and adjust,** at most three rounds: render each draft over the pan at 0.5 and 1, and look at the frames.
   Raise what does not show; lower what makes the picture mush (detail gone everywhere) or flashes.
3. **The page:** copy each to `web/profiles/<substance>-draft.json`, as the drafts README's opening paragraph says,
   with its own `name` and an `about` that says it is a bold trial set by the orchestrator that nobody has rated.
   Add `dmt-draft` to `web/profiles/index.json`. If the page does not draw an effect a profile uses, stop and say
   which. Write the hashes of each copy again after looking at its frames (`SENSORIUM_UPDATE_GOLDEN=<name>`,
   `CLAUDE.md`), and update the drafts README's opening paragraph and a row per new draft.

## Checks (few)

- `uv run sensorium check` on each, and the page's tests that read its profiles.
- Intensity 0 is the input (the tests that hold it for every profile).
- Flashing: each at intensity 1 over the pan, no block more than the pan's own worst block plus 1, and under 3.
- CI runs the whole suite; run the tests of what you touched and the quick ones before a commit.

## Look

`/home/user/sensorium/out/dr03/bold.mp4`: the pan through the five new drafts at intensity 1, each beside the
page's current copy of its substance (none for DMT: put its old draft, dmt-4, there), one row a substance, counted
with `uv run sensorium flash`. Also `/home/user/sensorium/out/dr03/sheet.jpg`: one still a draft at 0.5 and at 1.
Give the paths and counts in the report and in your final message.

## Report

`docs/reports/DR-03.md`, short: what you raised in each and why.
