# WB-56: a change of the sound heard on a slow device

> **Status 2026-12-08:** written by the main session from HK-23's report; read by a reader (eight findings, written in, with the failure made in a scratch copy and the rule tried there); a builder started on `wb-56` at 18:22; built (463407d, CI run 48136184317 passed, `docs/reports/WB-56.md`) and merged into the session branch at 19:22.
> **2026-12-08:** for a builder on the page. Page tests. One round. A small report: `docs/reports/WB-56.md`.

**Branch:** `wb-56`, from the commit this order is on.

## Why

HK-23's builder found a fault in the page and left it alone, as its order said (`docs/reports/HK-23.md`, "A finding about
the page"). While a video plays, a change of the settings makes a new track. `bringIn` (`web/lib/sound/player.js:400`)
then brings it in a little ahead of the video:

- It asks the worker for a `switch` at `timeOn() + LEAD` (`LEAD` 0.75 seconds, `player.js:34`).
- The worker crossfades the whole track and sends it back (`worker.js`, `switch`). The page copies it into a buffer.
- The answer's `from` lies about 0.5 seconds before `at` (the stretch the guard needs). If the video has passed
  `from / rate - EDGE` by then (`latest`), the answer is thrown away and the page asks again (`player.js:441-442`).
- So an answer that takes longer than about 0.24 seconds, from the ask to the buffer, is too late. The exact slack is
  0.240 to 0.245 seconds: `from` is a whole number of the guard's 5 ms blocks. It moves by up to `DRIFT` (0.03)
  because `position()` is the audio clock and `timeOn()` the video's. Where every answer is that slow, every try is
  too late. After 8 tries `bringIn` returns without a word. `heard.serial` stays behind `made.serial`, and the change
  is never heard. A wait for the loop uses up one of the 8 tries too.
- The reader made it in a scratch copy, with each `switch` answer held back:
  - on a chosen clip of 30 seconds, held 0.4 seconds, 8 asks 0.46 seconds apart all came too late and the change was
    never heard;
  - on the test video, held 0.8 seconds, the same happened over 7 asks and a wait for the loop;
  - held 0 seconds, it was heard at once on both.

That time is spent in two places: the worker's crossfade and guard over the whole track, then the page's copy of it into
an `AudioBuffer`. Both grow with the video's length and both are slower on a phone. HK-23's builder reached the fault in
this container with a delay of 0.35 seconds in the worker's `switch`. No device of the owner's has been measured, so it
is not known how often a visitor meets it. It cannot be ruled out on a phone with a long video, and the owner uses a
phone.

## What to build

1. **The page learns how long a switch takes.**
   - **What it measures:** each try that asks ahead while the video plays (not paused, not `whole`). Its `took` runs
     from the ask to the buffer being ready, including the page's copy into the `AudioBuffer` (`player.js:438-439`).
   - **What it asks next:** the next try, and the first try of later changes, ask at `LEAD + extra`:
     - `extra` is 0 where the last measured `took` was 0.24 seconds or less;
     - otherwise `extra` is `1.5 * took - 0.24` (guessed).
     - So a device whose switches are quick asks exactly as today.
   - **The cap:** the lead (`LEAD + extra`) is at most 3 seconds (guessed). On a looping clip it is also at most
     `end - FADE - AFTER - 0.1`, so that some place of the clip can take it.
   - **What is kept:** the last measure, not the largest, so a one-off slow switch relaxes at the next change. It is
     forgotten when the page's sound leaves the video (`detach()`). Paused tries and `whole` switches teach nothing.
2. **The loop rule still holds.** Where `timeOn() + lead + FADE + AFTER` passes the end of a looping clip, `bringIn`
   waits for the loop as today (`player.js:427-431`), with the learned lead in the sum.
3. **No silent end.**
   - When a try is too late and the lead is already at its cap, there is no point asking again at the same lead. So the
     page falls back at once.
   - It falls back too where the 8 tries run out, waits for the loop included.
   - **The fallback:** the page commits the last answer (the worker's `proposed`) and starts it where the video then is,
     with `restart(false)`, as `whole` does. The old track stops with its `EDGE` fade and the new one starts with its
     own, one after the other, never overlapping, as at a seek.
   - **The guard:** each track was guarded whole, and no window mixes the two. A window across the join holds the end
     of one and the start of the other. That is the exposure a seek and `whole` already have, and nothing more. Say so
     in the report.
   - The page counts its fallbacks. `soundState()` (`web/app.js`) gains one field, for example `fallbacks`, that the
     tests read.
4. **Nothing else changes.** Where `took` is 0.24 seconds or less, a change behaves exactly as today: the same `at`, the
   same crossfade, the same samples heard.

Every figure you choose is guessed; say so in the report.

## A slow switch in a test

- **Make the slow device in the test,** with no change to the page or the worker for it. The page sets
  `this.worker.onmessage` (`player.js:148`). An init script given to `openPage(..., { init })` (`support.mjs:99`)
  replaces `window.Worker` with a subclass for the sound worker only.
  - **Which worker:** match its address with `/\/sound\/worker\.js$/`. A bare `worker\.js$` also matches
    `stream-worker.js`, which the camera loads.
  - **The subclass** overrides `postMessage` to record each ask's `id` and `type`. For a `switch`, it records `at`,
    `whole` and the video's time (`window.sensorium.soundState().videoTime`) when the ask is posted.
  - **The hold:** it holds the answer to a `switch` back by `window.__delay` seconds before handing it to the page's
    handler (the native `onmessage` setter from `Object.getOwnPropertyDescriptor(Worker.prototype, 'onmessage')`, the
    handler wrapped). It can instead hold back the `switch` ask itself; say which you chose.
  - **A fixed answer time:** it can also hold every answer back so that each takes `window.__answerTime` seconds
    whatever the lead, for check 3.
- **Prove it caught the answers.** The test asserts that the wrapper held at least one answer, and that each held answer
  came at least `D` late. Otherwise a page that moved to `addEventListener` would leave `D` doing nothing. With `D` = 0,
  nothing changes.

## Checks

The tests go into `web/tests/sound-page.test.mjs`. It is in shard 3, the shortest (13 minutes on CI); a new file would
move about 30 files between shards. The 30-second clip is made in the test with `soundClip(page, { seconds: 30 })`. It
loops, as a chosen video does (WB-53).

1. **Heard on a slow device** (fails today). Change the profile while the video plays:
   - on the 30-second clip at 10 seconds of the video, with `D` 0.4 and with `D` 0.8;
   - on the test video with `D` 0.4, with the position set so that the track is made before 5 seconds of the video.
     Assert the time it was made at; a later one takes the loop's path.

   In each case:
   - the track made last is heard within `2 + 3 * D` seconds of being made;
   - it is in step with the video after it, and no more than 1.5 seconds ahead, as `changeWhilePlaying` checks;
   - `fallbacks` did not rise.

   Today's failure is `sound-page.test.mjs:203`'s "was not heard within": paste it.
2. **The learned lead is kept.** With `D` 0.4 on the 30-second clip, a second change comes in on its first try:
   - one `switch` ask that is not `whole`, counted from the second change only;
   - its lead (`at / rate` less the video's time at the ask) is above `LEAD`.
3. **The fallback.** On the 30-second clip, with every answer taking 3.5 seconds whatever the lead (above the cap):
   - the change is heard within 15 seconds of the track being made;
   - `fallbacks` rose by 1.

   Do not assert "1.5 seconds ahead" here: the fallback starts the track where the video is.
4. **Fast is unchanged.** With `D` 0, the first ask's lead is `LEAD`, within 0.03 seconds. "One ask" is asserted only
   when the wrapper measured that switch at 0.16 seconds or less, because a busy runner can take longer. The file's
   existing tests pass.
5. **Break checks.** Take each back after, and paste each failing line.
   - (a) `extra` held at 0: check 1 fails.
   - (b) The learned lead forgotten after each change: check 2 fails.
   - (c) The fallback taken out, so `bringIn` returns as today: check 3 fails.
6. **The test suites and CI.**
   - The quick Python tests of CLAUDE.md, "Checks", pass.
   - `sound-page.test.mjs` passes three times over at rest.
   - Read your own CI run on your pushed commit, its conclusion and its head SHA. Never run a failed job again.

## Bounds

- **Files you may touch:**
  - `web/lib/sound/player.js`;
  - `web/app.js`, for the one field of `soundState()`;
  - `web/tests/sound-page.test.mjs`;
  - `docs/TESTS.md`, the `sound-page` row;
  - `web/README.md`: the "When the settings change" lines (about 822-824, "0.75 seconds ahead of the video") and the
    `soundState` line (about 908);
  - the report.
- No change to the worker, to `compose.js` or to the guard.
