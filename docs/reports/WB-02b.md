# WB-02b report: the video test that failed now and then

Branch `wb-02b-video-test-steady`, from `main` at `2ca0b48`. The failing test was "the settings act on the next
frame: raising vividness while paused changes the canvas, to what the effect gives" in `web/tests/video.test.mjs`,
assertion "it is the effect at that value", `223 !== 0` (CI run 46775285765).

## Reproduced

On this machine the test passed 120 of 120 runs when run alone in a loop, three loops at a time (`node --test
--test-name-pattern` on that test), and 0 of 90 with the browser's processor slowed 1x, 6x and 20x. It failed when
the same steps were run in a script (`out/repro.mjs`, not committed) with three copies at once: **3 of 120 runs**, each
with the same output, largest difference 223 levels and mean 100.86. At the moment of the read the script also
recorded that **the test's own reference frame was all zero** (black, transparent) while the page's canvas was not.
So the page drew the clip's frame and the test compared it with a blank picture.

## Cause: the test, and the same race in the page

`frameOf` in `web/tests/videotools.mjs` reads the clip's frame at 0 with a second `<video>`: it waits for `seeked`,
then draws. On a video that is already at the time it is moved to (a fresh video at 0), a draw just after `seeked`
can still give transparent pixels. Measured in a loop of 300 fresh videos at once, three loops at a time: **5 to 23
of 300 blank after `loadeddata`, and 5 to 21 of 300 blank after `seeked`.** The test then rendered a blank reference
and compared it with the page's real picture: 223 levels.

The page has the same race. `openVideo` in `web/lib/video.js` also seeks to 0 and draws after `seeked`, and the
first frame of a clip is drawn then. A blank draw there reads as every pixel 0 with alpha opaqued, so the clip's first
frame would be shown black. It was not seen in the failing runs (the page's canvas was never blank), but it is the
same fault, and the first frame is on the screen until the visitor moves.

## Fix

- **Page** (`web/lib/video.js`): after the seek to 0, `openVideo` draws the video to a 1 by 1 canvas on each animation
  frame until a pixel is opaque (up to 3 s, then it carries on as before).
- **Test tool** (`web/tests/videotools.mjs`): `frameOf` draws again until a pixel is opaque, and fails with a message
  if no frame comes in 200 tries, so it can never return a blank frame.
- **Fixed waits.** In `video.test.mjs` the 16 waits of 150 to 400 ms that stood in for "the page has drawn" (after
  loading a clip, picking the effect, filling a slider, a seek, a pause) are replaced by `draws(page)`, which reads the
  count after every draw that is waiting for its frame. The waits that remain are windows in which a test says that
  nothing is drawn, and cannot be anything else.
- **Same assumption elsewhere.** `frameOf` is also used by "the frame on show is drawn through the effect" and "the
  position slider"; both get the fix through the tool.

## Tests that fail without the fix
- "the test's own reading of a frame waits for the frame": a hook makes the next 5 draws of a video transparent;
  `frameOf` must still return an opaque frame that is not black. Without the wait in `frameOf` it fails.
- "the first frame of a clip is never shown blank": the same hook while a clip is chosen; the canvas must show the
  clip's sky, not black. Without `frameReady` in `openVideo` it fails.

Break checks, each run against the whole video file: `frameOf` taking the first draw (caught by the first test),
`openVideo` without the wait (caught by the second).

## Runs (the tree at the commit below)

| Check | Result |
|---|---|
| The reproducing script, three at once, before the fix | 3 of 120 failed, 223 each |
| The same, after the fix | 0 of 120 failed |
| `node --test web/tests/video.test.mjs`, 40 runs in a row (run while the ten `npm test` runs below were also going, for load) | `# fail 0` in 40 of 40, 25 tests each |
| `npm test`, 10 runs in a row | `# tests 253`, `# pass 253`, `# fail 0` in 10 of 10 |
| `uv run pytest` | `665 passed in 110.34s (0:01:50)` |

CI for both jobs, with the head commit, is in the summary that came with this report.

## Not done
- The page's own wait is for 3 s at most; a video that never gives a frame is drawn as it was, which is the old behaviour.
- The 2 to 7 percent figure is for this browser in software on a loaded machine. It says nothing about other browsers.
