# WB-46: save a video, or a picture, with the original beside it

> **Status 2026-12-06:** written by the main session from a fact-finder's reading of the page, then read by a reader
> the same day: its findings are written in. Done 2026-12-06: merged into the
> session branch at af3e772. The builder's last message is the record.
> **2026-12-06:** for a builder. A small job: no report file. Your last message is the record.

**Branch:** `wb-46`, from the commit this order is on.

**Why.** The main session's call among the owner's picks of 2026-12-06 (`docs/PLAN.md`): a file that shows the
original and the changed picture together is what a person shows to someone else.

## What it does

A tick box in the Save panel (`#saving`, `web/index.html` lines 87 to 106), `#save-beside`, off at first and not
remembered, with the words "With the original beside it (original on the left)". With it ticked, a saved video and a
saved picture hold the original on the left and the changed picture on the right, each at the size chosen in
`#save-size`, with nothing between them.

### Video (`web/lib/save-video.js`)

- `saveVideo` gains an option `beside` (false when left out), and the page passes the box.
- In `drawAll`, after `counter.push` (about line 635) and where the changed bytes (`out.data`) go to `toI420` (about
  line 641), the original frame's bytes (`image.data`, the same width and height) are at hand. With `beside`, write
  both into one buffer twice as wide, the original left, and hand that to `toI420`. With `beside` off the calls to
  `toI420`, `VideoFrame` and `encoder.encode` are as they are today.
- The encoder's configuration (`chooseVideoCodec`, `videoConfig`), the WebM writer's width, the result's `{width,
  height}` and the words "cannot encode a video of W by H" (about line 684) take the doubled width.
- `onFrame` still gets the changed frame alone (`tools/page_clip.mjs` reads it).
- **Flashing.** The count is of the changed frame, as now: `out.blocks` is read before the wide buffer is made, so
  nothing changes. The page's words on a file over the limit do not change.
- **Sound** is as it is today.
- **The seam.** A 2 by 2 square of chroma at the seam mixes the original's last column with the changed picture's
  first where a half's width is odd (full size only: `sizeFor` gives even sizes). That one column is accepted.

### What fits

- A new export of `save-video.js`: `BESIDE_LIMIT = { pixels: 8912896, width: 8192 }` and `fitsBeside(width, height,
  limit = BESIDE_LIMIT)`, true where `2 * width * height <= limit.pixels` and `2 * width <= limit.width`. [AV1 level
  5.1, which `videoConfig` asks for above 2048 by 1152, allows 8,912,896 pixels a picture and 8192 across; say so in
  a comment with the level's source.] The real gate stays `isConfigSupported`: a size that fits by this rule and that
  no codec takes fails as a save does today.
- `showSaveSizes` (`web/app.js` about line 1276) takes the limit into account while a video is loaded and the box is
  ticked: it leaves out every height, "Full size" among them, whose doubled picture does not fit. If the chosen size
  is left out, the largest that fits is chosen and a new line under the box, `#save-beside-note` (hidden when
  empty; not `#save-note`, which every draw hides, and not `#save-video-note`, which holds the standing words), says
  "With the original beside it, the largest size this video can be saved at is N pixels high." If none fits, the box
  is unticked and disabled with "This video is too wide to save with the original beside it."
- The box's change handler calls `showSaveSizes` again (today only `show()` does, about line 1476). A picture has no
  such limit.
- For the test, `window.sensorium` or a query parameter is not added: the test reaches the rule by importing
  `fitsBeside` in the page (`page.evaluate` with a dynamic `import('./lib/save-video.js')`) and, for the panel,
  `showSaveSizes` reads the limit from one place a test can replace before the box is ticked (for example a
  module-level `let besideLimit = BESIDE_LIMIT` with an exported setter in `save-video.js`). Say in your last message
  how you did it.

### Picture (`#save`, `web/app.js` about line 2104; `encodePicture`, `web/lib/image.js` line 31)

- `encodePicture` gains an option `beside`: the original as an `ImageData` of the same width and height as the
  changed picture. Each half is scaled alone to the chosen size and the two are then set side by side (scaling one
  wide canvas would smear the seam).
- The original is taken in the same step as the changed picture, with nothing awaited between the two: for a still,
  the picture the page was given; for a video or the camera, the frame the changed picture was drawn from. If the
  page does not keep that frame, read it back from the texture the last draw uploaded, or redraw both from one grab,
  and say which you did. A later frame beside an earlier one is a fault.
- The left half is opaque: where a picture has see-through parts, they are drawn as the page draws them under the
  changed picture (say in your last message what that is).

## Checks (in `web/tests/save-video.test.mjs` and `web/tests/save-panel.test.mjs`, or a new file beside them)

1. The disc clip (160 by 120) saved through the page with the box ticked decodes (`decodeWebm` in `savetools.mjs`,
   which gains a helper that crops a half out of a decoded frame; add `savetools.mjs` to your files) to 320 by 120
   with the same frame count as without the box. Each frame's right half is the frame saved without the box and its
   left half is the input's frame, both within the mean allowance the file's tests already use (3 levels,
   `save-video.test.mjs` about line 108), leaving out the two columns at the seam.
2. The flash figures of the two saves are equal. Read them by calling `saveVideo` in `page.evaluate`, as
   `tools/page_clip.mjs` lines 237 to 265 does.
3. A PNG picture saved with the box ticked is twice as wide; decoded, its left half equals the input's pixels and
   its right half the pixels of the picture saved without the box, exactly at full size.
4. `fitsBeside`: true for 1920 by 1080 and 2560 by 1440, false for 3840 by 2160 and for 4200 by 400. In the panel,
   with a limit replaced by a small one, a size that no longer fits is not offered, the largest that fits is chosen
   and the line says so; unticking brings the sizes back and empties the line.
5. With the box not ticked, the existing save tests pass unchanged.
6. The quick tests of `CLAUDE.md`; CI on your head, the whole run, read by you. A failed job is not run again.
7. One frame of a saved side-by-side video of the test video on the LSD draft at 0.75, for the main session, as a
   JPEG under 400,000 bytes in `docs/reports/WB-46/`. Look at it yourself first.

## Files

`web/lib/save-video.js`, `web/lib/image.js`, `web/app.js` (the Save panel's handlers, `showSaveSizes`, the `#save`
handler), `web/index.html` (the box and its line), the style file if the line needs it, the save tests and
`web/tests/savetools.mjs`, `web/README.md` (the Save bullet about line 541 and "Saving a video" about line 881),
`docs/TESTS.md`.

Two other builders are at work at the same time. One adds a fold inside `#what` under the picture (WB-45). One adds
a button to `#stage-tools` and an option to `Session.frame`, and may touch the call `session.frame(...)` in `drawAll`
two lines above your change (FX-47): keep your change there to the lines after `counter.push`, and leave `show()`
alone but for nothing at all (call `showSaveSizes` from the box's own handler). Do not edit a profile, `CLAUDE.md`,
`docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.
