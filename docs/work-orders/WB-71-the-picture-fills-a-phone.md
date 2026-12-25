# WB-71: the picture fills a phone, a second visit opens with a substance, and a panel opens where it can be read

> **Status 2026-12-25:** built in two rounds, reviewed, and merged into the session branch. The report is `docs/reports/WB-71.md`.

**Branch:** `wb-71`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours, about half of them step 2 (guessed).

## Decides

The page was photographed on 2026-12-25 at four sizes and used as a visitor would, at `1121f4b`, in the tests' browser. Five things stand between a visitor and the picture.

1. **A second visit shows nothing.** The first visit opens on Psilocybin at 0.50. A visitor who only watched, and comes back or reloads, gets "No profile.", no intensity slider and the plain hillside.
   The first profile is chosen only where the flash notice was never answered (`start()` in `web/app.js`, the line with `firstVisit && linked !== 'applied'`).
2. **On a phone the picture is small, and "Full screen" does not mend it.** Held upright, 390 by 844, the picture is 390 by 219, a quarter of the screen, and full screen leaves it 390 by 219.
   An iPhone's browser has no full screen for anything but a video (read, not tried on one), so there the button is hidden and there is no larger view at all.
   In full screen neither the substance nor the intensity can be changed.
3. **On a phone held sideways,** 844 by 390, the picture on the page is 312 by 176, a sixth of the screen.
4. **A panel opens where it cannot be read.** Under 900 pixels wide the picture is held at the top, and "Tune" scrolls its panel under it: its heading, its "Close", its row of names and the list of profiles are all covered.
   "About" does the same on a phone, so its first words, that this is an approximation and tells nobody how to take anything, are the ones not seen.
   "Save" opens below the lower edge while "Use your own" is open, at every size. A video's progress, "Stop" and the download stand under 17 lines of notes: at 390 by 844 they start at 1035, off the screen, and the only sign of a save is the word "Saving" on a button.
5. **"About" credits three pictures of eleven, and not the people.** The people come from the Microsoft Rocketbox library, under the MIT licence. The eight photographs behind closed eyes and the voices are not named either.

A trial of all five was made and measured. It is `docs/work-orders/WB-71/trial.diff` (`git apply --directory=web docs/work-orders/WB-71/trial.diff`). Take the file out of the repository in your last commit.
It shows that the figures under "Done when" can be met. It is a trial and not the code to land: it leaves old code behind and has no tests. This order holds without it.

## Files

May touch: `web/app.js`, `web/index.html`, `web/style.css`; new `web/tests/fill-screen.test.mjs`; `web/tests/phone.test.mjs`, `web/tests/flash-notice.test.mjs`, `web/tests/opening.test.mjs`, `web/tests/save-panel.test.mjs`, `web/tests/places.test.mjs`;
`web/tests/comfort.test.mjs`, only where it names `stage` as what is full screen (the key test and the full-screen test); `web/tests/still-clip.test.mjs`, only the `course: null` of its `pageTest`, which becomes `course: 'third'` [without it those tests now open with the first profile, which hides the list they choose from]; `web/tests/come-up.test.mjs`, only the test "Tune's names mark the part in view", whose Sound now stops under the held picture and the row of names and not within 80 pixels of the top; `docs/page/layout.md`, `docs/page/settings.md`, `docs/page/saving.md`; `docs/reports/WB-71.md` and its folder.

May not touch: `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`; any effect, profile or sound; `web/lib/`; `web/scenes/` and `web/sounds/` (FX-99 is at work in the first); the rating page; the flash guard, the flash notice and their words.

## Do

1. **A second visit opens as the first did.** Where no link was applied and nothing is remembered, choose the first profile, whether or not the notice was answered before.
   A visitor who chose "None" has a memory whose profile is empty, and still opens on "None". Nothing chosen for a visitor is written to memory, as today.
   The tests' `openPage` puts a memory with no `profile` in place, and must go on opening with no profile.
2. **A full view on every device.** The button always shows, and `F` does the same.
   - **What fills the window.** The page's own `#app` is laid over the whole window by CSS, and the browser's full screen is asked for besides where it has one (`document.documentElement.requestFullscreen()`). Where it has none, or refuses, the window is filled all the same and nothing is said.
   - **What is on the picture.** The substances along the top, the intensity and today's bar along the bottom. No other part of the page is shown, but for `#message` and the notes that warn (`#guard-note`, `#graphics-note`, `#video-flash-note`), which may not lie under the substances. [In the trial they do: `#output` has a `z-index` of its own, so the notes' order holds only inside it.]
     They go after 2.5 seconds without a touch, as the bar does today (`#stage-tools` fades itself besides `#stage-bar`, as today's rule has it), also while paused, and stay while one of them has keyboard focus. While they are gone they take no press: the first tap only brings them back.
   - **A quarter turn.** On a touch screen held upright (`pointer: coarse`), a picture wider than it is high is turned a quarter to the right with everything on it, so that it fills a phone whose rotation is locked. A tall picture, and a camera held upright, are not turned. Turning the phone sideways takes the turn away.
     A finger does not move the browser's own slider once it is turned (tried: it stayed at 0.5, and `touch-action: none` changed nothing), so the page moves `#intensity` and `#position` itself from the finger's place while turned.
   - **Ways out.** The button, `F`, Escape, the browser's own way out, and the back gesture where the browser has no full screen (`history.pushState` going in, `popstate` coming out).
     Add the step to the history before the view changes. With the view changed first, leaving put the visitor at the top of the page and not where they had been (tried: 657 became 0).
   - **The screen stays lit** while anything on show plays in this view (a video, one of the page's scenes, a chosen photo that moves, the camera), with `navigator.wakeLock` where there is one. It is let go on pause and on leaving, and asked for again when the tab comes back. A refusal is passed over in silence.
   - Take out what this replaces: the rules for `#stage:fullscreen` and the listener that goes with them.
3. **Panels come into sight.**
   - Let CSS know how high the held picture is (a variable set from a `ResizeObserver` on `#output`, 0 where it is not held), and stop what is scrolled to under it: Tune, each of its four parts, About, "Use your own" and Save. On a phone Tune's row of names stays in view under the picture.
   - "Use your own" and "Save" scroll into view as they open, only as far as they need. The one opened last stands next to the row of buttons. Neither closes the other.
   - "Use your own" closes once a picture or a video of the visitor's own is on show. It stays for the page's scenes, which are tried one after another, and for the camera, whose boxes are in it.
   - `#save-video-box` comes straight after the two save buttons. The notes come last.
   - A phone held sideways (under 900 wide, 500 high or less) does not hold the picture at the top, and gives it up to three quarters of the height.
4. **The credits.** A paragraph of its own, `#credits`, after `#sources`. Addresses are text in `.address` spans with `<wbr>`, as there, and no link leaves the site. The licence's own text is linked, since it is in the site. The words:

   > The people who are not there are drawn from rendered figures of the Microsoft Rocketbox avatar library, copyright 2020 Microsoft, under [the MIT licence](scenes/people/LICENSE.txt), github.com/microsoft/Microsoft-Rocketbox. None is a real person. The places the deliriants draft shows behind closed eyes are eight photographs, cropped, some with words painted out: five from stocksnap.io, CC0, by Travel Adventures, Jay Mantri (two), Christian Vasile and Bruce Mars; two from flickr.com, public domain, by maggie jones. and Kim Siever; and one from commons.wikimedia.org, CC0 1.0, by Kurt Kaiser. The murmurs are made from readings by volunteers of LibriVox, public domain, librivox.org.

   Read them against `web/scenes/SOURCES.md` and `web/sounds/voices/SOURCES.md` first. If FX-99 has landed by then, add a sentence for its things from the same file.
5. **The page's manual.** `docs/page/layout.md` ("The picture", "Save", "Tune", "The first visit", "Every visit"), `docs/page/settings.md` ("Full screen", "What the page remembers") and `docs/page/saving.md` ("Its progress and Stop") say what is true afterwards.

## Done when

Sizes are in CSS pixels. "Seen" means that `document.elementFromPoint` at the middle of the thing gives the thing, half a second or more after the press. "Without full screen" means that `document.fullscreenEnabled` is made false before the page starts.

| Check, each held by a page test | Today | In the trial |
|---|---|---|
| Notice answered, nothing touched, reload | "No profile." | "Psilocybin, a draft." at 0.50, and no settings written |
| "None" chosen, reload | "No profile." | the same |
| 390 by 844 with touch, without full screen: the full view of the opening scene | no button | 693 by 390, 82 percent of the screen |
| The same with full screen | 390 by 219 | 693 by 390 |
| 320 by 568 with touch, without full screen | no button | 568 by 320, all of it |
| A photo of 3024 by 4032 in it at 390 by 844 (make one from `web/scenes/dream/living-room.jpg` in the test) | no button; 285 by 380 on the page | 390 by 520, not turned |
| In it, a finger's drag along the intensity from 0.5 to 0.9, sent as touch events (`Input.dispatchTouchEvent`) | not possible | 0.92 turned, 0.91 not turned; hold it to 0.9 give or take 0.04 |
| In it and turned, with the opening scene paused, a finger's drag along the position to its middle moves the time shown to half the length, give or take a twentieth | not possible | not tried |
| In it at 390 by 844 (turned) and at 844 by 390, each of `#guard-note`, `#graphics-note`, `#video-flash-note` and `#message`, when shown, is seen at its middle and at its edge nearest the substances | not possible | not met: they lie under the substances |
| In it, a substance pressed is chosen; with the controls gone a tap where a substance stands changes nothing and brings them back | not possible | met |
| Left by the button, by Escape and by going back, with Tune open and the page scrolled to 657 | not possible | 657 each time |
| The wake lock is asked for once on play and let go on pause and on leaving, with a stand-in for `navigator.wakeLock` | none | not tried: the tests' browser refuses a real one, so a stand-in is needed |
| 844 by 390: the picture on the page | 312 by 176 | 520 by 293 |
| At 390 by 844, 844 by 390 and 768 by 1024: Tune's "Close" and `#profile-list` are seen after "Tune" | covered at all three | seen at all three |
| At the same three: About's "Close" and the first line of `#notice` are seen after "About" | covered at the first two | seen at all three |
| At those and 1440 by 900: "Save video" is seen after "Use your own" and then "Save" | off the screen at all four | seen at all four |
| At 390 by 844: `#save-video-status` and "Stop" are on the screen while the opening scene is saved | they start at 1035 of 844 | from 467 to 553 |
| At 390 by 844 with a photo chosen: "Use your own" is closed, and "Save picture" is seen after "Save" | open, 1039 of 844 | closed, 498 |
| `#credits` holds Rocketbox, MIT, 2020 Microsoft, each maker named in `SOURCES.md` and LibriVox; its licence link answers 200; nothing scrolls sideways at 320 | no such words | met, 365 pixels high at 320 |

- For the substance, slider and way-out tests, show that each fails with its code taken out: the page's own moving of each of the two turned sliders, the presses let through while the controls are gone, and the step in the history. Name the test for each in the report.
- `node --test` on `fill-screen`, `phone`, `test-clip-phone`, `test-clip-page`, `comfort`, `opening`, `flash-notice`, `save-panel`, `places`, `keep-settings`, `still-clip`, `come-up`, `video-loop`, `guard-page`, `lost-graphics`, `camera` and `ui` in `web/tests/`, one file at a time, and the quick Python tests of `CLAUDE.md`, "Checks".
  The trial passed `phone`, `test-clip-phone`, `opening`, `flash-notice`, `save-panel`, `ui` and `versions` whole. Two tests of `comfort` failed, both since they wait for the element `stage` to be full screen, and one of them also since `#stage-tools` did not fade. Mend those two and no others there. A second reading ran `video-loop`, `places`, `keep-settings`, `camera`, `test-clip-page`, `prepare` and `version` over the trial, and they passed. `guard-page` and `lost-graphics` were not run over it.
- Pictures under `docs/reports/WB-71/`, before and after, each below 400,000 bytes, of the opening scene only: the page and the full view with its controls and without, at 390 by 844, 844 by 390, 768 by 1024 and 1440 by 900; Tune, About and a save under way at 390 by 844. Look at every one and say what each shows.
- No pixel of an effect changes: no hash in `tests/golden/` moves and no file of an effect is in the diff.
- CI on the branch's head, read.

If the time runs short, leave out the wake lock first, then the phone held sideways. Do not leave out the finger's slider while the picture is turned: without the one the other is broken.

## Report

The form in `.claude/agents/sn-builder.md`. `docs/reports/WB-71.md` holds the table above with a column for your page. Say plainly that no real phone and no Safari or Firefox was tried, unless one was.
