# WB-17: the rating page

> **Status 2026-12-02:** written, not yet read. Asked for by the orchestrator on 2026-12-02. The design is
> `docs/RATING.md`: read it whole first; this order says how the page builds it and where it had to choose.

**Branch:** `wb-17-the-rating-page`, from `lane-page` once WB-16 is merged into it. **Worktree:** given in the brief.
**For:** two builders, one after the other, on one branch: part A (the clips and their count before they are shown) by
a builder at high effort on the strongest model, then part B (the page and the file) by a builder on the smaller
model. **Budget:** one long sitting each. No download.

## Decides

Whether a rater can sit one blind set of comparisons in the page, with no clip shown before its flashing is counted,
and save one file of their choices on their own device, with nothing sent anywhere.

## Where this order had to choose (the orchestrator may change each)

- **The two scenes.** `docs/RATING.md` asks for 2 scenes and names one photograph. The two scenes here are two pans of
  that photograph: `rise`, the view of `tools/make_test_clip.py`'s `frame_at` with `u = t / 12` over the 12 seconds
  (the slide up and 5 percent enlargement, one way, no disc); and `across`, the same view slid sideways instead of up
  (`centre_x` moving by the same 0.1 of the view's first height, from left of the middle to right, and `centre_y` at
  the middle), also with the enlargement. Both at 480 by 270. The second is written in the order's own words because
  `frame_at` has no sideways slide; the Python helper of part A makes it the same way.
- **The count takes longer than `docs/RATING.md` says.** A clip of 12 seconds at 24 a second is 288 frames, not 48. At
  the adviser's 7 to 15 seconds for 48 frames (software, cloud machine) a clip takes 42 to 90 seconds to count, and a
  ketamine set has 8 rendered clips (4 profiles, 2 scenes) and 2 unaltered ones: 6 to 12 minutes before the first
  trial on that machine. The page counts every clip of the set before the first trial, with a bar of progress and
  the words of how many are left; the figure on a real device with a graphics card is to be measured. Frames are not
  kept (a clip at 480 by 270 is about 150 MB of pixels), so a clip is rendered twice: once to count, once to play.
- **Playing skips frames on a slow machine.** A clip plays in real time, rendering each frame as its time comes, and a
  frame the page has no time for is skipped, as a video's is; `rate` records it. The count is of every frame. Skipped
  frames make the shown sequence a subset of the counted one, which cannot have more swings in a second than the whole;
  the live guard runs as well.
- **The set file** lives at `web/rate/sets/ketamine-1.json` and names profiles by their file in `web/profiles/`, with
  each file's sha256 at the time the set was made; the page refuses a set whose profiles' hashes differ. A variant
  "without colour-suppression" is the named profile with that effect removed (`"without": ["colour-suppression"]`).
  The newest drafts are today `web/profiles/ketamine-draft.json` and `psilocybin-draft.json`.
- **Intensity** is the set's: 0.5 in the first set, until the orchestrator gives another.

## Files

May touch: new `web/rate.html`, `web/rate.js`, `web/rate.css`; new `web/lib/sitting.js` (part A); new files under
`web/rate/` (the set, its parity frame); `web/lib/test-clip.js` (only to export `frameAt` with a given size and pan,
part A); new test files and helpers in `web/tests/`; `web/README.md` (a new section on the rating page); `CLAUDE.md`
(the tests' table only); `docs/reports/WB-17.md` and `docs/reports/WB-17/`.

May not touch: `web/index.html`, `web/app.js` (the main page is unchanged; a link to the rating page waits for the
orchestrator), `web/lib/render.js`, `web/lib/guard.js`, `web/lib/flash.js`, `web/lib/profile.js`,
`web/lib/gpu.js`, any effect module, `web/effects.json`, `web/profiles/`, anything under `sensorium/`, `tests/`,
`tools/`, `docs/drafts/`, `.github/`, `docs/PROGRESS.json`, `docs/RATING.md`.

## Part A: the clips, and their count before they are shown

1. **Frames.** `frameAt(photo, width, height, scene, t)` gives the frame of a scene at second `t` of 12, number for
   number as WB-15's frames are made (64-bit, round half to even), for `rise` and `across`. A Python helper in
   `web/tests/` (`run(argv)`, not `test_*.py`) makes the same frames from `tools/make_test_clip.py`'s arithmetic.
2. **A clip.** `web/lib/sitting.js` makes, for a set's trial side (scene, profile or "unaltered", `without`, intensity,
   seeds), a clip of 288 frames at `i / 24` seconds through one `Session` with the set's seeds, the same on both
   sides of a trial.
3. **The count.** `countClip(side)` renders all 288 frames off screen in order (no canvas the rater sees), feeds a
   `FlashCounter` of `web/lib/flash.js` the input's and output's blocks of each frame, and returns the figures:
   the worst block's flashes a second of the output and of the input, and whether the effects made a block flash more
   than 3 times in a second with the worst higher than the input's (the rule `sensorium render` refuses by). A side over
   the limit is refused, and its trial is left out of the sitting (both of its showings), and the file records it.
4. **The figures in the set.** The set records, for each side, the Python's count of the same clip (`sensorium render`
   of the helper's frames at `--fps 24`, then `flash.count`), written by a helper when the set is made. The page's
   count must agree with it within 0.5 flashes a second; a side that does not is refused as well, and the file says why.
5. **Parity.** `web/rate/parity.png`: one frame (the `rise` scene at 6 seconds through the set's first profile at its
   intensity, rendered by the Python with the set's seeds). The page renders the same frame at the start of a sitting
   and records the largest and mean difference as `parity`.

**Part A is done when:** the frames of both scenes at 0, 3, 6, 9 and 11.958 seconds equal the helper's, every byte; the
page's clip frames at 0, 1, 2, 47, 48, 143 and 287 through each profile of the set are within WB-03's bound of the
Python's render of the helper's frames (2 levels, under 0.5 on average); `countClip` agrees with the Python's count
within 0.5 on every side of the set, and refuses a made-up flashing side (the square-wave effect of
`web/tests/guard.test.mjs` at 4 a second) and a side whose Python figure was written wrongly; nothing is drawn to a
visible canvas while counting; and the time to count one clip is measured (median of three) and reported.

## Part B: the page and the file

1. **`web/rate.html`** stands alone (its own script and style, relative addresses, the same Content Security Policy as
   `index.html`), reads `rate/sets/ketamine-1.json` and the profiles it names, and goes through: the words before the
   first trial (the substance asked about; that both clips are approximations and neither is right; the flash warning,
   with a tick box that must be ticked to go on; that nothing leaves the device), the optional `basis` question with
   "rather not say" chosen until changed and the sentence `docs/RATING.md` gives about "my own memory", the count of
   every clip with its progress, then the trials, then the save.
2. **A trial:** two clips side by side (stacked on a phone), each 480 by 270 shown at its size or smaller, silent,
   playing once together with "Play again" and no loop; the answers "Left", "Right" and "I see no difference"; then
   an optional closeness 1 to 4 (a choice that can be left); "Next". A button held down shows the unaltered clip in
   both places, as WB-16's "Hold to see the original" does (pointer, touch and keyboard, ending on `blur`). The live
   guard of `web/lib/guard.js` runs on each side's frames while they play; a trial where it softened either is
   marked `damped`.
3. **Blinding:** the 16 trials (2 scenes, 4 comparisons, each twice with the sides swapped) are put in order and their
   sides assigned by a shuffle seeded by `order_seed`, a random number drawn at the start and saved. No profile name,
   draft, effect name, file name or intensity appears in the page's text, attributes the rater can see, the title, or
   the console.
4. **The file:** one JSON file through the browser's download (an object address made in the page and an `<a
   download>`), with exactly the fields `docs/RATING.md` lists under "The file a sitting saves", and nothing else: no
   time of day, no browser or card name, no free text. `chosen` is `left`, `right` or `none`; `close` is 1 to 4 or
   `null`; `ms` is the time from the trial's first frame to its answer; `plays` how often it was played; `rate` frames
   drawn against frames due; `counted` the two sides' worst block figures. `sitting` is a random string of 16 hex
   characters from `crypto.getRandomValues`.

**Part B is done when:** a whole sitting driven by a test (with the count's clips shortened by a test hook to 24 frames
and the trials' to 2 seconds) saves a file whose fields are exactly the list, in a test that reads the download; the
same `order_seed` gives the same order and sides; a refused side leaves its trial out and the file says so; the
page's text, attributes, title and console during a sitting hold no name of a profile, effect, draft or file and no
intensity (the test lists them from the set and the profiles); no request leaves the page (as `ui.test.mjs` checks)
and nothing is stored in `localStorage`, `sessionStorage` or IndexedDB; at 390 by 844 and 320 by 568 nothing scrolls
sideways, the two clips are stacked and every control is at least 40 pixels high; no console errors.

## For the orchestrator's look

Under `docs/reports/WB-17/`, at most 150 KB each: the page before the first trial, a trial, and the save, at 1280 by
800 and 390 by 844, and a saved file from the driven sitting. They show the page and the photograph only.

Flashing: every clip is counted before it is shown, and the guard runs while it plays. The made-up flashing side is
only counted, never shown to a person.

## Report

`docs/reports/WB-17.md`, on the order's branch, in the builder's fixed form with the full tables, one section a part.
