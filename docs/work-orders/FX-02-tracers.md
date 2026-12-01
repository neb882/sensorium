# FX-02: tracers

> **Status 2026-12-01:** done and merged after two rounds. Round 1 built step 2 as first written and the look
> check refused it: a dark object over a bright ground vanished. The text below is round 2's. Report:
> `docs/reports/FX-02.md`.

**Branch:** `fx-02-tracers`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether the renderer's way of letting an effect keep earlier frames works for a real effect, and whether a
psychedelic profile has its second effect. The entry names psychedelics as the most common cause
(`docs/EFFECTS.md`).

## Files

May touch: a new `sensorium/effects/tracers.py`, a new `tests/test_tracers.py`, a new
`tests/profiles/tracers.json`, a new `tests/golden/tracers.json`, `docs/reports/FX-02.md` and
`docs/reports/FX-02/`.

The orchestrator adds the effect to `docs/EFFECTS.md` at the merge.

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
2. Keep two pictures on the instance, in linear light: the ground and the trail. The ground is what each
   place usually looks like. The trail holds what stood out from the ground a moment ago.
   - First frame: `ground = trail = frame`. The frame comes back unchanged.
   - Each later frame: the ground moves toward the frame, halving its distance every 4 seconds. Make the 4 a
     named constant in the module, not a parameter.
   - Then `faded = ground + (trail - ground) * fade`, where `fade` halves the distance every `persistence`
     seconds.
   - Then, for each pixel with its three channels taken together: if `faded` is further from the ground than
     the frame is (compare the squared differences summed over the channels), the trail keeps `faded`.
     Otherwise the trail becomes the frame.
   - Output: where the trail kept `faded`, `frame + opacity * (trail - frame)`. Everywhere else, the input
     frame itself, not a round trip through linear light.
   An object that arrives stands out from the ground more than the fading trail does, so it shows as it is.
   An object that leaves stays in the trail and fades to the ground. This holds for a dark object over a
   bright ground as for a bright one over a dark ground. The orchestrator ran this method on both clips before
   writing it here. If you find it cannot meet the checks below, stop and report what you tried, and do not
   swap in another method unasked.
   - Known limits, to state in the module's first lines: a thing that stands in the first frame is taken for
     ground, so it leaves no trail from that first place. When the camera moves, everything stands out from
     the ground and everything trails. Neither is in this order.
   - Keep the look-check clip made by inverting every channel of the `disc` frames (made in the test or the
     render script, not added to `sensorium/synth.py`).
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
  - A clip of one frame repeated comes out unchanged, bit for bit, at any setting.
  - On `synth.disc()` and on the inverted clip, at 24 frames a second with `opacity` 0.8 and `persistence` 1:
    in frame 12, the place where the disc was in frame 9 is closer to the disc's colour than to the ground's
    (measured in linear light), and a place the disc has never been is unchanged bit for bit.
  - On both clips, the disc's present place shows the disc as in the input, to within 2 levels, at `opacity`
    1 and `persistence` 5: nothing covers the object itself.
  - Half-life: a patch shown for one frame and then removed leaves a mark whose difference from the ground,
    measured in linear light, halves in `persistence` seconds, to within 10 percent, at 12 and at 48 frames a
    second. Run it for a bright patch on a dark ground and for a dark patch on a bright ground.
  - Higher `opacity` gives a mark at the frame-9 place that is never weaker.
  - A second render of the same clip starts with no trail and no ground from the first.
  - Remove the round 1 test that no pixel comes out darker than the input: a dark trail now darkens.
- `tests/golden/tracers.json`, written with `SENSORIUM_UPDATE_GOLDEN=tracers uv run pytest tests/test_golden.py`.
  `git status` shows no other file under `tests/golden/` changed.
- For the look check, save under `docs/reports/FX-02/`: frames 0, 6, 12 and 18 of `disc` as input and at
  intensity 0.3, 0.6 and 1 through `tests/profiles/tracers.json`, each as its own PNG and as one side-by-side
  per intensity. Save the same four frames of the inverted clip at intensity 1.

## Report

`docs/reports/FX-02.md`, on the order's branch. A table of each check with its command and last lines of
output, the measurements, the CI run's result and head commit, and the frames by path with what each shows.
Verified and not verified are kept apart. Do not say whether the result is plausible.
