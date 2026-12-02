# AU-02: the sound foundation

> **Status 2026-12-02:** being read by an agent on the builders' model before it is sent. It was drafted by a planning
> agent, with a trial behind its numbers (`ffmpeg` 6.1.1; every figure marked "measured in the trial" comes from
> it). The loudness cap was made stricter on 2026-12-02: changed sound may not be louder than the input's own
> loudest moment. AU-03 follows it.

**Branch:** `au-02-sound-foundation`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one long sitting. No download. No new package: NumPy, the standard library and `ffmpeg` only.

## Decides

Whether a profile can change a video's sound, with a cap on how loud the result can get. Today the sound is
carried to the output unchanged (`docs/reports/AU-01.md`). This order builds the path and its guard, and
proves both with stand-in effects that live in the tests. It adds no effect of its own, so no profile in the
repository changes sound when it is done.

If the checks pass, AU-03 adds `auditory-suppression` on top. If the guard's checks cannot be met, the work
stops there and nothing that changes sound is built.

**Nobody listens to anything this order makes.** Do not play a rendered sound, and do not send one to any
person. The hard rule puts the loudness guard before the first listening (`CLAUDE.md`), and the orchestrator
checks it first (step 13).

## Files

May touch: `sensorium/io.py`, `sensorium/cli.py`, `sensorium/profile.py`, a new package `sensorium/sound/`
(`__init__.py`, `guard.py`, `render.py`, `synth.py`, and `effects/__init__.py`),
`sensorium/effects/effect_index.json` (only to add the list of step 5 and to reword `about`),
`sensorium/effects/__init__.py` (only the first line of `effect_index`'s own text), new
`tests/soundtools.py`, `tests/test_sound_guard.py`, `tests/test_sound_render.py`, `tests/test_sound_effects.py`
and `tests/test_sound_files.py`, a new `tests/golden/sounds.json`, `docs/PROFILES.md`, `CLAUDE.md` (the line
that lays out `sensorium/`, "Commands", and the table of what the tests prove), `docs/reports/AU-02.md`.

May not touch: `sensorium/render.py`, any other file in `sensorium/effects/`, anything under `web/`
(`web/effects.json` and `web/profiles/` included), `tests/test_sound.py`, `tests/test_effects.py`,
`tests/test_web_manifest.py`, `tests/conftest.py`, any existing file in `tests/golden/` or `tests/profiles/`,
`docs/EFFECTS.md`, `docs/PROGRESS.json`, `pyproject.toml`, `uv.lock`, `.github/workflows/`.

Every test that passes on `main` must pass unchanged. If one of the files above seems to need a change, stop
and report.

## Do

### 1. What a sound is inside sensorium

- A sound is a float64 array of shape samples by channels, with full scale at 1.0, and a sample rate in Hz as
  an `int`. Sample `n` is at `n / rate` seconds.
- It is decoded once, at the file's own rate and channel count. That one array is the timeline. sensorium
  never resamples it and never reads the file's sound a second time. [`docs/PIPELINE.md`, lessons: a second
  read of a compressed file came out 25 milliseconds late.]
- It stays float64 until the file is written. It is held to the range once, where it is turned into whole
  numbers (step 3).

### 2. Reading: `io.read_sound`

`io.read_sound(path) -> SoundClip | None`, with `SoundClip(samples, rate)` a frozen dataclass.

- `None` when the file has no sound stream (`io.probe_sound` says so). A missing file is a `ValueError`, as
  it is for `probe_sound`.
- The first sound stream is decoded whole by one `ffmpeg` call, with no `-ar` and no `-ac`:

      ffmpeg -v error -nostdin -i PATH -map 0:a:0 -f f64le -c:a pcm_f64le -

  Read its output as little-endian float64 and give it the shape samples by channels. A call that fails is a
  `ValueError` with `ffmpeg`'s last line, as in `read_video`.
- If the stream's `start_time` (from `ffprobe`, as `io._streams` returns it) is above 0, put
  `round(start_time * rate)` samples of silence in front. A start at or below 0 adds nothing. [Measured in the
  trial: a FLAC stream that starts 0.5 seconds late decoded with its first sound at sample 1, so it would
  have played half a second early. A copied stream keeps its place by its timestamps.]
- Not built yet, say so in the function's text: a late start in an Opus stream comes out about 6.5
  milliseconds early by this rule (measured in the trial), and sound past the first stream is ignored.

### 3. Writing: `io.write_video` takes samples

`write_video(path, frames, fps, sound_from=None, frame_count=None, *, sound_samples=None, sample_rate=None)`.

- `sound_from` works as today, to the letter. Sound that nothing changed is still copied packet for packet,
  and never passes through Python.
- `sound_samples` is a sound (step 1) that sensorium has changed. It needs `sample_rate`. Giving both
  `sound_from` and `sound_samples`, samples without a rate, an array that is not float64 samples by channels,
  or a sample that is not a finite number is a `ValueError` raised before anything is written.
- The samples are cut to the picture as `sound_from` is: at most `io.picture_samples(frame_count, fps,
  sample_rate)` samples are written, and a shorter sound is left short. `picture_samples` is new and public:
  `int(Fraction(frame_count) / Fraction(fps).limit_denominator(100000) * sample_rate)`. `frame_count` is
  needed under the same rule as today.
- The samples become 24-bit whole numbers once, here: `numpy.rint(numpy.clip(samples, -1.0, 1.0) *
  8388607.0)`. They go to `ffmpeg` as a 24-bit WAV file in a temporary folder, written with the standard
  library's `wave` module (`setsampwidth(3)`, little-endian, the low three bytes of each int32). That file is
  the second input, mapped as `sound_from` is. The temporary folder is removed whether or not the write
  succeeds.
- Changed sound is always encoded. What it is encoded as is a second table beside `SOUND_COPIED`:

  | Type | Changed sound is written as | `ffmpeg` options | Loses anything |
  |---|---|---|---|
  | `.mkv` | FLAC, 24 bits | `-c:a flac` | no: measured exact in the trial |
  | `.mp4` | AAC | `-c:a aac -b:a 192k` | yes |
  | `.mov` | AAC | `-c:a aac -b:a 192k` | yes |
  | `.webm` | Opus | `-c:a libopus -b:a 128k` | yes, and the rate becomes 48000 |

  [`.mp4`, `.mov` and `.webm` keep what AU-01 chose for sound it must encode again, so that an ordinary player
  opens the file. `.mkv` gets a codec that loses nothing, so that tests and measurements can compare exact
  samples through the whole command.]
- `SoundWritten` gains a last field `changed: bool = False`. For samples the result is
  `SoundWritten(False, codec, "samples", changed=True)` with `codec` as `ffprobe` names it (`flac`, `aac`,
  `opus`).

### 4. Sound effects and their list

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

### 5. Names follow the Effect Index's auditory entries

Add to `sensorium/effects/effect_index.json`, beside `visual`, a list `auditory` of the six entries the
Effect Index lists under "Auditory" (read 2026-12-01), each with `slug`, `name` and `"group": "Auditory"`:
`auditory-distortion`, `auditory-hallucination`, `auditory-enhancement`, `auditory-misinterpretation`,
`auditory-suppression`, `tinnitus`. Reword `about` so that it covers both lists.

A sound effect's `name` is one of those slugs. Where the Index has no entry for what a reference has, the
effect takes a plain name, sets `index_entry = False` and says in `built_to` what it is built to, as picture
effects do. No name may be in both lists of effects.

### 6. A profile's `sound` list

A profile may have one more key, `sound`. It is a list of entries of exactly the shape of the entries of
`effects`, applied to the sound in the order listed:

```json
"sound": [
  {
    "effect": "auditory-suppression",
    "standing": "guessed",
    "source": "docs/REFERENCES.md, the ketamine state's sound, as described.",
    "params": {"muffling": [[0, 0], [1, 0.8]]}
  }
]
```

- `sound` may be left out, and then the profile does nothing to sound. Every file that loads today loads and
  means the same. The format stays `1`.
- `effect` is looked up among the sound effects only. `params` takes everything it takes under `effects`: a
  curve, or the object with `curve` and `waves`, with the same checks (`_param`, `_curve`, `_waves`). A wave
  on a steady parameter is refused as it is there.
- A strength parameter's curve starts at its default, and its waves' depths at 0, as under `effects`. That is
  what makes intensity 0 the input's sound unchanged.
- The loader refuses, naming the place as `sound[0]` where it says `effects[0]` today: `sound` that is not a
  list; an entry that is not an object; an unknown key in an entry; a name that is no sound effect (a picture
  effect's name under `sound` is refused, and so is a sound effect's name under `effects`); and everything it
  refuses in an entry of `effects`. It lists these with the picture's problems in the one message.
- Where a message for `effects` says "leaves the picture unchanged", the same message for `sound` says
  "leaves the sound unchanged". The messages for `effects` stay as they are, to the letter.
- Nothing in a profile can switch the guard of step 9 off. There is no key for it, and an unknown key is
  refused.
- `Profile` gains `sound: tuple[EffectUse, ...] = ()` as its last field. `EffectUse` is used as it is.
- Factor the loop over entries in `parse_profile` into one function that both lists go through. Do not copy
  it.

### 7. A profile's values over a clip's sound

A sound effect needs each parameter at every sample. The values are worked out at control points and run in
straight lines between them.

- Control points are 0.01 seconds apart (`CONTROL`, guessed: the fastest wave a profile may hold takes 2
  seconds, so it gets 200 points). Point `k` is at `k / 100` seconds. For a sound of `n` samples there are
  `ceil(n / rate * 100) + 1` points.
- At the point at `t` seconds, each entry's values are `use.values(now, t, intensity)`, with
  `now = intensity * _smoothstep(min(t / rise, 1.0))` when `rise` is above 0 and `now = intensity` otherwise.
  That is the arithmetic of `_render` in `sensorium/render.py`, so waves and the rise move the sound as they
  move the picture, and a steady parameter holds one value. Import `_smoothstep` from `sensorium.render`. Do
  not copy it.
- The value at sample `n` is `numpy.interp(n / rate, times, values at the points)`.
- `changes_sound(profile, intensity, seconds, rise=0.0) -> bool`: false when the profile has no `sound`
  entries, or when every one of them is off at every control point of a sound `seconds` long. It needs no
  samples.

### 8. `render_sound`

In `sensorium/sound/render.py`:
`render_sound(samples, rate, profile, intensity, *, seed=0, rise=0.0) -> Guarded` (step 9 defines `Guarded`).

- It refuses an intensity outside 0 to 1 and a rise below 0 or not finite, with `render`'s messages, and
  samples that are not float64 samples by channels with at least one channel.
- When `changes_sound(profile, intensity, n / rate, rise)` is false, the result's `samples` is the array it
  was given, the same object, and the guard is not run. [Intensity 0 is the input unchanged. The guard is
  for sound that sensorium changed.]
- Otherwise each entry's effect is made once, with `SoundContext(rate, channels, rng)`. Its stream is
  `numpy.random.SeedSequence([seed, position, zlib.crc32(name.encode()), 1])`. [The last 1 marks the sound's
  streams, so a sound effect never shares a stream with the picture effect at the same place.]
- The effects run in the order listed, each on the result of the one before. An effect that is off is still
  called. A result of another shape is a `ValueError` that names the effect.
- The result of the last effect goes through `guard(result, rate, reference=samples)`, always.
- The same samples, rate, profile, intensity, seed and rise give the same samples.

### 9. The loudness guard

`sensorium/sound/guard.py`. It runs after every sound effect and before the samples are written. No profile,
no option of the command line and no argument of `render_sound` switches it off.

What it holds to. The level of a sound over 0.4 seconds, and its largest sample, may not pass the input's
own. Where the input is quieter than a fixed quiet level, that level is allowed instead. [A listener
has set the volume for the input. So the input's own loudest moment is the measure of what is safe at that
setting. The fixed quiet level lets a later effect add a faint tone to a silent clip.]

The constants, each with this reason beside it in the code. All four values are guessed.

| Name | Value | What it is |
|---|---|---|
| `RELATIVE` | `1.0` | How far over the input's own loudest the output may go: not at all. The draft had 3 dB (about 1.4125), and the trial's figures were measured with that. The orchestrator took the stricter value on 2026-12-02, under the owner's word not to wait for approval, because the reference videos' loud states run 4 to 12 dB over their openings (`docs/REFERENCES.md`) and nobody has listened to anything yet. The owner may loosen it. |
| `QUIET_LEVEL` | `10 ** (-30 / 20)`, about 0.0316 | The level always allowed, however quiet the input. |
| `QUIET_PEAK` | `10 ** (-20 / 20)`, 0.1 | The sample size always allowed, however quiet the input. |
| `FULL` | 1.0 | No sample passes full scale, whatever the input. |

Blocks and levels:

- A block is `max(1, rate // 200)` samples: 5 milliseconds at 48000. The last block is filled up with zeros
  for measuring only.
- A block's energy is the mean of the squares of all its samples, over all channels.
- `window_levels(samples, rate)` gives one level for each block: the square root of the mean energy of that
  block and the 79 before it. Blocks before the start count as silence. So a level is taken over 80 blocks,
  0.4 seconds.

`guard(samples, rate, reference) -> Guarded`, in this order:

1. **What is not a number becomes silence.** A sample that is not finite, or is beyond 1e9 either way, is set
   to 0 and counted. [Beyond 1e9 a square can overflow, and nothing sound holds such a value.]
2. **The caps come from the reference,** which is the sound before any effect.
   `cap = max(QUIET_LEVEL, RELATIVE * (the largest of window_levels(reference)))` and
   `ceiling = min(FULL, max(QUIET_PEAK, RELATIVE * (the largest sample size in reference)))`. An empty
   reference has a loudest level and a largest sample of 0.
3. **The level step.** With `L` the levels of the samples, the window that ends at block `e` needs the gain
   `Q[e] = cap / L[e]` where `L[e]` is above `cap`, and 1 elsewhere. Block `b` may have no more gain than
   `N[b]`, the smallest `Q` of blocks `b` to `b + 79` (blocks past the end count as 1). The samples are
   multiplied by the gain line of `N` (below).
4. **The peak step,** on the result of step 3. With `P[b]` the largest sample size in block `b`, the block
   needs `R[b] = ceiling / P[b]` where `P[b]` is above `ceiling`, and 1 elsewhere. Block `b` may have no more
   gain than `H[b]`, the smallest `R` of blocks `b - 40` to `b` (blocks before the start count as 1). The
   samples are multiplied by the gain line of `H`, and then held to `-ceiling` to `ceiling`, which moves a
   sample by rounding only.
5. A step whose gains are all 1 leaves the samples as they are, to the last bit.

The gain line of a list of gains, one for each block: the gain at the edge between two blocks is the smaller
of the two, the first and last edges take their one block's gain, and the gain of a sample runs in a straight
line between the edges of its block (`numpy.interp(n / block, range(blocks + 1), edges)`).

What this does to sound that passes a cap. It is turned down and never cut off flat: it is a limiter. For the
peak step the gain falls in a straight line over the 5 milliseconds before the block that holds the peak (the
attack), stays down for that block and the 40 after it (a hold of about 0.2 seconds), and rises in a straight
line over the next 5 milliseconds (the release). For the level step the gain is down over the whole of any
window that is too loud, with the same 5-millisecond lines at each side. [Every sample of block `b` gets a
gain no larger than every `Q` and `R` that covers it, so each window's level stays at or under `cap` and each
sample at or under `ceiling`. The trial ran this arithmetic and it held.]

`Guarded` is a frozen dataclass: `samples`, `not_finite` (the count of step 1), `cap`, `ceiling`,
`level_gain` and `peak_gain` (the smallest gain each step used, 1.0 if it did nothing).

Two limits, which the guard's own text must state:

- **The ceiling holds in the samples handed to the encoder, and so in a `.mkv` file. It does not hold in an
  AAC or Opus file.** Those codecs do not keep a wave's shape. Measured in the trial: a square wave written
  at 0.708 decoded with a largest sample of 2.52 from AAC and 1.62 from Opus, where a player cuts it off at
  full scale. The level over 0.4 seconds came back between 1.5 dB under and 0.13 dB over what was written.
  So the level cap is the part of the guard that survives every type, and the tests hold it there.
- **Nothing here tells a held high tone from any other sound.** That guard is not built yet. A ringing tone
  at 6 kHz that stays under the caps passes. Step 13 says what follows from that.

### 10. Test sounds made in code

`sensorium/sound/synth.py`, as `sensorium/synth.py` is for pictures. Each function takes `rate` and returns a
sound (step 1) of `round(seconds * rate)` samples. Nothing is read from a file, and no sound file is added to
the repository.

| Name | Arguments after `rate`, with defaults | What it is |
|---|---|---|
| `tone` | `seconds=1.0, hertz=440.0, amplitude=0.25, channels=1` | `amplitude * sin(2 * pi * hertz * n / rate)` |
| `sweep` | `seconds=2.0, low=100.0, high=8000.0, amplitude=0.25, channels=1` | A tone that climbs from `low` to `high`: `amplitude * sin(2 * pi * low * seconds / k * (exp(t / seconds * k) - 1))`, with `k = log(high / low)` and `t = n / rate` |
| `clicks` | `seconds=1.0, every=0.25, amplitude=0.5, channels=1` | Silence with one sample of `amplitude` at each `round(j * every * rate)` |
| `noise` | `seconds=1.0, amplitude=0.25, channels=1, seed=0` | `numpy.random.default_rng(seed).uniform(-amplitude, amplitude, (samples, channels))` |
| `silence` | `seconds=1.0, channels=1` | Zeros |

For `tone`, `sweep` and `clicks`, channel `c` is the first channel times `0.5 ** c`, so that swapped channels
show. `SOUNDS` maps each name to its function.

### 11. The command line

`sensorium render` changes sound only when all of these hold: the input is a video with sound, the output is
a video, the sound would be carried today (`sound_from` is set in `_render`), and
`changes_sound(profile, intensity, sound_count / fps, rise)` is true. Then, after `render(...)` has been
called and before `write_video`:

1. Two refusals come before anything is decoded, each ending the command with status 2. A sound of more than
   two channels (`io.probe_sound`) gives the message `changing sound with more than two channels is not built
   yet; give --no-sound to render without sound`. A picture longer than `MAX_SOUND_SECONDS = 600` seconds
   (`sound_count / fps`) gives a message that says changing the sound of a longer clip is not built yet, with
   the same advice. [The sound is held in memory whole. 600 is guessed: about 0.5 GB for each copy of ten
   minutes of stereo at 48000.]
2. `io.read_sound(source)`, and keep the first `io.picture_samples(sound_count, fps, rate)` samples. If that
   is no samples, carry the sound as today.
3. `render_sound(kept, rate, profile, args.intensity, seed=args.seed, rise=args.rise)`.
4. `write_video(..., sound_samples=result.samples, sample_rate=rate)` with no `sound_from`.

What it prints, on standard output unless said:

| Case | Line |
|---|---|
| Sound changed | `the sound of the input was changed by the profile (NAMES) and encoded as CODEC`, with the names of the profile's sound effects joined by `, ` and the codec as `ffprobe` names it |
| The guard turned it down | also `the loudness guard turned the sound down, by up to X dB`, with `X = -20 * log10(min(level_gain, peak_gain))` to one decimal |
| Samples were not numbers | also, on standard error, `warning: N samples of the changed sound were not numbers and were written as silence` |
| Every other case | exactly what is printed today |

The other cases, none of which decodes the sound:

| Case | What happens |
|---|---|
| The profile has no `sound`, or none of it is on at this intensity (intensity 0 included) | The sound is copied packet for packet, as today. |
| `--no-sound` | Dropped, as today. |
| `--fps` differs from the file's rate | Dropped with today's reason. Stretching changed sound to a new length is not built yet. |
| A folder of frames as output | Dropped with today's reason. Writing changed sound beside a folder is not built yet. |
| A folder of frames or a picture as input | There is no sound. Nothing is printed about it, whatever the profile holds. |
| A video without sound | Nothing is printed about sound. Adding sound to a silent video is not built yet. |

Also:

- `sensorium effects --sound` lists the sound effects in the form `sensorium effects` uses, without the
  "can flash" mark. With none built it prints `no sound effects are built yet`.
- `sensorium effects --sound --json` prints a list of `{"name", "summary", "built_to", "params"}` in that key
  order, with each parameter as `--json` gives it today. With none built it prints `[]`.
- `sensorium effects` and `sensorium effects --json` print what they print today, byte for byte. The page
  reads `web/effects.json` and builds a slider for what it finds there (`web/lib/api.js`, `web/app.js`), so
  sound effects stay out of that file until the page has sound. No file under `web/` changes.
- `sensorium check` adds `, N sound effects` inside the brackets when the profile has a `sound` list that is
  not empty, and prints what it prints today otherwise.
- `sensorium loudness FILE --against INPUT` reads both files' sound with `read_sound`, works out `cap` and
  `ceiling` from `INPUT` as the guard does, and prints for each file its rate, channels, seconds, largest
  sample and loudest window level, each level also in dB. It ends with status 0 when `FILE`'s loudest window
  is at most `cap` times `10 ** (0.5 / 20)`, and with status 1 and a line that says by how much it is over
  otherwise. It prints whether the largest sample is within `ceiling` and does not fail on it. [An AAC or
  Opus file can decode to samples above the ceiling it was given: step 9.] Two files of different rates are
  each measured at their own.

### 12. Documents

- `docs/PROFILES.md`: a section "Sound" with the `sound` list, what makes intensity 0 leave the sound alone,
  that waves and the rise apply, the guard in four sentences with its constants marked guessed, and that no
  sound effect is built yet. Under "What the format does not do yet": the page does not read `sound`, and
  refuses a profile that has it.
- `CLAUDE.md`: `sound/` in the line that lays out `sensorium/`, the new commands, and a row for each new test
  file in the table.

### 13. What is left out

None of these is built yet. Say so wherever the text of the code or the documents touches them.

- A real sound effect. AU-03 is the first.
- A guard for held high tones. A rule to start from: over any second, the output's level above 2 kHz may not
  pass the input's own loudest second in that band by more than 3 dB, or a fixed quiet level where the input
  has less. No effect that adds a tone is ordered before such a rule is built.
- Sound that has to be made up from material: voices, music, knocks.
- Sound in the page. The page's loader refuses the `sound` key, so no profile in `web/profiles/` may have one
  yet, and a test holds that.
- Sound over 600 seconds, more than two channels, a changed frame rate, a folder as output.
- A ceiling that holds inside an AAC or Opus file (step 9). Until it does, the first files a person hears
  are `.mkv`, or are measured as written with `sensorium loudness`.
- Any listening by a person. Before the owner hears a changed sound, the orchestrator checks all of these
  for the very file to be sent: this order's guard tests pass on CI at the merged commit;
  `sensorium loudness FILE --against INPUT` ends with status 0, and its numbers are read; a picture of the
  file's spectrum (AU-03 adds the tool) shows no held narrow band above 2 kHz that the input lacks; the
  picture's flashing is counted as for any render; and the note to the owner says to start with the volume
  low.

## Measure

- Seconds for `uv run pytest` before and after. Name the three slowest new tests.
- `render_sound` on 60 seconds of `noise` at 48000 with two channels, through a profile of the stand-in that
  turns sound down: seconds, and the largest memory the process held (`resource.getrusage`). The guard alone
  on the same sound: seconds. The trial measured 0.4 seconds for the guard on a shared four-core machine.
- For every test sound at 44100 and 48000, with one and two channels, written with `sound_samples` as `.mp4`
  and as `.webm` and decoded again: the loudest window level against the samples', in dB, and the largest
  decoded sample. The trial measured levels from 1.5 dB under to 0.13 dB over. For a square wave written at
  0.708 it measured a largest decoded sample of 2.52 through AAC and 1.62 through Opus. So the ceiling holds
  exactly only in a `.mkv` file, and the level cap is what holds in the others.
- The `start_time` that `ffprobe` gives for the picture and the sound of a clip written with `sound_samples`,
  for each of the four types.

## Done when

`uv run pytest` passes here and on CI, with no test skipped, every test that exists today unchanged, and
these new tests. Check each by breaking the code it covers, with `PYTHONDONTWRITEBYTECODE=1` set. Do not
write a test over an empty list of cases: pytest skips it. Loop inside the test.

Stand-ins for the tests go in `tests/soundtools.py`, registered for one test at a time and removed after it:
`test-quieter` (strength `amount`, 0 to 1: the samples times `1 - amount`), `test-louder` (strength `on`, 0
to 1: the samples times `1 + 99 * on`), `test-square` (strength `on`: where `on` is above 0, every channel is
a square wave of 220 Hz at plus and minus 1, whatever came in), `test-broken` (strength `on`: where `on` is
above 0, every sample is `nan`), `test-dice` (strength `on`: adds `on` times uniform noise within 0.01 from
`context.rng`), and `test-notes` (a strength, a character and a steady parameter: it writes down the `values`
it is handed and returns the samples).

**The guard** (`tests/test_sound_guard.py`). The reference is `tone(rate, 2.0)`, at rates 8000, 44100 and
48000, with one and two channels. At 48000 with one channel its `cap` is 0.249704 and its `ceiling` 0.353134
(measured in the trial).

- **It holds against each of these:** the reference times 100; a square wave at plus and minus 1; all `nan`;
  the reference with `inf` in one sample of a hundred; the reference plus `clicks` of amplitude 1e6 every
  half second; silence with seven samples of 50 at the very end; the reference times 1e300. For each, every
  sample of the result is finite, the largest sample is at most `ceiling` (no allowance), the largest of
  `window_levels` is at most `cap * (1 + 1e-9)`, and 200 stretches of 80 blocks starting at seeded random
  samples each have a level of at most `cap * 10 ** (0.1 / 20)`.
- **It counts what it silenced:** all `nan` gives `not_finite` equal to samples times channels.
- **It turns down and does not cut off.** For the reference times 100, the result divided by the reference,
  over the middle half and where the reference is above 0.05 in size, has a mean between 0.995 and 1.005 and a
  spread (standard deviation) under 0.001. The trial measured 1.4125 and at most 1.6e-7 when `RELATIVE` was
  about 1.4125: the same test with `RELATIVE` at 1.0 should give 1.0. Measure it and report the figure.
- **Attack, hold and release.** The reference with its middle sample set to 5.0 in every channel, which is
  in block `b`: `level_gain` is 1.0. The gain is the result over the input, read where the input is above
  0.001 in size. It is exactly 1 before sample `(b - 1) * block`, within 1e-9 of `ceiling / 5` from sample `b * block` up to
  sample `(b + 41) * block`, and exactly 1 from sample `(b + 42) * block` on. It never rises across block
  `b - 1` and never falls across block `b + 41`.
- **A quiet input still gets a cap.** A square wave against a reference of silence comes back with no window
  level above `QUIET_LEVEL * (1 + 1e-9)` and no sample above `QUIET_PEAK`.
- **The reference sets the caps.** Against a reference of twice the amplitude, the `cap` and the `ceiling`
  in the result are exactly twice as large.
- **Sound within the caps comes back as it was,** equal to the last bit, with both gains 1.0: `tone`,
  `noise`, `sweep`, `clicks`, `silence`, and a `tone` of amplitude 1.0, each as its own reference.
- **Odd lengths.** Sounds of 0, 1, `block - 1`, `block`, `block + 1`, `80 * block - 1`, `80 * block` and
  `80 * block + 1` samples of the constant 3.0, against silence: no error, no sample above 0.1, no window
  level above `cap * (1 + 1e-9)`.
- It does not write into its input or its reference.

**The test sounds and the path** (`tests/test_sound_render.py`):

- Each test sound has the length, the largest sample and the channels its table row says. `tone` has its
  energy at its frequency. `noise` repeats for a seed and differs for another.
- **The test sounds are the same on every machine.** For each sound at 44100 and 48000 with two channels,
  the SHA-256 of `numpy.rint(samples * 32767).astype("<i2").tobytes()` is on record in
  `tests/golden/sounds.json`, written with `SENSORIUM_UPDATE_GOLDEN=sounds` as `tests/test_golden.py` writes
  its files. [16 bits, so that a last-bit difference in a sine between two machines does not move a hash.]
- The Effect Index list has exactly the six auditory slugs of step 5, and no slug is in both lists. No effect
  name is in both `all_effects()` and `all_sound_effects()`.
- **Intensity 0 gives the input back:** `render_sound(...).samples` is the same object, for every stand-in
  and every test sound. The same holds at intensity 0.2 for a curve that starts at `[0.4, 0]`.
- **A known sound in gives a known sound out.** `test-quieter` with `amount` on `[[0, 0], [1, 0.5]]` at
  intensity 1 gives the `tone` times 0.5, equal to the last bit, and at intensity 0.5 the `tone` times 0.75.
- **The values reach an effect at every sample.** Through `test-notes` with a wave on its strength parameter
  and a rise: each array has one value for each sample; at a sample that falls on a control point the value
  is `use.values(now, t, intensity)` worked out in the test, within 1e-12; halfway between two points it is
  the mean of the two, within 1e-12; the steady parameter is one value throughout.
- **Two sample rates agree.** Through `test-notes` with a wave, for sounds of 2 seconds at 44100 and at
  48000: the value handed to the effect at the sample that falls on 0.25, 0.5 and 1.25 seconds is the same at
  both rates, within 1e-12.
- **One and two channels.** Each channel of a two-channel render through `test-quieter` equals the render of
  that channel alone.
- **Seeds.** `test-dice` gives the same samples for the same seed and other samples for another. Putting a
  second entry after it does not change what it adds.
- **The guard is always run on changed sound.** `test-louder`, `test-square` and `test-broken` at intensity 1
  through `render_sound`: the result is within `cap` and `ceiling` as in the guard's first test, and
  `level_gain` is below 1 or `not_finite` above 0.
- **Nothing switches the guard off.** A profile with a key `guard` at the top or in a `sound` entry is
  refused, and `sensorium render ... --no-guard` ends with status 2.
- **The loader:** one case for each refusal of step 6, a profile with `sound` and waves loads, every profile
  in the repository still loads with `sound` empty, and all problems of both lists come in one message.
- **No profile in `web/profiles/` has a `sound` key.**
- A stand-in that returns another shape is refused by name. Two renders are equal. No input is written into.

**Every sound effect** (`tests/test_sound_effects.py`), found by the test itself as `tests/test_effects.py`
finds picture effects, and tried here on `test-quieter` so that the checks run today: named after an auditory
entry or marked as having none with what it is built to; a summary and a `does` for each parameter; at its
defaults it returns the same object for every test sound; switched on halfway it is repeatable, writes into
nothing, and gives finite samples of the same shape.

**Files and the command line** (`tests/test_sound_files.py`; needs `ffmpeg`, does not skip without it). The
input clips are the `disc` frames with a test sound, written by `write_video(..., sound_samples=...)` as
`.mkv`, so their samples are known exactly.

- **Reading.** `read_sound` gives the rate, the channels and samples that equal the 24-bit numbers written,
  divided by 8388608, exactly. At 44100 and 48000, one and two channels. Two reads are equal. A file without
  sound gives `None`.
- **A late start keeps its place.** A clip whose sound was muxed 0.5 seconds late (`-itsoffset 0.5`, FLAC in
  `.mkv`) reads with its first sample above 0.0001 in size at 0.5 seconds, within 2 samples.
- **Writing, type by type.** For each row of step 3's table: the codec `ffprobe` names, and
  `SoundWritten(False, codec, "samples", changed=True)`. For `.mkv` the decoded samples equal the written
  24-bit numbers exactly. For the others the loudest window level is within 3 dB under and 0.5 dB over the
  samples', and the length within 0.05 seconds.
- Samples longer than the picture are cut to `picture_samples`, and shorter ones left short. Each
  `ValueError` of step 3 is raised before a file exists.
- **End to end.** A profile file with `test-quieter` at intensity 1, `.mkv` in and out: the decoded output
  equals `render_sound` of the decoded input, as 24-bit numbers, exactly, and the command prints the line of
  step 11 with `flac`. The picture has the input's count of frames.
- **Intensity 0, and a profile that is off at this intensity:** the output's packet hash equals the input's
  (copy `packet_hash` from `tests/test_sound.py` into `tests/soundtools.py` and say where it came from; that
  file is not yours to change), `carried unchanged` is printed, and no `ffmpeg` call with `f64le` was made.
- **`--no-sound`, a changed `--fps`, a folder as output:** today's lines, no sound stream or no sound, and no
  `ffmpeg` call with `f64le`. A folder or a picture as input with the same profile ends with status 0 and
  prints nothing about sound.
- **The guard through the command.** `test-louder` at intensity 1 to `.mkv`: the decoded output is within
  `cap` and `ceiling` worked out from the input's decoded sound, and the guard's line is printed.
  `test-broken`: the output is silence and the warning names the count. To `.mp4` and `.webm`, for
  `test-louder` and `test-square`: the decoded output's loudest window is at most `cap * 10 ** (0.5 / 20)`.
- `--seed` and `--rise` reach the sound: `test-dice` twice with one seed gives equal decoded samples and
  another seed gives others; with `--rise 1` on `test-quieter` and `noise` as the clip's sound, the decoded
  sample at 0.5 seconds is the input's times 0.75, within 2 of the 24-bit steps.
- Three channels, and a clip over `MAX_SOUND_SECONDS` (set low for the test), end with status 2 and their
  messages.
- `sensorium effects --sound`, with `--json` and without, with a stand-in registered and with none.
  `sensorium check` on a profile with one sound entry. `sensorium loudness` ends with status 0 for the
  end-to-end output against its input, and with status 1 for a file four times as loud as its input.
- **Nothing the page reads has changed:** `git diff --stat main -- web/` is empty, `tests/test_web_manifest.py`
  passes untouched, and `npm test` passes with the count it has on `main`.

Stop and report, without working round it, if any of these happens: a `.mkv` round trip is not exact; a
decoded AAC or Opus level is more than 0.5 dB over what was written; the hashes in `tests/golden/sounds.json`
differ on CI (say by how much the samples differ); a test that exists today needs a change; the 60-second
measurement holds more than 2 GB.

## Report

`docs/reports/AU-02.md`, on the order's branch. A table of each check with its command and last lines of
output, each break and the test it failed, the measurements, the table of types and codecs with what each
loses, the CI run's result and head commit for both jobs, and what is not built yet. Verified and not
verified are kept apart. This order makes no picture and no sound for anyone to judge, so it has no look
check. Say in the report that no rendered sound was played or sent.
