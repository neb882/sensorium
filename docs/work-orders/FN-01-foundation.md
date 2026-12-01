# FN-01: the foundation

> **Status 2026-12-01:** done. Built by the orchestrator. Report: `docs/reports/FN-01.md`.

**Branch:** the session's branch, from `main`. **For:** the orchestrator (`docs/PIPELINE.md`, "What the
orchestrator builds itself"). **Budget:** one sitting, no download beyond the two libraries.

## Decides

Whether a builder's work can be trusted to a test. Before this order nothing could say whether a change was
right. After it, an effect order can list checks that a command runs.

## Files

May touch: everything. Nothing existed.

## Do

1. A renderer that turns frames, a profile, an intensity and a seed into frames, the same pixels every time.
2. The shape of a profile file, with a loader that refuses a file that does not hold it.
3. One effect, built to its Effect Index entry, as the model for the others: `colour-enhancement`.
4. Synthetic test pictures that show no people and copy nothing.
5. A command line.
6. A test command, hashes of the test renders, a test that holds `docs/PROGRESS.json` to its shape, and a
   test for the part of the hard rules a pattern can see.
7. CI that runs the tests on every push.

## Done when

- `uv run pytest` passes here and on CI.
- Each new test fails when the code it covers is broken.
- The orchestrator has looked at the frames of the one effect against its entry.

## Report

`docs/reports/FN-01.md`, frames in `docs/reports/FN-01/`.
