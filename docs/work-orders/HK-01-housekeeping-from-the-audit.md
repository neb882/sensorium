# HK-01: housekeeping from the audit

> **Status 2026-12-02:** written, not yet read.

**Branch:** `hk-01-housekeeping`, from `main`. **Worktree:** given in the brief. **For:** builder (Sonnet 5.5:
no picture or sound is computed differently). **Budget:** one sitting. No download.

## Decides

Nothing about what the renderer draws. The second model's audit of the whole project
(`docs/exchange/022-a-second-set-of-eyes-on-the-whole-project.reply.md`) found that every push runs about seven
minutes of CI even when it changes only documents, that report pictures have grown the repository by tens of
megabytes, and that several documents contradict what is built. The orchestrator checked each finding listed here.
This order mends them so that the work costs less and the documents can be trusted.

## Files

May touch: `.github/workflows/test.yml`, `tests/test_rules.py` (or a new `tests/test_file_sizes.py`), a new list
of the files allowed to be large (its name and place are yours, under `tests/`), `CLAUDE.md` (only the lines named
below and the "What the tests prove" row of any test file you add or change), `docs/PIPELINE.md`, `docs/SOUND.md`,
`docs/EFFECTS.md`, `README.md`, `web/README.md`, new `docs/reports/HK-01.md`. Nothing else. In particular, not
`docs/PROGRESS.json` (the orchestrator's), not `sensorium/`, and not the "Commands" section of `CLAUDE.md` (the
second model's request 024 changes it at the same time).

## Do

### 1. A light CI path for pushes that change only documents

Today `test.yml` runs the whole suite and the browser tests on every push. Change it so that a push which changes
only documents runs only the tests that read documents, and every other push runs everything, as now.

- **What counts as documents only:** every path the push changes is under `docs/`, or is a Markdown file at the
  top of the repository, or is `LICENSE` or `LICENSE-DOCS.md`. A push that changes anything else, under `web/`,
  `sensorium/`, `tests/`, `tools/`, `.github/` or the top-level configuration files among them, runs everything.
- **The quick path** runs the tests that read those paths. Find which they are by reading `tests/` (at least
  `tests/test_rules.py` and `tests/test_progress.py`; `tests/test_profile.py` if it loads `docs/drafts/`;
  `tests/test_readme.py` if it reads `README.md` or `docs/images/`). Name them, and why each, in a comment in
  `test.yml`. It needs no `ffmpeg`, Node or browser unless one of those tests does.
- **When in doubt, run everything:** a push with no earlier commit to compare with (the first push of a branch,
  `github.event.before` all zeros), a comparison that fails, and a run started by hand (`workflow_dispatch`) all
  run everything.
- The deploy workflow (`pages.yml`) calls `test.yml`, and a push to `main` must still be held by the same rule.
  A reusable workflow sees the caller's event, so check that `github.event.before` reaches it.
- No new action from the marketplace. Compare with `git diff --name-only` after a checkout deep enough to hold
  `before`. If you must use an action version, look it up (`git ls-remote --tags https://github.com/actions/<name>`).
- Keep the comment at the top of `test.yml` true.

### 2. A limit on the size of new files

Add a test that fails when any file tracked by git is larger than 400 KB unless it is on a list of files allowed
to be large. Put on that list every file over 400 KB on `main` when you start, each with its size, so that nothing
already committed has to change. The test also fails when a file on the list no longer exists or has grown. Its
message for a new large file says what to do: make a sheet a JPEG under 400 KB, or make the picture smaller. The
test runs in the quick path of step 1. The page lane's WB-15 adds `web/photo.png` (about 538 KB); the orchestrator
adds it to the list when WB-15 merges, so do not list a file that is not on `main`.

### 3. Lines that are no longer true

Each line below is checked against `main` by the orchestrator. Change each one to say what is true now, in the
style of "Writing the documents" in `CLAUDE.md`:

| File and line on `main` | What it says | What is true |
|---|---|---|
| `CLAUDE.md:146` | "the page does not count (not built yet)" | The page counts flashing as it draws and softens what it draws when a block nears the limit (WB-09, WB-10; `web/README.md`, "The flash guard"). Say what that guard covers and what it does not, from `web/README.md`. |
| `CLAUDE.md:194` | "The largest file is under 1 MiB." | Say the largest file's size, and that files over 400 KB are on the test's list (step 2). |
| `docs/PIPELINE.md:300` | "A clip made by the library alone, and the page, are not counted (not built yet)." | As for `CLAUDE.md:146`. |
| `docs/SOUND.md:98` to `99` | "Nothing about the sound of any reference video has been measured." | The second model measured the reference's sound (lines 84 to 90 of the same file, and `docs/REFERENCES.md`). Say what was measured, by whom, and that nobody has listened to a render. |
| `docs/EFFECTS.md:39` | "the Python renderer reads waves and the page does not yet" | The page reads waves (WB-06). |
| `docs/EFFECTS.md:49` | "the page does not draw it yet" | The page draws it (WB-12). |

Then search `CLAUDE.md`, `README.md`, `web/README.md`, `docs/PIPELINE.md`, `docs/EFFECTS.md` and `docs/SOUND.md`
for other statements that the page lacks something WB-04 to WB-14 built ("not built yet", "does not", "not yet"
near "page"), and list in the report each one you changed and each one you left because it is still true.

### 4. Counts of effects written by hand

`CLAUDE.md` (lines 6 and 31), `README.md` (lines 37 and 39, and the alt text at line 11) and `web/README.md` say
how many effects are built in words. They have conflicted at every merge. Take the number out of the prose where
the sentence reads as well without it ("the effects listed in `docs/EFFECTS.md`, 'What is built'"). Where a count
stays, hold it with a test that counts the effects (`sensorium.effects` lists them) and fails when the words
disagree. The alt text describes a picture that `tools/readme_pictures.py` makes and that holds its own count of
tiles: leave it unless its count is wrong.

## Checks

- `uv run pytest` passes; `npm test` is not needed (nothing under `web/` changes).
- Step 1, on GitHub: push a commit that changes only a document (the report will do) and read its run: only the
  quick path ran, and passed. Push a commit that changes a test or code and read its run: everything ran. Give
  both runs' head SHAs, their jobs and their conclusions. Read the runs yourself (`gh api
  repos/neb882/sensorium/actions/runs?head_sha=SHA`).
- Step 2: add a file of 401 KB, see the test fail with its message, and remove it. Grow a listed file by a byte in
  the working tree, see the test fail, and restore it. Run these with `PYTHONDONTWRITEBYTECODE=1`.
- Step 4: change a count's word, see the test fail (if a count stays), and restore it.

## Report

`docs/reports/HK-01.md`: what changed, the two CI runs of step 1, the list of large files with sizes, the lines
changed in step 3 and those left with why, and the breaks of the checks with what failed.
