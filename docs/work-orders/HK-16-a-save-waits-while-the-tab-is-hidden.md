# HK-16: a save waits while the tab is hidden

> **Status 2026-12-08:** built and merged into the session branch (b91853d; CI green on 74bb46f). Not tried in a real hidden tab. Written by the main session after the owner's report, with a reader's eight findings written in.
> **2026-12-08:** for a builder. A small job: no report file. Your last message is the record.

**Branch:** `hk-16`, from the commit this order is on.

**Why.** The owner's word of 2026-12-08: "it seems like the chrome tab has to be active or the video stops rendering
during saving". "Save video" steps through a chosen video with `video.requestVideoFrameCallback` and
`requestAnimationFrame` (`web/lib/save-video.js`: `VideoFrames`, its `grab`, `seek` and `play`). A browser calls
neither while the tab is hidden. Three things then go wrong:

- `play` (near line 483) pauses the save's video only inside the callback that presents a frame. Hidden, nothing
  pauses it: it runs on to `ended`, which the save reads as the end of the clip (a short file that says "done"), or
  its `STALL` timer ends the save with "the video stopped giving frames while it was being saved".
- `seek` (near line 401) hears `seeked` while hidden but may never be told of the frame. `SETTLE` runs out, the move
  is tried three times and the save ends with "The browser kept skipping frames of this video" (near line 935).
- A save of the test video (`TestFrames.next`, near line 700) waits on a timer for each frame. A hidden tab holds
  such timers to one a second and later one a minute, so the save crawls. `VideoFrames.open` (near line 368) counts
  20 timers as half a second and takes about 20 seconds hidden.

**What to build.**

- **A save waits while the page is hidden** (`document.hidden`), for a chosen video and for the test video alike.
  One shared wait in the save code, which `open`, `seek`, `play`, `grab` and `TestFrames.next` use:
  - When the page turns hidden, the save pauses its own video at once and clears the timers of the move or play under way.
  - When the page is shown, the save does the move or play that was under way again from the start, with fresh
    timers. A frame the browser presents late from before the hidden stretch is refused as a late frame already is
    (`wanted`, HK-06 and HK-14).
  - No timer counts hidden time, and no error is raised for it.
- **Stop still stops.** The save's `signal` is read today only in `drawAll` (near line 845), after a frame comes
  back. Pass it into `VideoFrames` and `TestFrames`, so that a save waiting for the tab ends as a stopped save does
  (`Stopped`) when the signal fires. The page then shows its `stopped` box as now, in place of the waiting sentence.
- **The page says it is waiting.** `saveVideo` takes a callback, for example `onWait(waiting)`, called once when the
  wait starts and once when it ends. `web/app.js` gives it the guard `onProgress` has (`state.saving !== controller`).
  On the first call the status line `#save-video-status` holds a plain sentence, for example "Saving waits while this
  tab is in the background. Come back to this tab and it goes on." On the second it holds the progress text it held
  before, put back at once. The line is a `role="status"`, so write it only on those two changes.
- **The panel says so beforehand.** `#save-video-note` (`web/index.html`, near line 106) gains one short sentence:
  the tab must stay in front while a video saves, and a save waits while it is not. It shows for the test video too.
- **The waits can be set by a test.** `saveVideo` takes the two waits (`STALL`, `SETTLE`) as a parameter the page
  never sets. They are module constants today and no test reaches them.

**Bounds.**

- A save that was hidden for a while gives the same file as one that was not: the same number of frames, each frame
  once, and the sound in step with the picture.
- A save in a tab that stays shown behaves as now, with the same errors after the same waits.
- Nothing is sent anywhere, and no script comes from another site.

**Checks.** One new page test file in `web/tests/`, with a row in `docs/TESTS.md`. Use `discClip` and `loadClip`
(`savetools.mjs`), not the test video, except in check 5. `saveAndWait` clicks and waits for a state other than
`saving`, so the hidden saves need a wait of their own. Decode files with `decodeWebm`.

1. **Hidden while it plays through.** A save called with short waits is hidden when its progress reaches about frame
   20 of 48, held hidden for longer than the stall wait given, then shown. It ends with no error. Its file has as
   many frames as a save of the same clip never hidden, and frames 0, 24 and 47 are within 3 levels of that save's
   (the bound the save tests already use between a file and the page's own render).
2. **Hidden during a move.** The same, hidden at a moment the save is in `seek` (the start of a save is one), held
   for longer than the settle wait given.
3. **Break check.** With your change taken out, check 1 fails with the stall error or a short file, and check 2 with
   the skipped-frames error or a short file. Say which in your last message.
4. **Through the button.** A save started with `#save-video` and hidden for 2 seconds: `#save-video-status` holds the
   waiting sentence while hidden, and the progress text again as soon as the page is shown.
5. **Stop while hidden.** A save started with the button, hidden, then stopped with `#save-video-stop`: the `stopped`
   box shows, no file is offered, `#save-video-stop` is hidden and `#save-video` can be pressed again. Do this once
   with a chosen clip and once with the test video.
6. `#save-video-note` holds the new sentence (`video.test.mjs` line 73 matches other words of the note: keep them),
   and `web/README.md`, "Saving a video", has a bullet that says a save waits while the tab is hidden.

**How a test can hide the page.** Headless Chromium does not stop the two callbacks for a page that is only behind
another. A test puts its own `document.hidden` and `document.visibilityState` in place, sends `visibilitychange`, and
holds back the page's `requestAnimationFrame` and `requestVideoFrameCallback` callbacks until it shows the page again.
The real video keeps playing under such a test unless your change pauses it, which is what checks 1 and 3 lean on.

**Known limit, to write into the README bullet.** A real hidden tab does more than the test can fake: it slows
timers and may pause a video by itself. The test proves the save's own waiting, not every browser's behaviour.

**To report in your last message.** What a real hidden tab does on your change, if you could try one (a second tab in
a headed browser is the real case), or that you could not.
