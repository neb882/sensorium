# FX-02: tracers

> **Status 2026-12-01:** written, not started.

**Branch:** `fx-02-tracers`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether the renderer's way of letting an effect keep earlier frames works for a real effect, and whether a
psychedelic profile has its second effect. The entry names psychedelics as the most common cause
(`docs/EFFECTS.md`).

## Files

May touch: a new `sensorium/effects/tracers.py`, a new `tests/test_tracers.py`, a new
`tests/profiles/tracers.json`, `tests/golden.json` and `tests/test_golden.py` (to add cases, never to change
one), `docs/EFFECTS.md` ("What is built" only), `docs/reports/FX-02.md` and `docs/reports/FX-02/`.

May not touch: anything else. If the effect needs a change to `sensorium/effects/__init__.py` or
`sensorium/render.py`, stop and report.

## Do

The effect is `tracers`, built to <https://effectindex.com/effects/tracers>. Read the entry, and its four
levels. In this project's words: moving objects leave trails behind them, as in a long-exposure photograph,
usually in the object's own colour. At the first level the trails are nearly transparent and vanish quickly.
At the second they are distinct and partly transparent. At the third they are nearly opaque, have clear
edges and can stay for up to several seconds. At the fourth the whole view smears at any movement.

1. Follow `docs/EFFECTS.md`, "How to add an effect". `colour_enhancement.py` is the model, and `Echo` in
   `tests/conftest.py` shows an effect that keeps a frame.
2. Keep one trail picture on the instance, in linear light. For each frame and each channel:
   `trail = frame + max(0, trail - frame) * fade`, then `output = frame + opacity * (trail - frame)`. The
   trail starts as the first frame. A trail therefore holds only where it is brighter than what is there now,
   which is how a long exposure gathers light, and the entry compares tracers to one. This is one way to do
   it. If you find it cannot meet the checks below, stop and report what you tried, and do not swap in
   another method unasked.
   - Known limit, not in this order: a dark object moving over a bright ground leaves no trail, and the
     ground's fading light veils it. Say so in the module's first lines. Add one look-check clip that shows
     it (the `disc` frames with every channel inverted, made in the test or the render script and not added
     to `sensorium/synth.py`), so that the orchestrator can see it.
3. Parameters:
   - `opacity`, strength, 0 to 1, default 0: how solid the trail is over the picture.
   - `persistence`, character, 0.05 to 5, default 0.5: the seconds a trail takes to fade to half.
4. Write the fade in seconds from `context.fps`, so that the same clip at two frame rates gives trails of the
   same length in seconds. With `context.fps` of None (a still) the effect returns the frame unchanged.
5. Only where something moved may the picture change. A pixel that has been the same for every frame so far
   comes out unchanged.
6. `flicker` stays False. Say in the report whether any frame of your renders gets brighter and darker in
   turn. If one does, stop and report.
7. Trails in a colour of their own, and the fourth level's smear when the eye moves, are not in this order.
   Say "not built yet" in the module's first lines.
8. Add `tests/profiles/tracers.json`, class `test`, with `opacity` from 0 at intensity 0 to 0.9 at 1 and
   `persistence` from 0.1 at 0 to 2 at 1.

## Measure

- Seconds a frame for a 1920 by 1080 clip, and the memory the effect keeps.

## Done when

- `uv run pytest` passes, with these tests in `tests/test_tracers.py`, each checked by breaking the code it
  covers:
  - A clip of one frame repeated comes out unchanged, at any setting.
  - On `synth.disc()` at 24 frames a second with `opacity` 0.8 and `persistence` 1: in frame 12, the place
    where the disc was in frame 9 is closer to the disc's colour than to the ground's, and a place the disc
    has never been is unchanged.
  - The disc's current place shows the disc as in the input, to within 2 levels: the trail does not cover the
    object itself.
  - Half-life: a disc shown for one frame and then removed leaves a mark whose difference from the ground,
    measured in linear light, halves in `persistence` seconds, to within 10 percent, at 12 and at 48 frames a
    second.
  - Higher `opacity` gives a mark at the frame-9 place that is never weaker.
  - A second render of the same clip starts with no trail from the first.
- New cases in `tests/golden.json` for `disc` through `tests/profiles/tracers.json` at intensity 0.5 and 1,
  24 frames a second. No existing hash changes.
- For the look check, save under `docs/reports/FX-02/`: frames 0, 6, 12 and 18 of `disc` as input and at
  intensity 0.3, 0.6 and 1 through `tests/profiles/tracers.json`, each as its own PNG and as one side-by-side
  per intensity. Save the same four frames of the inverted clip at intensity 1.

## Report

`docs/reports/FX-02.md`, on the order's branch. A table of each check with its command and last lines of
output, the measurements, the CI run's result and head commit, and the frames by path with what each shows.
Verified and not verified are kept apart. Do not say whether the result is plausible.
