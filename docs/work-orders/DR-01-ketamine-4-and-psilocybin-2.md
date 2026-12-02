# DR-01: the fourth ketamine draft and the second psilocybin draft

> **Status 2026-12-02:** done and merged into `main` (`docs/reports/DR-01.md`). GP-10 renders the drafts on footage. It changes data only (two profile files under `docs/drafts/`), so
> it was not sent to a reader; `sensorium check` and the render's own flash count are its checks.

**Branch:** `dr-01-drafts`, from `main`. **Worktree:** given in the brief. **For:** builder. **Budget:** a short
sitting. No download.

## Decides

Nothing about the code. Two drafts have been set beside their reference by the second model, and each reply
ends with what it would change, parameter by parameter, within the effects that exist. This order makes
those changes and shows what they do on a test clip, so that the worker can run them on the reference's
footage next.

## Files

May touch: new `docs/drafts/ketamine-4.json` and `docs/drafts/psilocybin-2.json`, `docs/drafts/README.md`
(one row each), new `docs/reports/DR-01.md`. Nothing else.

## Do

1. **`ketamine-4.json`:** a copy of `docs/drafts/ketamine-3.json` (name, `about` and each changed `source`
   made true) with the changes of `docs/exchange/019-ketamine-3-beside-its-reference.reply.md`, section 4,
   "Parameter-by-parameter changes", items 1 to 5, as written there. Where an item gives a range, take its
   middle. Where it asks for `solidity` to follow the bursts, give `solidity` waves with the same periods and
   phases as `reach`'s, cut off at 0 between bursts, so that both rise and fall together. Each `source` says
   which item of the reply it follows. Every strength stays "guessed".
2. **`psilocybin-2.json`:** a copy of `docs/drafts/psilocybin-1.json` changed the same way by
   `docs/exchange/018-psilocybin-1-beside-its-reference.reply.md`, its part that says what it would change,
   and by `docs/reports/GP-08.md` where the worker measured something the reply did not. What the reply says
   cannot be reached with the effects that exist is left out and listed in the report.
3. `uv run sensorium check` on both.
4. **On a test clip:** `uv run python tools/make_test_clip.py docs/images/source.png out/dr01/clip --seconds 14
   --fps 24 --size 640x360`, then each draft through it with `uv run sensorium render out/dr01/clip -p FILE
   -i 1 --fps 24 --rise 10 -o out/dr01/NAME`. Give the line about flashing that the command prints for each.
   If a render ends with status 3, say so at the top of the report and change nothing to get round it.
5. For each draft, print the values of its effects' strength parameters every half second over the 14
   seconds with the rise (`EffectUse.values(intensity, seconds, 1.0)`, intensity by `render`'s smoothstep of
   `t / 10`), and put the table in the report.
6. For each draft, a sheet of six frames of the render (at 0, 3, 5, 7, 9.5 and 13 seconds) at 640 by 360 in
   two rows, as a JPEG under `out/dr01/` (not committed). Give its path.

## Done when

Both files pass `sensorium check`, `uv run pytest tests/test_profile.py tests/test_rules.py` passes, the
report holds the two tables, the flash lines and the sheet paths, and the branch is pushed. Do not say
whether either draft resembles what a person sees.

## Report

`docs/reports/DR-01.md`, on the order's branch.
