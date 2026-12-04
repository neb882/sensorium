# WB-36: the page redesigned

> **Status 2026-12-04:** done. Merged into the session branch from `wb-36` at f3c4c48 (`docs/reports/WB-36.md`).

> **2026-12-04:** the owner said yes to the mock (step 1). Steps 2 to 4, with FL-07's page half, went to a builder
> after WB-33 was merged.
> Written on 2026-12-03 as a plan, written by the main session at the owner's word ("lets also plan to rework/overhaul
> the webpage. I want it designed well"). Nothing is built. Step 1 is the main session's own; steps 2 to 4 go to a
> builder only after the owner has said yes to the mock.

**Branch:** `wb-36`, from `ccr-3336c323-o8d9o0` at db14e15 or later (WB-33 is merged there).

**Also the page's half of FL-07** (split on 2026-12-04): its steps 1 to 3 and the page's tests of its step 5
(`docs/work-orders/FL-07-a-warning-and-a-choice.md`), the first-visit notice with "Show as made" and "Reduce
flashing", in the look of the mock's `#notice-on` state. A builder on `fl-07` does the command line at the same time
and does not touch `web/`. Build the notice and the two modes first, on the page as it stands, and push: they are a
change of behaviour that the owner wants soon, and the redesign of steps 2 to 4 follows on the same branch.

## What is wrong with the page as it stands

Looked at on 2026-12-03 at 1440 by 900 and at 390 by 844 (a phone).

- It reads as a test bench. A first-time visitor meets a paragraph of four cautions, eight controls of equal weight,
  and an effect's sliders with a paragraph under each, before they have seen one effect.
- The picture is not the centre. On the desktop it takes about half the width beside a column of controls. On the
  phone it is 180 pixels tall, under a paragraph and over a paragraph about keys.
- It opens on a drawn test picture, which shows none of the effects well.
- The two things a visitor wants, which substance and how strong, look the same as the fifteen things only a tuner
  wants.
- The page is light. Changed pictures and video read better with dark round them, as in a cinema.

## The design

Guessed, until the owner has seen the mock. One idea: the picture first, two controls, everything else one step away.

1. **The picture is the page.** A dark page. On a phone the picture is as wide as the screen and stays at the top
   while the rest scrolls under it. On a desktop it fills the width up to about 1200 pixels, with the controls in one
   band under it and not in a column beside it.
2. **It opens moving.** The test video plays, with the first profile at a middle intensity, once the visitor
   has answered the flash notice (FL-07). No drawn test picture on the first visit.
3. **Two controls, always in view.**
   - The substance, as a row of named buttons (psilocybin, LSD, DMT, ketamine, deliriant, and "none"), not a list
     that drops down.
   - The intensity, one wide slider. Its named ranges (threshold, light, common, strong, heavy) are marked along it
     where a profile gives them, in words only (`CLAUDE.md`, "No dosing or usage content").
4. **A small bar on the picture:** play or pause, hold to compare, sound on or off, full screen. Icons with labels
   for a screen reader, at least 40 pixels, faded while a video plays (WB-33's rule, kept).
5. **Your own picture, video or camera** is one button, "Use your own", that opens the three choices.
6. **Everything else is "Tune",** closed at first: the come-up, levelling, the size a video is drawn at, each effect's
   sliders, load and save a profile, save a picture or a video, the link that keeps the settings. An effect's
   description shows when its row is opened, not under every slider.
7. **The cautions are kept and shortened.** One line under the title: an approximation nobody has rated, and nothing
   leaves the device. "About" holds the rest: the sources, what is guessed, no information on taking anything, the
   keys. The flash notice of FL-07 ("This can flash", with "Show as made" and "Reduce flashing") is the first thing a
   new visitor sees, over the picture, and the choice can be changed under "Tune".
8. **One look.** One typeface from the device's own (no font from another site), one accent colour, the same spacing
   steps everywhere, and motion only where it explains something (a panel opening).

## What must not change

- No build step, no framework, no script or font from another site, relative URLs only (`CLAUDE.md`).
- The flash notice and its two modes (FL-07), the loudness guard, and intensity 0 as the input.
- What a link after `#` holds, and what the page remembers (WB-31, WB-32).
- The rating page (`rate.html`) keeps its own plain look: a rater must not be led by the design.
- `window.sensorium` (`lib/api.js`), which the tests drive.

## Steps

1. **The mock (the main session).** Drawn on 2026-12-04 and sent to the owner as pictures: `docs/work-orders/WB-36/mock.html`
   (static, no logic; open it with `#notice-on` or `#tune-on` after the name for the other states), with
   `phones.jpg` (the first-visit notice, the page, "Tune" open), `desktop.jpg` and `desktop-tune.jpg`. Its frame is
   the project's CC0 photograph under the psilocybin draft. The mock's colours, sizes and spacing are the design: take
   them from its style sheet. The owner saw it on 2026-12-04 and said "looks good": steps 2 to 4 may start once WB-33 is merged.
2. **Structure (a builder).** `index.html` and `style.css` to the mock, with every control's `id` kept so that
   `app.js` and the browser tests keep working. Where a test reads a layout (`ui.test.mjs`), the test changes with a
   line saying why.
3. **"Tune" and "About" (a builder).** The panels, the effect rows that open, the named ranges on the slider.
4. **The first visit (a builder).** It opens on the test video with the first profile, with the guard on.

## Checks

- Screenshots at 390 by 844, 768 by 1024 and 1440 by 900, opened and compared with the mock.
- On the phone the picture is as wide as the screen, and the substance and the intensity are in view under it without
  scrolling at 390 by 844.
- Every control is reachable by keyboard, has a name a screen reader can say, and text meets WCAG 2.2's contrast of
  4.5 to 1.
- The whole browser suite passes, with no test skipped.
