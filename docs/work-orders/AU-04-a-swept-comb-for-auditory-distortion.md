# AU-04: a swept comb, the first part of auditory distortion

> **Status 2026-12-02:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`: the loudness
> guard is not changed, and every changed sound still passes through it.

**Branch:** `au-04-swept-comb`, from `ccr-3336c323-o8d9o0`. **For:** builder (the larger builder model at high
effort: it changes how a sound is computed). Files under `sensorium/sound/`, their tests, `docs/SOUND.md`.

**Why.** Four makers put a short swept comb on the scene's own sound, in psychedelic and ketamine states
(`docs/exchange/032-how-the-new-references-were-made.reply.md`, "Effects that two or more makers built the same
way", item 2; `docs/SOUND.md`, "Beside the sound of the reference videos"). No profile changes sound today. The
second model ranked this second of everything missing.

## Do

1. **`sensorium/sound/effects/auditory_distortion.py`,** named after the Effect Index entry
   `auditory-distortion`, built as `auditory_suppression.py` is (one array for each parameter, read at each
   sample, pieces of `CHUNK`). It says in its text that it builds one part of the entry: the comb. Echoes, reverb
   and wavering pitch are not built yet.
2. **What it does.** The sound is mixed with a copy of itself that is fed back through a short delay, and the
   delay sweeps slowly, so that a hollow, metallic ring slides up and down over whatever is heard.
   - `mix`, 0 to 1, default 0, the strength: the share of the combed sound in the output. At 0 the effect
     returns the very array.
   - `feedback`, 0 to 0.9, default 0.55: how much of the delayed sound is fed back. Higher rings longer.
   - `delay`, 0.5 to 15 milliseconds, default 4: the middle of the sweep.
   - `sweep`, 0 to 0.9, default 0.6: how far the delay moves each way, as a part of `delay`.
   - `rate`, 0 to 2 a second, default 0.3, steady: how many sweeps a second. The place in the sweep is `rate`
     times the seconds of the sample, so two renders agree and a cut clip agrees with the whole one.
   A delay between samples is read by a straight-line mix of the two samples beside it. The same delay in
   seconds at 44100 and 48000.
3. **No louder by itself.** The fed-back copy is scaled by `1 - feedback`, so that the comb's loudest ring is
   no louder than the same tone in the input. Prove it in a test on tones at the comb's own peaks, and say in
   the report what the guard's two gains were through `render_sound` for the four test sounds at intensity 1.
   The guard runs as it always does. Change nothing in `guard.py`.
4. **A test profile,** `tests/profiles/comb.json`, with its hashes (`tests/golden/sound/`). The test
   `test_every_profile_in_the_repository_still_loads_and_only_muffled_changes_sound` in
   `tests/test_sound_render.py` changes to: only `muffled.json`, `comb.json` and files under `docs/drafts/` may
   have `sound` entries, and no profile in `web/profiles/` has a `sound` key. Do not add `sound` to any draft:
   the orchestrator does that when this merges.

## Checks (few)

- Unchanged at its defaults (the very array), repeatable, finite, writes into nothing: `tests/test_sound_effects.py`
  finds it by itself.
- A steady tone at a peak of the comb comes out at the size the formula gives, and a tone half way between two
  peaks comes out smaller by the formula's amount, at two sample rates (within 1 part in 1000).
- Two sample rates agree within 0.5 dB on noise in third-octave bands from 200 Hz to 8 kHz.
- No window of the output is louder than the guard's caps (through `render_sound`, as
  `tests/test_auditory_suppression.py` does it). Break the `1 - feedback` scale and see the bound test fail
  (this test guards loudness, so it is proven by a break, with `PYTHONDONTWRITEBYTECODE=1`).
- The size of a piece (`CHUNK`) changes nothing.
- `uv run pytest` for the sound tests and the quick tests while you work; CI runs the whole suite.

## Listen (the owner, not you)

Make `out/au04/comb.mkv`: 16 seconds of picture (`out/lack/pan.mp4` in `/home/user/sensorium/out/lack/`, played
twice, or any counted clip) with a made sound from `sensorium/sound/synth.py` (noise like wind with chirps over
it, if the module has them; otherwise the nearest it has). The first 8 seconds unchanged, the second 8 through
`tests/profiles/comb.json` at intensity 1. It must pass `uv run sensorium loudness` against its input, and its
picture must be counted by `uv run sensorium flash`. Also write the same as `out/au04/comb.mp4`. Give the paths,
the loudness result and the flash count in your final message. Nobody listens before the guard has passed it.

## Report

`docs/reports/AU-04.md`, short. Add the effect to `docs/SOUND.md`, "What is built", and correct the sentences in
`CLAUDE.md` and `README.md` that say one sound effect is built (and the test in `tests/test_cli.py` that reads
`effects --help`, if the help says so).
