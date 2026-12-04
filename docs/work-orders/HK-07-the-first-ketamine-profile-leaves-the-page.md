# HK-07: the first ketamine profile leaves the page and stays for the tests

> **Status 2026-12-04:** written by the main session. Read by a reader, whose findings are written in. Not started.
> **2026-12-04:** the owner's word ("just do step one for now"). For a builder.

**Branch:** `hk-07`, from the commit this order is on.

**Why.** `web/profiles/ketamine.json` is the first ketamine version (2026-12-01), "kept beside the draft for
comparison". The draft has replaced it for a visitor, so it leaves the page's list and the README's grid. The file
itself stays in the repository: it is the one substance profile that the page and the Python renderer both draw whole
(every draft names an effect only the page draws), so page tests hold the page to the Python render through it, a
Python test hashes it, and the rating set `ketamine-1` shows it beside the draft. A full removal is not this order.

## Do

1. **Move the file,** bytes unchanged: `git mv web/profiles/ketamine.json tests/profiles/ketamine.json`. Its `name`
   stays `ketamine` and its class `dissociative`. Take `"ketamine"` out of `web/profiles/index.json`.
2. **Find everything that names it** and mend each. Start from:
   `grep -rn "profiles/ketamine.json\|\"ketamine\"\|'ketamine'\|ketamine\.json" --include=*.py --include=*.mjs --include=*.js --include=*.json --include=*.md --include=*.html . | grep -v "node_modules\|\.venv\|^./out/\|^./.claude/worktrees\|^./docs/LOG.md\|^./docs/reports/\|^./docs/work-orders/\|^./docs/exchange/\|^./docs/research"`
   What the main session and a reader saw (not a full list):
   - **Python tests.**
     - `tests/test_profile.py:111` (`test_every_profile_in_the_repository_loads`) holds that a profile is of class
       `test` exactly when it is in `tests/profiles/`. Except this one file by name, with the reason in a comment.
     - `tests/test_golden.py`: `PROFILE_PATHS` (line 32) already takes every file of `tests/profiles/`, so delete
       `HASHED_SUBSTANCES` (line 31) and its uses, and mend the words at the top of the file. A path only pointed at
       the new place would put the file in `test_no_two_profiles_share_a_name`'s list twice. `tests/golden/ketamine.json`
       stays and no hash in it changes.
     - `tests/test_sound_render.py`: line 723's filter by name is dead after the move, and the test at 744 to 748
       reads the file by path. Keep what it proves about the page's list.
   - **Page tests that read it by path** (the path changes, nothing else): `web/tests/tracers.test.mjs`,
     `tracers-memory.test.mjs`, `guard-clip.test.mjs` (line 13; the name at 124 is only a label),
     `test-clip-page.test.mjs` (line 19, used again at 250), `test-clip.test.mjs`, `make_test_clip_frames.mjs`,
     `make_strips.mjs`.
   - **Page tests that choose it from the page's list** (the list no longer has it):
     `web/tests/flash-notice.test.mjs` (133 chooses it, 139 draws it with the Python by path, 150 checks the
     remembered choice is put back), `test-clip-page.test.mjs` (237), `tracers-video.test.mjs` (82 to 87),
     `ui.test.mjs` (353 to 371 and 382) and `ported.test.mjs` (298 to 300). A test that holds the page's draw to the
     Python render gives the page this profile through the page's file chooser, as tests do for a profile outside the
     list. A test about the list or about remembering a choice uses a listed draft: a profile chosen from a file is
     remembered as no profile, and no draft can be drawn by the Python. Where one test did both, split it, so that
     nothing it proved is lost. The tests that say "ketamine is listed" now say that it is not and that
     `ketamine-draft` is.
   - **The rating sets.** `web/rate/sets/ketamine-1.json` with its folder and `web/tests/rate-set-24.json` with its
     folder keep their own copies of each profile and the sha256 of each copy. The copies are older than the files
     in `web/profiles/` (the first version's `about` was reworded in 282577f, and the drafts have been tuned), and
     that is as meant: a set shows what it showed when it was made. **Change no file of a set.**
     - `web/tests/rate-page.test.mjs:26` reads `web/profiles/<name>.json` for every profile of `rate-set-24.json`:
       read the set's own copy, `web/tests/rate-set-24/<name>.json`.
     - `web/tests/make_set.py` reads `WEB / "profiles"` at four places (about lines 147, 158, 207 and 238). Give it
       one helper that finds a name in `web/profiles/` and then in `tests/profiles/`, used at all four. Check, and
       say in the report, that a set made again into a scratch folder records for `ketamine` the sha256 of the moved
       file. Do not commit a remade set.
   - **The page's own code:** `web/app.js` line 841 (`ketamine: 'Ketamine, first'`) and the comment at 848. Take out
     what only the first version used.
   - **Documents:** `web/README.md` (lines 23, 47, 534, 650, 1244, 1297, 1316 and any other; line 23's "does not
     change" goes), `tools/README.md`, `README.md` (line 29 on: five profiles, no first version; line 51's "the six
     profiles the page lists"; the command example at line 58 becomes `-p tests/profiles/ketamine.json`, with a
     sentence on what that file is), `docs/PROFILES.md`, `docs/TESTS.md` and `docs/RATING.md` where they name the file
     or the list. Do not edit `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`: the main session
     mends `CLAUDE.md`'s lines 11 to 12 and 88 when it merges.
3. **The README's grid.** `tools/readme_screenshots.mjs` has a row name for the first version (line 37) and words on
   the rows (lines 7 to 10): mend both. Run `node tools/readme_screenshots.mjs`, commit `docs/images/profiles.jpg`
   with five rows (under 400,000 bytes), make the alt text at `README.md` line 34 say twenty-five pictures in five
   rows with no first version, and leave `docs/images/page.jpg` as it is unless the page's look changed.
4. **A visitor who chose it before.** The page remembers the chosen profile. As the code reads, a remembered name
   the list no longer has is passed over in silence (`applyRemembered` and `readAndApply`, `web/app.js` about 1062
   to 1076 and 1202 to 1212), and `chooseFirstProfile` (about 2139 to 2160) does not run for a returning visitor, so
   the page would open with no profile chosen. Mend the page: for **any** remembered name the list does not have,
   the page opens on the first listed profile, with no message and no error. Write a page test that sets the
   remembered name to `ketamine` before the page loads and fails without the mend. `web/README.md` line 1036 states
   the old rule: reword it. `web/tests/comfort.test.mjs:402` (a remembered `no-such-profile`) must still pass; if what
   it draws changes, say so in the report.

## Do not

- Change a byte of the profile, a hash in `tests/golden/`, or a file of a rating set (`web/rate/sets/`,
  `web/tests/rate-set-24.json` and its folder).
- Loosen what a test proves. A check taken out or changed needs a sentence in the report on why what it held still
  holds.

HK-06 is running on branch `hk-06` and may change `web/tests/guard-page.test.mjs`, `guardtools.mjs`,
`save-panel.test.mjs`, `save-video.test.mjs`, `savetools.mjs`, `videotools.mjs`, `web/lib/save-video.js` and its rows of
`docs/TESTS.md`. Leave those files alone.

## Checks

- `uv run sensorium check tests/profiles/ketamine.json` passes, and
  `uv run sensorium render out/scene.png -p tests/profiles/ketamine.json -i 0.5 -o out/scene-0.5.png` draws.
- The quick tests of `CLAUDE.md`, `tests/test_sound_render.py`, and every page test file touched, run here
  (`node --test web/tests/NAME.test.mjs`).
- The published page's list: open the page here, and say in the report what the list shows (five entries, the
  ketamine draft among them).
- CI on your head, the whole run: read its conclusion and its head SHA yourself. A failed job is not run again.
- `docs/reports/HK-07.md`: each file changed and why, each test split or reworded and what it proves now, what the
  page did with a remembered `ketamine`, and anything left undone or uncertain.

## Round 2 (2026-12-04, from the main session)

The diff was read and is sound, and the README's grid was looked at. One thing stops the merge: CI failed on your
head 13d9e47 (run 47448176174, browser (1), job 145443042763), in the test this order had you add.

- `web/tests/flash-notice.test.mjs:159`, "a second visit puts back the listed profile that was chosen on the first":
  `locator.click: Timeout 15000ms exceeded` on `#tune-open` (line 162). The button was visible, enabled and stable and
  the click was never performed in 15 seconds. The test presses "Show as made" and then presses Tune at once, while
  the first visit's test video has begun to play through the first draft, drawn in software on CI's runner. The file
  already says what that does and has a helper for it (the comment above the helper that pauses the first visit's
  test video, about line 173 on): a test that does not need the video playing pauses it before its presses.

Do:

1. Make the new test wait as the file's other tests do: pause the test video after the notice is answered and before
   Tune is pressed, with the file's own helper, or say in the report why that cannot serve. Loosen nothing it checks.
2. Make it fail here first, so that the mend is shown to be the mend: throttle the page (`Emulation.setCPUThrottlingRate`,
   as `web/tests/frame-seek.test.mjs:102` does) until the press times out before the change, and show that at the same
   throttle it passes after, five runs each. If no throttle makes it fail here, say so and give the runs.
3. Check the other tests this order touched for the same press-while-playing after an answered notice, and say what
   you found.
4. Push, read CI on the new head yourself, and add a "Round 2" section to `docs/reports/HK-07.md`. Do not run the failed
   job again.
