# WB-17: the rating page

> **Status 2026-12-03:** sent to a builder on 2026-12-03, its branch line brought up to date, and the third comparison of `docs/RATING.md` changed to bold against faint. Earlier, 2026-12-02: written, read by `sn-reader` (who measured the counts and renders in the test browser and the
> Python), and rewritten after the read: the set file and the saved file now have their shapes, the seeds and the
> Python's count are stated, a clip never skips a frame, and the timings are the measured ones. Asked for by the
> orchestrator on 2026-12-02. The design is `docs/RATING.md`: read it whole first; this order says how the page builds
> it and where it had to choose.

**Branch:** `wb-17-the-rating-page`, from `ccr-3336c323-o8d9o0` (since 2026-12-03: the page lane has stopped, and WB-16 is on the session branch). **Worktree:** given in the brief.
**For:** two builders, one after the other, on one branch: part A (the frames, the set and the count before a clip is
shown) by a builder at high effort on the strongest model, then part B (the page and the file) by a builder on the
smaller model. **Budget:** one long sitting each. No download.

## Decides

Whether a rater can sit one blind set of comparisons in the page, with no clip shown before its flashing is counted,
and save one file of their choices on their own device, with nothing sent anywhere.

## Where this order chose (the orchestrator may change each)

- **Two scenes, one photograph.** `docs/RATING.md` asks for 2 scenes and names one photograph. They are two pans of
  `web/photo.png` (512 by 288), at 480 by 270, 12 seconds, 24 a second, `u = t / 12` with `t = i / 24` for frame `i`
  of 288, no disc:
  - `rise`: `frame_at` of `tools/make_test_clip.py` exactly, with `u` (the slide up and the 5 percent enlargement);
  - `across`: the same arithmetic in the same order of operations, with `centre_x = src_w / 2 + (u - 0.5) * SLIDE *
    view_h0` and `centre_y = src_h / 2`. On this photograph neither leaves the picture (the reader measured the reads
    at 12.6 to 488 of 511 across and at most 285.8 of 287 down).
- **A clip never skips a frame.** In software two sides take 82 to 112 ms a frame against 41.7 ms at 24 a second
  (measured), and `ketamine.json` keeps earlier frames (tracers), so a clip that skipped frames would show pixels that
  were never counted. So each side's frames are drawn in order, each one once, no faster than 24 a second: on a slow
  device the clip plays slower than real time, and `rate` (frames drawn a second against 24) says so. The count is of
  exactly the frames shown. No test asserts a rate; on CI and the cloud machine it is about 0.35 to 0.7. Whether clips
  must instead be made ahead by the Python is the orchestrator's call after a measure on the owner's devices
  (`docs/RATING.md`, "When the design changes").
- **The count takes about 2 to 3 minutes** for the ketamine set in software (measured: 9 to 20 seconds a clip of 288
  frames, 10 clips), not the 6 to 12 the first version of this order guessed. The page counts every clip of the set
  before the first trial, with a bar of progress. The count does not wait on an animation frame or a timer for each
  frame (a hidden tab would stall it); it yields to the page every 12 frames for the bar.
- **Profiles by file and hash.** The set names profiles in `web/profiles/` with the sha256 of each file's bytes when the
  set was made. Any later change to a file, its words included, refuses the set until the helper is run again: that is
  intended. A variant "without colour-suppression" is the named profile with that effect removed.
- **Intensity** 1 in the first set (the bold line, 2026-12-03). A side may carry its own `intensity`, which stands over
  the set's: the third comparison is the same draft at 1 against it at 0.5.

## The set file

`web/rate/sets/ketamine-1.json`, written by part A's helper (`web/tests/make_set.py`, `run(argv)`), read by part B:

```json
{
  "format": 1,
  "name": "ketamine-1",
  "substance": "ketamine",
  "intensity": 1.0,
  "seed": 0,
  "frames": 288,
  "fps": 24,
  "size": [480, 270],
  "photo": {"file": "photo.png", "sha256": "..."},
  "profiles": {"ketamine-draft": "sha256 of web/profiles/ketamine-draft.json", "...": "..."},
  "scenes": ["rise", "across"],
  "sides": {
    "s1": {"profile": "ketamine-draft", "without": []},
    "s2": {"profile": "ketamine", "without": []},
    "s3": {"profile": null, "without": []},
    "s4": {"profile": "ketamine-draft", "without": [], "intensity": 0.5},
    "s5": {"profile": "psilocybin-draft", "without": []}
  },
  "seeds": {"s1": [null, "..."], "...": "..."},
  "python": {"rise": {"s1": {"output": 1.0, "input": 0.5}, "...": "..."}, "across": {"...": "..."}},
  "comparisons": [
    {"id": "c1", "a": "s1", "b": "s2"},
    {"id": "c2", "a": "s1", "b": "s3"},
    {"id": "c3", "a": "s1", "b": "s4"},
    {"id": "c4", "a": "s1", "b": "s5"}
  ],
  "parity": {"file": "parity.png", "scene": "rise", "side": "s1", "seconds": 6}
}
```

- Side ids are neutral (`s1` to `s5`): nothing in an id names a profile. `profile: null` is the unaltered clip (a
  profile with no effects; `clip()` takes it).
- `seeds[side]` is the list `web/tests/noise_seed.py` prints for that exact profile (the variant written to a
  temporary file first, since a removed effect moves the others' places) with render seed `seed`. Today only
  `psilocybin-draft` draws any (the reader got `[null, 90014489, null, 160772319, null, null, null]`).
- `python[scene][side]` is the Python's count of that clip: the helper's frames as a folder, `sensorium render FOLDER
  -p FILE -i 0.5 --seed 0 --fps 24`, then `sensorium.flash.count` of the output's frames and of the input's: the worst
  block's flashes a second of each.
- `parity.png` is the Python's render of `rise` at 6 seconds through `s1` (`ketamine-draft`, which keeps no earlier
  frames), made as `web/tests/render_at.py` makes a frame at a second; under 400,000 bytes (the reader measured
  228,616).
- A test set for part B's driven sitting is made by the same helper with `frames` 24 and its own Python figures for 24
  frames (`web/tests/` only, never under `web/rate/`).

## The saved file

One JSON file through the browser's download (an object address made in the page and an `<a download>`), named
`rating-<sitting>.json`, with exactly these fields and nothing else:

| Field | Value |
|---|---|
| `kind` | `"sensorium-rating"` |
| `format` | `1` |
| `set` | the set's `name` |
| `set_sha256` | the sha256 of the set file's bytes |
| `sitting` | 16 hex characters from `crypto.getRandomValues` |
| `order_seed` | a whole number from `crypto.getRandomValues`, below 2^32 |
| `basis` | `"memory"`, `"read-or-watched"` or `"rather-not-say"` |
| `parity` | `{"max": levels, "mean": levels}` of the page's render of the parity frame against `parity.png` |
| `shown_size` | `[width, height]` in CSS pixels of one clip as shown |
| `refused` | a list of `{"scene", "side", "why"}`, `why` being `"over-limit"` or `"disagrees"` (empty when none) |
| `trials` | a list, one entry a trial in the order shown |

Each trial: `comparison` (its id), `scene`, `left` and `right` (side ids), `answer` (`"left"`, `"right"` or `"none"`,
the rater's word), `chosen` (the side id chosen, or `null` for none), `close` (1 to 4, or `null`: the closeness row is
hidden when "I see no difference" is chosen), `ms` (from the end of the trial's first play to the answer), `plays`
(how often it was played), `rate` (frames drawn a second against 24, over the first play), `damped` (whether the live
guard softened either side at any time) and `counted` (`[left, right]`, each side's worst block from the page's count).

`docs/RATING.md` lists `answer` and `chosen` both: `answer` is the rater's word and `chosen` what it points at. It has
no place for refused sides; `refused` is that place.

## Files

May touch: new `web/rate.html`, `web/rate.js`, `web/rate.css`; new `web/lib/sitting.js` (part A); new files under
`web/rate/` (the set and `parity.png`, each under 400,000 bytes); `web/lib/test-clip.js` (only to take `frameAt(photo,
width, height, scene, t)` out of `makeFrame`, with the 640 by 360 test video's bytes unchanged: its tests pass as they
are); new test files and helpers in `web/tests/`; `web/README.md` (a new section on the rating page); `CLAUDE.md` (the
tests' table only); `docs/reports/WB-17.md` and `docs/reports/WB-17/`.

May not touch: `web/index.html`, `web/app.js` (a link to the rating page waits for the orchestrator),
`web/lib/render.js`, `web/lib/guard.js`, `web/lib/flash.js`, `web/lib/profile.js`, `web/lib/gpu.js`, any effect module,
`web/effects.json`, `web/profiles/`, anything under `sensorium/`, `tests/`, `tools/`, `docs/drafts/`, `.github/`,
`docs/PROGRESS.json`, `docs/RATING.md`.

## Part A: the frames, the set, and the count before a clip is shown

1. **Frames.** `frameAt` for `rise` and `across` as above, 64-bit, round half to even, as WB-15's frames are made; a
   Python helper makes the same frames.
2. **Where it draws.** `web/lib/sitting.js` makes its own graphics context on a canvas that is not in the document
   (`createGpu`), and its own api (`createApi`) on it, so that counting draws nothing the rater sees. A clip is a
   `clip()` session for one side and scene, with the side's seeds, fed `frameAt` at `i / 24` seconds.
3. **The count.** `countClip(api, photo, set, scene, side, { frames })` renders the side's frames in order with
   `blocks: true`, feeds a `FlashCounter` of `web/lib/flash.js`, and returns the output's worst block and the input's
   (the input's worst is the largest `window.input.worstBlock` over the frames, or a second counter fed the input as
   both). A side is refused, for that scene, when the effects made a block flash more than 3 times in a second with the
   worst higher than the input's (`sensorium/cli.py`'s rule: `out.over and out.worst_block > inp.worst_block`), or when
   its output figure differs from the set's Python figure by more than 0.5 (one swing). The reader measured the page
   and the Python giving the same figures for all six clips (1.0, 0.5 and 0.5). On another graphics card a difference of
   2 levels could add a swing somewhere, so this refusal can depend on the device; the file records it. Each
   `(scene, side)` is counted once: 10 counts for the ketamine set, the unaltered sides included.
4. **Parity.** The page renders the parity frame and gives the largest and mean difference from `parity.png`.
5. **The set.** The helper writes `web/rate/sets/ketamine-1.json` and `web/rate/parity.png`, and the test set of 24
   frames under `web/tests/`.

**Part A is done when:** the frames of both scenes at 0, 3, 6, 9 and 287 / 24 seconds equal the helper's, every byte,
and WB-15's test video is unchanged (its tests pass as they are); the page's frames at 0, 1, 2, 47, 48, 143 and 287
through each side of the set are within WB-03's bound of the Python's render of the helper's frames with the set's
seeds (the reader measured at most 1 level); `countClip` gives the set's Python figures within 0.5 on every side and
scene, refuses a made-up flashing side (the square-wave effect of `web/tests/guardtools.mjs`, registered at test time,
at 4 a second) as `over-limit`, and refuses a side whose Python figure in a test set was written wrongly as
`disagrees`; the counting canvas is not in the document and no visible canvas changes while counting; the time to count
one clip is measured (median of three) and reported.

## Part B: the page and the file

1. **`web/rate.html`** stands alone: its own script and style, relative addresses, `index.html`'s Content Security
   Policy line exactly, no `style="..."` attribute in the HTML. It goes through:
   - the words before the first trial: the substance asked about; that both clips are approximations and neither is
     right; the flash warning, with a tick box that must be ticked to go on; that the page's count of flashing is not
     checked against an established tester and does not look for saturated red; that nothing leaves the device; and the
     photograph's credit (title, author, CC0 1.0, address as text, as the main page gives it);
   - the optional `basis` question, with "rather not say" chosen until changed, and before it a sentence in the page's
     own words that choosing "my own memory" puts a statement about the rater into the saved file, and that the file is
     theirs to keep or hand on (no usage content of any kind: nothing about how often, how recently or how much);
   - the count of every clip with its progress;
   - the trials; then the save.
2. **A trial:** the question "Which of the two is closer to what you remember or know of" the substance; two clips side
   by side (stacked on a phone), each shown at 480 by 270 or smaller, silent, played once together from frame 0, each
   side drawn by its own `clip()` session on the counting context's api and put into its own visible 2D canvas, frame
   by frame in order, never skipping (see above); "Play again" starts both sides again with new sessions and a new
   guard; the answers "Left", "Right" and "I see no difference", usable once the first play has ended; then the optional
   closeness 1 to 4; "Next". The live guard of `web/lib/guard.js` runs on each side's frames as they are drawn. A button
   held down shows the unaltered frame of the scene in both places, as WB-16's "Hold to see the original" does, built
   again in `rate.js` (pointer, touch and keyboard, ending on `blur`).
3. **Blinding:** a mulberry32 stream seeded by `order_seed` gives the order of the 16 trials (Fisher-Yates) and, for each
   comparison and scene, a coin for which side is on the left at its first showing; the second showing swaps them.
   No profile's name, draft, effect name, file name, side id or intensity appears in the page's text, attributes
   (`data-*` and ids included), title, console, or the download's file name; every message the page shows or logs is
   generic (an error from the api, which names effects, is not passed on). The substance's own word is the one name
   the page says.
4. **Test hooks.** `window.rating` gives `register` (as `window.sensorium.register`) and the api; tests give the set and
   the profiles through `page.route`. Hash the fetched bytes (`arrayBuffer`, `crypto.subtle.digest`), not text made
   again from parsed JSON.

**Part B is done when:** a whole sitting driven by a test on the 24-frame test set saves a file whose fields are
exactly the table's, in a test that reads the download; the same `order_seed` gives the same order and sides, each
comparison and scene shown twice with the sides swapped; a refused side leaves out both showings of its trials and
appears in `refused`; the page's text, attributes, title, console and the download's name during a sitting hold none of
the whole names (`ketamine-draft`, `psilocybin-draft`, `psilocybin`, `draft`, each effect's name and title, each file
name, each side id, `0.5`), the substance's word aside; no request leaves the page and nothing is stored in
`localStorage`, `sessionStorage` or IndexedDB; the hold button works by mouse, touch (CDP touch events) and keyboard; at
390 by 844 and 320 by 568 nothing scrolls sideways, the two clips are stacked and every control is at least 40 pixels
high; no console errors.

## For the orchestrator's look

Under `docs/reports/WB-17/`, at most 150 KB each: the page before the first trial, a trial, and the save, at 1280 by
800 and 390 by 844. They show the page and the photograph only. The report shows a saved file from the driven sitting
as text, said to be made by a test; no rating file is committed.

Flashing: every clip is counted before it is shown, frame for frame as it will be shown, and the guard runs while it
plays. The made-up flashing side is only counted, never shown to a person.

## Report

`docs/reports/WB-17.md`, on the order's branch, in the builder's fixed form with the full tables, one section a part.
