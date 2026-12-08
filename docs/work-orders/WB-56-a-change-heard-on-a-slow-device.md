# WB-56: a change of the sound heard on a slow device

> **Status 2026-12-08:** written by the main session from HK-23's report.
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
- So an answer that takes longer than about 0.245 seconds, from the ask to the buffer, is too late on every try. After
  8 tries `bringIn` returns without a word. `heard.serial` stays behind `made.serial`, and the change is never heard.

That time is spent in two places: the worker's crossfade and guard over the whole track, then the page's copy of it into
an `AudioBuffer`. Both grow with the video's length and both are slower on a phone. HK-23's builder reached the fault in
this container with a delay of 0.35 seconds in the worker's `switch`. No device of the owner's has been measured, so it
is not known how often a visitor meets it. It cannot be ruled out on a phone with a long video, and the owner uses a
phone.

## What to build

1. **The page learns how long a switch takes.**
   - `bringIn` measures each try's time from the ask to the buffer being ready.
   - It asks the next try that much further ahead, so that the answer can arrive in time: the lead is `LEAD` plus what
     the switch took beyond the 0.245 seconds `LEAD` already covers, with a margin. As a start (guessed): `LEAD + max(0,
     1.5 * took - 0.245)`.
   - The page keeps what it learned for later changes of the same video, so that the first try of the next change
     already asks far enough ahead. Say how it is kept and when it is forgotten.
2. **The loop rule still holds.** Where the lead would pass the end of a looping clip, `bringIn` waits for the loop as
   today (`player.js:427-431`), with the longer lead in the test.
3. **No silent end.**
   - If every try is still too late, the last try brings the track in where the video then is. It may jump, as a
     change of the course's length does (`whole`). It is never left unheard.
   - The page records that it fell back, in what the tests can read, for example a count in `soundState()`.
4. **Nothing else changes.** A switch that takes under 0.245 seconds behaves exactly as today: the same `at`, the same
   crossfade, the same samples heard.

Every figure you choose is guessed; say so in the report.

## A slow switch in a test

- Make the slow device in the test, with no change to the page or the worker for it. An init script wraps `window.Worker`
  so that the page receives each `switch` answer `D` seconds late (hold the `message` event and deliver it after a
  timer).
- Say how you made sure the wrapper catches the sound worker's answers and nothing else, and that `D` = 0 changes
  nothing.

## Checks

1. **Heard on a slow device** (fails today). Use `web/tests/sound-page.test.mjs`'s test video and a chosen clip of 30
   seconds (made in the test, as the file's other clips are). With `D` 0.4 and with `D` 0.8, change the profile while
   the video plays, at a place far from the loop (at about a third of the clip):
   - the track made last is heard (`heard.serial` equals `made.serial`) within `2 + 3 * D` seconds;
   - the change is in step with the video after it, as `changeWhilePlaying` checks today;
   - the page did not fall back, so the learned lead brought it in.

   Paste today's failing line.
2. **The learned lead is kept.** With `D` 0.4, a second change of the same video comes in on its first try (one
   `switch` asked). Count the `switch` asks in the wrapper.
3. **The last resort.** With `D` 3, longer than the clip's loop allows, the change is heard within 30 seconds, and the
   fallback count is above 0.
4. **Fast is unchanged.** With `D` 0, a change gives the same `at` as today's rule (`timeOn() + LEAD`, to within one
   frame of the poll) and one `switch` ask. The file's existing tests pass.
5. **Break checks**, each taken back after. Paste each failing line.
   - (a) The learned lead removed: check 1 fails.
   - (b) The learned lead not kept between changes: check 2 fails.
   - (c) The fallback removed: check 3 fails.
6. The quick Python tests of CLAUDE.md, "Checks", pass. So do the browser test files you touched, three times over at
   rest. Read your own CI run on your pushed commit, its conclusion and its head SHA. Never run a failed job again.

## Bounds

- **Files you may touch:**
  - `web/lib/sound/player.js`;
  - `web/tests/sound-page.test.mjs`, or a new test file if the checks would make that file's shard too long (say
    which you chose, and why);
  - `docs/TESTS.md`;
  - `web/README.md`'s lines on how a new track comes in;
  - the report.
- No change to the worker, to `compose.js` or to the guard. The loudness guard holds every sample heard, as today.
