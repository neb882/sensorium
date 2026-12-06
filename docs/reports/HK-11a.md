# HK-11a: the deliriant profile is "Deliriants" in the live files

Part A of `docs/work-orders/HK-11-the-deliriant-profile-names-no-substance.md`, on branch `hk-11a`. It names none of the words the order takes out.

## What changed

| Kind | Count |
|---|---|
| Files moved with `git mv` (21 numbered drafts, the page's draft, the draft's test file, the rating set file, its folder with three profile copies and the parity frame, the set's sheet) | 31 |
| Files changed in place | 31 |
| Ids and paths changed by rule (`deliriants-N`, `deliriants-draft`, `deliriants8`) | every file the old search found outside the set |
| Sentences of prose read and reworded by hand | the `about` of the 22 profiles, the sources of two drafts, `README.md`, `docs/RATING.md`, `docs/drafts/README.md`, `docs/reports/WB-44.md` |

- The page's button reads "Deliriants" (`web/app.js`, `LABELS`). `web/profiles/deliriants-draft.json` has `name` `deliriants-draft` and an `about` that opens "Deliriants, a working draft, built on ...". No figure of any profile changed.
- The numbered drafts have new file names, `name` and `about`. In two of them the source lines named the class pages and the two substances' pages: they now say "the PsychonautWiki pages on the class and on single deliriants". Lines that say "all three PsychonautWiki pages" name nothing and are left.
- `.github/workflows/test.yml` line 247: the set's name in the `rate-count` matrix, nothing else.
- The rating page's sentence for a set that could not be prepared now reads "The clips for NAME could not be prepared and are left out." (`web/rate.js` line 581). Its test is in `web/tests/rate-page.test.mjs` line 605: before, "Part 2 of 4 could not be prepared and is left out. a third test substance could not be prepared and is left out."; after, "The clips for part 2 of 4 could not be prepared and are left out. The clips for a third test substance could not be prepared and are left out." `web/README.md` (line 1110) says the same.
- `web/rate/sets/index.json` lists `deliriants-1`.

## The frames of step 1

One frame of the page (the test video's frame 60, at 2.5 seconds, through `window.sensorium.clip`, flashing not reduced), before and after, at 0.5 and at 1. The frame bytes are equal (compared by `cmp`) and so are their SHA-256 hashes:

| Intensity | SHA-256 before and after |
|---|---|
| 0.5 | 8d16201be940581afa42a0a16a5dda10b8806951c3788ad74889725c3cfe73f0 |
| 1 | a1d172f821892483a081e5750c526b3db5df719548ea12e14058435d26dbd104 |

## Links and memories made before today (step 2)

No code was added. I saw both tests pass in the browser run below: `web/tests/keep-settings.test.mjs` (a link naming a profile the page does not have) and `web/tests/comfort.test.mjs` (a remembered name it does not have). I wrote no new test.

## The rating set (step 3)

Made again with `uv run web/tests/make_set.py --set deliriants-1`, then `node web/tests/page_figures.mjs deliriants-1 FIGURES.json --sheet docs/reports/WB-44/deliriants-1-sheet.jpg`, then `--page FIGURES.json`. The new set equals the old one in `photo`, `seeds`, `python`, `page` and `frames` (288); only names and the profile copies' hashes differ.

| Scene | Side | Figure | Old (output, input) | New (output, input) |
|---|---|---|---|---|
| rise | s1 | page | 0.5, 0.5 | 0.5, 0.5 |
| rise | s4 | page | 0.5, 0.5 | 0.5, 0.5 |
| across | s1 | page | 0.5, 0.5 | 0.5, 0.5 |
| across | s4 | page | 0.5, 0.5 | 0.5, 0.5 |
| rise | s2, s3, s5 | python | 1.0, 0.5; 0.5, 0.5; 1.0, 0.5 | same |
| across | s2, s3, s5 | python | 1.0, 0.5; 0.5, 0.5; 0.5, 0.5 | same |

## The pictures (step 5), each opened

- `docs/images/page.jpg`: the page at 1280 by 800, the forest frame through the LSD draft, the row of buttons Psilocybin, LSD (picked), DMT, Deliriants, Ketamine and None, the slider at 0.75, and Use your own, Save and Tune.
- `docs/images/phone.jpg`: the page at 390 by 844, the same frame at the top, the buttons in two rows with Deliriants in the first, the slider at 0.75 and the LSD line.
- `docs/reports/WB-44/first-1280x800.jpg` and `first-390x844.jpg`: the rating page's first screen, with the flashing choice and five sets whose legends read ketamine, psilocybin, LSD, DMT and deliriants.
- `docs/reports/WB-44/deliriants-1-sheet.jpg`: five sides and the parity frame over the moss photograph. `s1` is dark, dim and blurred, `s2` and `s3` bright green, `s4` dimmer, `s5` a dark oval window. Labels name no substance.
- `docs/images/profiles.jpg` was rewritten by the screenshot tool and put back unchanged (`git checkout`): it shows no label.
- `README.md` alt text (lines 25 and 34) and line 30 are mended.

## Checks

The search of "The check" over the files of part A, and the file-name listing, both found nothing (both commands ended with status 1):

```
git grep -I -i -n -E '<the words>' -- web tests .github docs/drafts docs/images README.md docs/RATING.md docs/TESTS.md docs/SOUND.md docs/reports/WB-44.md docs/reports/WB-44
(no output)
git ls-files <the same paths> | grep -i -E '<the two names>'
(no output)
```

- Python: `tests/test_effects.py`, `test_profile.py`, `test_render.py`, `test_golden.py`, `test_web_manifest.py`, `test_readme.py`, `test_rules.py`, `test_progress.py`, `test_ci.py`, `test_make_set.py`, `test_count_ratings.py`, `test_file_sizes.py` and the three sound tests: all pass.
- Browser: `acuity`, `come-up`, `draft-deliriants`, `rate-page`, `save-video`, `sound-misinterpretation`, `sound-page`, `sound-recorded`, `sound`, `keep-settings`, `comfort`, `rate-frames`, `transformations` and `test-clip`: 173 tests, 173 pass.
- I did not run `measure_test_clip.mjs`, `savetools.mjs`, `copiestools.mjs` or the `rate-count` jobs here; CI runs the last.

## Uncertain or undone

- `docs/reports/WB-44.md` still says the old frames and times of its first making; only its names and links changed.
- I did not check the claims in the drafts' prose beyond removing the names.
- The `rate-count` jobs and the whole CI run are read in the final message below the report's commit.
