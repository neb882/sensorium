# AU-07b: tinnitus follows the input's level, and the page's DMT draft

> **Status 2026-12-03:** written by the lane `lane-sound-dmt` on the main session's answer of 2026-12-03 (about 04:15
> UTC) to the questions AU-07 part 2 raised. Not read by `sn-reader`: every cap is unchanged.

**Branch:** `au-07b-and-au-11`, from `lane-sound-dmt` after the session branch is merged into it. AU-11 follows on the
same branch. **For:** builder (Opus 5.5 at high effort: it changes how a sound is computed). Python and the page.

**Why.** `tinnitus` sets each part 20 dB under the level of the sound it is handed. In `dmt-21`
`auditory-suppression` comes before it and ducks the scene, so the buzz follows the scene down and never drowns it
(`docs/reports/AU-07-part-2.md`, question 1). The main session chose: tie the parts to the input's level before the
profile's effects, so the buzz stays 20 dB under the original scene while the scene is ducked under it, as in video 1's
DMT state. Every cap is unchanged: the loudness guard and the tone step still hold the result.

## Do

1. **The input reaches effects.** `SoundContext` gets `source`: the clip's sound before the profile's first sound effect,
   a view that cannot be written into (`None` when an effect is run alone, where `samples` stands for it). The page's
   `web/lib/sound/render.js` hands the same to its effects.
2. **`tinnitus` reads its level from `source`** (`clip_level` over the 3 seconds before, as now), in Python and in
   `web/lib/sound/tinnitus.js`. Nothing else in it changes. Say in its docstring, in `docs/SOUND.md` ("What is built",
   `tinnitus`) and in `web/README.md` that this is the reading chosen on 2026-12-03 and why.
3. **The peak step** (the main session accepted it): in `docs/reports/AU-07-part-2.md`, record that on dmt-21's clip the
   guard's peak step acted (peak gain 0.818, up to 1.7 dB) where clicks fell on the scene's own peaks, and that this is
   the guard doing its job.
4. **The page's DMT draft.** The page plays everything `dmt-21.json` uses (recursion, FX-28; the kaleidoscope, FX-29;
   its sound, AU-06b and this order). Copy it to `web/profiles/dmt-draft.json` as the page's other draft copies are made
   (`docs/drafts/README.md`'s head says how: its own `name`, an `about` that names `dmt-21` first and says it is a draft
   nobody has rated; the map `PAGE_DRAFTS` in `tests/test_sound_render.py`). Write its hashes again after looking at its
   frames (stills under `docs/reports/AU-07b/`), and check the page within 2 levels of the Python for it.

## Checks

- With `auditory-suppression` (`quieting` 0.8) before `tinnitus` (`drone` 1), the drone is 20 dB under the input's
  level within 1 dB, not under the ducked scene's. Break it (read the handed sound again) and see the test fail.
- Each draft with `tinnitus` (lsd-20, psilocybin-20, ketamine-20, dmt-21) over the test sounds: `tone_gain` 1.0 and every
  window within the caps, as before.
- The page within 1e-6 of `render_sound` for `dmt-21` and `tinnitus.json`.
- The tests of what you touched and the quick ones; CI on the head.

## Listen (the owner, not you)

`out/au07b/dmt-21.mp4`: the lane's 20-second pan with its test sound (`/home/user/sensorium/out/au06/input.mkv`)
through `dmt-21` with `--rise 18`, measured with `uv run sensorium loudness` against the input and counted with
`uv run sensorium flash`.

## Report

`docs/reports/AU-07b.md`, short.
