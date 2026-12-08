# WB-52: one follow a frame

> **Status 2026-12-08:** written by the main session from the second model's timings (reply 056, part A). Not started.
> **2026-12-08:** for a builder. A small job: no report file. Your last message is the record.

**Branch:** `wb-52`, from the commit this order is on.

**Why.** The owner saw a playing video's picture lag far behind a saved render. Reply 056
(`docs/exchange/056-the-page-on-the-graphics-card-today-and-the-misheard-speech.reply.md`, part A, section 3) measured
the cause on the owner's graphics card: every call of a follow's `at` (`createFollow`, `web/lib/follow.js`) draws a
small picture and reads it back, which holds the page for about 10 to 12 ms (measured). The session keeps one follow
(`web/lib/render.js`, near line 400). Six effects each keep one more of their own: `apparitions`, `long-shadows`,
`object-alteration`, `peripheral-information-misinterpretation`, `projections` and `twitches`. The deliriant draft
names all six and `drifting`, so it reads back seven times a frame. With five it drew 15 frames a second at 1280 and
10 at Full, where GP-12 had measured 29 (`docs/reports/GP-12.md`).

**What to build.** A frame is read back for the follow at most once, whatever the profile names.

- The six effects take the scene's move from the session's follow and keep no follow of their own. How they take it is
  yours to choose: `info.moved` as `drifting` does, or the session's total passed another way. Read how each effect
  uses its own total first (some start from a moment of their own, such as a blink or a figure's arrival), and keep
  that behaviour on top of the shared reading.
- The session makes its follow whenever the profile's list, open or `closed`, names an effect that needs one. An
  effect says so in the way `follows` and `dims` already do. A profile with only `apparitions` still follows.
- The private follows read the effect's own input, the picture after the effects before it. The shared one reads the
  frame before any effect. This moves pixels a little, and that is accepted: the scene's move is the same thing either way.
- The `?timing` line (`web/README.md`, "The size it is drawn at" and where `#timing` is described) gains a term of its
  own for the follow, taken out of "the draw". Reply 056 found the read-back term shows 0.0 while the follow's own
  read-back hides inside the draw.

**Not in this order.** Making the one read-back that is left cheaper (a read that does not hold the page, or a follow
on the graphics card). It is the next order, once this one is measured.

**Bounds.**

- Intensity 0 is the input unchanged. Renders are repeatable: the same frames, profile, intensity, seed and frame rate
  give the same pixels, in play and in a save.
- An effect that stuck to the scene before still does. A figure, a shadow, a panel or a bent thing stays on the thing
  it was drawn over while the camera pans, to within the few pixels it held before.
- A cut still ends a follow as it did (`CUT`, `MAX_GAP`, `web/lib/follow.js`), and a repeated frame (`info.repeat`)
  still gives the answer of the frame before.
- No draft file changes. No Python changes: these are page prototypes and page-only follows.

**Checks.** Each is a page test unless it says otherwise.

1. With a counter on the read-back the follow uses (`gpu.readFloats`, or a count the follow itself keeps), each of the
   five drafts in `web/profiles/` at intensity 1 reads back at most once a frame over ten frames of a moving clip.
   So does a profile that names all six effects and `drifting`.
2. A profile with only one of the six effects, for each of the six, still follows: on a clip that pans by a known
   number of pixels, what the effect draws moves with the scene. Use the tests the effects already have where they do
   this, changed to feed the shared reading, and say in your last message which tests changed and why.
3. Break check: give one of the six effects a follow of its own again, and check 1 fails.
4. Repeatability: the same clip drawn twice gives the same pixels for the deliriant draft at 1.
5. The `?timing` line shows the follow's term, greater than 0 for the deliriant draft and 0 for `ketamine-draft`,
   which names no following effect.
6. `web/README.md` says the six effects take the session's follow ("Effects that stick to the scene" and the sentence
   on "the six effects that keep their own follow"), and `docs/TESTS.md` has a row for any new test file.

**For the look.** Draw the deliriant draft at 1 on a clip that pans, once on the commit this order is on and once on
your head, the same seed (`tools/page_clip.mjs`, 640 by 360, about 12 seconds). Put frames of the two side by side at
four moments into `out/wb-52/` and commit nothing from `out/`. Say in your last message where they are and what
differs. The main session looks at them before merging.

**To report in your last message.** The milliseconds a frame for the deliriant draft at 640 by 360 on this machine,
before and after, from the `?timing` line or the test's own clock. This machine has no graphics card, so the figure is
only a direction: the second model measures it on the owner's card after the merge.
