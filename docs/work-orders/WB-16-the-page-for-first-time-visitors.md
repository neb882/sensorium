# WB-16: the page for first-time visitors

> **Status 2026-12-02:** written, read by `sn-reader`, and rewritten after the read (which found that the canvas cannot
> show the input by itself, that the phone layout could not hold the new rows, that the test of an effect being on was
> wrong, and that about 13 test files assume the old first load). Asked for by the orchestrator on 2026-12-02 after
> the owner decided that the page is for first-time visitors, not a test bench. The findings are rows 2 to 4 of
> `docs/exchange/022-a-second-set-of-eyes-on-the-whole-project.reply.md` (and its section 1).

**Branch:** `wb-16-first-time-visitors`, from `lane-page` once WB-15 is merged into it. **Worktree:** given in the
brief. **For:** builder. **Budget:** one long sitting. No download. If the budget runs out, stop after a step that
passes and report.

## Decides

Whether someone who opens the page for the first time sees something happen, understands the controls without the
project's vocabulary, and finds the intensity at once on a phone. Nothing here changes how any pixel is rendered.

## What this order does not do

Left to the orchestrator, being outside the files this lane may change:

- **Plain titles from the Python.** A `title` on each effect class, printed by `sensorium effects --json`, held by
  `tests/test_web_manifest.py`. This order makes the page show `title` from `web/effects.json` wherever it is given,
  and until then a title made from the name (step 2).
- **The profiles offered.** `web/profiles/ketamine.json`'s `about` brought up to date, and the drafts put into
  `web/profiles/` and `index.json` with their captions. The page offers what `index.json` lists and shows each
  profile's `about`.
- **`tools/readme_screenshots.mjs`** selects `#effect-list` straight after the page opens; with the new first load
  `#single` is hidden and it would hang. No test runs it. The lane notes it for the orchestrator.

Not in this order at all: stacking several effects by hand, saving a video, sound in the page.

## Files

May touch: `web/app.js`, `web/index.html`, `web/style.css`; a new `web/lib/words.js` (step 2 and 3's helpers, so that
they can be tested on their own); a new `web/favicon.svg`; the modules of `tracers`, `nystagmus` and
`brightness-alteration` in `web/effects/` only to add the field of step 8; `web/tests/uitools.mjs`,
`web/tests/support.mjs` (add `.svg` to `TYPES`), `web/tests/extratools.mjs`; new test files and helpers in
`web/tests/`; the existing tests in `web/tests/` that this order changes the ground of, which the read found to be at
least `ui.test.mjs`, `phone.test.mjs`, `tools.test.mjs`, `test-clip-page.test.mjs`, `test-clip-phone.test.mjs`,
`guard-page.test.mjs`, `video.test.mjs`, `stepped-copies.test.mjs` and `symmetry.test.mjs` (change only what the new
start, the folded controls, the titles or the moved rows make wrong, and list each change and why in the report);
`web/README.md`; `CLAUDE.md` (the tests' table only); `docs/reports/WB-16.md` and `docs/reports/WB-16/`.

May not touch: `web/lib/render.js`, `web/lib/guard.js`, `web/lib/flash.js`, `web/lib/profile.js`, `web/lib/gpu.js`,
`web/lib/api.js`, any effect module's arithmetic, `web/effects.json`, `web/profiles/`, anything under `sensorium/`,
`tests/`, `tools/`, `docs/drafts/`, `.github/`, `docs/PROGRESS.json`.

## Do

1. **The first load.** The page opens on the photograph (`web/photo.png`, read through `readPhoto()` of
   `web/lib/test-clip.js`, which keeps it, so it is read once) as a still picture, through the first profile
   `web/profiles/index.json` lists, at intensity 0.5. It reads the profile first and the photograph last and draws
   once: no draw of `sample.png` or of an empty picture comes before it. While this photograph is on show as a still
   picture (not the visitor's own picture or video, not the test video), a new element `#photo-credit` says: a
   photograph, "Path through moss into Gullmarsskogen ravine" by W.carter, CC0 1.0, and the address
   `commons.wikimedia.org/wiki/File:Path_through_moss_into_Gullmarsskogen_ravine.jpg` as text (no scheme, no link, as
   WB-15 writes it). If `index.json` cannot be read, is empty, or its first profile is refused or needs an effect the
   page lacks or its flash tick box, the page opens with no profile and the first effect of the list that has a module
   and is not marked `flicker`, set as step 6 sets an effect, and says nothing more. `sample.png` stays in `web/` for
   the tests; `web/README.md`'s files table says it is no longer what the page starts with.
2. **Plain titles.** `web/lib/words.js` exports `title(entry)`: `entry.title` when given, otherwise the name with its
   hyphens as spaces and a capital first letter (`colour-suppression` gives "Colour suppression"). The page shows it
   wherever it shows an effect's or a parameter's name to a visitor (the effect list's option texts, the headings of a
   profile's effects, the sliders' labels). The names stay the `value`s and ids, so profiles, selectors and
   `window.sensorium` are unchanged.
3. **No backticks.** `web/lib/words.js` exports a function that puts text with `` `word` `` into an element as text
   nodes and `<code>` elements, built with `textContent` and `createElement`, never `innerHTML` (profile files come from
   visitors). The page uses it for every summary, description and profile `about` it shows. Three descriptions in
   `web/effects.json` hold backticks today (`swell` of brightness alteration, `spread` and `outward` of chromatic
   aberration).
4. **The layout.** At every width:
   - The intensity row (slider and number) sits directly under the picture and its transport, inside `#stage`, with
     the "Hold to see the original" button of step 7 in the same row. Above, on screen, the profile's `about` and
     the effects' controls.
   - On a phone (the widths at which `#stage` is held at the top), the held part is the picture, the transport, the
     intensity row, `#guard-note` and `#video-flash-note`, and nothing else. `#photo-credit`, WB-15's
     `#test-video-note` and step 8's `#motion-note` move out of the held part into a row right under it. Below them
     come the controls (the picture and test video buttons, the profile and effect lists, the effects' controls), and
     the profile's `about` last.
   - The picture's `max-height` on a phone may be lowered so that at 320 by 568, in DejaVu Sans (CI's font: load it in
     the test with `page.addStyleTag` setting `font-family: "DejaVu Sans"` if the machine has it, and say which font was
     measured), with the guard's words showing, the held part leaves at least 120 pixels of the screen. WB-15's test of
     that (`test-clip-phone.test.mjs`) changes to the new rows and keeps its 120 pixels.
5. **About these figures, and folding.** Each effect's `Standing of these figures: ... Source: ...` (`web/app.js` about
   line 283) goes inside a `<details>` that starts closed, its summary "About these figures". A profile's effects are
   folded: each effect's sliders are inside a `<details>` that starts closed, its summary the effect's title. A single
   effect chosen with no profile shows its sliders open. Every `<summary>` is at least 40 pixels high
   (`min-height: var(--hit)`), and `phone.test.mjs`'s list of things to press gains `summary`.
6. **"(held)", and an effect chosen alone.** The mark that a slider is held shows only when a profile is chosen: keep
   the `fixed` class on the row and hide only its mark with CSS when no profile is chosen. When a visitor chooses an
   effect from the list with no profile (and at the fallback of step 1), each of its `strength` parameters is set, as a
   hand-held value, to the middle of its range (`(low + high) / 2`; for brightness alteration's `stops` that is -0.5),
   so that something happens at once; the effect's other parameters keep their defaults. An effect marked `flicker`
   keeps its strength at the default until its tick box is ticked.
7. **Hold to see the original.** A button `#original`, "Hold to see the original", in the intensity row. While it is
   held, a 2D canvas `#original-view` laid exactly over `#picture` shows the source `ImageData` that `draw()` last drew
   from (the picture, or the video frame on show); on release it is hidden. Nothing else changes: frames keep being
   rendered, counted and guarded, the WebGL canvas is drawn as before, and a press or release asks for no draw. A
   frame of a playing video drawn during the hold also puts its source into `#original-view`.
   - Held by a pointer (`pointerdown` to `pointerup` or `pointercancel`), or by Space or Enter (down to up, ignoring
     `event.repeat`). The hold ends on the window's `blur` and on `visibilitychange`, so a lost `keyup` cannot leave it
     on.
   - The button has `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none`, and prevents
     `contextmenu`, so that a long press on a phone holds instead of opening a menu.
   - The input is never more flashing than what the guard allows, since the guard's lowest is the input itself. A
     visitor who presses and releases quickly swaps the two pictures at their own pace, and nothing counts that; this
     is the visitor's own act, as a slider moved by hand on a paused frame is (decided 2026-12-02). The README says
     so under the guard.
8. **Motion on a still picture.** When a still picture is on show and something that shows only over time is on, a
   short notice `#motion-note` (in the row under the held part) says that it shows in a moving picture, with a button
   "Play the test video" (`#motion-try`) that does what `#test-video` does. It is on when any of these holds:
   - an effect whose module has `motion: true` is on at the intensity, by `isOff(effect, values)` of
     `web/lib/profile.js` (import it); `tracers` (draws nothing on a still) and `nystagmus` (only blurs it; its
     slide needs time) get the field;
   - a parameter named in its module's `motionParams` is not at its default (brightness alteration gets
     `motionParams: ['swell']`);
   - a profile gives a wave to a `strength` parameter of an effect that is not off, or whose depth at the intensity
     is above 0.
   It goes when a video or the test video is on show, or nothing above holds.
9. **A favicon.** `web/favicon.svg`, a small plain shape drawn by hand in SVG (no `<text>`, nothing copied), linked
   from `index.html` as `<link rel="icon" href="favicon.svg" type="image/svg+xml">`.

## Tests: how the old ones keep their ground

`openAndWait` in `web/tests/uitools.mjs` keeps the old start by default: after the page is ready it chooses "No
profile" and `sample.png` and the effect the old start showed (`brightness-alteration` at its defaults, with step 6's
middle setting undone), and waits for those draws, so that tests written for the old start keep their meaning. A new
`openFirstLoad` opens the page and waits for its one first draw, for the new tests. Where an existing test cannot keep
its ground this way, change it as little as possible and list it.

## Done when

`npm test` passes here and in CI's `browser` job; `uv run pytest` still passes. Each new test is checked by breaking
the code it covers, and the report lists each break and what caught it. No pixel any effect renders changes: the
existing pixel tests pass with no change to their numbers.

- **First load:** with no action, one draw, the canvas holds `window.sensorium.render` of the photograph through the
  first listed profile at 0.5 exactly (0 levels), its mean difference from the photograph is at least 2.5 levels (the
  read measured 3.77 for ketamine today), `#photo-credit` shows its words, and `photo.png` was read once. The fallback:
  through `siteWith` or `extratools`, an `index.json` that lists only a profile needing a missing effect, an empty one
  and one that cannot be read each open on the first effect with its strength at the middle.
- **Credit:** `#photo-credit` is hidden after the visitor's own picture, a recorded video and the test video, and shown
  again only by a new page load.
- **Titles:** `title()` on its own (with and without `title`); in the page, an entry with a `title` given through
  `page.route` on `effects.json` (as `extratools.opener` does) is shown with it; option values are still the names.
- **Backticks:** the text function on its own, including an unclosed backtick and markup in the text (it stays text);
  in the page, every effect chosen in turn shows no backtick in the page's text, and brightness alteration shows a
  `<code>` holding `period`.
- **Layout:** at 390 by 844, 360 by 640 and 320 by 568 with the first load, the intensity slider is inside the first
  screen, and is above `#about` and the effects' controls on screen (by their boxes); the test video button is on
  screen after scrolling by at most 300 pixels and not under the held part; at 1280 by 800 the intensity is under the
  picture and the test video button is in view. The 120 pixels of step 4 hold.
- **Folded:** the "About these figures" `<details>` start closed; a profile's effects start folded and open on a click;
  a single effect's sliders are open.
- **"(held)" and an effect alone:** a slider moved by hand with no profile shows no mark, and with a profile it does;
  choosing colour suppression alone changes the picture at once with its strength at the middle.
- **Original:** held by mouse, by touch (a context with `hasTouch`, and CDP `Input.dispatchTouchEvent` start, check,
  end, since Playwright's touchscreen can only tap) and by Space and Enter, `#original-view` shows and its
  `getImageData` is the source's bytes exactly; released, it is hidden. Held on the test video through the made-up
  flashing effect of `guard-page.test.mjs` with its tick box ticked, `data-draws` keeps rising and `#guard-note` comes as
  it does without the hold. A `blur` during a key hold ends it; a repeated keydown does not end or restart it.
- **Motion notice:** shown for tracers and for nystagmus alone on the photograph (at step 6's middle), for brightness
  alteration with `swell` moved off its default, and for a profile written at test time with a wave of phase 0.25 on a
  strength; not for colour suppression alone; gone on the test video; gone when the effect's strength is put back to
  its default. `#motion-try` loads the test video.
- **Favicon:** `link[rel~=icon]` has a relative `href`; fetching it from the page gives 200 and `image/svg+xml`; the SVG
  has no `<text>`.
- **Phone:** `phone.test.mjs`'s rules hold at its sizes and at 390 by 844 with the first load: nothing scrolls
  sideways, the picture stays in view and on top, every control and summary is at least 40 pixels high.
- **No request leaves the page,** and **no console errors.**
- For the orchestrator's look, under `docs/reports/WB-16/`: screenshots of the first load at 1280 by 800 and at 390 by
  844, and of the page with a profile's effects unfolded and "About these figures" open, as JPEG or small PNG of at most
  150 KB each. They show the page and the photograph only. Say what each shows.

Flashing: nothing here changes what is rendered or counted. Holding the button shows the input, which is the guard's
own lowest; the report says so and what step 7 says of quick presses.

## Report

`docs/reports/WB-16.md`, on the order's branch, in the builder's fixed form with the full tables.
