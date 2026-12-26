# FX-113: DMT's finest walls without a grain of coloured dots

> **Status 2026-12-26:** read and mended, not started.

**Branch:** `fx-113`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own. **Step 1 is a trial.** Step 2 is built after the main session's answer.

## Why

At the top of DMT the finest places break into single coloured dots over the pale walls and between the rings, as a photograph does that was made smaller without care. Seen at 0.95 on `play:hillside`: versions 12 and 13 at second 17 at 640 wide, version 2 at 1280 wide, and in 6 of the 11 versions one agent looked at. The smooth places (versions 12 and 13 at second 14) have none. In motion it will shimmer: nobody has watched it play yet. This is the page's showpiece.

FX-102 mended the same thing for small rings and domes (they leave the relief where they are finer than two to five pixels) and wrote down that some grain stays. `web/lib/fractal-space.js` already leaves out folds finer than pixels (near lines 713 to 722), small gems and petals (627 and 637), and softens bands by distance (844).

**It is not known what the rest is made of.** A reader of this order drew version 12 at second 17, at 640 by 360, three times: the share of pixels that differ from all 8 neighbours by over 32 of 255 in some channel was 0.316 today, 0.284 with the walls' bands off and 0.280 with the gems off. Pure red, green and blue single pixels stayed in both. So neither carries most of it. Other candidates in the same file: one ray a pixel on surfaces whose distance has no level of detail by pixel (517 to 531); normals taken over far less than a pixel (817), with the graze colour and the glints that hang on them (863, 864); the swap of channels on small rings (928 to 933); and the painted scene, which is read sharp on every wall without rings (`uScene`, 854 and 873, with one unit of the fold cell over the whole small copy).

## Step 1: measure, find, try

Draw with `docs/work-orders/DR-19/look.mjs` (`--profile dmt-draft --scenes play:hillside --levels 0.95`). **Take every figure from PNG** (`--run`, or a copy of the tool that writes PNG): its JPEG stills smear single pixels, and 0.316 reads as 0.081 there.

1. **Measure it.** The share of pixels that differ from all 8 neighbours by more than 32 of 255 in some channel, on the space's own pixels: 360 rows at 640 by 360, and 450 at 1280 by 720, before `geometry` scales it up. And how much of that is gone in a second still 1/240 of a second later, which is the shimmer. A figure of another kind is as good if your eye says it ranks better. Versions 0 to 15 at seconds 11, 14 and 17. Look at the three worst and the three best at full size, and say whether the figure ranks them as you do, since it counts real detail too.
2. **Find what it is made of,** one part off at a time, on two of the worst frames, by an edit of the shader's text (`web/tests/geometry-walls.test.mjs` shows how) or by a profile file: the walls' bands (`first` and `second` 0 after line 846), the outlines (`edge`, and the term near 936), the gems (`walled`, 728), the rings' relief (`GEM_RELIEF`), the glints and the graze colour, the channel swaps, the painted scene (`painted` 0 in a profile file), the normal taken over a whole pixel, and four rays a pixel as the measure of what one ray costs. Say how much each has.
3. **Mend what carries it, bands or not.** Where a part is finer than about two pixels it takes its mean colour, which is still a colour of its place and not grey; a normal is taken over the pixel it stands for; a scene copy is read as coarse as the pixel is. More rays a pixel only where nothing else does it, and timed.

Draw today and tried, each at least 640 wide: the three worst, two of the best (versions 12 and 13 at second 14: they must not change to the eye), and closed eyes in one version. And 3 seconds of the worst in motion with `--run 3 --fps 24`, watched frame by frame, since a wall that is quiet in a still can still crawl.

Then stop, with one push, and the report. Say whether you would take it. The main session looks and answers in this session.

## What must stay

- What FX-103 built: walls that are covered. Its own scripts are in the history (`git show a502650^:docs/work-orders/FX-103/figures.py`, and `draw.mjs` the same way): run them on the branch's first commit and on your last. It was a mean of 0.018 bare when it landed, on the still hillside, versions 0 to 31 at seconds 8, 12, 16 and 19.
- The colours: a place that was rich in colour is not paler. `chroma` of the same `figures.py`, which makes the picture small first, so that it does not count the dots as colour.
- The time of a frame: 40 frames in software before and after, the first one apart, and what the first build of the shader takes. More than a tenth slower is not worth it. `web/tests/cost.test.mjs` holds the texture reads of DMT to 634 a pixel.
- No flash count is a limit. Count one course at 0.95 before and after and write it down.
- `geometry-space`, `geometry-walls`, `geometry-being`, `cost`, `draft-dmt` and every test that `grep -l dmt-draft web/tests/*.mjs tests/*.py` lists pass. `geometry-space.test.mjs` takes about a quarter of an hour in software. A switch for a test goes into the shader's text, as `geometry-walls` does it, and not as a new key of `spaceOf`, which a test holds. `geometry-walls` looks for some lines by their exact text.

## Step 2: built to last

After the answer: the figure from step 1 becomes a test on the worst place, which fails with the fade off; versions 12 and 13 at second 14 differ from today by at most 2 levels in the mean over blocks of 8 by 8 pixels, unless the answer says otherwise.

## Report

`docs/reports/FX-113.md`, one page, with at most six sheets under 400,000 bytes each in `docs/reports/FX-113/`.
