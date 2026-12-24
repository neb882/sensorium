# FX-94: on DMT, stepped figures climb what stands upright

> **Status 2026-12-24:** written, not read against the code yet and not started.

**Branch:** `fx-94`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours. Stop and report when the look is reached or the time is out.

## Decides

Between 0.3 and 0.55 of the slider the DMT draft is one picture that gets a little stronger: coiled ridges in cycling colours. Drawn at 0.45 and 0.55 on the hillside and in the room the two can hardly be told apart, and three versions differ in colour alone
(looked at on 2026-12-24). The way in begins at 0.52. So the come-up goes from ridges to a tunnel with nothing between.

A replication by Symmetric Vision, "That moment when forest start to turn into DMT hyperspace", is made of this very stretch. What a second model saw in it is in `docs/exchange/047-*.reply.md`, part E.1. In short: columns of crisp stepped figures in neon colours begin **on the bark of the nearest trunks**,
not in the sky and not from the middle. They grow bright, spill off the trunks as floating brackets, and crawl up and down the trunks in waves, while the wood behind smears and clears again. The trunks and the ground stay to be seen throughout. That is described, not measured, and the draft is an approximation of it.

This order builds that stage. Sheets of dots and cells of every colour, which another replication shows after it, are a later order.

## Files

May touch: `web/effects/climbing-figures.js` (new), `web/effects/index.js`, `web/prototypes.json`, `web/tests/climbing-figures.test.mjs` (new), the open list of `web/profiles/dmt-draft.json`, `web/tests/draft-dmt*.test.mjs` and `tests/test_draft_bars.py` only where a line names what this changes,
`web/tests/cost.test.mjs` (DMT's figure, if it must rise, with the reason), `README.md` (the count of prototypes), `docs/EFFECTS.md`, `docs/page/prototypes.md`, `docs/reports/FX-94.md` and its folder.

May not touch: `web/lib/` other than to import from it, any other effect, any `closed` list, the other four drafts. Another builder is changing `web/effects/geometry.js` and DMT's top (FX-87): leave every entry of the draft that is there today as it is.

## Do

1. **Find what stands upright.** A trial by hand found the trunks on the hillside, and the curtains, the chair's side and the mirror's frame in the room, on the first try. On a small copy of the picture: the slopes of the log of its light, blurred by 0.004 of the height; their products gathered over a window that is tall and thin
   (0.10 of the height by 0.016), so that a long thing counts and a leaf does not; then upright = coherence (from 0.3, full at 0.65) times how near the line is to upright (cosine of twice its angle, from 0.5 to 0.85) times how strong the slopes are for this picture. The strongest runs were then picked greedily, none nearer than 0.07 of the
   height to another. How the page does it is yours: `lib/textured.js` has the slopes, and a small map read back once in a while is allowed where `lib/follow.js` already does so. State its cost.
   - A thing that leans is followed as it leans, up to about 30 degrees. The figures lie along it and are as wide as it is, from 0.03 to 0.12 of the height.
   - Three to seven things at once, the strongest first. Where nothing stands upright, the longest edges in the picture carry them whatever their direction. Where there is no such edge either (a plain wall, a sky), a few columns stand free, faint, at places from the seed.
2. **Draw the figures.** Stepped frets, crosses, nested squares and brackets, the same left and right, one above another without a gap, as on a carved post: a thin bright line round a darker filled shape, with a second, finer drawing inside the shape. The colours are many and saturated, change from figure to figure and cycle slowly.
   - **They are on the thing, not before it.** They take its shading: darker on its dark side, broken by its texture, bent round it at its two edges. In the trial flat, even squares of colour in whole pixels read as stickers from an old computer game. That is the fault to avoid, and it is the first thing you look for.
   - The drawings are made from the seed: at least a dozen that differ in shape, and a version uses three or four of them. Two versions at the same level differ in the figures, the width of the bands and which things carry them, not in hue alone.
   - No drawing is a letter, a known religious or political sign, or copied from a real culture's work or from the reference. A swastika can come out of stepped arms by chance: say how the way you make them cannot give one, and test it.
3. **A wave.** The figures come first at the foot of a thing and climb. A band of light then travels up or down each thing every 5 to 8 seconds, each on its own time, and the figures are bright in it and faint outside it. In the upper half of the range some loosen and float off beside the thing, no farther than 0.15 of the height, and go out.
4. **It keeps to the scene.** The figures stay on their thing while the camera pans, as the other surface effects do (`info.moved`, `docs/page/` on following). A thing that is found or lost comes and goes over about a second, never at once.
5. **Parameters:** `amount` (a strength: how many things and how solid), `size` (the width of a band), `spill` (step 3's floating), `speed`. All zero at 0 of the slider.
6. **The draft.** One entry, after `transformations` and before `tunnel`: nothing below 0.27, one or two things at 0.32, full at 0.45, and held from there to 1, since no effect gets weaker from 0.5 to 1. `spill` from 0.42. The tunnel and the geometry cover it on the way in.
   Give `amount` and `size` a `spread`. The ridges of `surface-relief` lie under the figures and not through them. Every figure guessed, with its `source`.

## What would be wrong

Stickers. A row of game sprites. Figures in the sky while a trunk stands bare. Bands that shake or jump from thing to thing. A grid over the whole picture. The scene gone before the tunnel.

## Done when

- `node --test web/tests/climbing-figures.test.mjs` holds: at `amount` 0 the input's bytes; the same frame, seed and second give the same bytes, in any order; on a drawn picture with two upright posts, one of them leaning by 20 degrees, at least 80 percent of the light added lies on the posts with `spill` 0, and with the posts taken out it does not lie there;
  on a plain grey picture nothing throws and something faint is drawn; on a picture that slides by a known amount the figures slide with it within 0.01 of the height; two seeds differ in where the light is as well as in hue; no drawing of 500 seeds holds the arms named in step 2; odd, upright and one-pixel frames throw nothing.
- Break the search for upright things (put the bands at even distances) and the following, one at a time, and say which test failed.
- A sheet of the draft at 0.30, 0.38, 0.46 and 0.54 on the hillside, in the room and on a forest you may use (freely licensed, or drawn), three versions each: every step holds something the one before does not.
- `node tools/sweep.mjs dmt-draft`, looked at: no new jump, nothing weaker from 0.5 to 1.
- `cost`, `prototype`, `prepare` and `draft-dmt*` in `web/tests/`, and the quick Python tests in `CLAUDE.md`, "Checks". CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`. Commit under `docs/reports/FX-94/`, each a JPEG under 400,000 bytes: the sheet; one frame at full size of a trunk and of a curtain with figures; a strip of a wave over four seconds; the same place in a pan. Give the milliseconds a frame before and after at 640 by 360, the reads a pixel
(`tools/count_reads.mjs`), and the count of `uv run sensorium flash FOLDER --fps 24` over 20 seconds at 0.46. Say what still looks wrong to you.
