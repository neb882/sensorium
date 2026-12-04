# WB-40: a come-down of its own, by way of black

> **Status 2026-12-04:** round 1 built on `wb-40` (`docs/reports/WB-40.md`), reviewed and merged into the session branch. Round 2, below, is with its builder.
> **2026-12-04:** designed and written by the main session. For a builder: it changes how a clip is computed, in the
> Python and in the page.

**Branch:** `wb-40`, from the commit this order is on.

**Why.** A come-down today is the come-up backwards (WB-38): at DMT 1 the being, the wheel, the white field, the cells,
the eyes and the veins pass in reverse. The owner's second Symmetric Vision reference does not come down that way
(`docs/REFERENCES.md`, "A second, longer Symmetric Vision DMT replication"; described): at about 162 seconds it fades to
black, and at 166 the scene is back with small shards of pink and teal over its leaves and stones, which thin out over
about 15 seconds. The DMT draft's first stage, up to 0.25, is near that picture: sharpening, shimmer, a fine mesh of
pink, green and cyan cells over the bark, and the first faint veins. So a profile may say that its come-down goes to
black and comes back low on the slider. It also ends a fault logged on 2026-12-04: eyes that grew while hidden at the
top show along the horizon on the way down. At 0.25 the draft's `eyes` is 0 and `geometry` is off.

Every figure is a guess.

## Do

1. **The profile format**: an optional key, `"comedown": {"from": 0.25, "dip": 0.12}`.
   - `from`: the intensity the picture comes back at, above 0 and under 1.
   - `dip`: the share of the come-down spent going to black and back, above 0 and at most 0.5.
   - The Python (`sensorium/profile.py`: the known keys, and a field of `Profile`) and the page (`web/lib/profile.js`:
     the allowed keys, and `parseProfile`'s return) read it and refuse the same things in the same words:
     - `comedown: must be an object with "from" and "dip"` (not an object, or either one missing);
     - `comedown: unknown key 'NAME'`;
     - `comedown.from: must be a number above 0 and under 1` (a boolean is not a number);
     - `comedown.dip: must be a number above 0 and at most 0.5`.
   - No message repeats the value given: the Python and the page print a number differently.
   - `sensorium check` prints nothing new. `docs/PROFILES.md` gains a row in its table of keys and a short section.
2. **The course of the picture.** A new function beside `course`, in `sensorium/render.py` (`course_dark`) and in
   `web/lib/profile.js` (`courseDark`), the same in both to the last bit. It takes what `course` takes and the
   profile's `comedown`, and returns an intensity and a darkness.
   - Where the profile has no `comedown`, or there is no come-down, or the intensity set is at or under `from`, it
     returns what `course` returns and a darkness of 0. It calls `course` for that, so that no figure of today moves
     and no hash moves.
   - Otherwise, with `u` the part of the come-down gone by (`u = 1 - min(max(length - seconds, 0) / fall, 1)`),
     `s(x) = x * x * (3 - 2 * x)` and `set` the intensity set, the come-down's side is:
     - `u < dip / 2`: intensity `set`, darkness `s(u / (dip / 2))`;
     - `dip / 2 <= u < dip`: intensity `from`, darkness `1 - s((u - dip / 2) / (dip / 2))`;
     - `u >= dip`: intensity `from * s(1 - (u - dip) / (1 - dip))`, darkness 0.
   - The frame's intensity is the lower of that and the come-up's side (`set` times the come-up's share), as today.
   - Steady parameters are read at the intensity set, as today.
   - Every caller of `course` for a picture moves to it: `sensorium/render.py` (`_render`), `web/app.js`
     (`frameIntensity` and `renderClipFrame`) and `web/lib/save-video.js` (`drawAll`). The sliders the page shows
     follow the picture's intensity, and `courseState` gains the darkness. `comeUp` in `web/lib/profile.js` stays.
3. **The darkness** is applied to the finished frame: its values are held to 0 and 1, multiplied by `1 - darkness`
   and then rounded. Only where the darkness is above 0, so that every other frame is to the bit what it is today.
   - Python: in `render`, before a frame is rounded to bytes.
   - Page: in `Session.frame` of `web/lib/render.js`, by a new option (`dark`, 0 where not given). It is in what is
     shown on the canvas, in what is read back and saved, and in the blocks the flash count reads. Three things there
     need care. The pass that shows the canvas draws from the frame before the last pass unless `damp` is under 1.
     The early return where every effect is off skips the last pass, and at `from` a profile's effects may all be
     off. A program keeps a uniform's last value, so every pass of a program that learns the darkness sets it.
   - `web/lib/api.js` has no course and is not touched: FX-44 changes that file.
4. **The course of the sound.** A third function beside the two (`course_heard`, `courseHeard`), the same in both. With
   no dip it is `course`. With one, the come-down's side is `set + (from - set) * min(u / dip, 1)` while `u < dip` and
   the picture's intensity after; the lower of that and the come-up's side is taken. The sound's level is not dipped.
   - It is used wherever the sound's values are read over a clip: `_at_points` in `sensorium/sound/render.py` and
     `atPoints` in `web/lib/sound/render.js`.
   - The blinks the sound follows (`view_closed` in `sensorium/effects/blinks.py`, `viewClosed` in the page) are the
     picture's, and use the picture's intensity.
   - The page's worker is sent the profile's `sound` and `effects` only (`web/lib/sound/player.js`): send `comedown`
     too. A saved video's sound is already handed the whole profile.
   - Pass `comedown` down as you see fit. The signatures of `render`, `render_sound` and `saveVideo` stay as they are,
     so `tools/page_clip.mjs` needs no change.
5. **The frame's info.** Where the page draws a frame of a course (`web/app.js`, `web/lib/save-video.js`) the effects'
   `info` gains two keys. FX-44's `geometry` reads them, and nothing else does yet.
   - A course is a come-up, a come-down or both. With neither, both keys are left out.
   - `sinceTop`: the course's own seconds (`courseSeconds`, not the video's loop time) less the come-up's length.
   - `topLasts`: the course's length less the come-up and the come-down, never under 0. With a come-up and no
     come-down it is the length less the come-up. Where the course has no length (the camera) it is left out.
6. **The DMT draft** (`web/profiles/dmt-draft.json`): `"comedown": {"from": 0.25, "dip": 0.12}` as the file's last
   key, after `sound`. Touch nothing else in the file: FX-44 changes `geometry`'s parameters in it, and the main
   session writes the draft's `about` when both are merged.
7. **The page's words.** The note under the two lists (`#rise-note`) gains one sentence where the profile has
   `comedown` and a come-down is chosen: "This profile comes down by way of black." Its other words stay.
   `web/README.md`, "The course".
8. **Tests.**
   - Python (`tests/test_render.py` and the sound's test file):
     - `course_dark` at the come-down's start, a quarter of the dip, half of it, its end and the clip's end, and
       `course_heard` at the same five;
     - with no `comedown`, with no come-down and with `set` at or under `from`, the two equal `course` and 0;
     - a render with `comedown` of a clip whose dip's middle falls on a frame (4 frames a second, 3 seconds, a
       come-down of 2 seconds, `dip` 0.5: the frame at 1.5 seconds): that frame is black, and the frame at a quarter
       of the dip is half the light of the same frame rendered without the darkness, within a level;
     - the last frame is the input where `length` is given as the last frame's own time, as the test of `--fall`
       already does. It guards intensity 0: break the code it covers, with `PYTHONDONTWRITEBYTECODE=1` set, and see
       it fail (`CLAUDE.md`, "Checks");
     - a profile without `comedown` renders as before: the hashes on record hold;
     - the four refusals.
   - Page:
     - `courseDark` and `courseHeard` equal the Python's at 50 times of a clip, the Python's printed with `repr` by a
       short script beside `web/tests/render_at.py`;
     - the four refusals join `REFUSALS` in `web/tests/profile.test.mjs`;
     - a frame at the middle of a dip is black, and a frame at a quarter of it and one after it are within 2 levels
       of the Python's frames at the same times, for a profile of effects the Python has
       (`tests/profiles/example.json` with a `comedown` added in the test), drawn the way
       `web/tests/come-up.test.mjs` draws a frame of a course;
     - with every effect off at `from` (a profile whose curves are 0 under 0.3) the second half of the dip is
       still dark;
     - after a dark frame, the page's compare-with-the-original view is not dark;
     - the info: an effect registered for the test (`window.sensorium.register`) sees `sinceTop` and `topLasts` in a
       course with a length, `sinceTop` alone on a course with no length, and neither with no course;
     - the note's new sentence shows with `comedown` and a come-down chosen, and not with the come-down at None.
   - Sound: the page's track equals the Python's over a come-down with a dip, within 1e-5, as
     `web/tests/sound-page.test.mjs` compares the two for a course without one (`docs/drafts/ketamine-7.json` with a
     `comedown` added, as other tests add a key to it).
   - `docs/TESTS.md`: the rows of the files touched.

Do not edit `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`. Say in the report what `CLAUDE.md`
should say.

Three other orders run beside this one. FX-44 changes `web/effects/geometry.js`, `web/lib/api.js`,
`web/tests/geometry.test.mjs` and `web/tests/draft-dmt.test.mjs`. FX-45 changes `web/effects/apparitions.js` and
`web/effects/projections.js` and adds `web/lib/follow.js`; it relies on `Session` calling `observe` for every frame
of an effect that is off, so keep that. FX-46 changes the two files of `visual-disconnection`. Touch none of those
files.

## Checks

- One clip: the whole forest clip (CC0, <https://archive.org/details/postfire15years>; `curl -sSL -o out/clips/forest.webm
  https://archive.org/download/postfire15years/postfire2.webm`, 96,350,004 bytes, 30 seconds, no part of it committed)
  through `node tools/page_clip.mjs --profile web/profiles/dmt-draft.json --video out/clips/forest.webm --intensity 1
  --rise 10 --fall 10 --height 360 --frames out/wb-40/frames --out out/wb-40/dmt.mp4`. About 15 minutes in software.
- Two strips from its frames, made with ffmpeg's `tile` or a short script, each frame labelled with its time, and
  committed in `docs/reports/WB-40/` as JPEGs under 400,000 bytes each:
  - a frame every tenth of a second from 20.0 to 21.5: the top at 20.0, half dark at 20.3, black at 20.6, the scene
    coming back from 20.7 and whole at 21.2;
  - a frame a second from 19 to 30: the top, the dip, then the scene with a fine coloured mesh over the ground and
    no eyes, thinning to the input at 30.
- The clip's flash count and loudness figures, as `page_clip.mjs` prints them, in the report. Flashing is measured and
  reported, never capped.
- Look at every picture you make. The report says what each shows, in plain words, and not whether it is plausible.
- The tests you touched, the quick tests of `CLAUDE.md`, and CI on your head.
- `docs/reports/WB-40.md`.

## Round 2: three tests the darkness lacks

> **2026-12-04:** written by the main session from a reviewer's breaks of round 1. For the same builder, on the same
> branch, which first takes in the session branch (`git merge origin/ccr-3336c323-o8d9o0`: it holds round 1 and FX-44).
> Small. No code of the page or the Python is expected to change.

A reviewer broke round 1's code and ran its tests. It found no wrong pixel and no broken rule. Three breaks went
unnoticed, each in something a person would see or hear:

1. **The darkness under the flash guard** (`web/lib/render.js`, the blend pass). With "Reduce flashing" chosen the
   guard damps a frame (`damp` under 1), and the darkness is then in the blend. Setting `uDark` to 0 there failed no
   test. A test in `web/tests/come-down.test.mjs`: `Session.frame` at the dip's middle with `damp` 0.5 is black on the
   canvas and in what is read back, and at a quarter of the dip both are the undarkened blend times the darkness,
   within 2 levels.
2. **The darkness in what is read back and saved.** The page tests read only the canvas. Leaving `dark` out of
   `save-video.js`'s call, or out of the pass that fills the result, failed no test. One test that saves a short video
   of the test clip with a `comedown` (as `web/tests/save-video.test.mjs` saves one, at its smallest size), and finds
   the frame at the dip's middle black in the saved file and its last frame the input within the encoding's own
   floor. And in the test of item 1, the bytes `frame` returns with `read` true are compared as well as the canvas.
3. **The blinks' view follows the picture and not the sound** (`view_closed`, `viewClosed`). Making it ignore
   `comedown` failed no test: `docs/drafts/ketamine-7.json` has no `blinks`. A Python test with a profile that has
   `blinks` and a `comedown`: over the dip, `view_closed` equals the value read at `course_dark`'s intensity and
   differs from the value read at `course_heard`'s. The page's `viewClosed` equals the Python's at the same points,
   within 1e-9.

Each test is proved by the reviewer's break of the code it covers, restored after. The report gains a section for
round 2 with the breaks and the CI result on the head.

Checks: the tests touched, the quick tests of `CLAUDE.md`, CI on your head.
