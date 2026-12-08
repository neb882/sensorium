# HK-16: a save waits while the tab is hidden

> **Status 2026-12-08:** written by the main session after the owner's report and a read of `web/lib/save-video.js`. Not started.
> **2026-12-08:** for a builder. A small job: no report file. Your last message is the record.

**Branch:** `hk-16`, from the commit this order is on.

**Why.** The owner's word of 2026-12-08: "it seems like the chrome tab has to be active or the video stops rendering
during saving". "Save video" steps through the video with `video.requestVideoFrameCallback` and
`requestAnimationFrame` (`web/lib/save-video.js`, `grab`, `seek` and the step near line 495). A browser calls neither
while the tab is hidden. The save's stall timers (`STALL`, `SETTLE`) then run out, and the save ends with "the video
stopped giving frames while it was being saved" or with a frame missing.

**What to build.**

- While the page is hidden (`document.hidden`), a save waits. No stall timer counts the hidden time, and no error is
  raised for it. When the page is shown again the save goes on from the frame it was at.
- While it waits, the save's status line says so in plain words, for example "Saving waits while this tab is in the
  background. Come back to this tab and it goes on." A screen reader hears it once, not once a second. When the save
  goes on, the line goes back to its progress.
- The Save panel says, before a save starts, that the tab must stay in front while a video saves. One short sentence,
  where the panel's other notes are.
- Cancelling a save while the tab is hidden still cancels it.

**Bounds.**

- A save that was hidden for a while gives the same file as one that was not: the same number of frames, each frame
  once, the same pixels, and the sound in step with the picture.
- A save in a tab that stays shown behaves as now, with the same stall errors after the same waits.
- Nothing is sent anywhere, and no script comes from another site.

**Checks.** Each is a page test in `web/tests/`.

1. A save is started, the page is made hidden part-way (see below), held hidden for longer than the stall wait, then
   shown. The save ends without an error, and its file has the same count of frames as a save of the same clip never
   hidden. The pixels of three frames (first, one after the hidden stretch, last) are the same in both files.
2. While hidden, the status line holds the waiting sentence. After the page is shown it holds progress again.
3. Break check: with your change taken out, check 1 fails with the stall error or a short file.
4. A save cancelled while hidden ends as a cancelled save does, with no file and the buttons ready again.
5. The Save panel holds the new sentence, and `web/README.md` ("Save video", or where the save is described) says the
   save waits while the tab is hidden.

**How a test can hide the page.** Headless Chromium does not stop the two callbacks for a page that is only behind
another. A test may put its own `document.hidden` and `document.visibilityState` in place, send `visibilitychange`,
and hold back the page's `requestAnimationFrame` and `requestVideoFrameCallback` callbacks until it shows the page
again. Shorten the stall wait for the test in whatever way the save's tests already do; if there is none, add a
parameter the page itself never sets. `docs/TESTS.md` gets a row for a new test file.

**To report in your last message.** What a real hidden tab does on your change, if you could try one (a second tab in
a headed browser is the real case), or that you could not.
