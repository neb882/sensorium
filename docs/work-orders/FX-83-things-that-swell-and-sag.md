# FX-83: whole things that swell, sag and melt, for psilocybin

> **Status 2026-12-24:** built and merged into the session branch. What it measured is in `docs/reports/`.

**Branch:** `fx-83`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four
hours. Stop and report when the look is reached or the time is out.

## Decides

The owner said on 2026-12-23 that 1.0 on psilocybin means a heavy level. Its `drifting` moves the picture in patches of one size
that know nothing of what is in it, so a wall and the picture frame on it wobble together like a reflection in water. What the
references describe is things that breathe as things: a trunk that swells, a frame that sags while the wall behind stands still
(`docs/REFERENCES.md`, the fourth batch and "More of Symmetric Vision's replications"; `docs/exchange/040-*.reply.md`: vertical
movement larger than sideways, 0.010 to 0.014 of the height against 0.004 to 0.006; `048-*.reply.md`: planks that sag by 1 to 2.5
percent beside posts that stay straight). `docs/EFFECTS.md`, `drifting`, lists it as missing: "the Index's morphing and melting
kinds, breathing that swells whole objects".

## Files

May touch: `web/effects/melting.js` (new), `web/effects/index.js`, `web/prototypes.json`, `web/tests/melting.test.mjs` (new),
`web/tests/seeing.test.mjs` (its table of prototypes), `docs/EFFECTS.md`, `docs/page/prototypes.md`, `README.md` (the count and the
list of page-only effects).

May not touch: any profile, `drifting` in either language, the renderer in `web/lib/`.

FX-82 adds a prototype at the same time, so both touch `web/prototypes.json`, `web/effects/index.js`, `README.md`, the table in
`web/tests/seeing.test.mjs` and the two documents. Whoever brings the branch up to date second keeps both entries.

## Do

1. Read "A prototype" at the end of `docs/EFFECTS.md`, then `web/effects/surface-relief.js` for how an effect works on a small
   copy, keeps to the scene through `info.moved` and names its figures, and `web/lib/warp-glsl.js` for how a warp is drawn.
2. Build the page effect `melting`, `index` the entry of `drifting` (<https://effectindex.com/effects/drifting>), of which melting
   and breathing are kinds. What a person should see:
   - **Things found in the picture without a trained model.** A few large regions from an edge-keeping smoothing of colour and
     light on a small copy, or a distance from its strong coarse edges, whichever holds still better from frame to frame. The
     finding may be rough. It may not flicker: a region that comes or goes does so over about a second. What lies behind the
     others (a wall, a sky, the ground) is not a thing: it neither swells nor sags.
   - **`swell`:** each region grows and shrinks about its own middle, each in its own time, 3.5 to 6 seconds a breath, by up to
     about 0.04 of the height at its rim at 1. The rim moves over what is behind it; what is behind does not move with it.
   - **`sag`:** a region slumps downward, most at its middle and least where it is held at the top, like warm wax, up to about 0.06
     of the height at 1, and eases back. Long straight edges bow. Drips along a lower rim are welcome if they look like melting
     and not like rain.
   - **Hidden seams.** Where a region draws back, what is uncovered is the neighbour's own surface stretched over, never black, a
     hole or a repeat of the rim.
3. Parameters: `swell` (strength), `sag` (strength), `size` (how large the things are), `speed` (steady), and what else the look
   needs. Every figure is guessed.
4. Look at it as you go, in time above all: strips of twelve frames over six seconds on `web/scenes/room.jpg` (the armchair, the
   curtains and the mirror are the things), `web/scenes/hillside.jpg` and `web/photo.png`, alone and in the psilocybin draft
   (`node tools/compare.mjs`, whose top says how).

## What would be wrong

The same ripple over everything, which `drifting` already gives. A thing torn from its surroundings, or its outline doubled. A
face-like or comic bulge. Jelly: more than about one breath in 3.5 seconds.

## Done when

- `node --test web/tests/melting.test.mjs` holds: the input exactly with `swell` and `sag` at 0; repeatable, and on a still
  picture the same frame reached at once or after others (state kept from frame to frame is allowed, and the first frame shows its
  regions whole); on a drawn picture of a red disc on a striped grey wall, at `swell` 1 and `sag` 0, the disc's area changes by at
  least 12 percent between its widest and narrowest in one breath while stripes further than 0.15 of the height from its rim move
  by less than 0.004 of the height; with `sag` alone the disc's middle goes down and never up; it goes with a scene that
  `info.moved` says moved; no black pixel on a picture that has none.
- `node --test web/tests/prototype.test.mjs web/tests/seeing.test.mjs` pass, and the quick Python tests in `CLAUDE.md`, "Checks".
- Break the code for the first and the disc check once each, and say which test failed.
- CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`. Commit under `docs/reports/FX-83/` one strip a scene (twelve frames over six seconds, the
psilocybin draft with the effect) and one sheet of the draft now beside the draft with it at 0.5 and 1, each a JPEG under 400,000
bytes. Give the profile entry you would use at 0, 0.25, 0.5, 0.75 and 1, and the milliseconds a frame at 640 by 360 beside
`surface-relief`'s. Say what each strip shows, and what still looks wrong to you.
