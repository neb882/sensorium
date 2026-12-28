# The page: the rating page

Part of the page's manual, whose front page is [web/README.md](../../web/README.md). Paths that start with `lib/`, `effects/`,
`tests/`, `profiles/` or `sounds/` are as seen from `web/`, except `tests/profiles/` and `tests/test_*.py`, which are at the top
of the repository.

## The rating page

`rate.html` (with `rate.js` and `rate.css`) is a page of its own for one blind sitting (WB-17; `docs/RATING.md` has the
design). It is not linked from the main page yet: that link waits for the orchestrator. It stands alone, with the main
page's Content Security Policy word for word, and it sends nothing anywhere and stores nothing: it reads its own files by
relative addresses, and the one thing it writes is the file the rater saves through the browser's own download.

Since WB-74 the page reads two kinds of set. The five it lists are of `format` 2: five clips, of which the rater picks one. The
sets of pairs, of `format` 1, stay on disk with their code and tests, and are off the list.

### A set of the drafts together

- **The set.** `make_set.py --drafts` writes the five and the folder they share, `rate/sets/drafts-1/`. `sides` gives each side's
  draft, `without` and `intensity`; `places` the sha256 of each scene's photograph; `levels` the strengths of the second question.
  `loadSet` refuses a set whose copy or photograph has changed. `placeFrame` gives a scene's frame at the set's size, 640 by 360,
  as the main page's own clip slides it.
- **Before the first question** of a substance the page draws the parity frame, and then one frame of each of its five clips out of
  sight (`warmUp`), with "Getting the clips ready: 2 of 5." on show. The files are then in the browser's own store and the shaders
  made. Each clip is disposed of at once: `lib/people.js` lets its sheets go after a minute. The profile's `closed` list is left out
  (`openEyed`), since no eye closes. There is no count.
- **A question** (`#pick`) has one canvas, up to 640 across, a line that says what to do now, and two rows of fixed places. "Play"
  has a letter for each clip. "Closest" has the same letters and "None" ("Cannot tell" in the second question). An answer takes one
  tap, plays nothing and stays filled whatever plays. A letter whose clip has been seen is underlined. The rows fit at 320 across. In
  a low, wide window the clip stands at the left and both rows at the right. In a narrow one lower than 760, which is a phone with its
  browser's bars on show, the words over the rows are for a screen reader alone, the clip's letter lies on the picture and "Next" stays on
  show. "I do not know this one well enough" ends the substance at the first question (`withdraw`). The page's opening paragraph is hidden while a question is open, and one line under the answers says that every clip is an
  approximation and none is right. In a window of 390 by 844 a question fits without scrolling.
- **Pictures that do not come.** After a clip's `ready()` the page asks `lacked()` of `lib/people.js`. Where a sheet is missing the clip is
  let go of and not drawn. In `warmUp` that opens "Some pictures did not come", with "Try again", and "Stop here" where there is
  something to save. At a play the line under the clip says so, with "Stop here" under it (`stopForPictures`), and a press asks again.
- **A press meant for the last screen.** Every screen that a press opens is opened by `openScreen`, and for half a second after it
  `holdStill` takes presses of buttons away.
- **A clip** is one `clip()` session with its own `version`, `settle: true`, `eyesOpen: true` and `guard` under "Reduce flashing". It has no `blinks`,
  and `eyesOpen` tells the effects so: people come within 0.3 seconds, as on the main page between two blinks (DR-30). It waits for
  `made.ready` with the canvas blank, and for two frames of the screen after it, so that the new letter over a blank picture is on
  show before the first drawing holds the page up. Then it plays by the clock: a frame the device is too slow for is passed over. It is
  counted while it plays (`FlashCounter`).
- **When a clip has ended.** Only when its time is up. Another letter or a hidden page stops it, and a letter pressed while the
  page is hidden does not begin. Where the graphics are lost under it, it begins again from its first frame once they are back.
  The answers open when each clip has ended once.
- **By lot.** `firstQuestion` and `secondQuestion` draw the scene, the order, the versions and the strengths from `order_seed`.
- **The file** is of `format` 3 for both kinds of set (`docs/RATING.md`, "The file a sitting saves"). `codeSha` reads the page's
  own scripts and lists again when the sitting begins, for `code`.
- **Saving.** The page is not told whether a browser kept a download, so it says where to look and offers the device's own share
  sheet, where `navigator.canShare` takes the file, or else the text to copy. `beforeunload` asks while `unsaved()`, from the first clip that has ended. The link to the
  main page comes back once Save was pressed at the end. Any error in a clip, the parity frame or `warmUp` ends the sitting with
  its answers (`endEarly`). `fail()` is for where there is nothing to save.
- **Tests.** `tests/rate-picks.test.mjs` and `tests/rate-keep.test.mjs`, on made-up sets of light profiles (`ratepicktools.mjs`), and `tests/rate-frames.test.mjs`, on the real ones.

### Both kinds, and the pairs

What follows was written for the pairs. The list, where clips are drawn, the words, the sitting and the hooks hold for both.

- **The list of sets.** `rate/sets/index.json` lists the sets the page offers, in order, by name (`["ketamine-3", "psilocybin-2", "lsd-2", "dmt-2", "deliriants-2"]` since WB-74), and
  `rate.js` names no set (WB-41). The page reads the list and each set it names and checks each as one set was checked (the
  sha256 of each copy and of the photograph). A set of which a file did not come (`NotLoaded`) is asked for once more, and if it fails again
  the page says to reload. A set that fails its check is left out with one plain line that names no file and no
  set ("The clips for part 2 of 3 could not be prepared and are left out", or the substance's name in place of "part 2 of 3" when the set can be read that far), and
  the others are still offered. A list that is missing, is not a list or is empty, or of which every set fails, ends as a
  failed set did: the page says the clips could not be prepared.
- **A set of pairs.** `rate/sets/ketamine-2.json` (and `psilocybin-1.json` and `lsd-1.json`) says what a sitting shows: two scenes of the photograph, five sides (a profile of
  `profiles/` or `tests/profiles/`, the effects taken out of it, an intensity) under neutral ids, four comparisons of two sides, the seeds of each
  side, and the Python's count of each clip's flashing. It keeps its own copy of each profile it shows, exactly as the file of `profiles/` was when the set was made
  (`rate/sets/ketamine-2/PROFILE.json` for `rate/sets/ketamine-2.json`, WB-35), and names each copy, and the photograph, with
  the sha256 of the file's bytes. The page reads the copies: a set rates the profiles as they were when it was made, so a
  profile of `profiles/` can be tuned without the set being made again, and the set is refused only when one of its own
  copies or the photograph no longer matches. A side whose profile names a prototype (`prototypes.json`) is drawn only by the page (WB-44): the set holds a
  `page` figure for it in place of the Python's, and the seeds hold one entry for each effect of the profile's whole file, with `null` at the places the Python's render left out (`sideSeeds` takes the same places out of
  the seeds that `sideProfile` takes out of the profile). Such a set is made in two steps: `uv run web/tests/make_set.py --set NAME`, then
  `node web/tests/page_figures.mjs NAME FIGURES.json` (the test browser counts those clips), then `uv run web/tests/make_set.py --set NAME --page FIGURES.json`.
  Making a set (`uv run web/tests/make_set.py --set NAME`, which writes the set,
  the copies and the set's own parity frame `rate/sets/NAME/parity.png`; 10 to 18.5 minutes on the shared machine on 2026-12-03, most of it the Python's render of
  the clips through the bold drafts) is needed only to rate a profile as it is now. The short set the tests use is made by
  `uv run web/tests/make_set.py --frames 24 --out web/tests/rate-set-24.json --parity none --name ketamine-1-short`, with its
  copies in `web/tests/rate-set-24/`, and a parity frame (`rate-set-24/parity.png`, the Python's render through the ketamine draft as it was) that the short sets name as `parity.png` and the tests serve at `rate/parity.png`. The work order, "The set file", gives the shape.
- **The scenes.** `rise` and `across`, 480 by 270, 12 seconds at 24 frames a second, frame `i` at `i / 24` seconds. Each is a
  pan of `photo.png` made by `frameAt` in `lib/test-clip.js`, the arithmetic of the test video's slide with `u = t / 12`:
  `rise` slides the view up and enlarges it by 5 percent, and `across` slides it to the right. `web/tests/make_set.py` makes
  the same frames in the Python, and the tests hold the two to the same bytes. There is no disc.
- **Where the clips are drawn.** `lib/sitting.js` makes a graphics context of its own on a canvas that is never put into the
  document, and an api of its own on it. Every clip is drawn there, by `clip()`, a session for one side and scene with the
  side's seeds.
- **The count before any clip is shown.** After the rater has chosen how the clips are shown, the page counts every clip of
  the set (`countClip`): the side's 288 frames of the scene in order, with the block luminance, into a `FlashCounter`. No clip
  is left out for flashing (WB-42: flashing is warned of and not capped). A clip is refused for its scene only when the page's
  figure differs from the set's Python figure by more than one swing (0.5): on another graphics card a difference of 2 levels
  could add a swing, so this refusal can depend on the device. A clip only the page draws is never left out (WB-44): its count
  is compared with the set's `page` figure, and when it is not within 0.5 of it the saved file lists the clip in `differs` with
  both figures. A clip with neither figure is left out as `disagrees`. The trials of a refused clip (both showings) are left out, and
  the saved file lists it in `refused`; each trial's `counted` holds the figures the page counted. The count
  yields to the page every 12 frames for its progress bar, by a message to itself and not a timer, so that a hidden tab does
  not stall it. In the tests' Chromium, which draws in software on the shared four-core machine, the set of 10 clips took about 3.4
  minutes (2026-12-03): a clip of 288 frames took 2.5 seconds unaltered, 8 to 14 seconds through the ketamine profiles and
  68 seconds through the bold psilocybin draft. Not timed on a real device.
- **A trial.** Two clips side by side (one above the other under 46rem), each at most 480 by 270, played once together from
  frame 0, each side by its own `clip()` session on the counting context's api with the flash guard on when the rater chose "Reduce flashing" and off when they chose the clips as made (`guard: true` or `false`), drawn
  into a visible 2D canvas frame by frame in order: no frame is skipped and none is drawn sooner than its time at 24 a second.
  A device too slow for that plays the clip slower than real time, and `rate` in the file says by how much. The frames shown
  are the frames counted, unless the guard softens them, which only blends them toward the input and is marked in `damped`.
  "Play again" starts both again with new sessions and a new guard. The answers ("Left", "Right", "I see no difference") work
  once the first play has ended; after "Left" or "Right" an optional closeness from 1 to 4 shows; "Next" goes on. "Hold to
  see the original" lays the unaltered frame of the scene over both clips while it is held by a pointer, a touch, Space or
  Enter, and lets go on release and on blur, as the main page's button does in WB-16.
- **Blinding.** A mulberry32 stream from `order_seed` (`crypto.getRandomValues`) gives, for each comparison and scene, a coin
  for which side is on the left at the first showing (the second showing swaps them), and then the order of the 16 trials by
  a Fisher-Yates shuffle. The page's text, attributes, title, console and the saved file's name never name a profile, a
  draft, an effect, a file, a side or an intensity; the substance's word is the one name it says. Its errors are generic.
- **The words before the first trial.** "Which is closest?", with no substance in it; that every clip is an
  approximation and none is right; the flash warning, which says the clips move and some can flash more than 3 times a second, with two radio buttons of one group that must be chosen to go on, asked once for the whole
  sitting: "Show the clips as made" (`#flash-as-made`) and "Reduce flashing" (`#flash-reduced`), the second chosen at first where the device asks for reduced motion; that the count is not checked against an established flash tester and does not look for saturated red; that
  nothing leaves the device; then, after a sentence that "my own memory" in the saved file is a statement about the rater and
  that the file is theirs to keep or hand on, one row for each set that passed its check (WB-41): the substance's name (the
  set's `substance`), how many questions or pairs it has and about how long it takes (for a set of drafts each clip twice, for pairs its trials times the clip's seconds, times 1.5 for
  choosing, in whole minutes, at least one; both are guesses), and four choices, "Skip" chosen at first (WB-74): "My own
  memory", "What I have read or watched", "Rather not say" and "Skip: I do not know this one". The start button is off, with
  a line that says why, while every substance is skipped. An optional name or label for the file, which the owner asked for
  on 2026-12-03 so that the files can be told apart; and the photograph's credit, whose address breaks only after a slash, a colon
  or an underscore (WB-49). A link to the main page, "sensorium", stands at the top of the page before a sitting and on its last
  screen, and is out of sight while a sitting is under way, since nothing is stored and a stray tap would lose it (WB-49).
- **The sitting.** The substances that were not skipped are asked about in the list's order. Each is counted when it is
  started (the first after the first screen, the others after the screen between), with its own parity frame and its own
  seeded order. After a substance's last trial a screen with a heading that names it, a text box (`textarea`, at most 2,000
  characters, with its label tied to it) and "Go on": the words say that what is written is saved in the file and nowhere
  else, and ask for no amounts and nothing that says who wrote it. Between two substances the page says which comes next and
  offers "Start it", "Skip it", "Stop here" and "Save so far"; a stop, or a skip of the last, goes to the end screen with the save
  button. The page offers a stop only between substances.
- **The parity frame.** After the count the page renders `rise` at 6 seconds through the set's first side and gives the largest
  and the mean difference from the set's own parity frame (`rate/sets/NAME/parity.png`), the Python's render of the same frame.
- **The saved file.** `rating-<sitting>.json`, through an object address and `<a download>`, of `format` 3 (WB-74):
  `kind`, `format`, `sitting`, `label` (the rater's own label or `null`), `flashing` (`"as-made"` or `"reduced"`), `seen_page`, `code`, `shown_size` and `sets`, one entry for each set that
  passed its check, in the list's order. A rated set of pairs holds `set`, `set_sha256`, `basis`, `order_seed`, `parity`,
  `refused`, `differs` (WB-44), `trials` and `comment` (trimmed, or `null`); a skipped one `set`, `set_sha256` and `"basis": "skipped"`; one not
  reached `"basis": "not-reached"`. `docs/RATING.md`, "The file a sitting saves", has a whole example. No time of day, no
  browser or graphics card name.
- **Test hooks.** `window.rating` has `register` (as `window.sensorium.register`, for the counting api), `api` (the counting
  api) and `trialsFor(orderSeed, comparisons, scenes)`. The tests give the list and the sets through `page.route`, with a second short set (`web/tests/rate-set-24b.json` and its folder, substance "the second test substance") beside the first.
- **Tests.** `tests/rate-frames.test.mjs` (the scenes against the Python's, byte for byte; the set read and refused when a file
  changed), `tests/rate-count-rise.test.mjs` and `rate-count-across.test.mjs` (every clip of the set on record counted, its
  figures the set's Python figures within 0.5, and its frames 0, 1, 2, 47 and 48 within 2 levels of the Python's render;
  for the bold psilocybin draft, whose ten effects add up past 2 at a few pixels though each alone is within 1, at most
  0.1% of the values more than 2 levels off and 0.5 on average; with `SENSORIUM_RATE_FULL=1` frames 143 and 287 too, which
  takes the Python about 14 minutes of one core. They run only with `SENSORIUM_RATE_COUNT=1` or `SENSORIUM_RATE_FULL=1`.
  On CI they run in jobs of their own, `rate-count`, one for each of the two scenes of `ketamine-2` alone since WB-74 (`SENSORIUM_RATE_SET`, which `ratetools.mjs` reads; `ketamine-2` when it is not set; the step runs the file of its scene, WB-44), since with them the browser job
  ran past its 15 minutes on 2026-12-03, though they passed. They and the rating page's own tests run nightly on `main`, and on a
  push that changes a file of the site, the Python renderer, the tests' own tools or what installs and runs them on CI
  (`is_rating` in `tools/ci_passed.py`): they open the main page as well as the rating page. A night on which they fail voids the pass on record, so that the next push runs them. Run them locally after a change to a profile of the set, to an
  effect it uses, or to `lib/sitting.js`), `tests/rate-refuse.test.mjs` (the short set: a made-up side flashing 4 times a second is counted over the limit and not refused, a
  wrong Python figure as `disagrees`; the counting canvas is not in the document and no canvas in it changes while counting;
  the parity frame within 2 levels) and `web/tests/rate-page-first-sitting.test.mjs`, `rate-page-set-skips.test.mjs`, `rate-page-start-flash.test.mjs` and `rate-page-two-sets.test.mjs` (whole sittings driven by the test on the short sets: one set, two sets with a skip, a stop and comments, a set left out, a list that fails, and the flashing choices; they share `ratepagetools.mjs`, which is not a test file).
  `web/tests/page_figures.mjs` counts the clips of a set that only the page draws (and with `--sheet` draws its five sides in the page for a look).
