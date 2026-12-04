# WB-38: a come-down, and a course that is on by default

> **Status 2026-12-04:** done. Built on `wb-38` (3568a57), report in `docs/reports/WB-38.md`, merged into the session branch at 19d95e2.
> Written by the main session at the owner's word of 2026-12-04 ("go on the come down and default course"). For a builder.

**Branch:** `wb-38`, from `ccr-3336c323-o8d9o0`.

**Why.** The page has a come-up (WB-30): the effects climb from nothing to the intensity set over the first part of a
video. Nothing brings them down again, so a video that loops snaps from full strength back to nothing. The DMT and
deliriant drafts are written so that the slider is the arc, and a visitor who never moves it sees one steady state. The
owner's second DMT reference comes down over its last 50 seconds (`docs/REFERENCES.md`, "A second, longer Symmetric Vision
DMT replication"). Read `web/README.md`, "The come-up", first: this order extends what is there.

## Do

1. **A come-down, in Python.** `render` and `render_sound` take a `fall` in seconds beside `rise`, and the command line
   `--fall SECONDS` beside `--rise`. Over the clip's last `fall` seconds the intensity goes from the intensity set to 0
   by the same curve as the climb, run backwards. Where a climb and a fall overlap, a frame takes the lower of the two.
   A steady parameter is still read at the intensity set, as in a climb. `tools/page_clip.mjs` takes `--fall` too.
2. **A come-down, in the page.** A list "Come down" beside "Come up", with the same shares (none, a fifth, a third,
   half), counted from the end. It is in the picture, in the sound the page plays, in a saved video and its sound, in the
   copied link and in what the page remembers. A link made before this order has no come-down and draws as it did.
3. **The course.** The come-up, the hold and the come-down together are the course. Its length is the video's own length
   times the smallest whole number of loops that makes it at least 30 seconds (guessed; give it a name in the code). So
   the built-in 10-second video runs one course over three loops: 10 seconds up, 10 held, 10 down, at a third and a
   third. Then the course starts again. A seek moves within the loop the video is in. The sound follows the same course
   as the picture, across the loops.
   - The camera has no end: it climbs once, as today, and has no come-down. Say so in its note.
   - A picture has no length: nothing changes for it.
   - A saved video is one pass of the video, so its course runs over its own length once. Say so in the page's words by
     the list. (Saving the whole course over several loops is not asked for here. If it turns out small, say so in the
     report and leave it out.)
4. **On by default.** For a video, the built-in one included, a first visit starts with "Come up" at a third and "Come
   down" at a third. What the visitor chooses is remembered, as today, and "None" is in both lists. The rating page and
   its sets are not touched and draw as they do today.
5. **The number beside Intensity shows where the picture is.** While a course is climbing or falling, the label shows
   the frame's own intensity and the one set, for example "0.32 of 1.00". The slider's thumb stays at the intensity set.
   While the course holds, and with no course, it shows the one number as today. A screen reader is not told on every
   frame.
6. **One small fault in Tune, seen on the owner's phone.** The tabs (Effects, Sound, Playback, Save) scroll to their
   part, and the mark stays on the tab last pressed when the visitor scrolls to another part. Mark the tab whose part is
   in view.

## What must stay true

- Intensity 0 is the input unchanged, whatever the course.
- With both lists at "None" the page draws what it draws today, and `render` without `--fall` gives today's pixels.
- The page's frame under a course equals the Python's render of the same frame with the same `rise` and `fall`, as
  `web/tests/come-up.test.mjs` holds for the climb. The page's sound under a course equals `render_sound`'s, as that
  test holds for the climb.
- Changed sound stays under the loudness guard.

## Files

`sensorium/render.py`, `sensorium/sound/render.py`, `sensorium/cli.py`, their tests; `web/lib/profile.js`, `web/app.js`,
`web/index.html`, `web/style.css`, `web/lib/save-video.js` and the page's sound files in `web/lib/sound/` as needed, `web/lib/settings.js` (the link); `web/tests/come-up.test.mjs` and the tests of the link, the memory and the first
visit; `tools/page_clip.mjs`, `tools/README.md`; `web/README.md` ("The come-up" becomes the course), `README.md` and
`CLAUDE.md`'s command list only where a command's words change (say in the report what you changed there), and the
rows of `docs/TESTS.md`. Not `web/effects/`, not `web/profiles/`: another builder is in `geometry.js` and
`dmt-draft.json` (FX-42).

## Checks

- Each item under "What must stay true" has a test. The ones that guard intensity 0, repeatability and loudness are
  checked by breaking the code (`CLAUDE.md`, "Checks").
- A test that fails without the fix for each of: the come-down in a saved video, the course over three loops of the
  built-in video (a frame late in loop 1 is on the climb, a frame in loop 2 is at the intensity set, a frame late in loop
  3 is near 0), the default on a first visit, an old link with no come-down, the label, and the tab mark.
- CI passes on your head.
- For the look check, `docs/reports/WB-38/`: one strip of 12 frames across a whole course of the built-in video through
  `dmt-draft` at 1 (JPEG, under 400,000 bytes), and one screenshot at a phone's width of the two lists and the label
  mid-climb. The report, `docs/reports/WB-38.md`, says what each shows, what the page counts for flashing over that
  course, and anything this order got wrong about the code.
