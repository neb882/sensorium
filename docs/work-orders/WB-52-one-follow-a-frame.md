# WB-52: one follow a frame

> **Status 2026-12-08:** built and on `main` at b2ae8c3 (CI green on 7ee6599). Written by the main session from the second model's timings (reply 056, part A), with a reader's eight findings written in.
> **2026-12-08:** for a builder. A small job: no report file. Your last message is the record.

**Branch:** `wb-52`, from the commit this order is on. No draft file changes.

**Why.** The owner saw a playing video's picture lag far behind a saved render. Reply 056
(`docs/exchange/056-the-page-on-the-graphics-card-today-and-the-misheard-speech.reply.md`, part A, section 3) measured
the cause on the owner's graphics card: every call of a follow's `at` (`createFollow`, `web/lib/follow.js`) draws a
small picture and reads it back, which holds the page for about 10 to 12 ms (measured). The session keeps one follow
(`web/lib/render.js`, near line 400). Six effects each keep one more of their own: `apparitions`, `long-shadows`,
`object-alteration`, `peripheral-information-misinterpretation`, `projections` and `twitches`. The deliriant draft
names all six and `drifting`, so it reads back seven times a frame. With five it drew 15 frames a second at 1280 and
10 at Full, where GP-12 had measured 29 (`docs/reports/GP-12.md`).

**What to build.** A frame's small picture is read back for the follow at most once, whatever the profile names.

- **The six effects take `info.moved`** and keep no follow of their own. `info.moved` is the same quantity as a
  private follow's total: `createMotion().see` passes `x` and `y` through and smooths only `speed` (the reader
  checked `render.js` 406 to 411 and `follow.js` 421). Take it as `drifting` does, `info?.moved?.x ?? 0`: a direct
  `apply` in a test and `prototype.test.mjs` give no `moved`, and it then counts as 0.
- **Each effect keeps its `moved` getter,** set from `info.moved` in both `observe` and `apply`.
  `apparitions.test.mjs` (near 215) and `projections.test.mjs` (near 221 and 268) read it, including at intensity 0.
- **All six store the total at placement and draw by the difference** (`at: moved`), so only differences matter and
  nothing else changes in how a thing is placed. One place needs care: `object-alteration`'s `take` (near 233 and
  239) reads the closure's `moved` and takes no `info` today, so hand it the frame's `info.moved`. The
  `peripheral-information-misinterpretation` effect's own `see`, with its reset, is not about the total: it stays, and
  so does its `MAX_GAP` import.
- **The session already makes its follow for these effects** (`follows: true`, `Session.wantsFollow`, `render.js` 176
  to 179), so a profile with only `apparitions` follows as it stands.
- **Behind closed eyes nothing follows.** The `closed` list runs in a session of its own that is handed no frame
  (`closedPicture`, `closedInfoOf`, `render.js` 124 to 131 and 295), and its info has no `moved`. A closed effect
  therefore reads a move of 0 and its session makes no follow. That is wanted: there is no scene behind the lids to
  stick to. Today the private follows there read the closed picture itself.
- **The shared follow reads the frame before any effect.** The private ones read the picture after the effects
  before them. This moves pixels a little, and that is accepted: the scene's move is the same thing either way.
- **The `?timing` line gains a term for the follow,** "the follow N", straight after "the draw", and the draw's own
  figure no longer holds it. It is measured round `follow.at` in `frame` (`render.js` 406 to 409), taken out of
  `draw` (near 470), and set to 0 on the early return (near 423) so that its mean is never NaN. The line is built in
  `web/app.js` 462 to 485. `web/tests/draw-size.test.mjs` (126 and 146) pins the terms: change it for the new term
  and say so. `web/README.md` 669 and `docs/TESTS.md`'s row for that test list the terms too.

**Not in this order.** Making the one read-back that is left cheaper (a read that does not hold the page, or a follow
on the graphics card). It is the next order, once this one is measured.

**Bounds.**

- Intensity 0 is the input unchanged. Renders are repeatable: the same frames, profile, intensity, seed and frame rate
  give the same pixels, in play and in a save.
- An effect that stuck to the scene before still does. A figure, a shadow, a panel or a bent thing stays on the thing
  it was drawn over while the camera pans, to within the few pixels it held before.
- A cut or a frame out of order still gives a step of 0 and the total carries on (`createFollow`, near 342), and a
  repeated frame (`info.repeat`) still gives the answer of the frame before.
- No Python changes: these are page prototypes and page-only follows.

**Checks.** Each is a page test.

1. **One read a frame.** `follow.js` keeps one count of the follow's small-picture reads, shared by every follow made
   (exported for the tests, or kept on the `gpu`). A count inside each follow would miss check 3. A count of
   `gpu.readFloats` would not do: `drifting`'s `smear`, the flash count's blocks, `apparitions`' `coarseLight` and
   `projections`' wall map read for themselves. Over ten frames of a moving clip, each of the five drafts in
   `web/profiles/` at intensity 1 adds at most one to the count a frame, `ketamine-draft` adds none, and a profile
   that names all six effects and `drifting` adds one.
2. **Each of the six still sticks.** For `apparitions`, `long-shadows`, `projections` and `twitches`, the pan tests
   they have, fed the shared reading. `object-alteration` and `peripheral-information-misinterpretation` have no test
   that a drawn thing stays on a panning scene: write one each. `object-alteration` needs `blinks` in its profile to
   shut the view (`info.shut` at least 0.999), and the clip must still be panning at the blink.
3. **Break check.** Give one of the six a follow of its own again, and check 1 fails.
4. **Closed eyes.** A profile whose `closed` list names `apparitions` and whose open list names no follower adds
   nothing to the count.
5. **Repeatability.** The same clip drawn twice gives the same pixels for the deliriant draft at 1.
6. **The timing term.** Read from the timing object, not the printed line: above 0 for the deliriant draft, exactly
   0 for `ketamine-draft`. The printed line holds "the follow" after "the draw".
7. **The documents.** `web/README.md` 1448 to 1450 holds two clashing sentences on "the five effects that keep their
   own follow", one of which names `transformations`, which has none. Replace both with one sentence: the six
   effects take the session's follow. Reword the table rows that say "by the module's own follow" (`projections`,
   `apparitions`, `object-alteration`, near 1426 to 1430) and the header comments of the six effect files.
   `docs/TESTS.md` has a row for any new test file.

**For the look.** Draw the deliriant draft at 1 on a clip that pans, once on the commit this order is on and once on
your head, with `--version 0` (`tools/page_clip.mjs`, `--height 360`, about 12 seconds). No panning clip is in the
repository: make one with ffmpeg by sliding a crop across a wide synthetic picture
(`uv run sensorium synth scene`), and keep it in `out/wb-52/`. Put frames of the two renders side by side at four
moments into `out/wb-52/` and commit nothing from `out/`. Say in your last message where they are and what differs.
The main session looks at them before merging.

**To report in your last message.** The milliseconds a frame for the deliriant draft at 640 by 360 on this machine,
before and after, with the follow's own term. This machine has no graphics card, so the figures are only a
direction: the second model measures them on the owner's card after the merge.
