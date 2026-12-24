# FX-94: on DMT, stepped figures climb what stands upright

> **Status 2026-12-24:** read against the code and mended from what the reader measured.

**Branch:** `fx-94`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours. Stop and report when the look is reached or the time is out.

## Decides

Between 0.3 and 0.55 of the slider the DMT draft is one picture that gets a little stronger: coiled ridges in cycling colours. Drawn at 0.45 and 0.55 on the hillside and in the room the two can hardly be told apart, and three versions differ in colour alone
(looked at on 2026-12-24). The way in begins at 0.52. So the come-up goes from ridges to a tunnel with nothing between.

A replication by Symmetric Vision, "That moment when forest start to turn into DMT hyperspace", is made of this very stretch. What a second model saw in it is in `docs/exchange/047-*.reply.md`, part E.1. In short: columns of crisp stepped figures in neon colours begin **on the bark of the nearest trunks**,
not in the sky and not from the middle. They grow bright, spill off the trunks as floating brackets, and crawl up and down the trunks in waves, while the wood behind smears and clears again. The trunks and the ground stay to be seen throughout. That is described, not measured, and the draft is an approximation of it.

This order builds that stage. Sheets of dots and cells of every colour, which another replication shows after it, are a later order.

## Files

May touch: `web/effects/climbing-figures.js` (new), `web/effects/index.js`, `web/prototypes.json`, `web/tests/climbing-figures.test.mjs` (new), the open list of `web/profiles/dmt-draft.json`, `web/tests/draft-dmt.test.mjs` and `tests/test_draft_bars.py` only where a line names what this changes,
`web/tests/seeing.test.mjs` (its list of prototypes), `web/tests/cost.test.mjs` (DMT's figure, if it must rise, with the reason: today 489.5 reads a pixel of 537.9 allowed), `README.md` (the count of prototypes), `docs/EFFECTS.md`, `docs/page/prototypes.md`, `docs/reports/FX-94.md` and its folder.

May not touch: `web/lib/` other than to import from it, any other effect, any `closed` list, the other four drafts. Another builder has changed `web/lib/fractal-space.js` and two notes in the draft (FX-87): leave the text of every entry that is there today as it is.

## Do

1. **Find what stands upright.** Search and shade from `source`, the frame as it came in, and not from `input`, which has ridges all over it by then. A trial by hand lit up the trunks on the hillside, and the curtains, the chair's side and the mirror's frame in the room, on the first try. On a small copy of the picture: the slopes of the log of its light, blurred by 0.004 of the height; their products gathered over a window that is tall and thin
   (0.10 of the height by 0.016), so that a long thing counts and a leaf does not; then upright = coherence (from 0.3, full at 0.65) times how near the line is to upright (cosine of twice its angle, from 0.3 to 0.75: nothing at 36 degrees, half at 29, full at 21) times how strong the slopes are for this picture. That map works. The trial then only marked its strongest points, which lie on edges and not on things.
   The joining is yours: join what is upright into runs along their own lines, each with a foot, a top and a lean. Two edges side by side, up to 0.12 of the height apart, are one thing: its middle is between them and its width is their distance. Rank runs by summed strength, then take things, none nearer than 0.07 of the height to another anywhere along them.
   How the page does it is yours: `lib/textured.js` has slopes of the lightness, which will do as well as the log. A small map read back now and then is allowed (`lib/follow.js` reads one every frame, `long-shadows.js` once a cycle). `tools/count_reads.mjs` counts the fourth frame alone, so count the search's own frame and give its reads and milliseconds apart.
   - A thing that leans is followed as it leans, up to about 30 degrees. The figures lie along it and are as wide as it is, held from 0.03 to 0.12 of the height, so a trunk thinner than that gets 0.03.
   - Three to seven things at most, chosen by the seed from the ten strongest, stronger ones more often. Never fill up the number: two posts carry two. Where nothing stands upright, the longest edges in the picture carry them whatever their direction. Where there is no such edge either (a plain wall, a sky), a few columns stand free, faint, at places from the seed.
2. **Draw the figures.** Stepped frets, crosses, nested squares and brackets, the same left and right, one above another without a gap, as on a carved post: a thin bright line round a darker filled shape, with a second, finer drawing inside the shape. The colours are many and saturated, change from figure to figure and cycle slowly.
   - **They are on the thing, not before it.** They take its shading: darker on its dark side, broken by its texture, bent round it at its two edges. In the trial flat, even squares of colour in whole pixels read as stickers from an old computer game. That is the fault to avoid, and it is the first thing you look for.
   - The drawings are made from the seed: at least a dozen that differ in shape, and a version uses three or four of them. Two versions at the same level differ in the figures, the width of the bands and which things carry them, not in hue alone.
   - No drawing is a letter, a known religious or political sign, or copied from a real culture's work or from the reference. A swastika can come out of stepped arms by chance: so the drawings are made in script as small grids and exported, and one that holds four arms from one middle that all turn the same way is thrown out.
3. **A wave.** The figures come first at the foot of a thing and climb. A band of light then travels up or down each thing every 5 to 8 seconds, each on its own time, and the figures are bright in it and faint outside it. In the upper half of the range some loosen and float off beside the thing, no farther than 0.15 of the height, and go out.
4. **It keeps to the scene.** The figures stay on their thing while the camera pans, as the other surface effects do (`follows: true`, `info.moved`, `docs/page/sticking-to-the-scene.md`). In a moving picture a thing that is found or lost comes and goes over about a second, never at once.
   - On the first frame and on a still picture every thing is there whole. How high the figures have climbed goes with `amount`, so that a hand on the slider sees them climb. The wave is worked out from `info.seconds` and the values alone, never from when a thing was found.
5. **Parameters:** `amount` (a strength: how many things, how high and how solid), `size` (a factor on the width taken from the thing), `spill` (step 3's floating, a strength), `speed` (`steady`, as every value multiplied by time must be, or a come-down jumps). `size` and `speed` have defaults above 0. At 0 of the slider nothing is drawn.
6. **The draft.** One entry, after `drifting` and before `magnification`, so that the enlargement carries the figures with the scene. (Later in the list they would stand beside their trunks: at 0.45 the enlargement moves a trunk at the frame's side by 0.06 of the height.) Nothing below 0.27, one or two things at 0.32, full at 0.45, and held from there to 1, since no effect gets weaker from 0.5 to 1. `spill` from 0.42. The tunnel and the geometry cover it on the way in.
   Give `amount` and `size` a `spread`. The ridges of `surface-relief` lie under the figures and not through them. Every figure guessed, with its `source`.
   - `colour-shifting` then turns the figures' hues, `tracers` trails them and `transformations` draws its veins over them. Look at that. If the veins spoil the figures, say so with a picture and leave `transformations` as it is.
   - Every entry after the new one moves down a place, so its seed changes in every version, the first included: `geometry`'s places at the top, the blinks' times, the grain and the tunnel's pace. That is accepted. Say in the report what version 0 visits at the top before and after.

## What would be wrong

Stickers. A row of game sprites. Figures in the sky while a trunk stands bare. Bands that shake or jump from thing to thing. A grid over the whole picture. The scene gone before the tunnel.

## Done when

- `node --test web/tests/climbing-figures.test.mjs` holds:
  - at `amount` 0 the input's bytes; on one unchanging picture the frame at a second is the same bytes from a new instance as from one that drew other seconds first;
  - on a drawn picture with two posts, one leaning by 20 degrees, and `spill` 0, at least 80 percent of the change lies within half a band of the posts; with the posts taken out, under 40 percent of it lies there; over five seeds each;
  - the bands' middles lie on the posts' middles and not on their edges, within 0.01 of the height;
  - one instance draws a frame, then the picture slid across and down with `info.moved` saying so, before it searches again: the figures are those of the first frame, moved, within 0.01 of the height; drawn with `info.moved` at 0 they are not;
  - a post that appears in a moving picture comes in over about a second and not in one frame;
  - on a plain grey picture nothing throws and something faint is drawn; two seeds differ in where the light is as well as in hue; odd, upright and one-pixel frames throw nothing;
  - 500 seeds' drawings, alone and stacked, hold no four arms that all turn the same way, and the test first shows that it finds one planted in a grid.
- Break these one at a time and say which test failed: the search (bands at even distances), the carrying by `info.moved`, intensity 0, and repeatability.
- A sheet of the draft at 0.30, 0.38, 0.46 and 0.54 on the hillside, in the room and on a forest you may use (freely licensed, or drawn), three versions each: every step holds something the one before does not.
- `node tools/sweep.mjs dmt-draft`, looked at: no new jump, nothing weaker from 0.5 to 1.
- `cost`, `prototype`, `prepare`, `seeing`, `closed-eyes` and `draft-dmt` in `web/tests/`, and the quick Python tests in `CLAUDE.md`, "Checks". CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`. Commit under `docs/reports/FX-94/`, each a JPEG under 400,000 bytes: the sheet; one frame at full size of a trunk and of a curtain with figures; a strip of a wave over four seconds; the same place in a pan. Give the milliseconds a frame before and after at 640 by 360, the reads a pixel
(`tools/count_reads.mjs`), and the count of `uv run sensorium flash FOLDER --fps 24` over 20 seconds at 0.46. Say what still looks wrong to you.
