# WB-16: the page for first-time visitors

> **Status 2026-12-02:** written, not yet read. Asked for by the orchestrator on 2026-12-02 after the owner decided
> that the page is for first-time visitors, not a test bench. The findings are rows 2 to 4 of
> `docs/exchange/022-a-second-set-of-eyes-on-the-whole-project.reply.md` (and its section 1).

**Branch:** `wb-16-first-time-visitors`, from `lane-page` once WB-15 is merged into it. **Worktree:** given in the
brief. **For:** builder. **Budget:** one long sitting. No download. If the budget runs out, stop after a step that
passes and report.

## Decides

Whether someone who opens the page for the first time sees something happen, understands the controls without the
project's vocabulary, and finds the intensity at once on a phone. Nothing here changes how any pixel is rendered.

## What this order does not do

These parts of the orchestrator's list are outside the files this lane may change, and are left to the orchestrator:

- **Plain titles from the Python.** A `title` on each effect class in `sensorium/effects/`, printed by
  `sensorium effects --json`, held by `tests/test_web_manifest.py`. This order makes the page show `title` from
  `web/effects.json` wherever it is given, and until then a title made from the name (step 2).
- **The profiles offered.** Bringing `web/profiles/ketamine.json`'s `about` up to date (it says magnification,
  brightness alteration and stepped copies are not built yet; all three are), and putting the newest drafts of
  `docs/drafts/` into `web/profiles/` and `web/profiles/index.json` with captions that say they are drafts tuned by
  comparing renders with one artist's video and that nobody has rated them. The page offers what `index.json` lists,
  as now, and shows each profile's `about`.
- Stacking several effects by hand, saving a video, sound in the page.

## Files

May touch: `web/app.js`, `web/index.html`, `web/style.css`, `web/lib/api.js` (only if step 7 needs it); a new
`web/favicon.svg`; the effect modules in `web/effects/` only to add the one field of step 7; new test files and helpers
in `web/tests/`, and existing tests in `web/tests/` only where this order changes what they read (the first picture,
the order of controls, words): say which and why in the report; `web/README.md`; `CLAUDE.md` (the tests' table only);
`docs/reports/WB-16.md` and `docs/reports/WB-16/`.

May not touch: `web/lib/render.js`, `web/lib/guard.js`, `web/lib/flash.js`, `web/lib/profile.js`, `web/lib/gpu.js`,
any effect module's arithmetic, `web/effects.json`, `web/profiles/`, anything under `sensorium/`, `tests/`, `tools/`,
`docs/drafts/`, `.github/`, `docs/PROGRESS.json`.

## Do

1. **The first load.** The page opens on the photograph (`web/photo.png`, from WB-15) as a still picture, not on
   `sample.png`, through the first profile `web/profiles/index.json` lists, at intensity 0.5, so that something is
   plainly happening. The photograph's credit line (WB-15's words: what it is, its author and source as
   `docs/images/README.md` gives them, CC0 1.0) shows while it is on show, as WB-15 shows it beside the test video. The
   test video's button stays one click away, beside "Choose a picture or a video". If that profile needs an effect the
   page lacks, or flashes (its tick box would be needed), open with no profile and the first effect of the list whose
   module is there and which changes a still picture, at its own middle setting; say in the report which it opens on
   today. `sample.png` stays in `web/` for the tests that read it.
2. **Plain titles.** Wherever the page shows an effect's or a parameter's name to a visitor (the effect list, the
   headings of a profile's effects, the sliders' labels), it shows `title` from `web/effects.json` when the entry has
   one, and otherwise the name with its hyphens as spaces and a capital first letter (`colour-suppression` is "Colour
   suppression"). The names stay the `value`s and the ids, so profiles, the tests' selectors and `window.sensorium`
   are unchanged. A parameter without a `title` is shown the same way.
3. **No backticks.** No text the page shows has a literal backtick. Where a summary or a description from
   `web/effects.json` holds `` `word` ``, the page shows the word in a `<code>` element (built with `textContent`, never
   `innerHTML`, since profile files come from visitors). A test runs every summary and description in
   `web/effects.json` through it and finds no backtick in the page's text.
4. **The intensity under the picture.** The intensity slider (with its number) sits directly under the picture and
   its transport, inside `#stage` or right after it, before the profile's `about` and before the effects' controls,
   at desktop and phone widths. On a phone of 390 by 844 with a profile chosen, its top is inside the first screen
   (today it is at 912 pixels). The profile and the effect lists stay where a visitor chooses what to see.
5. **About these figures.** Each effect's standing, sources and any repository paths (`Standing of these figures:
   ... Source: ...`, `web/app.js` about line 283) go inside a `<details>` that starts closed, with the summary "About
   these figures". A profile's effects are folded by default: each effect's sliders are inside a `<details>` that
   starts closed, its summary the effect's title. A single effect chosen with no profile shows its sliders open.
6. **"(held)".** The mark that a slider is held by hand shows only when a profile is chosen.
7. **Hold to see the original.** A button "Hold to see the original" (`#original`) beside the picture: while it is
   held by a pointer (mouse or touch, `pointerdown` to `pointerup`, `pointercancel` or `pointerleave`) or by the
   keyboard (Space or Enter down to up), the canvas shows the input frame unchanged, and on release the render again.
   It shows the input through the same canvas, so nothing new is rendered and nothing is counted while it is held;
   a video keeps playing and its frames keep being rendered and counted, and only what is shown changes. Say in the
   README that the guard's count is of the rendered frames, and that holding the button shows the input, which the
   guard does not soften (it is the visitor's own picture or video, as it is drawn without effects). The button is at
   least 40 pixels high.
8. **Motion on a still picture.** When a still picture is on show and the chosen profile or effect has an effect that
   shows only over time switched on, a one-line notice beside the picture (`#motion-note`) says that this effect shows
   in a moving picture, and points to the test video button. The page knows from a field `motion: true` added to the
   modules of `tracers` and `nystagmus` (the effects whose still picture at 0 seconds is the input), and from the
   profile: any parameter with a wave counts. An effect counts as switched on when its values at the intensity are not
   its defaults (the page's own test of an effect that is off). The notice goes when a video or the test video is on
   show, or the effect is off.
9. **A favicon.** `web/favicon.svg`, a small plain shape drawn by hand in SVG (no text, nothing copied), linked from
   `index.html` with a relative address. No request for `/favicon.ico` leaves a 404 in the console: the test watches
   for any failed request.

## Done when

`npm test` passes here and in CI's `browser` job; `uv run pytest` still passes. Each new test is checked by breaking
the code it covers, and the report lists each break and what caught it. No pixel any effect renders changes: the
existing pixel tests pass unchanged.

- **First load:** with no action, the canvas holds the photograph through the first listed profile at 0.5 (its
  pixels differ from the photograph by more than 2 levels somewhere, and equal `window.sensorium.render` of the same
  photograph, profile and intensity), the credit line shows, and the test video button is in view at 1280 by 800 and at
  390 by 844.
- **Titles:** with a `title` given (a test adds one to the page's copy of the effects list in the browser), it is
  shown; without, the made-up title is; the `<option>` values are still the names.
- **Backticks:** none in the page's text for any effect chosen and for the first profile.
- **Intensity:** its top is inside the first screen at 390 by 844 and at 360 by 640 with the first profile chosen, it
  comes before `#about` and the effects' controls in the page's order, and at 1280 by 800 it is under the picture.
- **Folded:** the "About these figures" `<details>` start closed; a profile's effects start folded and open on a
  click; a single effect's sliders are open.
- **"(held)":** a slider moved by hand with no profile shows no mark; with a profile, it does.
- **Original:** held by mouse, by touch (Playwright's touchscreen) and by keyboard, the canvas's pixels are the input's
  (within the bound of the page's own reading, 0 levels for a still picture); released, the render's. While held on the
  test video with the guard's made-up flashing effect, frames keep being counted (the counter's frame count rises).
- **Motion notice:** shown for tracers and for nystagmus chosen alone on the photograph, and for a profile written at
  test time with a wave; not for colour suppression alone; gone on the test video; gone when the effect's strength is
  at its default.
- **Favicon:** loaded from the page's folder, and no failed request and no console error on load.
- **Phone:** `web/tests/phone.test.mjs`'s rules hold at its sizes and at 390 by 844 with the first load: nothing scrolls
  sideways, the picture stays in view and on top, every control is at least 40 pixels high.
- **No request leaves the page,** and **no console errors.**
- For the orchestrator's look, under `docs/reports/WB-16/`: screenshots of the first load at 1280 by 800 and at 390 by
  844, and of the page with a profile's effects unfolded and "About these figures" open. They show the page and the
  photograph only. Say what each shows.

Flashing: nothing here changes what is rendered or counted. Holding the button shows the input, and the report says so.

## Report

`docs/reports/WB-16.md`, on the order's branch, in the builder's fixed form with the full tables.
