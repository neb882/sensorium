# HK-01: housekeeping from the audit

> **Status 2026-12-02:** written, read by `sn-reader` and mended.

**Branch:** `hk-01-housekeeping`, from `main`. **Worktree:** given in the brief. **For:** builder (Sonnet 5.5:
no picture or sound is computed differently). **Budget:** one sitting. No download.

## Decides

Nothing about what the renderer draws. The second model's audit of the whole project
(`docs/exchange/022-a-second-set-of-eyes-on-the-whole-project.reply.md`) found that every push runs about seven
minutes of CI even when it changes only documents, that report pictures have grown the repository by tens of
megabytes, and that several documents contradict what is built. The orchestrator checked each finding listed here,
and a reader checked the order. This order mends them so that the work costs less and the documents can be
trusted.

## Files

May touch: `.github/workflows/test.yml`, `.github/workflows/pages.yml` (only if step 1 needs it),
`tests/test_rules.py` or a new `tests/test_file_sizes.py`, a new list of the files allowed to be large (its name
and place are yours, under `tests/`), `tests/test_readme.py`, `tests/test_sound_files.py` (only to move one test
out, step 1), `tests/test_profile.py` (step 2b), `CLAUDE.md` (only the lines named below, the "Checks" bullet about
the `tests` workflow, and the "What the tests prove" rows of the test files you change), `docs/PIPELINE.md`,
`docs/SOUND.md`, `docs/EFFECTS.md`, `README.md`, new `docs/reports/HK-01.md`. Nothing else. In particular, not
`docs/PROGRESS.json` (the orchestrator's), not `sensorium/`, not `web/`, and not the "Commands" section of
`CLAUDE.md` (the second model's request 024 changes it at the same time).

## Do

### 1. A light CI path for changes that touch only documents

Today `test.yml` runs the whole suite and the browser tests on every push. Change it so that a change which
touches only documents runs only the tests that read documents, and every other change runs everything, as now.

- **What counts as documents only:** every path changed is under `docs/`, or is a Markdown file at the top of the
  repository, or is `LICENSE` or `LICENSE-DOCS.md`. Anything else, under `web/`, `sensorium/`, `tests/`, `tools/`,
  `.github/` or the top-level configuration files among them, runs everything.
- **What is compared, so that no change goes untested.** A newer push to a branch cancels the run of the older one
  (`concurrency` in `test.yml`). So a branch is judged on everything it changes since it left `main`: the diff from
  the merge base of `origin/main` and the pushed commit to the pushed commit. A branch that has changed any code
  since `main` runs everything on every push, even one that adds only a document. A push to `main` is judged
  against `github.event.before`: each push to `main` is a run of its own and is never cancelled, so the push
  before it was tested whole.
- **How to diff:** `actions/checkout` with `fetch-depth: 0`; `git diff --name-only --no-renames -z` (without
  `--no-renames` a file moved from `web/` to `docs/` lists only its new path). Check that each commit exists
  (`git cat-file -e`) before the diff.
- **When in doubt, run everything:** no merge base, a `before` of all zeros or one not in the clone (a push that
  rewrote history), a diff that fails, and a run started by hand (`workflow_dispatch`).
- **The quick path** runs, with `uv sync --locked` and no `ffmpeg`, Node or browser: `tests/test_rules.py`,
  `tests/test_progress.py`, `tests/test_readme.py`, `tests/test_profile.py` (after step 2b), and the size test of
  step 2. `tests/test_sound_files.py::test_the_readme_no_longer_says_changing_sound_is_not_built` (line 750) also
  reads `README.md`: move it into `tests/test_readme.py`, unchanged in what it asserts, so that the quick path does
  not import the sound file tests. Name in a comment in `test.yml` each test file the quick path runs and why.
- **The deploy workflow calls `test.yml`,** and `pages.yml`'s `build` job `needs: test`. A called workflow runs
  with the caller's `github` context, so a push to `main` carries `before`. Make sure a document-only push to
  `main` still deploys: end `test.yml` with one job that always runs, and succeeds when the quick path passed or
  everything passed, and fails otherwise. If `pages.yml` must change for that, change only what that needs.
- No new action from the marketplace. If you change an action's version, look it up (`git ls-remote --tags
  https://github.com/actions/<name>`).
- Keep the comment at the top of `test.yml` true, and change the `CLAUDE.md` "Checks" bullet that says every push
  to a branch runs the `tests` workflow so that it says what runs now.

### 2. A limit on the size of new files

a. Add a test that fails when a file in the repository is larger than **400,000 bytes** unless it is on a list of
files allowed to be large. "In the repository" is what `tests/test_rules.py:41` lists (`git ls-files --cached
--others --exclude-standard`), so a new file fails before it is added; the size is the file's size on disk. Put on
the list every file over 400,000 bytes when you start, each with its size in bytes (the reader counted 49, all
under `docs/`), so that nothing already committed has to change. The test also fails when a file on the list no
longer exists or is larger than its listed size. Its message for a new large file says what to do: make a sheet a
JPEG under 400,000 bytes, or make the picture smaller. The page lane's WB-15 adds `web/photo.png` (about 538 KB),
and branches of the worker may add report pictures: the orchestrator lists or shrinks each when it merges them,
so do not list a file that is not there.

b. Nothing loads the drafts in `docs/drafts/`, though `docs/drafts/README.md` says `sensorium check` must pass for
each. Make `tests/test_profile.py`'s test that every profile in the repository loads take in `docs/drafts/*.json`
as well.

### 3. Lines that are no longer true

Each line below was checked against `main` by the orchestrator and the reader. Change each one to say what is true
now, in the style of "Writing the documents" in `CLAUDE.md`:

| File and line on `main` | What it says | What is true |
|---|---|---|
| `CLAUDE.md:146` | "the page does not count (not built yet)" | The page counts flashing as it draws and softens what it draws when a block nears the limit (WB-09, WB-10). From `web/README.md:257` to `344`: it softens and does not count a clip whole before it is shown, it does not look for saturated red, it does not act on a paused frame or a still, and saving a video is not built. |
| `CLAUDE.md:194` | "The largest file is under 1 MiB." | The largest file is `docs/reports/GP-01/photo-1920x1080-steps30-inception4e-at-960x540.png`, 1,328,303 bytes, and files over 400,000 bytes are on the test's list (step 2). |
| `docs/PIPELINE.md:300` | "A clip made by the library alone, and the page, are not counted (not built yet)." | As for `CLAUDE.md:146`. |
| `docs/SOUND.md:98` to `101` | "Nothing about the sound of any reference video has been measured", and that nothing was checked against the files | The second model measured the reference's sound (`docs/REFERENCES.md:458`, "The reference sound, measured by a second model", and `docs/exchange/006-sound-measured.reply.md`). The orchestrator has not repeated those measurements, apart from the levels and the swell it checked in reply 001. Nobody has listened to a render. |
| `docs/EFFECTS.md:39` | "the Python renderer reads waves and the page does not yet" | The page reads waves (WB-06). |
| `docs/EFFECTS.md:49` | "the page does not draw it yet" | The page draws it (WB-12). |
| `docs/EFFECTS.md:331` | "The page does not draw this effect yet" (Nystagmus) | The page draws it (WB-13). |
| `docs/EFFECTS.md:486` | "The page does not draw it yet" (Symmetrical texture repetition) | The page draws it (WB-12). |

Then search `CLAUDE.md`, `README.md`, `docs/PIPELINE.md`, `docs/EFFECTS.md` and `docs/SOUND.md` for other
statements that the page lacks something WB-04 to WB-14 built ("not built yet", "does not", "not yet" near
"page"), and list in the report each one you changed and each one you left because it is still true.

### 4. Counts of effects written by hand

`CLAUDE.md` (lines 6 and 31) and `README.md` (lines 37 and 39) say in words how many effects are built. They are
right today (15) and have conflicted at every merge. Take the number out of each sentence ("the effects listed in
`docs/EFFECTS.md`, 'What is built'"). Then no test is needed. If a sentence cannot lose its number, hold it with a
test in `tests/test_readme.py` that counts `sensorium.effects.all_effects()`. Leave the alt text at `README.md:11`:
it describes the picture `tools/readme_pictures.py` makes, and its count is right.

## Checks

- `uv run pytest` passes; `npm test` is not needed (nothing under `web/` changes).
- Step 1, on GitHub, waiting for each run to finish before the next push. Push the branch with its code change:
  everything runs. A branch of its own from `main` with one document changed (for example a copy of
  `hk-01-housekeeping`'s report on `hk-01-docs-only`, made from `main` with only that file): only the quick path
  runs, and the final job succeeds. Give each run's head SHA, its jobs and their conclusions, read with `gh api
  repos/neb882/sensorium/actions/runs?head_sha=SHA`. Delete `hk-01-docs-only` afterwards. The path through
  `pages.yml` cannot be run from a branch: the orchestrator reads the first run on `main` after the merge.
- Step 2: make an untracked file of 400,001 bytes and see the test fail with its message, then remove it. Grow a
  listed file by a byte in the working tree, see the test fail, and restore it. Put a draft that does not load in
  `docs/drafts/`, see step 2b's test fail, and remove it. Run these with `PYTHONDONTWRITEBYTECODE=1`.
- Step 4: if a count stays, change its word, see the test fail, and restore it.

## Report

`docs/reports/HK-01.md`: what changed, the CI runs of step 1, the list of large files with sizes, the lines
changed in step 3 and those left with why, and the breaks of the checks with what failed.
