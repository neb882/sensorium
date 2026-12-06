# WB-45: "What am I seeing", the effects in play beside the picture

> **Status 2026-12-06:** written by the main session from a fact-finder's reading of the page. Done 2026-12-06: merged into the session branch at af3e772. The builder's last message is the record.
> **2026-12-06:** for a builder. A small job: no report file. Your last message is the record.

**Branch:** `wb-45`, from the commit this order is on.

**Why.** The owner's pick of 2026-12-06 (`docs/PLAN.md`, "The owner's picks of 2026-12-06"). The tool exists to show
what an effect looks like, and a visitor who is not in Tune cannot tell which effects are changing the picture.

## What it does

Under the picture, in `#what` after the profile's `about`, a fold "What am I seeing" (`<details id="seeing">`, closed
at first). Open, it lists the effects that are changing the picture now, in the profile's order: each effect's
`title`, and under it its `summary` and, where the effect has an Effect Index entry, a link "Effect Index entry".

- **In play** is the page's own rule: an effect is in play unless `isOff(effect, values)` (`web/lib/profile.js` line
  509; the renderer skips an effect by the same rule, `web/lib/render.js` line 111). The values are those of the
  frame on show: the intensity, the come-up and come-down, the Tune sliders and what the sound is heard to do
  (`profileValues`, as `updateSliders` calls it, `web/app.js` line 255).
- The fold's line says how many: "What am I seeing: 6 effects". With none in play (intensity 0, or "None") it says
  "What am I seeing: nothing is changed" and lists nothing. With no profile and one effect chosen in Tune it lists
  that effect.
- The list changes only when the set of effects in play changes, not on every frame, so that an open list does not
  flicker while a video plays. An entry a visitor has opened stays open while its effect stays in play.
- **The link.** `https://effectindex.com/effects/NAME`, opened in a new tab (`target="_blank" rel="noopener
  noreferrer"`). It is a link, not a load: the page still takes nothing from another site. An effect has a link only
  where the Index has an entry under that name:
  - Python effects carry `index_entry` (`False` on a plain name such as `blinks` or `dark-edge`). `uv run sensorium
    effects --json` gains a field `index` for each effect: the address, or `null`. Write `web/effects.json` with its
    command, and hold the field in `tests/test_web_manifest.py`.
  - The four page-only effects (`web/lib/prototypes.js`, their modules under `web/effects/`) gain the same field:
    `geometry` and `transformations` have entries under their own names; `projections` and `apparitions` are plain
    names and have none (`docs/EFFECTS.md` lines 64 to 67).
  - If the network allows, ask for each address once (a HEAD request, no more) and say in your last message which
    answered. One that does not answer keeps its link if `docs/EFFECTS.md` already links it, and loses it otherwise.
    If the network refuses the site, say so and keep the links.
- No text is copied from the Effect Index: the line under each title is our own `summary`.
- It reads well at 390 pixels wide and with a keyboard (the fold and each link take the focus; the list is a list
  for a screen reader).

## Checks (page tests, in a new `web/tests/seeing.test.mjs`)

- With the psilocybin draft at 0 the line reads "nothing is changed". At 0.5 and at 1 the titles listed are exactly
  those of the effects for which `isOff` is false, worked out in the test through the page's own module.
- A link's address for an effect with an entry, and no link for `blinks` in a small test profile.
- Moving the slider from 0.5 to 0.51 leaves the list's elements in place (the same nodes); to 0 empties it.
- `tests/test_web_manifest.py`: `index` is an address or `null` for every effect, and `null` where `index_entry` is
  false.
- The quick tests of `CLAUDE.md`; CI on your head, the whole run, read by you. A failed job is not run again.
- Pictures for the main session: the page at 1280 by 800 and at 390 by 844 with the fold open on the LSD draft at
  0.75, in `docs/reports/WB-45/` (JPEG, each under 400,000 bytes). Look at both yourself first.

## Files

`web/index.html`, `web/app.js`, `web/style.css` (or the page's style file), `web/lib/prototypes.js` and the four
modules for `index`, `sensorium/cli.py` or where the effects' JSON is made, `web/effects.json` by its command,
`tests/test_web_manifest.py`, `web/tests/seeing.test.mjs`, `web/README.md` (a short section), `docs/TESTS.md` (a
row). Two other builders are in `web/app.js` and `web/index.html` at the same time (a save option, and a closed-eyes
button in `#stage-tools`): keep your changes to the parts named here. Do not edit a profile, `CLAUDE.md`,
`docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.
