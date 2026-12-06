# HK-11b: the records and the sources, with the two names taken out

Part B of HK-11. This report names none of the words the order takes out: "the two names", "the short form" and "the
old id" stand for them. Every figure below is a count I made in this branch.

## What changed, by kind

| Kind | What was done |
|---|---|
| Ids and paths (pass a) | The old id became `deliriants` by rule, with a script (it skipped any line that held an Effect Index or PsychonautWiki address, which pass c did by hand). Two other old variable names became `deliriants8` and `deliriants16`. 84 files changed. |
| File names (`git mv`) | 2 exchange files (request and reply 029), 3 frames in `docs/reports/AU-12/`, 1 picture in `docs/reports/lane-drafts/`. Every mention of each follows. |
| Sources (pass b) | `docs/SUBSTANCES.md`, the section "Deliriants": one effects table with one column "as the sources name it", the differences bullet kept as differences inside the class, source claims in words that name nothing, one sentence near the top that says the single-substance sources are described and not named or linked since 2026-12-05, and the named dose ranges replaced by a statement that the profile's slider is tied to none (it is the come-up, and the standing of every figure is guessed). No amount is kept. Line 5's mention and the document's opening were changed too. |
| Addresses and titles (pass c) | See the next section. |
| Prose of the records (pass d) | By hand, file by file: `docs/LOG.md`, `docs/PLAN.md`, `docs/PROGRESS.json` (two `what` lines; shape kept), 5 exchange files, one reference text, 5 work orders, a lane note, the sound report and two research notes. Each changed line was read in a word-by-word diff. Other names (alkaloids, a brand, a plant family, two medicines) became "one deliriant", "the antimuscarinic drugs", "a deliriant brand" and the like. Citation titles that held a name became descriptions; PMC numbers and authors stay. |
| Pictures (pass e) | See the pictures section. |
| This order (pass f) | Its own mentions changed as step 5 says, and its search block now says the words are held in `tests/test_rules.py`. |

## Addresses and titles taken out

Eleven address lines in six files, over five addresses (the order said eleven lines and five addresses; the count
matches). Each is listed by file, line (as it stood on the order's commit) and the short hash of the address
(`printf %s ADDRESS | sha256sum | cut -c1-12`), so the main session can find it in git's history.

| File | Line | Hash |
|---|---|---|
| `docs/REFERENCES.md` | 821 | d934ac6ba6a5 |
| `docs/SUBSTANCES.md` | 152 | bcbd4da24e36 and 601b33c42679 (two addresses) |
| `docs/exchange/013-more-references-to-find.reply.md` | 25 | 0fd7ce777bf0 |
| `docs/exchange/013-more-references-to-find.reply.md` | 30 | 2f03d6cb4d06 |
| `docs/exchange/013-more-references-to-find.reply.md` | 73 | 0fd7ce777bf0 |
| `docs/exchange/031-find-more-reference-videos.reply.md` | 18 | d934ac6ba6a5 |
| `docs/exchange/031-find-more-reference-videos.reply.md` | 129 | d934ac6ba6a5 |
| `docs/references/more-references.md` | 53 | 0fd7ce777bf0 |
| `docs/references/more-references.md` | 58 | 2f03d6cb4d06 |
| `docs/references/more-references.md` | 103 | 0fd7ce777bf0 |
| `docs/research/sound/report.md` | 128 | bcbd4da24e36 and 601b33c42679 |

Each entry kept its maker's credit, its length and what it shows, and says where it is found ("on the Effect Index's
replications pages, under the maker's name (address not kept)").

Titles taken out (quoted titles that held a name), by file:

- `docs/exchange/031-find-more-reference-videos.reply.md`: the title of video 8 (table row, heading, link line, the
  rank line) and the title of video 13 (table row, heading, link line, length line, rank line). A video's YouTube
  address that holds no name stayed.
- `docs/exchange/013-more-references-to-find.reply.md` and `docs/references/more-references.md`: the category labels of
  six table rows, the quoted title of the third maker's closed-eye video and the title of the second clip of the
  FEETMAN100 pair, in both the table and the numbered list.
- `docs/exchange/031-find-more-reference-videos.reply.md`: one quotation of a maker's own description had its two
  substance names replaced by a marked gap, "[two substances not named here]".
- Citation titles: the title of a StatPearls chapter on one deliriant's toxicity (a research note) became "toxicity of one deliriant".

## Pictures

Opened with the Read tool, and the words each shows:

| Picture | Words shown |
|---|---|
| `docs/reports/WB-36/` page-1440, page-390, page-768, tune-1440, tune-768, tune-scrolled-390, notice-1440, notice-390, notice-768 | The page with Psilocybin chosen; the button row "Psilocybin, LSD, DMT, Deliriant, Ketamine, None"; the Tune list of the psilocybin draft. No substance name of the two. Kept. |
| `docs/work-orders/WB-36/desktop-tune.jpg` | The same page with the Tune list: the same button row. Kept. |
| `docs/reports/WB-33/` desktop-effects, desktop-warming, phone-camera-faded, phone-camera-touched | An older page with the ketamine draft or no profile chosen. Kept. |
| `docs/reports/WB-26/` opt-in-1280, opt-in-360; `docs/reports/WB-27/` saved-1280, saved-360 | An older page with no profile. Kept. |
| `docs/reports/FX-38a/` drafts, edges, edges-corner, nystagmus-remedies, rise | Labels of the four other profiles; effect names. Kept. |
| `docs/reports/FX-38b/` brightness-page-profiles, colour-profiles, haze-blur-test-profiles, brightness-photo | Labels of the other profiles and test profiles. Kept. |
| `docs/reports/look-room/` deliriant-dim, deliriant-lit, deliriant-dim-10 | Frames with the clip's title card ("House Tour, Room #11, Red Guest Room") and the time and intensity above each frame. Kept. |
| `docs/reports/DR-07/` room-4, room-8, test | Four-up frames with no text. Kept. |
| `docs/reports/DR-05/` arc-20-sheet, bark-sheet, wide-sheet, bark-12 | Inspect sheets of the DMT draft. Kept. |
| `docs/reports/DR-06/` psilocybin-storm-1, lsd-snow-1 | Inspect sheets of other drafts. Kept. |
| `docs/reports/TL-04/sheet-lsd-draft-i1-synthetic-scene.png` | An inspect sheet of the LSD draft. Kept. |
| `docs/reports/FX-45/deliriant-dim-13-18.jpg`, `docs/reports/FX-23/` mist-sheet and patches-frame-100, `docs/reports/FX-22/frames.jpg`, `docs/reports/FX-34/` test-profile-chart-scene, angle-postfire, angle-snowfall, postfire-dmt-23-1-at-3s, `docs/reports/FX-40/` room-kinds, room-in-draft, test-in-draft, test-kinds, room-close, `docs/reports/AU-13/blink-at-1.jpg`, `docs/reports/DR-04/` pictures, pan-stills, scene-at-1, `docs/reports/WB-15/frame-000.jpg`, `docs/reports/WB-24/golden-frames.jpg`, `docs/reports/WB-37/wall-new.jpg` | Frames, with small labels of effect names only (such as "figures 1, 4s, 2 on screen"), or no text. Kept. |
| `docs/reports/lane-drafts/` the renamed picture | Moss frames, no text. Kept, renamed. |
| `docs/reports/AU-12/` the renamed frame at 3.0 s | A grey forest frame, no text. Kept, renamed (the other two renamed frames were not opened; the file name alone held the name). |

Removed, each with the order's line ("A picture stood here until 2026-12-05; it showed a name the project no longer
uses.") where the report showed it. 8 pictures:

| Picture | What named the old id on it |
|---|---|
| `docs/reports/WB-24/` the page picture | The profile's old `about` and its old id on the page. Not opened by me: the order named it, and I removed it by that order. |
| `docs/reports/FX-38b/haze-blur-page-profiles.jpg` | A row label with the old id. |
| `docs/reports/FX-38a/grain.jpg` | A row label with the old id. |
| `docs/reports/DR-07/room-1-sheet.jpg`, `room-comeup-sheet.jpg`, `floor-1-sheet.jpg` | The first line of each inspect sheet. |
| `docs/reports/DR-03/pan-at-0.5-and-1.jpg` | A row label with the old id. |
| `docs/reports/DR-03/copies-chart-scene-disc.jpg` | Column labels with the old id. |

Renamed (4): the three AU-12 frames and the lane-drafts picture (file names only).

`tests/large_files.json` lists none of the removed pictures; each was under 400,000 bytes.

## Checks

- "The check" over part B's files (`docs/` but `docs/drafts/`, `docs/images/`, `docs/RATING.md`, `docs/TESTS.md`,
  `docs/SOUND.md`, `docs/reports/WB-44.md` and `docs/reports/WB-44/`) and over their file names: the final result is
  empty. The search was the order's, run as written, case-blind, over all 984 tracked files of part B before this
  report was added and again after it.
- After each pass: `tests/test_readme.py`, `tests/test_rules.py`, `tests/test_progress.py`,
  `tests/test_file_sizes.py` passed (27 tests).

## Undone or uncertain

- Pictures I did not open: many frames in report folders that carry no label and that I judged unlikely to show a
  name (for example the remaining frames in `docs/reports/DR-05/`, `docs/reports/FX-34/`, `docs/reports/WB-15/`,
  `docs/reports/WB-37/`, `docs/reports/look-room/`, the many folders of earlier effects, and the `docs/research/`
  pictures). A picture cannot be searched, so one of these could still show a name. I opened every one the order
  named as likely and every labelled sheet I could find among those of reports that mentioned the profile.
- `docs/work-orders/HK-11-*`'s opening status lines still say "Not started"; I did not change statuses.
- The old id was replaced by rule in the dated records, so a record that named a draft by the old id now says
  `deliriants-...`. The meaning is the same, but the record no longer shows the id used that day.
- A YouTube address with no name in it was kept even where its title held one (the title was described).
- I did not check the removed 8 pictures' names against any other branch (part A moves live files in parallel).
