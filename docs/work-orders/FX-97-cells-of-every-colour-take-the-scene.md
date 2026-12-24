# FX-97: on DMT, cells of every colour take the scene before the tunnel opens

> **Status 2026-12-24:** read against the code and mended from what the reader measured.

**Branch:** `fx-97`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours. Stop and report when the look is reached or the time is out.

## Decides

FX-94 gave the come-up its climbing figures. Drawn on 2026-12-24 on the hillside and in the room at 0.44, 0.48, 0.52 and 0.56, versions 0 and 1, the DMT draft is still one picture over that stretch: the coiled ridges of `surface-relief` fill every frame, and the four steps can hardly be told apart.
Then, between 0.56 and 0.6, the scene is a tunnel, in the versions whose way in is the tunnel.

The longer Symmetric Vision replication has a stage there (`docs/REFERENCES.md`, "A second, longer Symmetric Vision DMT replication", 49 to 54 seconds): small cells of every colour cover the leaves and stones, and thicken until the scene is only its coarse light, which whitens. After it the scene is gone. That is described, by the main session from frames.
This order builds that stage. The thin curved sheets of lines and dots that hang over the scene before it (36 to 45 seconds) are a later order.

## Files

May touch: `web/effects/colour-cells.js` (new), `web/effects/index.js`, `web/prototypes.json`, `web/tests/colour-cells.test.mjs` (new), the open list of `web/profiles/dmt-draft.json`, `docs/PROFILES.md` (the DMT row of its table of spreads, which `tests/test_document_words.py` holds to the drafts), `web/tests/draft-dmt.test.mjs` only where a line names what this changes, `web/tests/seeing.test.mjs` (its list of prototypes, `index: null`),
`web/tests/cost.test.mjs` (DMT's figure, if it must rise, with the reason), `README.md` (the count of prototypes), `docs/EFFECTS.md`, `docs/page/prototypes.md`, `docs/reports/FX-97.md` and its folder.

May not touch: `web/lib/` other than to import from it, any other effect, any `closed` list, the other four drafts, and the text of the entries that are in the draft today.

## Do

1. **The cells.** The plane is cut into irregular cells of three sizes mixed, 0.010 to 0.030 of the height across (`size` 1). `lib/cells-glsl.js` has scattered cells of one size, which may be a start. A cell is one flat colour, a little brighter in its middle, with a thin bright rim in the opposite hue. No black outlines.
   - **Its light is the scene's.** A cell takes the coarse light of `input` under it (blurred by about its own size), at its full range above a floor of about 0.2, so that at full cover the horizon, the trunks' masses, the chair and the window can still be read from across a room. A saturated colour is made paler or darker as far as its luma needs. (`input` and not `source`: by its place in the list the scene is already enlarged.)
   - **Its hue is the seed's, in families.** Neighbours share a hue within about 0.1 over patches of 10 to 40 cells, about one cell in five is of a far hue, and the families together hold every hue. The colours are saturated and luminous.
   - They lie on the scene: on ground that runs away they are flatter and smaller toward the horizon. Take that from the picture if it can be had cheaply (rows nearer the horizon, or the size of the texture). If it cannot, leave it out and say so.
2. **How they come.** A cell grows from a point at its middle to its full size, over about a tenth of `cover`. They come patch by patch, first where the scene is busy in `source` (leaves, stones, folds, edges; in `input` the ridges are busy everywhere), then over the rest, the sky and bare walls last. A patch's edge is ragged, with small cells ahead of it. Never a sprinkle of whole cells over the frame.
   - Between the cells the scene is seen as it is drawn so far, dimmer as they thicken.
   - At `cover` 0.85 the whole frame is taken. Above it only the light swells, without a white frame.
3. **They live.** Cells swell and shrink by up to a fifth, each on its own time of 2 to 5 seconds. The families' hues travel through the scene like a slow wave, about once in 6 seconds. A few cells split in two or join with a neighbour. Nothing blinks: a cell's light does not change by more than a tenth in a tenth of a second.
4. **They keep to the scene** as the other surface effects do (`follows: true`, `info.moved`, `docs/page/sticking-to-the-scene.md`). A cell keeps its colour and its place while the camera moves, and new ones come in at the frame's edge. They turn with `info.moved.turn`. Under a zoom they grow with the scene, and the cut is a function of `info.moved.zoom` alone: two sizes of cell melt into one another over a band of zoom at each factor of 1.6, with no memory and no timing in seconds.
   A first frame and a still picture show what `cover` asks for at once. Everything comes from `info.seconds`, `info.moved` and the values alone, so that a seek and playing on agree. (The enlargement before it makes the scene move up to a tenth further than the cells in a pan. That is accepted.)
5. **Parameters:** `cover` (a strength, 0 to 1, default 0: how much of the scene is taken), `size` (a factor, 0.5 to 2, default 1), `live` (a strength, 0 to 1, default 0: step 3's swelling and splitting), `speed` (`steady`, 0 to 3, default 1). It says `flicker: false` and `dims: false`. At `cover` 0 with `live` 1 the input's bytes.
6. **The draft.** One entry, after `transformations` and before `visual-noise`, so that no vein is drawn over the cells and no hue turned, and the tunnel bends them into its walls. (Earlier in the list the later entries washed the colours to pastel.) The cells grow over the climbing figures, which have had their stretch by then, and the climbing figures keep their seed. Nothing below 0.46, the first patches at 0.48, about half of the busy ground at 0.52, nearly all of the scene at 0.57, all of it at 0.6, and held from there to 1. `live` is full from 0.5. `cover` has a `spread` of at most 0.15, so its curve goes to 1 (a version at 0.85 of it still takes the whole frame), and `size` one of 0.25. Every figure guessed, with its `source`.
   - Look at what the later entries do to it: the grain, the tunnel in its versions, the first ribs of `geometry` from 0.54. If one of them spoils the cells, say so with a picture, and change nothing outside your files.
   - From about 0.62 `geometry` paints the walls of its places with a small copy of `input`, so at the top, where the draft opens (0.85), the walls are painted with the cells. That is accepted, and it is the first thing a visitor sees: draw versions 0, 3 and 6 at 0.85 and at 1 before and after, look, and say which is richer. If the walls are poorer for it, say so and do nothing.
   - Every entry after the new one moves down a place, so its seed changes in every version, and the sound of the places with it. That is accepted. Say what version 0 visits at the top before and after.
   - Aim for 30 reads a pixel or fewer at 1: the draft reads 491.7 and 537.9 are allowed. Places and hues come from the hash with no read; the light and the busyness from small blurred copies. Do not lower `cover` toward 1 to save them.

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

- `node --test web/tests/colour-cells.test.mjs` holds, in under 150 seconds on CI. Luma is that of sRGB (0.2126, 0.7152, 0.0722), blurs are Gaussian, and a pixel is taken when it differs from the input by more than 30 levels, which the dimming alone never reaches:
  - at `cover` 0 with `live` 1 the input's bytes; at one second the same bytes from a new instance as from one that drew other seconds first;
  - on a picture half busy and half plain, at `cover` 0.35 at least three quarters of what is taken lies in the busy half; at 0.85 no square of 0.02 of the height has under half its pixels taken;
  - at `cover` 1 the luma, blurred by 0.05 of the height, follows the input's blurred the same way: correlation at least 0.85 on the hillside and in the room. (The trial gives 0.89 to 0.98, a light held constant 0.57 at most.) The 95th percentile of the luma is under 0.95;
  - at `cover` 1 on a plain grey, twelve sectors of hue each hold at least 3 percent of the frame, and neighbouring cells differ in hue by less than 0.1 round the circle for at least 0.33 of the pairs. (Hues at random give 0.20: show that they fail.)
  - on a plain grey, raising `cover` in steps of 0.01, most cells are seen at between a quarter and three quarters of their full area at some step;
  - no lattice: the peak of the middles' order is under half of that of the same cells planted with no scatter;
  - one instance draws a frame, then the picture slid by 0.1 of the height with `info.moved` saying so, at the same `info.seconds`: away from the new edge the pixels are those of the first frame, moved; with `info.moved` at 0 they are not. The same for a turn of 5 degrees;
  - over two seconds at 12 frames a second on a still picture, no square of 0.02 of the height changes its mean luma by more than 0.1 (of 1) between two frames;
  - odd, upright and one-pixel frames throw nothing; two seeds differ in which pixels are taken at `cover` 0.35 and in the cells' borders at 1.
- Break these one at a time and say which test failed: the hues at random, the light taken from a constant, the carrying by `info.moved`, whole cells at once, intensity 0, repeatability.
- A sheet of the draft at 0.44, 0.48, 0.52, 0.56 and 0.60 on the hillside, in the room and on a wood you may use (`docs/reports/FX-94/forest.py` draws one), three versions each, one for each way in. Side by side, a person who has not read this order would put the five steps in order.
- `node tools/sweep.mjs dmt-draft` before and after, looked at: no new `jump` or `back` mark up to 0.7 but one that is the cells' own coming. (Today: `back` at 0.55, none else below 0.75.) Say what moved above; the places' new seed moves marks there.
- `cost`, `prototype`, `prototypes`, `ui` (it holds the order of `web/prototypes.json` to that of `index.js`), `prepare`, `seeing`, `closed-eyes`, `climbing-figures` and `draft-dmt` in `web/tests/`, and the quick Python tests in `CLAUDE.md`, "Checks", with `tests/test_document_words.py`. CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`. Commit under `docs/reports/FX-97/`, each a JPEG under 400,000 bytes: the sheet; one frame at full size at 0.50 and one at 0.57 for each of the hillside and the room; a strip over four seconds at 0.54; the same place in a pan. Give the milliseconds a frame before and after at 640 by 360, the reads a pixel (`tools/count_reads.mjs`),
and the count of `uv run sensorium flash FOLDER --fps 24` over 20 seconds at 0.54. Say what still looks wrong to you.
