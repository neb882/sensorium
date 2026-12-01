# PR-01: the ketamine profile

> **Status 2026-12-01:** done. Written by the orchestrator. Report: `docs/reports/PR-01.md`.

**Branch:** the session's branch. **For:** the orchestrator. A profile is data, and choosing its figures is
judgment against the sources, which is the orchestrator's work (`docs/PIPELINE.md`).

## Decides

Whether there is a first substance profile that a person can render and judge. The owner named ketamine among
the first four substances on 2026-12-01 and left the order of work to the orchestrator.

## Do

1. Write `web/profiles/ketamine.json` over the effects that exist, with a source for each.
2. Set its strengths against what was measured from the first reference video (`docs/REFERENCES.md`).
3. Give substance profiles hashes of their own in `tests/golden/`.

## Done when

- The profile loads, intensity 0 returns the input, and its hashes are on record.
- The orchestrator has looked at its renders.

## Report

`docs/reports/PR-01.md`, frames in `docs/reports/PR-01/`.
