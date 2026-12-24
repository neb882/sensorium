# FX-98: no place of one colour at the top of DMT

> **Status 2026-12-24:** written, being read against the code. It goes to a builder once FX-97 has landed.

**Branch:** `fx-98`, from `ccr-3336c323-o8d9o0` once FX-97 is in it. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** three hours.

Read `CLAUDE.md`, this file, what
`docs/EFFECTS.md` says of FX-86 and FX-87 under `geometry`, and `web/lib/fractal-space.js` whole.

## What is wrong

At the top of the slider the DMT draft flies through places whose forms differ a great deal and whose colours do not. On the hillside at 1,
in versions 0 to 11 at 6, 16 and 26 seconds and versions 12 to 23 at 6 and 16, 60 frames of 320 by 180, 42 in a hundred are nearly one
colour, and several are one hue alone: a green place, a brown place, a blue place. The middle frame holds 2.9 hues by the count below. (Drawn with
`window.sensorium.render(image, draft, 1, {}, { allowFlicker: true, seconds, version })` over `web/scenes/hillside.jpg`, on the session branch before
FX-97. FX-97 lands first and deals the places anew, so draw the 60 again on your base for "before": the versions named below will show others.)

Three things make it so. One look in four is the drawing `one colour` (`DRAWINGS`). The palettes of `ember`, `cold` and `gold` are narrow by
design. And in `panes` and `filled` the hue runs slowly over the surface, so a near wall shows one part of the wave.

The reference is the second Symmetric Vision replication (`docs/REFERENCES.md`, "A second, longer Symmetric Vision DMT replication"): the
picture is green and magenta, then red and green, several hues at once, and "for a moment the whole is one colour (red)". A moment, not a
place. The owner has asked for much more colour in DMT.

## How the hues are counted

For each pixel, chroma is the largest of red, green and blue less the smallest, on the picture's own values from 0 to 1. The hues are put in 12
equal sectors, each pixel weighed by its chroma, and the shares `p` of the sectors give `exp(-sum(p * ln p))`: 1 for one hue, 12 for all alike.

## What was tried

In the shader of `fractal-space.js`, just before the line that mixes in the haze, part of the surface had its colour turned round the grey line
with its light kept: by 2.3 radians where `sin(7 * tr.y + 4 * tr.x + 0.5 * uPulse)` is high, and by -1.5 where `sin(6 * tr.z - 5 * tr.w + 1.7)`
is. Whole forms change colour, since the folds' own figures choose them. The same 60 frames then held 5.4 hues in the middle, and 3 in a
hundred were nearly one colour. It is guessed, and it is not finished:

- places of yellow and gold went to olive and mustard, which reads as mud (versions 9 at 26 seconds, 19 at 16, 23 at 16);
- the gold world lost its golds;
- fine parts of a second colour in a busy place read as speckle (version 6 at 16 seconds, 13 at 6).

## What to build

1. **A second and a third colour for every look,** chosen for the look and not turned blindly. Each palette in `LOOK_PALETTES` gets its accents, or
   a rule gives them, so that every look holds at least two hues a quarter of the wheel or more apart, with all of them clean: no olive,
   mustard or grey-brown over a large part of the frame. The gold world stays led by gold, red and black and takes its accents as small, deep
   ones (turquoise, garnet and violet, as in enamel).
2. **They follow the forms.** Whole pods, panes, ribs or hollows take an accent. A part finer than about 6 pixels at 360 high keeps the colour round
   it. Nothing slides over the surface faster than the wave of colour that runs down the way today.
3. **`one colour` becomes a drawing in two:** the light on the forms in one hue and their depths in another, at least a quarter of the wheel
   apart. Its light and dark stay as they are. The name in `DRAWINGS` changes with it.
4. **Only at the top.** Up to `restyle` 1.7 the space is as it is now, to the pixel, and it comes in with the looks to 2.5 (`LOOKS_FROM`,
   `LOOKS_WHOLE`). The closed list's looks take it too where they use this space.
5. No random draw of an existing stream may move: a new draw takes a stream of its own, so that each version keeps its places.

The scene painted on the walls (`painted`) keeps its own colours. The shapes, the way, the light, the pace and the sound's part do not change.

## Limits

The files you may change: `web/lib/fractal-space.js`, `web/effects/geometry.js` where it must pass something on, `web/tests/geometry-space.test.mjs`,
`docs/EFFECTS.md`, `docs/reports/`. The DMT draft is not to be changed. No more texture reads a pixel than now, and at 1 no more than 5
percent more milliseconds a frame at 640 by 360 over ten frames each, before and after, one after the other on the same machine.

## Done when

- The same 60 frames, before and after: the middle frame at 4.5 hues or more, no more than 5 in a hundred under 2.5, and the mean chroma no lower.
- No place is olive or brown over most of the frame. Look at all 60 yourself, and at full size at the ten with the most yellow.
- `sensorium flash` over 192 frames at 24 a second of versions 0, 3, 6 and 13 at 1: no more than half a flash a second above what each counts
  before.
- Tests added to `web/tests/geometry-space.test.mjs`: every look of every world, in every drawing, holds at least 2.5 hues on a flat grey (four
  shapes, two moments each), and the space at `restyle` 1.7 is as it was, by a hash of its uniforms and its frames against the module before.
  Break each once and say what noticed.
- `node --test` on `geometry-space`, `geometry-worlds`, `geometry`, `draft-dmt` and `cost` in `web/tests/`, the quick Python tests, and CI on the
  branch's head, read.

## Report

`docs/reports/FX-98.md`, in the form of `.claude/agents/sn-builder.md`, with the sheet of 60 before and after, the ten yellowest after at 640 by 360, and
one strip of twelve frames a tenth of a second apart. Each a JPEG under 400,000 bytes. Say what still looks wrong to you.
