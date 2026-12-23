# WB-68: the page recovers when the device takes its graphics away

> **Status 2026-12-23:** written, not started.

**Branch:** `wb-68`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours.

## Decides

A browser may take a page's WebGL context away: on a phone when another app needs the memory, on a computer when the driver restarts.
The picture is then black for good, the page says "the video is larger than this browser's graphics limit of null pixels on a side", and
only a reload helps, which loses the visitor's own file. Reproduced on 2026-12-23 with `WEBGL_lose_context`. A page may
also lose it to itself: Chrome keeps 16 contexts and takes the oldest. That failed a CI run the same day (`receding.test.mjs`, test 7);
the tests' browser now keeps 128 (`BROWSER_FLAGS` in `web/tests/support.mjs`), so nothing is owed there.

## Files

May touch: `web/lib/gpu.js`, `web/lib/api.js`, `web/lib/render.js`, `web/lib/prepare.js`, `web/lib/save-video.js`, `web/app.js`,
`web/rate.js`, `web/lib/sitting.js`, `web/index.html` and `web/style.css` for the message, `web/tests/lost-graphics.test.mjs` (new), `web/tests/support.mjs` and
`pagetools.mjs`, `docs/page/rendering.md`, `web/README.md`, `docs/reports/WB-68.md` and its folder.

May not touch: any effect in `web/effects/`. If one keeps a texture that cannot be made again from outside it, stop and report which.

## Do

1. Handle `webglcontextlost` on the page's canvas: prevent its default, stop drawing, keep the last picture on show if the browser
   allows, and say in one plain line that the device took the graphics back and the page is waiting.
2. On `webglcontextrestored` make the programs, pool, renderer, session and what was made ready again, and draw. The same file or
   camera, place in the video, profile, version, slider, course and choice on flashing are kept. Trails and other memory start
   afresh. The flash guard is treated as after a move in the video (`jump()` in `web/lib/guard.js`), not reset, and is fed no frame of a
   lost context.
3. If no restore comes in three seconds, the line has one button, "Start again", that makes a new canvas in the old one's place and
   goes on as in 2. If the browser refuses a new context, the line and the button stay. The page never reloads by itself.
4. A save that was running stops, says so, and leaves no broken file. Sound goes on or stops with the picture as a pause does: choose
   one and write it down.
5. `gl.getParameter` gives `null` on a lost context. No message anywhere may be built from that: the API (`window.sensorium`) throws an
   error that says the graphics were taken away. Its next call works once they are back, and makes a new canvas itself if no restore
   has come.
6. The rating page draws both sides live and counts on the same context (`web/lib/sitting.js`). A read from a lost context gives zeros
   with no error, so a count could be wrong and say nothing. A clip's frame throws on a context that is lost, or was given back since
   the clip began, and the page plays or counts that clip again from its first frame.

## Done when

- `node --test web/tests/lost-graphics.test.mjs` holds, each with `WEBGL_lose_context`:
  - lost and given back while a chosen video plays, on a still picture, with the eyes held shut (psilocybin's draft), and with the
    DMT draft at 1: after the restore `data-draws` goes up and the picture is not all zero, with the same file, profile, version and
    slider. Wait up to 30 seconds, since every program is made again in software, and print the time it took;
  - lost and never given back: the line and the button show, and pressing it draws again;
  - lost during a save: the save says it stopped, no file is offered, and a second save works;
  - lost between two calls of the API: the first call after the restore gives the pixels it gave before the loss;
  - lost twice in a row;
  - on the rating page, lost while a clip is counted: the count is the one it gives with no loss.
- Each fails without the change: say how you saw that.
- `node --test` on `page`, `ui`, `opening`, `prepare`, `save*`, `camera*`, `rate*` and `phone` in `web/tests/`, and the quick Python tests in `CLAUDE.md`,
  "Checks". CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`, with one picture of the message at phone size. Say what was tried in a real browser with a real
graphics card (nothing, unless you had one), and what one person should do on a phone to try it.
