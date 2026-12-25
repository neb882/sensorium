# FX-98: no place of one colour at the top of DMT

> **Status 2026-12-25:** merged into the session branch after two rounds, with a test added for three of its rules; DMT opens at 0.95 so that it is seen.

**Branch:** `fx-98`, from `ccr-3336c323-o8d9o0` once FX-97 is in it. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** three hours.

Read `CLAUDE.md`, this file, what `docs/EFFECTS.md` says of FX-86 and FX-87 under `geometry`, and `web/lib/fractal-space.js` whole.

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
hundred were nearly one colour. The mean chroma fell from 0.388 to 0.336. It is guessed, and it is not to be copied as it stands:

- It jumps. `uPulse` starts again at a whole turn, and half of it does not: test 9 of `geometry-space` sees 116 levels there. With a whole
  `uPulse` the test passes. A clock in an accent takes a whole multiple of `uPulse`, and `uHueAt` starts again at 1 / `reach`.
- It turns the colour of the scene on the walls too, and no test notices.
- Places of yellow and gold went to olive and mustard, which reads as mud.
- The gold world lost its golds.
- Fine parts of a second colour in a busy place read as speckle.

## What to build

1. **A second and a third colour for every look,** chosen for the look and not turned blindly. Each palette in `LOOK_PALETTES` gets its accents, or
   a rule gives them, so that every look holds at least two hues a quarter of the wheel or more apart, with all of them clean: no olive,
   mustard or grey-brown over a large part of the frame. The gold world stays led by gold, red and black and takes its accents as small, deep
   ones (turquoise, garnet and violet, as in enamel).
2. **They follow the forms.** Whole pods, panes, ribs or hollows take an accent. A part finer than about 6 pixels at 360 high keeps the colour round
   it. Nothing slides over the surface faster than the wave of colour that runs down the way today.
3. **They change the palette's colours before the scene is mixed in,** so that the scene on the walls (`painted`) keeps its own.
4. **`one colour` becomes `two colours`** in `DRAWINGS`: the light on the forms in one hue and their depths in another, at least a quarter of the
   wheel apart. Its light and dark stay as they are.
5. **Only at the top.** Up to `restyle` 1.7 the space is as it is now, to the pixel, and it comes in with the looks to 2.5: `far` in `spaceOf`
   is 0 up to `LOOKS_FROM` and can be handed to the shader. The draft's closed list stands at 0.5 and under, so it does not change.
6. No random draw of an existing stream may move: a new draw takes a stream of its own, so that each version keeps its places.

The shapes, the way, the light, the pace and the sound's part do not change.

## Limits

The files you may change: `web/lib/fractal-space.js`; `web/effects/geometry.js`, to pass something on and to mend the words on `restyle`;
`web/tests/geometry-space.test.mjs` and a new `web/tests/fractal-space-before.mjs`; `docs/EFFECTS.md`; `docs/reports/`; and in
`web/profiles/dmt-draft.json` only the words "in one colour" in the `source` of `geometry`. No figure of the draft is to be changed. No more texture reads a pixel
than now, and at 1 no more than 5 percent more milliseconds a frame at 640 by 360 over ten frames each, before and after, one after
the other on the same machine.

## Done when

- The same 60 frames, before and after: the middle frame at 4.5 hues or more, no more than 5 in a hundred under 2.5, and the mean chroma at
  0.35 or more, or no lower than your "before" if that is under it.
- No place is olive or brown over most of the frame. Look at all 60 yourself, and at full size at the ten with the most yellow.
- Flashing: `uv run sensorium flash FOLDER --fps 24` on 192 frames of `web/scenes/hillside.jpg` at 320 by 180, drawn as the 60 are, of versions 0, 3, 6
  and 13 at 1. No more than half a flash a second above what each counts before.
- Three tests added to `web/tests/geometry-space.test.mjs`. Break each once and say what noticed.
  - Every look has its colours: in each palette of each world and each drawing, the shapes hall, star, flower and passage (the first shape of each)
    at 3 and 17 seconds, `painted` 0 over a flat grey, 112 by 63. The median of a look's eight frames is at least 2.5 hues, and 2.0 in the
    gold world. (Today 474 of the 704 frames are under 2.5. They take about 15 seconds to draw.)
  - Up to `restyle` 1.7 nothing has moved: `web/tests/fractal-space-before.mjs` is the module as it was, held by its hash as
    `geometry-places-before.mjs` is, with a program key of its own. [`spaceProgram` keeps one program for each key, so a copy with the
    same key would draw with the new shader.] At `restyle` 0, 1 and 1.7 the uniforms the old module has are equal, a new one is 0, and
    the frames are the same bytes.
  - The scene on the walls keeps its hue: with `painted` 1 over a flat red picture and over a flat blue one, at `restyle` 2.5 in the filled
    drawing, the parts that the scene covers are as red and as blue as before.
- `node --test` on `geometry-space`, `geometry-worlds`, `geometry`, `draft-dmt` and `cost` in `web/tests/`, the quick Python tests, and CI on the
  branch's head, read. No test that is there now has to be changed for this, by the reader's trial.

## Report

`docs/reports/FX-98.md`, in the form of `.claude/agents/sn-builder.md`, with the sheet of 60 before and after, the ten yellowest after at 640 by 360, and
one strip of twelve frames a tenth of a second apart. Each a JPEG under 400,000 bytes. Say what still looks wrong to you.
