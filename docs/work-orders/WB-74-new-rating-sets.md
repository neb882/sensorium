# WB-74: new rating sets, in which a rater picks one of the five drafts of today

> **Status 2026-12-26:** built (43d5ab9), mended in round 2 (aa00ea8, `docs/reports/WB-74.md`) and reviewed again by two readers. **Round 3 is the last section, and the last round: build that, on the same branch.** Where it differs from what stands above, it holds.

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

## Round 2

The review found the lots, the bars and the sets sound. What follows is how a rater can be misled, lose their answers, or be counted wrongly. Every fault was seen on 43d5ab9 by two readers. No rating file exists yet, so the file's form may still change, and stays `format` 3.

### On the page

| | Seen | Wanted |
|---|---|---|
| 1 | When the answers open there are two: "Clip E is the closest" and "None of them". Nothing says that the first changes with the letter. The clip seen last takes one tap, every other two and a replay. While another clip plays, the choice is not on show. At 360 pixels wide the buttons move as letters are pressed | **Two rows of fixed places.** "Play": A to E. "Closest": A to E and "None" (in question 2 A to C and "Cannot tell"). An answer takes one tap, plays nothing, and stays filled whatever plays. None is marked at first, and all are off until every clip has ended. Each has its whole sentence for a screen reader. They fit at 320 |
| 2 | The deliriants' clip alone fetches 3.5 MB of pictures: 2.9 seconds of a blank picture at 10 Mbit/s, 17.8 at 1.6, at one letter only. The first drawing differs too | Before the first question, under "Getting the clips ready.", each of the five in turn: wait for its pictures, draw one frame, dispose of it. **Hold nothing:** the sheets take 164 MiB unpacked, and a phone may drop the page for that. Leave the profile's `closed` list out, since no eye closes: 14 files in place of 27. `web/lib/people.js` lets a sheet go after a minute, so get the deliriants' pictures ready again as each later question opens |
| 3 | A press shows nothing until the clip's first frame is drawn: the old clip stays under the old letter for a second or more, for four drafts of the five | Two animation frames after `ready` and before the first frame, the same for every clip: the new letter over a blank picture |
| 4 | "Saved. You can close this page." is shown where the browser refused the download | "Your browser was asked to save rating-….json. Look for it before you close this page. If it is not there, press Save again." Beside it the share sheet with the file, where `navigator.canShare` allows it, and else a box with the file's text to copy |
| 5 | Back, a reload or the link "sensorium" loses the sitting with no word | The first screen says: "Do it in one go. Going back, reloading or closing the page loses your answers." `beforeunload` asks while answers are unsaved. The link is hidden until Save was pressed. The screen between two substances has "Save so far": some phones ask nothing before they leave a page |
| 6 | Any error but lost graphics hides Save, and the answers with it | Every error in `playPick` and in the parity step ends the sitting with its answers, in words of its own. `fail()` is for where there is nothing to save |
| 7 | A rater who finds they do not know the substance can only say "None of them", which counts as a miss | A small button under the question, on from the start: "I do not know this one well enough". It ends the substance. The file says `withdrawn`, and not `skipped`. The counting tool prints how many, in no bar |
| 8 | A device too slow for its answers to count is never told. Drawn in software DMT, psilocybin and LSD had 0.03 to 0.08 of their frames, and all five are in every first question | After the first question, where any of its clips had under half its frames, on the comment screen and naming no clip: "This device draws the clips too slowly for these answers to be counted. Another phone or a computer may do better. You can stop here." |
| 9 | Held sideways (844 by 390) a letter is reached only with two thirds of the picture off the screen | In a low, wide window two columns: the clip at the left, its height tied to the window's, and both rows and "Next" at the right |
| 10 | The rows of substances ask nothing. "Rather not say" starts the substance | One line above them: "Which of these do you know, and from where? You are asked only about those you do not skip." The third choice: "Ask me, but I would rather not say from where" |
| 11 | The label asks for a name. The page does not say what else the file holds | "A label for your file, not your name (you may leave this)". And: "The file also holds how long you took, how often you played each clip and how well this device drew it." Name whatever else it holds |
| 12 | "Starting." for 6 to 23 seconds on a slow line. The words after a failure do not say what to do | "Loading the clips. This can take half a minute." After a failed load: "Reload the page to try again." Without graphics: "Try another browser, or a computer." "Stop here and save" becomes "Stop here", since it saves nothing |

### In the count

| | Seen | Wanted |
|---|---|---|
| 13 | With five files from memory and five from reading, one of them alone on LSD, the memory line and `--json` say that this one person remembers LSD, and are not marked. It can also be had by subtracting one group from another, and from the lines that name files by place | Figures by substance in the memory line and in `--json` only where every basis given for that substance was given in 5 files or more. No split of a set where a split of the same files in a group is withheld. Lines that name files by place say "not to be committed" |
| 14 | One file with five own picks is "told apart". No line says from how many files | "from N files" in every verdict line and in `--json`. **Under 3 files no word is given:** "too few files for a word". Two files with the same label are said to be so, without printing it. `docs/RATING.md`, "Of picks": the owner's own sitting is a pilot, in a folder of its own, and a verdict is always quoted with its number of files and its figures by substance |
| 15 | "None of them" every time gives "not told apart" | "none of them N" in the pooled line and in `--json`. Where nones are more than half of the misses: "not told apart: most said that none is close". `docs/RATING.md` says that this puts the drafts or the method in question, and not their differences |
| 16 | `docs/RATING.md` does not say that the bar takes each pick as independent, nor how often a good draft misses it, nor when to count | Raters who share one idea of a name can pass together about 1 time in 10. A new column in the table of point 6, "someone right 6 times in 10 reaches it". The rows of one and of two files leave the table, since they give no word now (14). It has 3 substances by 3 files (0.48) and by 5 (0.61), 5 by 3 (0.79) and by 5 (0.97), and 2 by 3 (0.05). The count is read once, when the raters agreed on beforehand have handed in their files |
| 17 | `make_set.py --drafts` writes over sets that raters may have, with no question | It stops where a set of that name exists with other bytes, unless `--again` is given, and says to raise the names and the folder once a set was handed out. `--drafts --check` names the drafts that have changed since, with status 0. A file set aside for a set not on hand is told the way back: take that set's file from git and give its folder with `--sets` |
| 18 | The line on slow questions counts questions | "in N files" as well. Beside the strengths: how many come from a first question that was counted apart. They stay counted |
| 19 | A `rate` that is no number, or 5, counts as smooth. Deeply nested brackets end the tool. A set's name is printed as the file has it | A finite `rate` above 0 and at most 1. `RecursionError` sets the file aside. A name is printed only where it fits `[a-z0-9-]+`. "N other files passed over" |
| 20 | On a Windows checkout no set is found, since the line ends change its sha256 | A new `.gitattributes` with `web/rate/sets/** -text` |
| 21 | Two comments are out of date | `whole.yml` above `rate-count`, and the "12 of a run's 25 jobs" in `tools/ci_passed.py` |

You may also touch `.gitattributes` and the comment in `tools/ci_passed.py`.

### Tests

Each row of the first table has a test that fails without it, in `rate-picks` or beside it. The texts of 10 to 12 need one test together. These most of all:

- no clip asks for a file after the first question has opened, on a server that caches, and no sheet is held between clips;
- each answer takes one tap and plays nothing, none is marked at first, and at 360 wide no button moves when a letter is pressed;
- at 844 by 390 and 740 by 360 the whole picture and both rows are on show together;
- an error in the second substance leaves Save on show, with the first substance's answers in the file.

The second review also broke the code in ways that no test noticed. Hold these: the saved `rate` equals the frames drawn over the set's frames, and is the least of two plays; `firstQuestion(mulberry32(order_seed))`, from the saved file, gives its place, clips and versions; the own draft comes at each of the five places about equally often. In the counting tool: a none inside a bar, a slow clip at the third place, a clip with no `rate`, one person alone on a substance beside 5 and 5, and the picks and strengths in `--json`.

### Then

- Merge the session branch: `frame-seek`, which failed on your run, is mended there. Its clip was recorded at real time and had a hole in it.
- Make the five sets again after that merge, with `--again`: nobody has them yet.
- Walk one sitting of two substances at 390 by 844 and one at 844 by 390 with the real sets, and look at every screen.
- The report gets a part "Round 2": each row with its test and its break, the seconds of each test file, and what is still not good. Its standing: nobody has rated anything, and no real phone was tried.
- Push once, read the CI run on your head, and stop.

## Round 3, the last

Two readers went over aa00ea8. One counted 22 made-up files with a tool of their own, and every figure agreed. The lots, the bars and the sets are sound, and none of the 21 rows has to be done again. What follows is what they saw go wrong. After this round, what is left is written down and not mended.

### On the page

| | Seen | Wanted |
|---|---|---|
| 1 | With the line cut after "Begin", or before a late replay, the deliriants' clip shows a dark drawn figure where the draft shows a woman in a green top. The page says "Ready.", and the file is the same as a good one. That clip is in every first question | **A clip that lacks a picture is not shown.** After the clip's `ready()`, the page asks `web/lib/people.js` whether any sheet it waited for did not come (`relied` without `has`: one new export). In the warm-up: "Some pictures did not come. Check your connection." with "Try again", which asks for them once more, and "Stop here", which goes to Save. Where there are no answers yet only "Try again" is shown. At a play: the clip does not start and has not ended, and the line under it says "The pictures of this clip did not come. Press its letter again." A press asks again. Under it stands "Stop here", which ends the sitting as `endEarly` does and keeps the answers given; with none given it goes back to the first screen. The clip that failed is disposed of before anything is asked for again: while any clip holds the people, `ready()` does not ask for a failed sheet a second time. The main page keeps its drawn figure |
| 2 | Two taps on "Next" 90 milliseconds apart at question 2 pass over the comment screen, and with it the words that the device is too slow | A button of a screen that a press opened does nothing for the first half second. The first screen after a load is not one. One place for all screens, by the time the screen opened and not by a timer that could be left standing |
| 3 | 390 by 844 is the glass of a phone and not its window. With the browser's bars on show, 390 by 664, "Next" ends at 730 and is off the screen. At 375 by 553 and 360 by 560 the answers are too | In a window no wider than 500 and lower than 760, while a question is open: no `h1`, the number of the question and the withdrawing button on one line, the question at 1rem, the words "Play" and "Closest" hidden from sight and not from a screen reader, the letter of the clip that plays laid on the picture, 8 pixels over and under the page, and buttons 44 pixels high. The picture, both rows and "Next" are on show together at 390 by 664, 375 by 553 and 360 by 560. [Tried on aa00ea8: "Next" then ends at 484 to 511.] The line of row 4 is left out only in a window lower than 600 |
| 4 | "Every clip is an approximation, and none is right." stands right under the button "None" | "Every clip is only an approximation. Choose the nearest, even if it is not very near." It takes the old sentence's place on the first screen of a sitting as well, since a small phone does not show it beside the question |
| 5 | The last screen says the file is "yours to keep or to hand on". A friend who saves it and closes the page has done all it asks. After "Save so far" there are two files of one name | "Save the file of your choices. If somebody asked you to do this, send it to them: nobody has your answers until you do." It keeps saying that the file is made on this device and that nothing is sent. "How many people chose what may be published once five or more have rated. No file, no comment and no name is." Where "Save so far" was pressed before: "This file holds everything. Send this one, and not the one you saved before." The words after a press name the button as it is written |
| 6 | One lost request takes a substance off the first screen, and the words for it stand 2,264 pixels down | A set whose request failed is asked for once more. If it fails again: "The clips for LSD could not be loaded. Reload the page to try again.", above the rows. The name comes from what could be read, else "part 3 of 5" as now. A set that came and fails its check keeps today's words: to load it again would not help |
| 7 | "I do not know this one well enough" at question 2 drops the first answer at one tap | The button is on show at question 1 only. At question 2 "Cannot tell" is the answer for it |
| 8 | A reload after all five clips were watched, with no answer yet, loses them with no question | `beforeunload` asks from the first clip that has ended |

### In the count

A count is committed for anyone to read, and the raters are a few friends who can be guessed. So:

| | Seen | Wanted |
|---|---|---|
| 9 | Five files, all from memory: "from their own memory: picked 5 of 5 times", unmarked, and in `--json` too. It says of each of the five what they remember | A split by `basis`, and the memory line, may be committed only where **two or more** bases were given, each in 5 files or more. Else the printed line is marked as not to be committed, and `--json` leaves it out |
| 10 | Four new raters and one who knows the main page: the second group's line in `--json` is that one person's answers. Counting the group's files is not enough: five new raters answer one substance and one of them a second one, and the second's line is one person's | **`--json` is worked out from only some of the entries.** An entry of a set goes in where its first question counts (not slow, not apart by row 11) and 5 files or more of the same group had such an entry under the same sha256 of the set. Every figure, total and verdict in it comes from those entries alone. The slow, the ones apart, `closest_at_after_slow`, `withdrawn`, `skipped`, `not_reached` and the numbers of reduced and softened clips are printed and not in `--json`: each says something of one person. The old sets of pairs go by the same 5 files. It says how many entries were left out, and where none is in it holds that and the number of files. The printed page shows everything as now, with a line marked that `--json` leaves out. In `docs/RATING.md`, "Putting files together": this rule in one sentence, and that a count is committed again only where every set and group in it has gained five files or none (files with one label as one), since two counts one file apart give that file away |
| 11 | A device that draws a clip wrongly is counted in full with no word. So is one that softened the clips | A question of a sitting whose parity frame is over **0.5 of a level on average** is counted apart, as a slow one is, with its own words and number. [0.5 is the limit of the page's own tests for the mean. The five sets give under 0.005 here in software. Of 41 effects left out one at a time, 30 give over 0.5 and 11 do not: trails, which one still frame hardly shows, and haze are among those. No graphics card was tried: the owner's own trial comes before anyone's, and the limit is looked at again if it passes it.] One whose parity is missing or no number counts apart too. The words say what it can see: the draft's effects that the Python draws, in one frame. A softened clip stays in the bars, since a visitor may see it so: "in N files flashing was reduced, and N first questions held a softened clip", printed |
| 12 | `--sets` takes one folder in place of the usual one, so files from before and after a remake cannot be counted together | `--sets` may be given more than once, and `web/rate/sets/` is always read. Two sets of one name and different sha256 are two sets |
| 13 | A whole number of 400 digits as a rate ends the tool. So does half an emoji in a comment, or a whole one where the output is not UTF-8 | A number that cannot be a float is no rate and no strength. The output escapes what it cannot write |
| 14 | One person's three files with one label are "told apart" | Files with one label count as one towards the 3 files a word needs, and towards the 5 of rows 9 and 10 |
| 15 | "not told apart" is said at 10 own picks of 25, twice what luck gives | One sentence beside the table in `docs/RATING.md`: the word means fewer right than someone right 6 times in 10 would get, and not that the picks were luck |

### Tests

Each row has a test that fails without it. Rows 4 and 5 need one test of the words together. And hold what the readers broke with no test noticing:

- `damped` and `counted` in the saved file: one play with "Reduce flashing" on a made-up profile that flashes, and a second play that flashes less than the first;
- 2 own and 4 none of 9 says "most said that none is close";
- `may_be_split` counts files and not answers: one file with two sets of one substance beside 3 others, and a second basis in 5 files: not split;
- of two saves of one sitting that differ only by the second question, the later is counted.

For row 1 cut `/scenes/people` in the warm-up, then let it through and press "Try again"; and cut it for a replay more than 75 seconds after the first play (by `page.clock` or a real wait: a sheet is kept in memory for a minute after it was last asked for, and an earlier replay asks for nothing), on a server whose files are not kept by the browser. For row 3 the test asks at all three sizes whether each button's whole box lies in the window. For row 10 hold the three ways a reader found one person's answer: one of five who alone rated a second substance; five under one sha256 and one under another; one slow rater.

**Older tests that change with their rows,** each named in the report with what it held before:

| Row | Test |
|---|---|
| 2 | the helpers of `ratepagetools.mjs` and `ratepicktools.mjs` wait out the half second. So may `rate-page-two-sets` and `rate-page-set-skips` where they press a screen that a press opened |
| 4 | `rate-picks.test.mjs` and `rate-page-first-sitting.test.mjs`, the old sentence |
| 5 | `rate-keep.test.mjs`, "press Save again." |
| 7 | `rate-keep.test.mjs`, "ends the substance at either question" |
| 8 | `rate-keep.test.mjs`, that leaving asks nothing after the five clips were watched |
| 9 | `test_the_split_by_basis_shows_at_5_in_a_cell_and_not_at_4` |
| 10 | the tests of `--json` with fewer than 5 files: `test_it_runs_as_a_command`, `test_memory_alone_…`, `test_under_three_files_…`, `test_nones_are_told_…`, `test_the_picks_and_the_strengths_are_in_the_json`, `test_a_file_that_would_end_the_tool_…`. They get enough files, or read the printed page. None is dropped. `test_no_label_comment_sitting_or_file_name_is_printed_or_written` gets 5 files with labels and comments, or `--json` holds nothing it could write. `test_one_person_alone_on_a_substance_beside_five_and_five_is_not_given_away` and `test_a_split_that_would_give_one_person_away_by_subtraction_is_withheld`: `--json` now gives the split of the files it holds, and the printed page still withholds it |

So "Done when" 6 no longer asks that `two-sets` and `set-skips` pass unchanged; `page-only` and `refuse` still do. **You may touch** those tests, and `web/lib/people.js` for the one export of row 1 and nothing else in it.

### Then

- Merge the session branch.
- **Do not make the five sets again.** The deliriants' draft has changed since, ketamine's is about to, and others may. The main session makes them once, before anyone rates. If a test of yours needs today's drafts, say so in the report.
- Walk one sitting of one substance at 390 by 664 with the real sets, and look at every screen.
- The report gets a part "Round 3": each row with its test and its break, and what is still not good.
- Run `rate-*` and the Python tests of the count yourself: CI does not run them on this branch. Push once, read the CI run on your head, and stop.
