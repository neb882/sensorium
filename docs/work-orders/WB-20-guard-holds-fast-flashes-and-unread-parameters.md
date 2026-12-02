# WB-20: the guard holds fast and large flashes, and a parameter the page does not draw is marked

> **Status 2026-12-02:** written, not yet read; the orchestrator reads it before it is built. Asked for by the
> orchestrator on 2026-12-02 from a review of the whole project by a reviewer that did not build it.

Two parts on two branches, built side by side (their files do not overlap but for `web/README.md` and `CLAUDE.md`,
which the lane settles at the merge):

- **Part A**, `wb-20a-guard-fast-flashes`, from `lane-page`: the guard. For a builder at high effort on the strongest
  model, since it touches the flash count and the guard.
- **Part B**, `wb-20b-unread-parameters`, from `lane-page` once WB-16 is merged into it (both change `web/app.js`): the
  mark. For a builder on the smaller model.

**Budget:** one long sitting each. No download.

## Part A: the guard holds fast and large flashes

### Decides

Whether the page's live guard keeps what it shows at 3 flashes or fewer in any second, at the frame rates screens and
videos have and for swings of any size. The reviewer simulated `web/lib/guard.js` and `web/lib/flash.js` in node, with
luminance standing for the blend between input and render (not run in a browser), and found:

| Frame rate | Source, flashes a second | Worst second shown, with the guard |
|---|---|---|
| 24 | 4 | 2.5 |
| 24 | 12 | 3 |
| 30 | 15, black to white | 3.5 |
| 60 | 30 | 4.5 |
| 120 | 60 | 7 |

Why, as the lane reads `web/lib/guard.js`: the guard acts only once a block has made `ACT_BLOCK` (2) flashes in the
window, four swings already shown, and then falls over `FALL` (0.1) seconds of frame time. At 120 frames a second a fall
of 0.1 seconds is 12 frames, and a source that swings every frame shows about 12 more swings while `d` falls; while `d`
is above about 0.1 / swing, each is still a swing. `web/README.md`, "What it holds, measured", covers one swing size
(about 0.16) at 30 frames a second only.

### Files

May touch: `web/lib/guard.js`; `web/lib/api.js` (only if `clip` needs an option for the measures); new test files and
helpers in `web/tests/`, and `web/tests/guard*.test.mjs` and `web/tests/guardtools.mjs` where the guard's figures change
(say for each changed assertion what it held before, what it holds now, and why); `web/README.md` (the section "The
flash guard" only); `CLAUDE.md` (the tests' table only); `docs/reports/WB-20a.md` and `docs/reports/WB-20a/`.

May not touch: `web/lib/flash.js` (the count is the Python's and stays so), `web/lib/render.js`, `web/app.js`, any effect
module, anything under `sensorium/`, `tests/`, `tools/`, `web/profiles/`, `.github/`, `docs/PROGRESS.json`.

### Do

1. **Measure first, in the browser,** through `clip(profile, { guard: true })` on a flat input, with the made-up square
   effect of `web/tests/guardtools.mjs` (a test may add a stronger one at test time, marked `flicker` and only counted),
   10 seconds at each frame rate 24, 30, 60 and 120, sources at 2, 4, the frame rate's quarter and its half flashes a
   second, and three swing sizes: about 0.16 of luminance (as now), about 0.5, and black to white. Count the drawn frames
   with `sensorium.flash.count` through a Python helper, as WB-10 did, and give the worst second without and with the
   guard. This is the table "before".
2. **Change the guard so that the worst second shown is 3 or under in every case of the table.** The lane's starting
   design, to be measured and changed if it does not hold: act on swings rather than flashes (any one block has made
   `ACT_SWINGS` swings in the window, 3 to start with, one and a half flashes), and fall to 0 within `FALL` seconds and
   within at most 2 drawn frames, whichever is sooner, so that the fall's own frames cannot carry many swings at a high
   frame rate. Whatever the design, each constant is copied once with a comment saying what it is and that it is a guess
   nobody has rated, and the comment at the top of `guard.js` says what decides.
3. **Keep what the guard is for.** A source that does not flash (the profiles of `web/profiles/`, and a visitor's video
   that flashes by itself with no effect acting) must not be damped more than now: the existing test that a profile
   which does not flash gives the same bytes with the guard on and off keeps its meaning, and so does the test that a
   video flashing by itself is named and not blamed on the effects. Measure and report how often the new line acts on
   every profile of `web/profiles/` played over WB-15's test video for 10 seconds at 24 a second at intensity 0.5
   and 1 (`window.sensorium.testFrame`): it should be never; if it is not, say which and when.
4. **What it holds.** `web/README.md`, "What it holds, measured", is written again from the measures, one table for each
   frame rate, with the swing sizes as columns, and says what is not measured (other sizes, sources that are not square
   waves, saturated red).

### Done when

`npm test` passes here and in CI's `browser` job; `uv run pytest` still passes. Each new test is checked by breaking the
code it covers, and the report lists each break and what caught it. The tables "before" and "after" are in the report.

- At each of the four frame rates, three sizes and four source rates, with the guard the worst second of the drawn frames
  is 3 or under (`sensorium.flash.count`), asserted.
- The guard's existing tests pass, each changed one said for in the report.
- Every profile in `web/profiles/` over the test video: the guard's acts are reported, and asserted to be none if the measures allow.

Flashing: the made-up effects flash by design. They are only counted, never shown to a person; say so.

## Part B: a parameter the page does not draw is marked

### Decides

Whether a profile that sets a parameter the page does not draw is marked as the page marks a profile that needs an effect
it lacks. `widen` was listed in `web/effects.json` while `web/effects/magnification.js` ignored it, and a profile setting
it would have been drawn wrongly with no mark (WB-19 drew it). FX-17, in build, adds three parameters to
`visual-acuity-suppression` (`across`, `angle`, `place`); until they are ported they are the first case this part marks.

### Files

May touch: every module in `web/effects/` (only to add the field of step 1); `web/app.js` (the mark); `web/lib/api.js`
and `web/lib/profile.js` only if the mark's test of a profile lives there; new test files and helpers in `web/tests/`;
`web/tests/ui.test.mjs` and `web/tests/phone.test.mjs` only where the mark's words change what they read; `web/README.md`
(the section on effects and "Adding an effect"); `CLAUDE.md` (the tests' table only); `docs/reports/WB-20b.md` and
`docs/reports/WB-20b/`.

May not touch: any module's shader or arithmetic, `web/lib/guard.js`, `web/lib/flash.js`, `web/lib/render.js`,
`web/effects.json`, anything under `sensorium/`, `tests/`, `tools/`, `web/profiles/`, `.github/`, `docs/PROGRESS.json`.

### Do

1. **Each module says what it draws.** A field `draws`, the list of the parameter names the module reads, in the order
   of `web/effects.json`. The lane's reading of WB-19's `magnification` is `['zoom', 'widen']`.
2. **The mark.** A profile (from the list or a file) that sets a parameter of an effect the page has away from that
   parameter's default, at any intensity (its curve's points, or a wave), where the parameter is not in the module's
   `draws`, is marked as a profile needing an effect the page lacks is marked today (the entry in the list, and the
   words when it is chosen), naming the effect and the parameter. A parameter left at its default, or not given, is not
   marked. A single effect chosen from the list with a parameter not drawn shows that parameter's slider disabled, with
   words saying the page does not draw it yet.
3. **The test that holds it.** A test reads `web/effects.json` and every module, and fails when an effect with a module
   lists a parameter that is not in that module's `draws` (and when `draws` names a parameter `effects.json` does not
   have). Since `draws` is written by hand, a second test holds it honest: for each effect and each parameter in `draws`,
   a render on `scene` with every strength parameter at the top of its range and that parameter moved from its default to
   another value in its range (at a time where time matters, 0.25 seconds, on a clip for effects with memory) differs
   from the render at its default somewhere. Where a parameter cannot show that way (a parameter that changes nothing
   while another is at a value, for example `pivot` of `contrast` at `amount` 0, which strength at the top avoids), the
   test names it with its reason.

### Done when

`npm test` passes here and in CI's `browser` job; `uv run pytest` still passes. Each new test is checked by breaking the
code it covers (a `draws` missing a parameter, a `draws` naming a parameter the module ignores, a module that stops
reading one), and the report lists each break and what caught it.

- A profile written at test time that sets a parameter not in its module's `draws` (made by a test that adds a parameter
  to the page's copy of `effects.json` through `page.route`, as `extratools.opener` does) is marked in the list and says
  why when chosen; the same profile with that parameter at its default is not marked.
- Every profile in `web/profiles/` is unmarked today (or, if FX-17 has merged and the page lacks its parameters, marked
  for exactly those: say which).
- At phone widths the words fit (`phone.test.mjs`'s rules); no console errors; no request leaves the page.

Flashing: nothing here changes what is drawn. Say so.

## Report

`docs/reports/WB-20a.md` and `docs/reports/WB-20b.md`, each on its branch, in the builder's fixed form with the full
tables.
