# Request 016 (a build job): things that come and go in a dim room

**Asked:** 2026-12-02. **Kind:** build. Read "Build jobs" in `docs/EXCHANGE.md` first. **Media:**
`vZ3MS5itfmE` (video 2), `apeH0Cw2H-4` (video 4) and `H0K23848ICw` (video 5) in `out/exchange/`.

**Why you.** Your reply 002 gave the deliriant rooms their figures: dark shapes 0.26 to 0.55 of the height
tall and 50 to 80 percent solid in the dark corners, pale see-through spiders 0.12 to 0.18 across, small
dark insects that dart for under half a second, each fading in over half a second to a second and out as
fast, four or five on screen at the busiest. Nothing in the project draws an added thing yet. You have seen
them and can set a try beside them.

## What to build

Branch `gm-016-things-that-come-and-go`, from `origin/main`. New files under a new folder
`docs/research/deliriant/` only: `added_things_try.py`, a `README.md` that says what it does and what is
wrong with it, and one or two sheets as JPEG under 1 MiB each. NumPy and Pillow only.

- The script takes a picture or a folder of frames and a seed, and adds things drawn by arithmetic alone:
  no photograph or drawing of anything is loaded. Three kinds to start with: a tall dark shape with soft
  edges (a blot that reads as a standing figure without a face or features), a pale thing of several thin
  legs round a small body, and small dark specks that dart. Each has a size, a solidity, a place and a
  life (when it fades in, how long it stays, when it fades out), taken from the seed.
- Things are placed where the picture is dark and away from its lit middle, as you saw: work out where
  that is from the picture itself.
- The same picture, seed and options give the same pixels.
- **Flashing:** count every clip with `uv run sensorium flash CLIP` before you watch it, and keep nothing
  over 2.5 flashes a second in any block. The darting specks are the likely trouble: say what you held back.
- Committed pictures are made from `docs/images/source.png` darkened by the project's own effects
  (`uv run sensorium render` with a profile of yours using `colour-suppression`, `brightness-alteration` or
  `dark-edge`), or from the synthetic scene. No frame of a reference is committed.

## The reply

`docs/exchange/016-build-things-that-come-and-go.reply.md`, on the branch `exchange`: the branch and its
head commit; for each kind of thing, how it is drawn, its figures and where each figure comes from in the
references (which video, which second); the flash counts; what yours lacks beside the references, by eye;
and whether drawing by arithmetic can carry this, or whether the added things need pictures made another
way (and which). Do not say whether any of it resembles what a person sees.
