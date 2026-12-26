# FX-113: DMT's finest walls without a grain of coloured dots

> **Status 2026-12-26:** written, not started.

**Branch:** `fx-113`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own. **Step 1 is a trial.** Step 2 is built after the main session's answer.

## Why

At the top of DMT the finest places break into single coloured dots over the pale walls and between the rings, as a photograph does that was made smaller without care. Seen at 0.95 on `play:hillside`: versions 12 and 13 at second 17 at 640 wide, version 2 at 1280 wide, and in 6 of the 11 versions one agent looked at. The smooth places (versions 12 and 13 at second 14) have none. In motion it will shimmer: nobody has watched it play yet. This is the page's showpiece.

FX-102 mended the same thing for small rings and domes (they leave the relief where they are finer than two to five pixels) and wrote down that some grain stays. FX-103 fades the wall's gems by their size in pixels (`GEM_PX`, `EDGE_KEPT`). Nothing fades **the bands and outlines on a wall** (`web/lib/fractal-space.js`) where they come nearer than about two pixels to one another.

## Step 1: measure, find, try

1. **Measure it.** A figure for the grain that a person would agree with: for example the share of pixels that differ from all their neighbours by more than a step in colour, in one still, and how much of that is somewhere else in the next frame when the view has moved by less than a pixel. Take it at 0.95 on `play:hillside` for versions 0 to 15 at seconds 11, 14 and 17, at 640 by 360 and at 1280 by 720. Look at the three worst and the three best at full size, and say whether the figure ranks them as your eye does.
2. **Find what it is made of,** one part off at a time: the bands of the wall's colour, the outlines, the relief's light, the gems, the painted scene (`uSoft`, `painted`), `SPACE_ROWS` (the space is drawn at no more than 450 rows and scaled up: so at 1280 by 720 a dot is larger than a pixel). Say how much each has.
3. **Try the fade:** where the bands of one part come nearer than about two pixels, that part takes their mean colour, as the file does for its gems and small rings. The mean of a wall is still a colour of its place and is not grey. Two readings a pixel for the finest walls is a second way, and is to be timed.

Draw today and tried, each at least 640 wide: the three worst, two of the best (they must not change), version 7 of the being if it is in view, and closed eyes in one version. And 3 seconds of the worst in motion with `--run 3 --fps 24`, watched frame by frame.

Then stop, with one push, and the report. Say whether you would take it. The main session looks and answers in this session.

## What must stay

- What FX-103 built: walls that are covered, by its own measure at 0.95 (a mean of 0.018 bare).
- The colours: a place that was rich in colour is not paler. Give the mean colourfulness before and after.
- The time of a frame: measure 40 frames in software before and after, the first one apart, and say what the first build of the shader takes. More than a tenth slower is not worth it.
- No flash count is a limit. Count one course at 0.95 before and after and write it down.
- `geometry-space`, `geometry-walls`, `being` and the DMT draft's tests pass. `geometry-space.test.mjs` takes about a quarter of an hour in software.

## Step 2: built to last

After the answer: the figure from step 1 becomes a test on the worst place, which fails with the fade off; every place that had no grain keeps its bytes or differs by at most 2 levels.

## Report

`docs/reports/FX-113.md`, one page, with at most six sheets under 400,000 bytes each in `docs/reports/FX-113/`.
