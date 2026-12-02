# WB-27: save the rendered video from the page

> **Status 2026-12-02:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`.

**Branch:** `wb-26-guard-opt-in`, after WB-26 on the same branch. **For:** the builder of WB-26. Files under `web/`,
`web/README.md`, and the lines of `CLAUDE.md` and `docs/TESTS.md` named below.

**Why.** The owner asked on 2026-12-02 for "Save video" beside "Save picture". The page cannot save a video yet
(`CLAUDE.md`, the rule "No render reaches a person ...", "Not held").

## Do

1. **A "Save video" button,** beside "Save picture", shown when a video is loaded (a visitor's own, or the test
   video).
2. **Every frame, exactly.** The save does not record the screen as it plays. It goes through the video's frames one
   by one at their own times (as the video tests' frame reads do, `requestVideoFrameCallback` after a seek), draws
   each through the render with that frame's seconds and the effects' memory carried from frame to frame (as `clip`
   does), and encodes it with WebCodecs (`VideoEncoder`) at the video's own frame rate and size. No frame is dropped
   however slow the card. Its progress is shown, and it can be stopped.
3. **A WebM file,** written by a small muxer of the project's own under `web/lib/` (no script from another site,
   `CLAUDE.md`). The video's sound goes into the file unchanged in time (decoded with `decodeAudioData` and encoded
   as Opus with `AudioEncoder`) where the browser can; where it cannot, the file has no sound and the page says so.
   The profile's `sound` list is not applied (the page ignores sound; say so in a sentence by the button).
4. **Counted before it is offered.** The save is drawn off-screen, without the guard's softening, and its flashing
   is counted over the whole clip by the page's counter (`web/lib/flash.js`) with the command line's rule: a block
   flashing more than 3 times in a second with a worst block higher than the input's, or a quarter of the blocks or
   more over 3, a larger share than the input's. A clip under the rule is offered as a download. A clip over it is
   offered only if the opt-in of WB-26 is ticked, with the warning beside the link; otherwise the page says the clip
   flashes and offers nothing.
5. **`web/README.md`,** a section on saving a video. **`CLAUDE.md`,** the same rule's "Not held" sentence: the page
   can save a video now, counted as the command line counts one (WB-27). Change nothing else there.

## Checks (few)

- A short recorded clip (the disc, 2 seconds at 24 frames a second) through `tests/profiles/example.json`: the saved
  file has as many frames as the input, at its frame rate and size, and each frame, decoded (`ffprobe` and `ffmpeg`
  in the test, as `web/tests/video.test.mjs` does), is within 3 levels on average of the page's own render of that
  frame. A clip with sound keeps its length within a frame.
- The made-up flashing effect over the limit: with the box off, no file is offered and the words say why; ticked, a
  file is offered with the warning. Break the count (offer every clip) and see the test fail.
- Stopping a save leaves no file and the page usable.
- CI runs the whole suite; run the tests of what you touched before a commit.

## Report

`docs/reports/WB-27.md`, short: the seconds a frame of the save in the test browser at 1280 by 720, and which
browsers' WebCodecs you relied on. A row in `docs/TESTS.md` for each new test file.
