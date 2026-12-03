# AU-17: sound that moves round the head, pulses and brightens

> **Status 2026-12-03:** written by the main session (`docs/PLAN.md`, "The bar for each profile"). Not read by `sn-reader`.

**Branch:** `astra-au-17`, from `astra-au-14` until that is merged. **For:** Astra (`AGENTS.md`). AU-15 (a lane) is
changing `auditory_distortion.py`: make orbit and pulse files of their own. Three parts, one
commit each, Python and page held to each other.

**Why.** Every built sound effect so far dulls, rings or adds to the scene. The psychedelics are reported to make
sound clearer, wider and more alive, and DMT and the dissociatives to make it pulse. Before each part, read the
Effect Index entries named and say in `docs/SOUND.md` what each describes (our own words, linked). Where no entry
describes a part, it takes a plain name with `index_entry = False`.

## Do

1. **`auditory-enhancement`** (<https://effectindex.com/effects/auditory-enhancement>): the clip's sound made
   clearer and nearer.
   - `amount` (0 to 1) of three moves: a presence lift (`bright`, up to +6 dB from 2 to 8 kHz), a warmth lift
     (`warm`, up to +4 dB under 250 Hz), and a wider stereo image (`wide`, the side signal up to +6 dB).
   - Steady filters only, no random numbers. The guard holds the level.
2. **Orbit** (a part of `auditory-distortion` if its entry covers sound moving in space, else a plain-named effect).
   The clip's own sound circles the head.
   - `orbit` (0 to 1): how far it swings, as a gain between the ears and a delay of up to 0.6 ms.
   - `turns` (0.02 to 0.5 turns a second).
   - A mono clip is made two-channel first; the output is then two channels, and the writer accepts that.
3. **Pulse:** the sound throbs.
   - `pulse` (0 to 1): the depth of a smooth rise and fall of level, with a low-pass swept in step (`wah`, 0 to 1).
   - `pace` (0.3 to 30 a second, a curve, so that a profile can make it quicken; above about 15 a second it turns
     into a rough buzz).
   - The phase is worked from the integral of `pace`, so that a quickening pulse never jumps.
   - Check the `auditory-distortion` entry for pulsing; else it is a plain name.
4. `docs/SOUND.md`, `web/sound-effects.json` by the command, `docs/TESTS.md`. No draft: DR-06 puts these into the
   profiles.

## Checks

For each part: at its defaults the samples are the input's; the page is held to the Python; under the caps;
repeatable. For orbit, the left and right levels swap once per half turn on a steady noise. For pulse, the level's
rate of change follows `pace` on a steady noise, and quickening from 1 to 20 a second gives no step larger than
the smooth path allows.
