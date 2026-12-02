# TS-01: the Python tests run side by side

> **Status 2026-12-02:** written, not started.

**Branch:** `ts-01-tests-in-parallel`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** a short sitting. One package added to the development group (`pytest-xdist`), from PyPI.

## Decides

Whether `uv run pytest` can run on every core. It takes two to two and a half minutes on one core, here and
on the CI runner (123 seconds in the run on c75129a), and every builder runs it many times an order. If the
suite is safe to run side by side and the time falls by a third or more on the CI runner, it becomes the
default. If not, nothing changes and the report says what stood in the way.

## Files

May touch: `pyproject.toml` (the `dev` group and the pytest options), `uv.lock`, `.github/workflows/test.yml`
and `.github/workflows/pages.yml` (only the line that runs the tests, if it must change), `CLAUDE.md` (the
commands and the time they give), tests only where two of them share a file or folder and must stop,
`docs/reports/TS-01.md`.

May not touch: anything under `sensorium/` or `web/`, `tests/golden/`, any profile, `docs/PROGRESS.json`.

## Do

1. Measure first: `uv run pytest --durations=25` on `main`, and write down the 25 slowest tests and the
   whole time.
2. Add `pytest-xdist` to the `dev` group with `uv add --dev pytest-xdist`, so that `uv.lock` holds its
   version.
3. Run `uv run pytest -n 4` three times, and `uv run pytest -n 4 -p no:randomly` is not needed (no random
   order is in use). Any test that fails only side by side shares something: a file, a folder, an
   environment variable or a cache. Mend the sharing in the test (its own `tmp_path`), never by marking the
   test to run alone, and say what it shared.
4. If three runs pass and the time falls by a third or more, make it the default in `pyproject.toml`
   (`addopts = "-n auto"`, added to whatever is there). `SENSORIUM_UPDATE_GOLDEN` writes files: say in
   `CLAUDE.md` that hashes are written again with `-n 0`, and check that the command given there does it.
5. Check on CI: push, and compare the "Tests" step's seconds with 123.

## Measure

Seconds for the whole suite on one core and on four, here and on the CI runner. Other agents share this
machine, so say what else was running, and take the CI figure as the one that counts.

## Done when

- `uv run pytest` passes three times running, with the same number of tests as `main` and nothing skipped.
- `uv run pytest -n 0` passes once: the suite still runs on one core.
- `SENSORIUM_UPDATE_GOLDEN=example uv run pytest -n 0 tests/test_golden.py` leaves `git status` clean (it
  writes the same hashes).
- The CI run on the branch's head passes in both jobs, and its "Tests" step's seconds are in the report.
- If the gain is under a third, the branch holds only the report.

## Report

`docs/reports/TS-01.md`, on the order's branch: the two tables of durations, what was shared and mended, and
the CI seconds before and after.
