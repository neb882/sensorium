# FX-97: on DMT, cells of every colour take the scene before the tunnel opens

> **Status 2026-12-24:** written, not yet read against the code.

**Branch:** `fx-97`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours. Stop and report when the look is reached or the time is out.

## Decides

FX-94 gave the come-up its climbing figures. Drawn on 2026-12-24 on the hillside and in the room at 0.44, 0.48, 0.52 and 0.56, versions 0 and 1, the DMT draft is still one picture over that stretch: the coiled ridges of `surface-relief` fill every frame, and the four steps can hardly be told apart.
Then, between 0.56 and 0.6, the scene is a tunnel.

The longer Symmetric Vision replication has a stage there (`docs/REFERENCES.md`, "A second, longer Symmetric Vision DMT replication", 49 to 54 seconds): small cells of every colour cover the leaves and stones, and thicken until the scene is only its coarse light, which whitens. After it the scene is gone. That is described, by the main session from frames.
This order builds that stage. The thin curved sheets of lines and dots that hang over the scene before it (36 to 45 seconds) are a later order.

## Files

May touch: `web/effects/colour-cells.js` (new), `web/effects/index.js`, `web/prototypes.json`, `web/tests/colour-cells.test.mjs` (new), the open list of `web/profiles/dmt-draft.json`, `web/tests/draft-dmt.test.mjs` and `tests/test_draft_bars.py` only where a line names what this changes, `web/tests/seeing.test.mjs` (its list of prototypes),
`web/tests/cost.test.mjs` (DMT's figure, if it must rise, with the reason), `README.md` (the count of prototypes), `docs/EFFECTS.md`, `docs/page/prototypes.md`, `docs/reports/FX-97.md` and its folder.

May not touch: `web/lib/` other than to import from it, any other effect, any `closed` list, the other four drafts, and the text of the entries that are in the draft today.

## Do

1. **The cells.** The plane is cut into irregular cells of three sizes mixed, 0.010 to 0.030 of the height across (`size` 1). `lib/cells-glsl.js` and the veins of `transformations.js` have cell drawing you may use. A cell is one flat colour, a little brighter in its middle, with a thin bright rim in the opposite hue. No black outlines.
   - **Its light is the scene's.** A cell takes the coarse light of `source` under it (blurred by about its own size), from a floor of about 0.2, so that at full cover the horizon, the trunks' masses, the chair and the window can still be read from across a room.
   - **Its hue is the seed's, in families.** Neighbours share a hue within about 0.1 over patches of 10 to 40 cells, about one cell in five is of a far hue, and the families together hold every hue. The colours are saturated and luminous.
   - They lie on the scene: on ground that runs away they are flatter and smaller toward the horizon. Take that from the picture if it can be had cheaply (rows nearer the horizon, or the size of the texture). If it cannot, leave it out and say so.
2. **How they come.** A cell grows from a point at its middle to its full size, over about a tenth of `cover`. They come patch by patch, first where the scene is busy (leaves, stones, folds, edges), then over the rest, the sky and bare walls last. A patch's edge is ragged, with small cells ahead of it. Never a sprinkle of whole cells over the frame.
   - Between the cells the scene is seen as it is drawn so far, dimmer as they thicken.
   - From `cover` 0.85 on the light of the whole swells, without a white frame: the brightest twentieth of the picture stays under 0.95.
3. **They live.** Cells swell and shrink by up to a fifth, each on its own time of 2 to 5 seconds. The families' hues travel through the scene like a slow wave, about once in 6 seconds. A few cells split in two or join with a neighbour. Nothing blinks: a cell's light does not change by more than a tenth in a tenth of a second.
4. **They keep to the scene** as the other surface effects do (`follows: true`, `info.moved`, `docs/page/sticking-to-the-scene.md`). A cell keeps its colour and its place while the camera moves, and new ones come in at the frame's edge. Under a zoom they grow with the scene, and are cut anew only when they have grown or shrunk by more than about 1.6, melting over about a second.
   A first frame and a still picture show what `cover` asks for at once. Everything comes from `info.seconds`, `info.moved` and the values alone, so that a seek and playing on agree.
5. **Parameters:** `cover` (a strength: how much of the scene is taken), `size` (a factor, 1), `live` (a strength: step 3's swelling and splitting), `speed` (`steady`). At `cover` 0 the input's bytes.
6. **The draft.** One entry, after `drifting` and before `climbing-figures`, so that the figures stand on top of the cells and the tunnel bends the cells into its walls. Nothing below 0.46, the first patches at 0.48, about half of the busy ground at 0.52, nearly all of the scene at 0.57, all of it at 0.6, and held from there to 1. `cover` and `size` have a `spread`. Every figure guessed, with its `source`.
   - Look at what the later entries do to it. `transformations` draws veins and a mesh over it, `colour-shifting` turns its hues, `tracers` trails it, and the first ribs of `geometry` come at 0.54. If the veins or the grain spoil the cells, say so with a picture, and change nothing outside your files.
   - Every entry after the new one moves down a place, so its seed changes in every version. That is accepted. Say what version 0 visits at the top before and after.

## What was tried

A trial by hand on the draft's own frames at 0.52, in two rounds:

- Hues at random for every cell average out to grey at arm's length, and look like confetti. Families mended it.
- Black outlines and one size of cell look like the stained-glass filter of a picture editor. That is the fault to avoid, and it is the first thing you look for.
- Whole cells that appear here and there look like confetti too. Growing from a point, patch by patch, mended it.
- With the light held too even, the scene was gone at full cover in the room: nothing could be told from anything. With the scene's light at its full range it was there.
- Cells of 0.024 of the height across looked better than cells of 0.040.

## What would be wrong

Stained glass, a mosaic of tiles, confetti, television snow. Grey from a distance. A regular grid. Cells that swim over the scene when the camera moves, or flicker. The four steps from 0.46 to 0.58 looking alike again.

## Done when

- `node --test web/tests/colour-cells.test.mjs` holds, in under 150 seconds on CI:
  - at `cover` 0 the input's bytes; at one second the same bytes from a new instance as from one that drew other seconds first;
  - on a picture half busy and half plain, at `cover` 0.35 at least three quarters of what is taken lies in the busy half; at 1 no part of the frame is left;
  - at `cover` 1 the picture, blurred by 0.05 of the height, follows the light of the source blurred the same way: correlation at least 0.85 on the hillside and in the room;
  - at `cover` 1 on a plain grey, twelve sectors of hue each hold at least 3 percent of the frame, and neighbouring cells differ in hue by less than 0.1 for at least 60 percent of the pairs;
  - the middles of the cells are on no regular lattice: write a measure that finds a planted grid, and show that it does;
  - one instance draws a frame, then the picture slid with `info.moved` saying so: the cells are those of the first frame, moved, within 0.01 of the height; with `info.moved` at 0 they are not;
  - over two seconds at 12 frames a second no cell's light changes by more than a tenth in a tenth of a second, on a still picture;
  - odd, upright and one-pixel frames throw nothing; two seeds differ in where the light is as well as in hue.
- Break these one at a time and say which test failed: the hues at random, the light taken from a constant, the carrying by `info.moved`, whole cells at once, intensity 0, repeatability.
- A sheet of the draft at 0.44, 0.48, 0.52, 0.56 and 0.60 on the hillside, in the room and on a wood you may use (`docs/reports/FX-94/forest.py` draws one), three versions each. Side by side, a person who has not read this order would put the five steps in order.
- `node tools/sweep.mjs dmt-draft`, looked at: no new jump, nothing weaker from 0.5 to 1.
- `cost`, `prototype`, `prepare`, `seeing`, `closed-eyes`, `climbing-figures` and `draft-dmt` in `web/tests/`, and the quick Python tests in `CLAUDE.md`, "Checks". CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`. Commit under `docs/reports/FX-97/`, each a JPEG under 400,000 bytes: the sheet; one frame at full size at 0.50 and one at 0.57 for each of the hillside and the room; a strip over four seconds at 0.54; the same place in a pan. Give the milliseconds a frame before and after at 640 by 360, the reads a pixel (`tools/count_reads.mjs`),
and the count of `uv run sensorium flash FOLDER --fps 24` over 20 seconds at 0.54. Say what still looks wrong to you.
