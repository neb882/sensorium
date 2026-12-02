# AU-02a: the sound guard and the path for changed sound

> **Status 2026-12-02:** sent to a builder. It is the first half of the sound foundation: the loudness guard and the
> path for changed sound, with no file handling. A planning agent drafted it with a trial behind its numbers, an
> agent on the builders' model read the first draft and found seven kinds of fault, and this is the rewrite, with
> every figure measured again under the stricter cap (changed sound never louder than the input's own loudest).

**Branch:** `au-02a-sound-guard-and-render`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download. No new package: NumPy and the standard library only. This order does
not run `ffmpeg` and reads no file's sound.

## Decides

Whether sensorium can change a sound under a cap on how loud the result can get. This order builds the
guard and everything it needs to be tested in memory: what a sound is, the list of sound effects, the `sound`
list of a profile, a profile's values over a clip's sound, `render_sound`, and test sounds made in code. It
proves them with stand-in effects that live in the tests. It adds no effect of its own.

The guard is the safety item, so it is built, read and merged first. If its checks cannot be met, the work
stops here and nothing that changes sound is built.

**Nobody listens to anything this order makes.** It writes no sound file at all. Do not play a sound, and do
not send one to any person. The hard rule puts the loudness guard before the first listening (`CLAUDE.md`).

What the repository holds that this order builds on, all merged: waves on a parameter, a rise, and steady
parameters (`docs/PROFILES.md`; `EffectUse.values(intensity, seconds=0.0, hold=None)`), and the whole-number
hash in `sensorium/lattice.py`.

## Files

May touch: `sensorium/profile.py`, a new package `sensorium/sound/` (`__init__.py`, `guard.py`, `render.py`,
`synth.py`, and `effects/__init__.py`), `sensorium/effects/effect_index.json` (only to add the list of step 3
and to reword `about`), `sensorium/effects/__init__.py` (only the first line of `effect_index`'s own text),
new `tests/soundtools.py`, `tests/test_sound_guard.py`, `tests/test_sound_render.py` and
`tests/test_sound_effects.py`, a new folder `tests/golden/sound/` with `test-sounds.json`, `docs/PROFILES.md`,
`CLAUDE.md` (the line that lays out `sensorium/`, and the table of what the tests prove),
`docs/reports/AU-02a.md`.

May not touch: `sensorium/io.py`, `sensorium/cli.py`, `sensorium/render.py`, `sensorium/lattice.py`, any
other file in `sensorium/effects/`, anything under `web/`, any existing test file (`tests/test_golden.py`,
`tests/test_profile.py`, `tests/test_sound.py`, `tests/test_effects.py`, `tests/conftest.py` and the rest),
any existing file in `tests/golden/` or `tests/profiles/`, `docs/EFFECTS.md`, `docs/SOUND.md`,
`docs/PROGRESS.json`, `pyproject.toml`, `uv.lock`, `.github/workflows/`.

No file may be added straight into `tests/golden/`. [`tests/test_golden.py` holds that folder to one file for
`inputs` and one for each profile. Its search does not look into folders, so `tests/golden/sound/` is free.]

Every test that passes on `main` must pass unchanged. If one of the files above seems to need a change, stop
and report.

## Do

### 1. What a sound is inside sensorium

- A sound is a float64 array of shape samples by channels, with full scale at 1.0, and a sample rate in Hz as
  an `int`. Sample `n` is at `n / rate` seconds.
- It is one array for a whole clip, and that array is the timeline. sensorium never resamples it.
- It stays float64 from the moment it is read until a file is written (AU-02b).

### 2. Sound effects and their list

`sensorium/sound/__init__.py` holds the base class and the list, as `sensorium/effects/__init__.py` does for
the picture. Sound effects get a list of their own beside the picture's. [A sound effect takes samples and a
picture effect takes a frame. `tests/test_effects.py` finds every picture effect by itself and hands it
frames, and `web/effects.json` is the list the page builds its sliders from. One shared list would break
both.]

- `SoundContext(rate, channels, rng)`: a frozen dataclass.
- `SoundEffect`, with `name`, `index_entry = True`, `built_to`, `summary`, `params` and `describes()` meaning
  what they mean on `Effect`. Parameters are `sensorium.effects.Param`, with `strength` and `steady` as there.
- `apply(self, samples, values) -> numpy.ndarray`. `samples` is the whole clip (step 1). `values` maps each
  parameter's name to a float64 array with one value for each sample. The result has the same shape. It never
  writes into `samples` or `values`.
- `off(values)`: a class method, true when every strength parameter equals its default at every sample. An
  effect that is off returns `samples` itself, the same object.
- An effect takes random numbers only from `self.context.rng`.
- `register_sound`, `unregister_sound`, `all_sound_effects`, `get_sound_effect`: as `register`, `unregister`,
  `all_effects` and `get_effect`. Each effect is one module in `sensorium/sound/effects/`, loaded the way
  `sensorium/effects/` loads its modules. That folder holds only its `__init__.py` when this order is done.
- `sensorium/sound/__init__.py` must not import `sensorium.profile`, which will import it.

### 3. Names follow the Effect Index's auditory entries

Add to `sensorium/effects/effect_index.json`, beside `visual`, a list `auditory` of the six entries the
Effect Index lists under "Auditory" (read 2026-12-01; `docs/SOUND.md`), each with `slug`, `name` and
`"group": "Auditory"`: `auditory-distortion`, `auditory-hallucination`, `auditory-enhancement`,
`auditory-misinterpretation`, `auditory-suppression`, `tinnitus`. Reword `about` so that it covers both lists.

A sound effect's `name` is one of those slugs. Where the Index has no entry for what a reference has, the
effect takes a plain name, sets `index_entry = False` and says in `built_to` what it is built to, as picture
effects do. No name may be in both lists of effects.

### 4. A profile's `sound` list

A profile may have one more key, `sound`. It is a list of entries of exactly the shape of the entries of
`effects`, applied to the sound in the order listed:

```json
"sound": [
  {
    "effect": "auditory-suppression",
    "standing": "guessed",
    "source": "docs/REFERENCES.md, the ketamine state's sound, as a second model described it.",
    "params": {"muffling": [[0, 0], [1, 0.8]]}
  }
]
```

- `sound` may be left out, and then the profile does nothing to sound. Every file that loads today loads and
  means the same. The format stays `1`.
- In `parse_profile`, `known` is today both the keys allowed and the keys needed. `sound` is allowed and not
  needed: keep the five needed keys as they are and add `sound` to the allowed ones only. A profile without
  `sound` must not get a "missing key" message.
- `effect` is looked up among the sound effects only. `params` takes everything it takes under `effects`: a
  curve, or the object with `curve` and `waves`, with the same checks (`_param`, `_curve`, `_waves`, `_wave`).
  A wave on a steady parameter is refused as it is there.
- A strength parameter's curve starts at its default, and its waves' depths at 0, as under `effects`. That is
  what makes intensity 0 the input's sound unchanged.
- What the loader refuses in `sound`, each with these words, with the place named as `sound[0]` where
  `effects` says `effects[0]`:

  | Fault | Message |
  |---|---|
  | `sound` is not a list | `sound must be a list` |
  | An entry is not an object | `sound[0]: must be an object` |
  | A name that is no sound effect, a picture effect's name included | `sound[0]: no sound effect named 'tracers'` |
  | A sound effect's name under `effects` | `effects[0]: no effect named 'auditory-suppression'`, as for any unknown name today |
  | Anything else | the message `effects` gives for the same fault, with `sound[0]` in place of `effects[0]` |

- Two messages are shared by both lists and end in "so that intensity 0 leaves the picture unchanged": one in
  `_curve` and one in `_wave`. For an entry of `sound` they end in "leaves the sound unchanged". Thread the
  noun through `_param`, `_curve`, `_waves` and `_wave` as one more argument that defaults to `"picture"`.
  The messages for `effects` stay as they are, to the letter.
- The loader lists the problems of both lists in the one message, `effects` first.
- Nothing in a profile can switch the guard of step 7 off. There is no key for it, and an unknown key is
  refused, at the top and in an entry.
- `Profile` gains `sound: tuple[EffectUse, ...] = ()` as its last field. `EffectUse` is used as it is.
- Factor the loop over entries in `parse_profile` into one function that both lists go through. Do not copy
  it.

### 5. A profile's values over a clip's sound

All of this step is in `sensorium/sound/render.py`. A sound effect needs each parameter at every sample. The
values are worked out at control points and run in straight lines between them.

- `CONTROL = 0.01`: control points are 0.01 seconds apart. [Guessed. The fastest wave a profile may hold takes
  2 seconds, so it gets 200 points.]
- `control_times(seconds) -> numpy.ndarray`: point `k` is at `k / 100` seconds, and there are
  `ceil(seconds * 100) + 1` points.
- `sound_values(profile, intensity, samples, rate, rise=0.0) -> list[dict[str, numpy.ndarray]]`: one dict for
  each entry of `profile.sound`, with one float64 array of `samples` values for each parameter. The control
  times are those of `samples / rate` seconds. At the point at `t` seconds an entry's values are
  `use.values(now, t, intensity)`, with `now = intensity * _smoothstep(min(t / rise, 1.0))` when `rise` is
  above 0 and `now = intensity` otherwise. The value at sample `n` is
  `numpy.interp(n / rate, times, the values at the points)`.
- That is the arithmetic of `_render` in `sensorium/render.py`, so waves and the rise move the sound as they
  move the picture, and a steady parameter holds one value. Import `_smoothstep` from `sensorium.render`. Do
  not copy it.
- `changes_sound(profile, intensity, seconds, rise=0.0) -> bool`: false when the profile has no `sound`
  entries, or when every one of them is off at every control point of `control_times(seconds)`. It needs no
  samples. [The command line will ask it before it decodes anything.]

### 6. `render_sound`

In `sensorium/sound/render.py`:
`render_sound(samples, rate, profile, intensity, *, seed=0, rise=0.0) -> Guarded` (step 7 defines `Guarded`).

- It refuses an intensity outside 0 to 1 and a rise below 0 or not finite, with `render`'s messages, and
  samples that are not float64 samples by channels with at least one channel.
- When `changes_sound(profile, intensity, n / rate, rise)` is false, the result's `samples` is the array it
  was given, the same object, and the guard is not run. Its `cap`, `channel_cap` and `ceiling` are still
  worked out from the samples, its gains are 1.0 and `not_finite` is 0. [Intensity 0 is the input unchanged.
  The guard is for sound that sensorium changed.]
- A caller learns whether the sound was changed from the result and from nothing else: `result.samples is
  samples`. [`changes_sound` is asked with a length in seconds, and a caller that works the length out
  another way can be one control point off.]
- Otherwise each entry's effect is made once, with `SoundContext(rate, channels, rng)`. Its stream is
  `numpy.random.SeedSequence([seed, position, zlib.crc32(name.encode()), 1])`. [The last 1 marks the sound's
  streams, so a sound effect never shares a stream with the picture effect at the same place.]
- The effects run in the order listed, each on the result of the one before. An effect that is off is still
  called. A result of another shape is a `ValueError` that names the effect.
- The result of the last effect goes through `guard(result, rate, reference=samples)`, always. No argument
  of `render_sound` switches the guard off.
- The same samples, rate, profile, intensity, seed and rise give the same samples.

### 7. The loudness guard

`sensorium/sound/guard.py`. It runs after every sound effect and before the samples leave `render_sound`.

What it holds to. Changed sound may not be louder than the input's own loudest moment. That is held three
ways: the level over 0.4 seconds of all channels together, the level over 0.4 seconds of the loudest single
channel, and the largest sample. Where the input is quieter than a fixed quiet level, that level is allowed
instead. [A listener has set the volume for the input. So the input's own loudest moment is the measure of
what is safe at that setting. The single channel is held because a sound moved into one ear is about 3 dB
louder in that ear while the level of both together stays the same. The fixed quiet level lets a later effect
add a faint tone to a silent clip.]

The constants, each with its reason beside it in the code:

| Name | Value | What it is | Standing |
|---|---|---|---|
| `RELATIVE` | `1.0` | How far over the input's own loudest the output may go: not at all. | Decided on 2026-12-02 (`docs/work-orders/AU-02a-sound-guard-and-render.md`). The owner may loosen it. |
| `QUIET_LEVEL` | `10 ** (-30 / 20)`, about 0.0316 | The level always allowed, however quiet the input. | guessed |
| `QUIET_PEAK` | `10 ** (-20 / 20)`, 0.1 | The sample size always allowed, however quiet the input. | guessed |
| `FULL` | `1.0` | No sample passes full scale, whatever the input. | by definition |

Blocks and levels:

- A block is `max(1, rate // 200)` samples: 5 milliseconds at 48000. The last block is filled up with zeros
  for measuring only.
- `block_energies(samples, rate)` gives one row for each block and one column for each channel: the mean of
  the squares of that channel's samples in the block.
- `channel_levels(samples, rate)` gives, for each block and each channel, the square root of the mean energy
  of that block and the 79 before it in that channel. Blocks before the start count as silence. So a level is
  taken over 80 blocks, 0.4 seconds, and the windows start on the lines between blocks.
- `window_levels(samples, rate)` gives one level for each block: the same, with the energy of a block taken
  as the mean over its channels.

`caps(reference, rate) -> Caps`, a frozen dataclass of `cap`, `channel_cap` and `ceiling`:

    cap         = max(QUIET_LEVEL, RELATIVE * (the largest of window_levels(reference)))
    channel_cap = max(QUIET_LEVEL, RELATIVE * (the largest of channel_levels(reference)))
    ceiling     = min(FULL, max(QUIET_PEAK, RELATIVE * (the largest sample size in reference)))

An empty reference has a loudest level and a largest sample of 0. `channel_cap` is one number: the loudest
that any one channel of the input gets. [A channel of the output is held to the input's loudest channel, not
to its own channel of the input. So swapping left and right is allowed.]

`guard(samples, rate, reference) -> Guarded`, in this order:

1. **What is not a number becomes silence.** A sample that is not finite, or is beyond 1e9 either way, is set
   to 0 and counted. [Beyond 1e9 a square can overflow, and nothing sound holds such a value.]
2. **The caps come from the reference,** which is the sound before any effect: `caps(reference, rate)`.
3. **The level step.** With `L` the `window_levels` of the samples and `M` the largest of their
   `channel_levels` in each block, the window that ends at block `e` needs the gain `Q[e]`: the smallest of
   1, `cap / L[e]` where `L[e]` is above `cap`, and `channel_cap / M[e]` where `M[e]` is above `channel_cap`.
   Block `b` may have no more gain than `N[b]`, the smallest `Q` of blocks `b` to `b + 79` (blocks past the
   end count as 1). The samples of every channel are multiplied by the gain line of `N` (below). One gain
   serves all channels, so the sound keeps its place between the ears.
4. **The peak step,** on the result of step 3. With `P[b]` the largest sample size in block `b` over all
   channels, the block needs `R[b] = ceiling / P[b]` where `P[b]` is above `ceiling`, and 1 elsewhere. Block
   `b` may have no more gain than `H[b]`, the smallest `R` of blocks `b - 40` to `b` (blocks before the start
   count as 1). The samples are multiplied by the gain line of `H`, and then held to `-ceiling` to `ceiling`,
   which moves a sample by rounding only.
5. A step whose gains are all 1 leaves the samples as they are, to the last bit.

The gain line of a list of gains, one for each block: the gain at the edge between two blocks is the smaller
of the two, the first and last edges take their one block's gain, and the gain of a sample runs in a straight
line between the edges of its block (`numpy.interp(n / block, range(blocks + 1), edges)`).

What this does to sound that passes a cap. It is turned down and never cut off flat: it is a limiter. For the
peak step the gain falls in a straight line over the 5 milliseconds before the block that holds the peak (the
attack), stays down for that block and the 40 after it (a hold of about 0.2 seconds), and rises in a straight
line over the next 5 milliseconds (the release). For the level step the gain is down over the whole of any
window that is too loud, with the same 5-millisecond lines at each side.

`Guarded` is a frozen dataclass: `samples`, `not_finite` (the count of step 1), `cap`, `channel_cap`,
`ceiling`, `level_gain` and `peak_gain` (the smallest gain each step used, 1.0 if it did nothing).

Keep the guard's memory down: it makes one copy of the samples and works on that copy in place. It builds no
second array of the samples' size for the squares or for the filled-up last block. [AU-02b sets the longest
clip by the memory one render holds.]

What is proven, what is measured and what is not held. The guard's own text must state all four:

- **Proven: every window that starts on a line between blocks is at or under the caps,** and every sample is
  at or under `ceiling`. [Every sample of block `b` gets a gain no larger than every `Q` and `R` that covers
  it.] There is no headroom now, so the checks under "Done when" allow rounding only.
- **A stretch of 0.4 seconds that starts between two lines can be louder, by a bounded amount.** Such a
  stretch lies inside 81 blocks, so its energy is at most that of a window on the lines plus one more block.
  With `m` the largest energy of any block of the result, its level is at most `sqrt(cap ** 2 + m / 80)`,
  and the same holds for one channel with `channel_cap`. That is proven. Measured in the trial over nine
  kinds of loud sound at three rates: at most 0.0032 dB over `cap` (noise times 100), and a largest bound of
  0.072 dB. The bound can never pass 3.01 dB, and it comes near that only for sound whose loudest 0.4
  seconds sit in a single block, which `ceiling` rules out unless the input itself is like that.
- **The caps hold in the samples, and so in a file that loses nothing. An AAC or Opus file reads back a
  little differently.** Measured in the trial of 2026-12-02 over 60 sounds: the loudest window came back up to
  0.107 dB over what was written from AAC and 0.038 dB from Opus, and a single sample came back up to 5.0
  times as large. So "never louder than the input" holds in such a file only if it is written a little under
  the cap. AU-02b writes those types 0.25 dB down, which the trial measured as enough. The largest sample is
  not held in those types at all, where a player cuts it off at full scale.
- **Nothing here tells a held high tone from any other sound.** That guard is not built yet. A ringing tone
  at 6 kHz that stays under the caps passes. No effect that adds a tone is ordered before it exists.

### 8. Test sounds made in code

`sensorium/sound/synth.py`, as `sensorium/synth.py` is for pictures. Each function takes `rate` and returns a
sound (step 1) of `round(seconds * rate)` samples. Nothing is read from a file, and no sound file is added to
the repository.

| Name | Arguments after `rate`, with defaults | What it is |
|---|---|---|
| `tone` | `seconds=1.0, hertz=440.0, amplitude=0.25, channels=1` | `amplitude * sin(2 * pi * hertz * n / rate)` |
| `sweep` | `seconds=2.0, low=100.0, high=8000.0, amplitude=0.25, channels=1` | A tone that climbs from `low` to `high`: `amplitude * sin(2 * pi * low * seconds / k * (exp(t / seconds * k) - 1))`, with `k = log(high / low)` and `t = n / rate` |
| `clicks` | `seconds=1.0, every=0.25, amplitude=0.5, channels=1` | Silence with one sample of `amplitude` at each `round(j * every * rate)` |
| `noise` | `seconds=1.0, amplitude=0.25, channels=1, seed=0` | For channel `c`: `2 * amplitude * sensorium.lattice.height(arange(samples), c, 0, seed, 0)`. It runs from `-amplitude` up to `amplitude`, and each channel is its own noise. |
| `silence` | `seconds=1.0, channels=1` | Zeros |

For `tone`, `sweep` and `clicks`, channel `c` is the first channel times `0.5 ** c`, so that swapped channels
show. `SOUNDS` maps each name to its function. [The noise comes from the repository's own whole-number hash,
as the test pictures' speckle does, so every machine and every version of NumPy makes the same samples.]

### 9. Documents

- `docs/PROFILES.md`: a section "Sound" with the `sound` list, what makes intensity 0 leave the sound alone,
  that waves, the rise and steady parameters apply, the guard in five sentences with its constants and their
  standing, and that no sound effect and no way to write changed sound is built yet. Under "What the format
  does not do yet": the page does not read `sound`, and refuses a profile that has it.
- `CLAUDE.md`: `sound/` in the line that lays out `sensorium/`, and a row for each new test file in the
  table.

### 10. What is left out

None of these is built yet. Say so wherever the text of the code or the documents touches them.

- Reading a file's sound, writing changed sound, and anything on the command line. AU-02b builds them.
- A real sound effect. AU-03 is the first.
- A guard for held high tones. A rule to start from: over any second, the output's level above 2 kHz may not
  pass the input's own loudest second in that band, or a fixed quiet level where the input has less.
- Sound that has to be made up from material: voices, music, knocks.
- Sound in the page. The page's loader refuses the `sound` key, so no profile in `web/profiles/` may have one
  yet, and a test holds that.
- Sound worked in pieces. A whole clip is held in memory, so its length has a limit, which AU-02b sets.

## Measure

- Seconds for `uv run pytest` before and after. Name the three slowest new tests.
- The guard alone on 60 seconds of two-channel `noise` at 48000 times 10, against the noise itself: seconds.
  The trial measured 0.25 seconds.
- `render_sound` on 60 and on 360 seconds of two-channel `noise` at 48000, through a profile of the stand-in
  that turns sound down, each in a process of its own: seconds, and the most memory the process held
  (`resource.getrusage(resource.RUSAGE_SELF).ru_maxrss`). The trial's version, with the 24-bit bytes of a
  file made at the end, held 217 MB for 60 seconds and 1151 MB for 360, which is 4.4 copies of the sound. One
  copy of 360 seconds is 264 MB.
- For each kind of loud sound in the guard's first check: how far the loudest stretch starting at any sample
  is over `cap`, in dB, and the bound for it.

## Done when

`uv run pytest` passes here and on CI, with no test skipped, every test that exists today unchanged, and
these new tests. Check each by breaking the code it covers, with `PYTHONDONTWRITEBYTECODE=1` set. Do not
write a test over an empty list of cases: pytest skips it. Loop inside the test.

`tests/soundtools.py` holds what the sound tests share. It is not a test file. It holds the stand-in effects,
each registered for one test at a time and removed after it, and the two functions for hashes below.

| Stand-in | Parameters | What it does |
|---|---|---|
| `test-quieter` | `amount`, strength, 0 to 1 | The samples times `1 - amount`. |
| `test-louder` | `on`, strength, 0 to 1 | The samples times `1 + 99 * on`. |
| `test-square` | `on`, strength, 0 to 1 | Where `on` is above 0, every channel is a square wave of 220 Hz at plus and minus 1, whatever came in. |
| `test-broken` | `on`, strength, 0 to 1 | Where `on` is above 0, every sample is `nan`. |
| `test-left` | `on`, strength, 0 to 1 | Where `on` is above 0, the first channel is itself times the square root of the number of channels, and every other channel is silent. |
| `test-dice` | `on`, strength, 0 to 1 | Adds `on` times uniform noise within 0.01 from `context.rng`. |
| `test-notes` | `swing` (strength, 0 to 10), `drift` (character, 2 to 8, default 5), `pace` (steady, 1 to 10, default 1) | Writes down the `values` it is handed and returns the samples. |

Hashes of sound: `sound_digest(samples, rate)` is the SHA-256 of the rate, the shape and
`numpy.rint(samples * 32767).astype("<i2").tobytes()`. `check_sound_hashes(name, made)` holds a dict of
digests to `tests/golden/sound/<name>.json`. It reads `SENSORIUM_UPDATE_GOLDEN` itself and writes the file
again when that is `sound/<name>`. [16 bits, so that a last-bit difference in a sine between two machines
does not move a hash. `tests/test_golden.py` is not touched and knows nothing of these files.]

**The guard** (`tests/test_sound_guard.py`). The reference is `tone(rate, 2.0)`, at rates 8000, 44100 and
48000, with one and two channels. Its caps are worked out in the test from `window_levels`,
`channel_levels` and the largest sample, and compared with `caps`. Measured in the trial:

| Rate | Channels | `cap` | `channel_cap` | `ceiling` |
|---|---|---|---|---|
| 48000 and 8000 | 1 | 0.176777 | 0.176777 | 0.250000 |
| 48000 and 8000 | 2 | 0.139754 | 0.176777 | 0.250000 |
| 44100 | 1 | 0.176824 | 0.176824 | 0.24999994 |
| 44100 | 2 | 0.139792 | 0.176824 | 0.24999994 |

[At 44100 a window does not hold a whole number of the tone's swings and no sample falls on its top, so both
figures differ from the others. Do not write these numbers into a test: work them out.]

- **It holds against each of these:** the reference times 100; a square wave at plus and minus 1; all `nan`;
  the reference with `inf` in one sample of a hundred; the reference plus `clicks` of amplitude 1e6 every
  half second; silence with seven samples of 50 at the very end; the reference times 1e300; two samples of
  40, one the last of block 9 and one the first of block 90; `noise` times 100. For each: every sample of
  the result is finite; the largest sample is at most `ceiling`, with no allowance; the largest of
  `window_levels` is at most `cap * (1 + 1e-9)`; the largest of `channel_levels` is at most
  `channel_cap * (1 + 1e-9)`.
- **A stretch that starts anywhere stays within the proven bound.** For each of the same results, the level
  of every stretch of 80 blocks' length, starting at every sample (work them all out from a running sum of
  the squares), is at most `sqrt(cap ** 2 + m / 80) * (1 + 1e-9)`, with `m` the largest block energy of the
  result, all channels together. The same holds for each channel alone with `channel_cap` and that channel's
  largest block energy. The trial measured at most 0.0032 dB over `cap` and bounds of at most 0.072 dB.
- **It counts what it silenced:** all `nan` gives `not_finite` equal to samples times channels.
- **It turns down and does not cut off.** For the reference times 100, the result divided by the reference,
  over the middle half and where the reference is above 0.05 in size, has a mean between 0.999 and 1.001 and
  a spread (standard deviation) under 0.001. The trial measured a mean of 1.000000 at 48000 and 8000 and
  0.99999993 at 44100, and a spread of at most 1.1e-7.
- **Attack, hold and release.** The input is the reference times 0.5 with its middle sample set to 5.0 in
  every channel, which is in block `b`. The reference is the plain tone. [Half the tone leaves the level
  step room: the trial measured the input's loudest window at 0.54 to 0.81 of `cap`. With the whole tone the
  spike alone would push the level over.] `level_gain` is 1.0 and `peak_gain` is `ceiling / 5`, 0.05. The
  gain is the result over the input, read where the input is above 0.001 in size. It is exactly 1 before
  sample `(b - 1) * block`, within 1e-9 of `ceiling / 5` from sample `b * block` up to sample
  `(b + 41) * block`, and exactly 1 from sample `(b + 42) * block` on. It never rises across block `b - 1`
  and never falls across block `b + 41`.
- **A sound moved into one ear is turned down.** The reference is a `tone` of one channel repeated into two.
  The input is that with the first channel times the square root of 2 and the second silent. Before the
  guard its `window_levels` are the reference's and its first channel's level is 1.414 times the
  reference's. After it, `level_gain` is within 1e-6 of 0.707107 and no channel's level is above
  `channel_cap * (1 + 1e-9)`. Break check: without the single-channel cap this sound passes unchanged.
- **A quiet input still gets a cap.** A square wave against a reference of silence comes back with no window
  level and no channel level above `QUIET_LEVEL * (1 + 1e-9)` and no sample above `QUIET_PEAK`.
- **The reference sets the caps.** Against a reference of twice the amplitude, `cap`, `channel_cap` and
  `ceiling` are exactly twice as large.
- **Sound within the caps comes back as it was,** equal to the last bit, with both gains 1.0: `tone`,
  `noise`, `sweep`, `clicks`, `silence`, and a `tone` of amplitude 1.0, each as its own reference.
- **Odd lengths.** Sounds of 0, 1, `block - 1`, `block`, `block + 1`, `80 * block - 1`, `80 * block` and
  `80 * block + 1` samples of the constant 3.0, against silence: no error, no sample above 0.1, no window
  level above `cap * (1 + 1e-9)`.
- It does not write into its input or its reference.

**The test sounds and the path** (`tests/test_sound_render.py`):

- Each test sound has the length, the largest sample and the channels its table row says. `tone` has its
  energy at its frequency. `noise` repeats for a seed, differs for another, and its two channels differ.
- **The test sounds are the same on every machine.** For each sound at 44100 and 48000 with two channels,
  `sound_digest` is on record in `tests/golden/sound/test-sounds.json`, written with
  `SENSORIUM_UPDATE_GOLDEN=sound/test-sounds`.
- The Effect Index list has exactly the six auditory slugs of step 3, and no slug is in both lists. No effect
  name is in both `all_effects()` and `all_sound_effects()`.
- **Intensity 0 gives the input back:** `render_sound(...).samples` is the same object, for every stand-in
  and every test sound. The same holds at intensity 0.2 for a strength parameter on
  `[[0, 0], [0.4, 0], [1, 1]]`.
- **A known sound in gives a known sound out.** `test-quieter` with `amount` on `[[0, 0], [1, 0.5]]` at
  intensity 1 gives the `tone` times 0.5, equal to the last bit, and at intensity 0.5 the `tone` times 0.75.
  Both results are new arrays, not the input.
- **The values reach an effect at every sample.** Through `test-notes` with `swing` on `[[0, 0], [1, 4]]`
  and one wave on it (period 2, depth `[[0, 0], [1, 3]]`), `drift` on `[[0, 3], [1, 7]]`, `pace` on
  `[[0, 2], [1, 6]]`, at intensity 1 with a rise of 1 second, on 2 seconds of `tone` at 48000: each array has
  one value for each sample; at a sample that falls on a control point the value is
  `use.values(now, t, intensity)` worked out in the test, within 1e-12; halfway between two points it is the
  mean of the two, within 1e-12; `pace` is 6 throughout.
- **Two sample rates agree.** The same through sounds of 2 seconds at 44100 and at 48000: the value handed
  to the effect at the sample that falls on 0.25, 0.5 and 1.25 seconds is the same at both rates, within
  1e-12.
- **`changes_sound` and `render_sound` agree** for every case above: where one says the sound changes, the
  other returns a new array.
- **One and two channels.** Each channel of a two-channel render through `test-quieter` equals the render of
  that channel alone.
- **Seeds.** `test-dice` gives the same samples for the same seed and other samples for another. Putting a
  second entry after it does not change what it adds.
- **The guard is always run on changed sound.** `test-louder`, `test-square`, `test-left` and `test-broken`
  at intensity 1 through `render_sound`, on the reference of the guard's tests and on `noise`: the result is
  within `cap`, `channel_cap` and `ceiling` as in the guard's first check, and `level_gain` is below 1 or
  `not_finite` above 0.
- **Nothing in a profile switches the guard off.** A profile with a key `guard` at the top or in a `sound`
  entry is refused as an unknown key. `render_sound` has no argument that skips the guard: the test reads
  its signature and finds `samples`, `rate`, `profile`, `intensity`, `seed` and `rise` and nothing else.
- **The loader:** one case for each row of step 4's table with its message; a strength curve that does not
  start at its default and a strength wave whose depth does not start at 0, each with "leaves the sound
  unchanged"; the same two faults under `effects` still say "leaves the picture unchanged"; a profile with
  `sound` and waves loads; a profile without `sound` loads with `sound` empty and no "missing key"; every
  profile in the repository still loads; and the problems of both lists come in one message.
- **No profile in `web/profiles/` has a `sound` key.**
- A stand-in that returns another shape is refused by name. Two renders are equal. No input is written into.

**Every sound effect** (`tests/test_sound_effects.py`), found by the test itself as `tests/test_effects.py`
finds picture effects, and tried here on `test-quieter` so that the checks run today: named after an auditory
entry or marked as having none with what it is built to; a summary and a `does` for each parameter; at its
defaults it returns the same object for every test sound; switched on halfway it is repeatable, writes into
nothing, and gives finite samples of the same shape.

By hand, and written into the report with its output, since no test on CI can run it:
`git diff --stat main -- web/` prints nothing, and `git status` shows `docs/reports/AU-02a.md` as a new file
before it is committed. [The ignore rules once hid new reports. That is fixed, and the check costs a line.]

Stop and report, without working round it, if any of these happens: a check of the guard cannot be met as
written; the hashes in `tests/golden/sound/test-sounds.json` differ on CI (say by how much the samples
differ); a test that exists today needs a change; the 360-second measurement holds more than 2 GB.

## Report

`docs/reports/AU-02a.md`, on the order's branch. A table of each check with its command and last lines of
output, each break and the test it failed, the measurements, the CI run's result and head commit for both
jobs, the two checks by hand, and what is not built yet. Verified and not verified are kept apart. This
order makes no picture and no sound for anyone to judge, so it has no look check. Say in the report that no
sound was played or sent.
