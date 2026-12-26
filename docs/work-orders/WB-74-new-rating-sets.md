# WB-74: new rating sets, in which a rater picks one of the five drafts of today

> **Status 2026-12-26:** drafted with a trial, checked by a second reader who ran it, and mended by the main session. FX-109, FX-110 and FX-111 are on the session branch. Other looks land while you work: make the five sets again, by the one command, after your last merge of the session branch.

**Branch:** `wb-74`, from the session branch. **For:** a builder in a cloud session of its own. **Budget:** three hours. Commit after each step.

## Decides

The five sets on record show drafts of early December, at intensity 1, always in version 0, on one mossy path. The main page plays other drafts now, each at a level of its own, in a version drawn afresh at each visit.

**New sets, and one new question.** For each substance the rater knows:

1. Five clips, one at a time: the five drafts. "Which of the five is closest to what you remember or know of LSD?" One of them, or "None of them".
2. The clip they chose, at 0.5, 0.75 and 1. "The clip you chose, at three strengths. Which is closest?" One of them, or "I cannot tell".

**Why a pick and not pairs.** Two to six people will rate. A pair says something only when all of six votes agree. A vote takes four answers that agree: someone right 8 times in 10 gives one in only 41 sittings of 100. A pick among five is right by luck one time in five, so a few picks say something. The pairs' code, sets and tests stay: a pair with one effect in and out is still the way an effect is rated.

**What becomes of the four pairs:**

| Pair | Now |
|---|---|
| draft against oldest version | dropped: it asked whether tuning against one video was a step forward, and the drafts draw on several now |
| draft against the unaltered clip | "None of them" |
| draft at 1 against 0.5 | question 2, which keeps its reason: if raters choose 0.5, the top of the slider comes down |
| draft against another profile's | question 1, against all four others |

Decided where there was a choice:

- **Question 2 is about the clip chosen,** whichever it was. [The substance's own draft would show the rater which clip was the answer, and spoil the next substance.]
- **Order, scene and versions are by lot,** from the order seed. The five share one scene. No clip needs a second showing with sides swapped: a habit of place is right one time in five, which is luck.
- **The scenes are the main page's own,** `hillside` and `room`, sliding as they slide there, and at the size that page draws them: 640 by 360. The trial has the old sets' 480 by 270: change it, in the sets, in `placeFrame` and in the page's own canvas, which on a wide screen may be shown up to 640 across. [Fine ridges and thin lines soften when a small picture is enlarged, and LSD and psilocybin are told apart by them.]
- **Eyes open:** `blinks` is taken out. [A blink shuts the lids for 2 seconds or more of the 7.] No sound.
- **A clip plays by the clock,** as the main page's does. A slow phone passes frames over, and the file says how many were drawn.
  A question in which any clip was drawn at under half its frames [guessed] is left out of the bars and counted apart: a rater must not judge a slide show against a smooth clip. This takes the place of `docs/RATING.md`'s rule on a `rate` under 0.9, since the Python cannot draw these drafts ahead of time. `counted` from passed-over frames is too low, and the file's description says so.
- **A clip is one level held, not the main page's course:** no climb, no way down, no `sinceTop` or `topLasts`, no closed eyes, no sound. What a draft times from the top (DMT's stays and changes of place) is timed from the clip's start.
- **Every substance starts as "Skip".** [A pick by someone who does not know is noise.]

Not in this order: a second pick, "what is most off", closed eyes, sound, a whole course, a link from the main page.

### What a rater sees, on a phone

The minutes are the clips' lengths, with one replay of each. The replays are guessed.

| Minute | On the screen |
|---|---|
| 0 | What will be shown. How to show flashing. "Have you used this project's main page before?" Five substances, each on "Skip". "Begin" |
| 1 | The first question. Clip A plays at once, for 7 seconds. Below are the letters A to E, then "Clip A is the closest" and "None of them", both off |
| 1 to 2 | They press B, C, D and E. Then the answers open. They play some again, choose, and press "Next" |
| 2 to 3 | The clip they chose, at three strengths. They choose again |
| 3 | A box for a comment. Then the next substance, "Skip it", or "Stop here and save" |
| 11 | The end, where all five were known. "Save" puts the file on their phone |

## Files

A trial of all of it but the documents is `docs/work-orders/WB-74/trial.diff` (`git apply`). Apply it or write it anew, and read it as a stranger's work. It holds no set: run the command of point 1 before any test. Take the diff and `sit.mjs` out of the repository in your last commit.

May touch:

- the page: `web/rate.html`, `web/rate.js`, `web/rate.css`, `web/lib/sitting.js`
- the sets: `web/rate/sets/index.json`, five new set files, a new folder `web/rate/sets/drafts-1/`
- the tools: `web/tests/make_set.py`, `tools/count_ratings.py`, `tools/ci_seconds.json`, the `rate-count` job of `.github/workflows/whole.yml`
- the tests: new `web/tests/rate-picks.test.mjs`; `internal-hallucination` (it reads `rate.js` as text for the wait on `ready`, and the pairs' path alone satisfies it); `rate-frames`, `rate-page-first-sitting` and `rate-page-start-flash`; `ratepagetools.mjs`, `ratetools.mjs`; `tests/test_make_set.py`, `tests/test_count_ratings.py`, `tests/test_ci.py`
- the documents: `docs/RATING.md`, `docs/page/rating.md`, `web/README.md`, `tools/README.md`, the rating page's sentence in `README.md`, `docs/reports/WB-74.md`

May not touch: any draft, effect or other file of `web/lib/`; the five old sets and their folders; `docs/PROGRESS.json`, `docs/PLAN.md`, `docs/LOG.md`.

## Do

1. **The command.** `uv run web/tests/make_set.py --drafts` writes `ketamine-3`, `psilocybin-2`, `lsd-2`, `dmt-2`, `deliriants-2` and `drafts-1/`. The five sets share the folder: a copy of each draft and its parity frame. A set of `format` 2 holds:
   - `sides`: `s1` is the substance's own draft, `s2` to `s5` the others. Each has `without: ["blinks"]` and `intensity`, the draft's `opens`, or `OPENS` of `sensorium/profile.py` where it has none.
   - `places` (the sha256 of each scene's photograph), `levels` (0.5, 0.75, 1), `copies` (the folder), 168 frames at 24 a second.
   - `profiles`, `photo`, `seeds` for `s1` and `parity`, as today. No count: the page alone draws these clips.
2. **`loadSet`** reads both formats. It refuses a set whose copy or photograph has changed. `placeFrame` gives a scene's frame through `frameAt(…, 'test-video', …)`.
3. **The page.** `startPart` takes a set of format 2 to the new section, with no count before it: the clip is counted while it plays.
   - Each clip is drawn by `clip()` with its own `version`, `settle: true`, and `guard` under "Reduce flashing".
   - No answer opens before every clip has ended once. A clip stopped by another letter, or by a hidden page, has not ended.
   - No frame is drawn before the clip's pictures are ready (`made.ready`), as in the pairs.
   - While a question is open, the paragraph under the page's title gives way to one line under the answers: "Every clip is an approximation, and none is right." [In the trial five lines stand above every question and push the clip down.] The first screen keeps the whole paragraph, with its sentence on taking anything.
   - The page's words, title and tags say "clips" and "closest", no longer "pairs". The credit names the two new scenes.
4. **The saved file is `format` 3.** At its top: `seen_page` (`"yes"`, `"no"` or `null`) and `code` (how many of the page's own scripts and lists were read, and one sha256 over them). [A set freezes the drafts, not the effects' code. Without this, files drawn by different code look alike.] A set of format 2 has `picks` in place of `trials`, `refused` and `differs`. A pick holds `question`, `place`, `clips` in the order shown, `answer` (a letter or `"none"`) and `ms`. A clip holds `side`, `version`, `intensity`, `plays`, `rate`, `damped` and `counted`.
5. **`tools/count_ratings.py`** reads format 3, and 1 and 2 as before. For each set: how often its own draft was picked, each other, and none; the strengths, only from those who picked its own; clips drawn at under half their frames; the number of different `code`. Then all substances together, once for raters new to the main page and once for the others. [Someone who has used the page may know a draft by sight.]
6. **The bars, fixed now,** for all substances together. A substance is the set's `substance` and not the set: the questions and the own picks of all sets of one substance are added before the bars are worked out, and the output names sittings whose `code` or set sha256 differ. [Sets are made again under new names. Counted apart, two sets of one substance would halve the share below, and one substance alone could be "told apart".]
   The verdict is for every rated sitting, whatever its `basis`. A second line gives it for "my own memory" alone, and only that one may be described as raters who remember. It is for the owner's eyes: where any cell of the split has fewer than 5 sittings, the line says that it is not to be committed (`docs/RATING.md`, "Putting files together").
   Chance is 1 in 4, or the largest share of the questions that one substance holds, whichever is greater. [1 in 4: a rater may pass over a clip they gave to another substance. The share: someone who picks the same striking clip whatever is asked is right that often.]
   - **Told apart:** so many right that chance gives it less than 5 times in 100.
   - **Not told apart:** fewer than that, and so few that someone right 6 times in 10 gives it less than 5 times in 100.
   - **Inconclusive:** anything between.

   | Questions | Told apart from | Not told apart at |
   |---|---|---|
   | 3 substances, 3 picks each | 6 of 9 | 2 or fewer |
   | 5 substances, 1 pick each | 4 of 5 | 0 |
   | 5 substances, 2 picks each | 6 of 10 | 2 or fewer |
   | 2 substances, 3 picks each | 6 of 6 | 1 or fewer |
   | 1 substance | never told apart | |

   A guesser right 1 time in 4 reaches "told apart" at most 2 times in 100 in the table's cases (worked out: 0.010, 0.016 and 0.020 for the first three rows).
7. **The list and CI.** `index.json` lists the five new sets, in the order of point 1. The old ones leave the list and stay on disk. `rate-count` runs for `ketamine-2` alone: two jobs in place of ten. `ratetools.mjs` takes that set as its default by name.
8. **The documents.** `docs/RATING.md`: the pick, the fate of the pairs, the bars, format 3, and that sets made again take new names. In it also "What a sitting is", "Flashing" (for these sets no count before a sitting and no `differs`; still no clip left out), "A set keeps its own profiles" (the shared folder) and "When the design changes" (the rule on `rate`). What stays true of the pairs is said to be of the pairs. `docs/page/rating.md`: the page.

**What a result allows.** "Told apart" says that raters pick a substance's own draft more often than luck. It does not say that a draft is accurate, and no entry's `standing` changes. The five are shown at different levels (0.5 to 0.95), and DMT's and ketamine's are the most striking. So a rater may tell them apart by strength, or by what is commonly said of a substance: a result is not about any one effect, and one for DMT or ketamine alone says least. `docs/RATING.md` says this beside the bars.

## Done when

The figures are the trial's. Do every check and every break again on yours.

1. **`node --test web/tests/rate-picks.test.mjs`** (7 tests, 25 seconds). It serves two made-up sets of five light profiles, with clips of one second, and writes down what `clip()` was given.

   | Holds | A break |
   |---|---|
   | each clip is drawn with its own level and version, `settle` on, no `blinks` | draw the copy whole; leave out `version`; leave out `settle`; one level for all |
   | question 2 shows the clip chosen | show `s1` |
   | no answer before every clip has ended | open the answers at once |
   | with each frame slowed by 0.2 seconds a one-second clip still ends within 1.5 | draw every frame (4.7 seconds) |
   | a hidden page stops the clip, unseen | leave the stop out |
   | "Reduce flashing" reaches the clip | `guard: false` |
   | order, scene and strengths are by lot, over 2,000 seeds | one scene; the file's order |
   | every substance starts as "Skip" | "Rather not say" at first |
   | a changed copy or photograph is refused | leave a sha256 out |
   | the answer to "used the main page before" reaches the file: yes, no and unanswered | write `null` |
   | no frame before the clip is ready | leave the wait out |
   | graphics lost in the middle of a clip: the clip has not ended, and it can be played again | leave the trial's handling out |

   The page's text names no side, level, effect or file.
2. **`web/tests/rate-frames.test.mjs`** (48 seconds, 32 of them new). For each listed set: five different drafts, eyes open, each at its copy's `opens`; 7 seconds, as the first screen says; the parity frame within 2 levels, 0.5 on average (1 and under 0.005 in the trial). Every side draws in both scenes. The old checks run on every set of format 1 on disk, listed or not, so the pairs can still be read. Breaks: another draft's parity frame; 144 frames in a set.
3. **`tests/test_make_set.py`** (4 seconds more). Each set shows every draft of `web/profiles/index.json`, its own first, at its `opens`, with no `blinks`. The five old set files keep their sha256, and their copies too. Breaks: the drafts in the list's order; `without` empty; 1 in place of `opens`; one byte of an old set.
4. **`tests/test_count_ratings.py`** (2 seconds more). The bars of point 6. One clip picked whatever is asked never reaches "told apart", for 1 to 5 substances and up to 29 picks each. Two sets of one substance with 3 own picks each are never "told apart". A question with a clip at 0.4 of its frames enters no bar and is counted apart. A file whose pick does not fit its set is set aside. Breaks: leave the share out of the chance; count strengths of any draft; put the two groups together; key the tallies by set; count the slow questions.
5. **`tests/test_ci.py`.** The old rule was a job for each listed set. The new one: each set counted has Python figures, and each listed set that has them is counted. A break: put `dmt-2` in the job.
6. **The other rating tests.** `ratepagetools.mjs` answers "Rather not say" for every row before a test begins, since the page no longer does. `first-sitting` changes in its words, `start-flash` in where it looks for a set's copies. `two-sets`, `set-skips`, `page-only` and `refuse` pass unchanged. Run each once.
7. **A whole sitting with the real sets,** in a window of 390 by 844, two substances (`sit.mjs`, beside the trial). No error on the page. A question fits without scrolling. Look at every screen. Walk it once more under "Reduce flashing". `tools/count_ratings.py` reads the file. Drawn in software the trial took 169 seconds at 480 by 270, and drew 4 to 54 percent of the frames: write down what 640 by 360 gives.
8. `tools/ci_seconds.json` has the new file. The quick tests of `CLAUDE.md` pass, and `test_ci_passed.py`, `test_share_card.py` and `test_file_sizes.py`. CI does not run the rating tests on this branch: report your own runs.

## Report

`docs/reports/WB-74.md`, in under a page: the commit the drafts were taken from; each set's five levels; each check with its figure; each break with the line it failed on; the seconds of each test file; the size of `drafts-1/`; the file of the sitting of check 7; what you changed in the trial. Say what was not tried: a real phone and a graphics card are among it.
