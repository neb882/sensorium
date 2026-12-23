# FX-85: behind closed eyes on psilocybin and LSD, filled and many-coloured

> **Status 2026-12-23:** written, not started.

**Branch:** `fx-85`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four
hours. Stop and report when the look is reached or the time is out.

## Decides

It is the weakest picture in either draft, by two readings of 2026-12-23 that did not know of each other, and every visitor meets it:
both drafts blink every 16 to 18 seconds from 0.4 up. Psilocybin is one glowing honeycomb net on black, the same at 0.5, 0.75 and
1. LSD is a cobweb, then a plain pinwheel of 16 arms at 1 that holds less than 0.75 does, with a jump at 0.60 where `form` changes.
The references (`docs/REFERENCES.md`, "Behind closed eyes", and the closed-eye rows of video 6's table;
`docs/exchange/041-what-is-behind-closed-eyes.reply.md`) describe mottled clouds, then mirrored webs, then crisp kaleidoscopes that
fill the view. The owner's word of 2026-12-06: closed-eye visuals "could be whatever color they want".

## Files

May touch: `web/effects/closed-forms.js` (new), `web/effects/index.js`, `web/prototypes.json`, `web/tests/closed-forms.test.mjs` (new),
`web/tests/seeing.test.mjs` (its table), `web/tests/closed-eyes.test.mjs` only where it names what the two drafts hold, the `closed`
lists of `web/profiles/psilocybin-draft.json` and `web/profiles/lsd-draft.json`, `docs/EFFECTS.md`, `docs/page/prototypes.md`,
`README.md` (the count and the list of page-only effects).

May not touch: the drafts' open lists, `web/effects/geometry.js`, the renderer in `web/lib/`. FX-82 adds a prototype at the same time:
whoever brings the branch up to date second keeps both entries.

## Do

1. Read "A prototype" at the end of `docs/EFFECTS.md`, `docs/page/prototypes.md` on `geometry`, and how a `closed` list is drawn
   (`docs/PROFILES.md`, "closed").
2. Build one flat page effect, `closed-forms`, with <https://effectindex.com/effects/geometry> as its `index`. It draws over whatever
   it is given, which behind closed eyes is near black. No ray marching: a phone draws it beside the open picture.
   - **Filled.** Colour from edge to edge, light and shade inside the shapes, small patterns inside the large ones, several layers
     that move over one another at different speeds. Dark is a colour among others, never the ground a net hangs on.
   - **`round`,** 0 to 1. At 1, for psilocybin: soft clouds that gather into petals, scales, vines, honeycombs with thick rounded
     walls and eyes in feathers, slow, in deep earthy and jewel colours, glowing from inside. At 0, for LSD: crisp feathered ribs,
     thin bright interlaced lines, stars and fans, fast and exact, in electric colours with white and silver lines.
   - **By version.** The seed picks among at least five arrangements for each end of `round` (a mandala with its middle off the
     centre, a field of tiles, a corridor of arches, a slow vortex, a peacock's fan), with their own folds and colours, and over
     about 15 seconds one grows out of another with no cut.
   - **`amount`** (strength) builds without a jump: 0.25 dim mottled colour that stirs, 0.5 forms that gather and part, 0.75 a whole
     field of them, 1 all of it with depth, detail and the fastest change. Each step holds more than the one before.
3. Put it into the two drafts' `closed` lists in place of `geometry`, each entry with its `source` and `"standing": "guessed"`.
4. Look at it as you go: `node tools/compare.mjs` draws a profile, and a profile whose open list is your effect alone shows it on
   any picture. Judge it beside the DMT draft at 1 as well: the three must not be taken for one another.

## What would be wrong

A net, a cage or a wheel of wire on black. One picture in many colours. A mirrored photograph. DMT's rooms.

## Done when

- `node --test web/tests/closed-forms.test.mjs` holds: the input exactly at `amount` 0; repeatable, and the same frame reached at once
  or after others; at 1 less than a fifth of the frame is darker than 0.05 in light, at both ends of `round`; two seeds are two
  pictures; over the slider in steps of 0.05 no step changes the picture more than three times the middle step.
- `node --test web/tests/closed-eyes.test.mjs web/tests/prototype.test.mjs web/tests/seeing.test.mjs` pass, and the quick Python tests in
  `CLAUDE.md`, "Checks".
- Break the code for the first check once, and say which test failed.
- CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`. Commit under `docs/reports/FX-85/`: for each draft one sheet at 0.25, 0.5, 0.75 and 1 for five
versions, one strip of eight frames over sixteen seconds at 1, and one full-size frame, each a JPEG under 400,000 bytes. Give the
milliseconds a frame at 640 by 360 beside `geometry`'s, and the count of `uv run sensorium flash` over eight seconds of frames of each
at 1. Say what each sheet shows, and what still looks wrong to you.
