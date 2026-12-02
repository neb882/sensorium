# AU-02b: changed sound in files and on the command line

> **Status 2026-12-02:** written, not started. It follows AU-02a: reading and writing sound, and the command line.

**Branch:** `au-02b-sound-files-and-command-line`, from `main` after AU-02a is merged. **Worktree:** given in
the brief. **For:** builder. **Budget:** one sitting. No download. No new package: NumPy, the standard library
and `ffmpeg` only.

## Changes after the read of 2026-12-02

This order was written before `sensorium/sound/` was on `main` and before FL-02. A read against the code as
it is now found its names and figures right and these things to change. Where the text below differs, this
section holds.

- **It is built after FL-02 is on `main`.** FL-02 makes `sensorium render` write a clip beside its name
  first (`NAME.uncounted.mp4`), count its flashing, and move it. This order writes to that same temporary
  path, keeps `target` for the name and the suffix, moves nothing itself, and prints its lines about the
  sound after FL-02's move. Its end-to-end tests end with status 0, since their pictures do not flash.
- **The caps and the guard.** `guard` is now `guard(samples, rate, reference=None, *, limits=None)`, and
  `render_sound` works the caps out before any effect runs (`docs/reports/AU-02a.md`, "Round 2"). Nothing in
  this order calls `guard` directly on changed sound: it goes through `render_sound`.
- **Recording the `ffmpeg` commands in a test.** `sensorium.io.subprocess` is the `subprocess` module
  itself, so replacing its `run` or `Popen` also catches the test's own calls to `ffmpeg`. Put a stand-in
  object in place of `io.subprocess` (`monkeypatch.setattr(io, "subprocess", recorder)`, passing on `PIPE`
  and the rest), or copy the recorded list before the test decodes anything.
- **Status 2 for the two refusals** is `raise ValueError(message)`, which `main` prints as `error: ...` and
  turns into 2. A plain `SystemExit(message)` gives 1.
- **`sensorium loudness INPUT FILE`** cuts the input's samples to the file's length before it takes the
  caps, as the render does.
- **`kept`** already names what became of the sound in `_render` (a `SoundWritten`). The samples this order
  calls `kept` take another name.
- **`write_video(..., sound_samples=...)`** is passed the frame count that `_render` already holds
  (`sound_count`): the frames are a generator and have no length.
- **A stream's `start_time`** that is missing or not a number counts as 0.
- **Also in "May touch", for their words only:** the texts that say reading and writing sound is not built
  yet, in `sensorium/sound/render.py`, `sensorium/sound/guard.py`, `docs/PROFILES.md` and `CLAUDE.md`.
- **The page and a `sound` list** (decided 2026-12-02, after AU-02a's text): the page reads a profile with
  a `sound` list without failing and ignores it. No profile in `web/profiles/` gets one in this order.

## Decides

Whether a video's sound can go through `render_sound` and its guard and back into a file. AU-02a built the
guard and the path in memory. This order reads a file's sound, writes changed sound, and joins both to
`sensorium render`. It also adds `sensorium loudness`, which measures a written file against its input, so
that no changed sound reaches a person unmeasured. It adds no effect: the tests use AU-02a's stand-ins, so no
profile in the repository changes sound when it is done.

**Nobody listens to anything this order makes.** Do not play a rendered sound, and do not send one to any
person. The clips the tests write stay in their temporary folders.

## Files

May touch: `sensorium/io.py`, `sensorium/cli.py`, a new `tests/test_sound_files.py`, `tests/soundtools.py`
(only to add to it), `docs/PROFILES.md` (only its "Sound" section),
`CLAUDE.md` ("Commands", and the table of what the tests prove), `docs/reports/AU-02b.md`.

May not touch: anything in `sensorium/sound/` (the guard, `render_sound`, the test sounds and the list of
effects are AU-02a's and stay as they are), `sensorium/profile.py`, `sensorium/render.py`, anything in
`sensorium/effects/`, anything under `web/`, any existing test file (`tests/test_sound.py` included), anything
in `tests/golden/` or `tests/profiles/`, `docs/EFFECTS.md`, `docs/SOUND.md`, `docs/PROGRESS.json`,
`pyproject.toml`, `uv.lock`, `.github/workflows/`.

Every test that passes on `main` must pass unchanged. If AU-02a's code seems wrong or lacking, stop and
report. Do not change it here.

## Do

### 1. Reading: `io.read_sound`

`io.read_sound(path) -> SoundClip | None`, with `SoundClip(samples, rate)` a frozen dataclass. The samples are
a sound as AU-02a defines one: float64, samples by channels, full scale at 1.0.

- `None` when the file has no sound stream (`io.probe_sound` says so). A missing file is a `ValueError`, as
  it is for `probe_sound`.
- The first sound stream is decoded whole by one `ffmpeg` call, with no `-ar` and no `-ac`:

      ffmpeg -v error -nostdin -i PATH -map 0:a:0 -f f64le -c:a pcm_f64le -

  Start it with `subprocess.run` or `subprocess.Popen` as `sensorium.io` names them, so that a test can put
  a recording stand-in in their place. Read its output as little-endian float64 with `numpy.frombuffer` and
  give it the shape samples by channels, without copying it. A call that fails is a `ValueError` with
  `ffmpeg`'s last line, as in `read_video`.
- It is decoded once. That one array is the timeline, and the file's sound is never read a second time for
  the same render. [`docs/PIPELINE.md`, lessons: a second read of a compressed file came out 25 milliseconds
  late.]
- **A sound that starts after the picture keeps its place.** With `start_time` of the first sound stream and
  of the first picture stream as `ffprobe` gives them (`io._streams`; a file with no picture counts as a
  picture start of 0), put `round(max(0, sound start - picture start) * rate)` samples of silence in front.
  [Measured in the trial: a FLAC stream muxed 0.5 seconds late decodes with its first sound at sample 1, so
  it would play half a second early. A copied stream keeps its place by its timestamps. The picture's start
  is taken off because some files start both late: an `.mkv` that `write_video` writes with AAC sound copied
  in has its picture at 0.023 seconds and its sound at 0, and `read_video` knows nothing of either.]
- Not built yet, and the function's own text says so: an encoder's lead-in is not allowed for. Measured in
  the trial, a sound muxed 0.5 seconds late comes out 20 to 22 milliseconds early from AAC and 6 milliseconds
  early from Opus by this rule. Sound past the first stream is ignored.

### 2. Writing: `io.write_video` takes samples

`write_video(path, frames, fps, sound_from=None, frame_count=None, *, sound_samples=None, sample_rate=None)`.

- `sound_from` works as today, to the letter. Sound that nothing changed is still copied packet for packet,
  and never passes through Python.
- `sound_samples` is a sound that sensorium has changed. It needs `sample_rate`. Giving both `sound_from` and
  `sound_samples`, samples without a rate, an array that is not float64 samples by channels, or a sample that
  is not a finite number is a `ValueError` raised before anything is written.
- The samples are cut to the picture as `sound_from` is: at most `io.picture_samples(frame_count, fps,
  sample_rate)` samples are written, and a shorter sound is left short. `picture_samples` is new and public:
  `int(Fraction(frame_count) / Fraction(fps).limit_denominator(100000) * sample_rate)`. `frame_count` is
  needed under the same rule as today.
- Changed sound is always encoded. What it is encoded as is a second table beside `SOUND_COPIED`:

  | Type | Changed sound is written as | `ffmpeg` options | Written at | Loses anything |
  |---|---|---|---|---|
  | `.mkv` | FLAC, 24 bits | `-c:a flac` | the samples as they are | no: measured exact in the trial |
  | `.mp4` | AAC | `-c:a aac -b:a 192k` | the samples times `LOSSY_MARGIN` | yes |
  | `.mov` | AAC | `-c:a aac -b:a 192k` | the samples times `LOSSY_MARGIN` | yes |
  | `.webm` | Opus | `-c:a libopus -b:a 128k` | the samples times `LOSSY_MARGIN` | yes, and the rate becomes 48000 |

  [`.mp4`, `.mov` and `.webm` keep what AU-01 chose for sound it must encode again, so that an ordinary player
  opens the file. `.mkv` gets a codec that loses nothing, so that tests and measurements can compare exact
  samples through the whole command.]
- `LOSSY_MARGIN = 10 ** (-0.25 / 20)`, about 0.9716: 0.25 dB down. [The guard holds changed sound to the
  input's own loudest moment with nothing to spare, and AAC and Opus do not read back exactly. Measured in
  the trial over 60 sounds at two rates, with one and two channels, 180 files: without a margin the loudest
  0.4 seconds came back up to 0.107 dB over what was written from AAC and 0.038 dB from Opus. With 0.25 dB
  taken off first, every file came back at least 0.164 dB under the samples it was made from. The value is
  measured on one machine and one `ffmpeg`, so its standing is "measured, once".]
- The samples become 24-bit whole numbers once, here: `numpy.rint(numpy.clip(samples, -1.0, 1.0) *
  8388607.0)`, after the margin where there is one. This is the one place a sound is held to the range.
  `ffmpeg` reads a 24-bit number back as that number divided by 8388608. So a sample of 1.0 reads back as
  0.99999988, and a test compares whole numbers or allows for it.
- They go to `ffmpeg` as a 24-bit WAV file in a temporary folder, written with the standard library's `wave`
  module (`setsampwidth(3)`, little-endian, the low three bytes of each int32). That file is the second
  input, mapped as `sound_from` is. The temporary folder is removed whether or not the write succeeds.
- `SoundWritten` gains a last field `changed: bool = False`. For samples the result is
  `SoundWritten(False, codec, "samples", changed=True)` with `codec` as `ffprobe` names it (`flac`, `aac`,
  `opus`).

### 3. `sensorium render` changes sound

In `_render`, after `render(...)` has been called and before `write_video`. The sound is looked at only when
`sound_from` is set, which is today's rule for carrying it: a video with sound in, a video out, no
`--no-sound`, no changed `--fps`.

1. If `changes_sound(profile, args.intensity, sound_count / fps, args.rise)` is false, nothing below happens
   and the sound is carried as today. Nothing is decoded.
2. Two refusals come before anything is decoded, each ending the command with status 2. A sound of more than
   two channels (`io.probe_sound`) gives `changing sound with more than two channels is not built yet; give
   --no-sound to render without sound`. A picture longer than `MAX_SOUND_SECONDS` (`sound_count / fps`)
   gives `changing the sound of a clip longer than 360 seconds is not built yet; give --no-sound to render
   without sound`, with the constant's value in it.
3. `io.read_sound(source)`, and keep the first `io.picture_samples(sound_count, fps, rate)` samples. If that
   is no samples, the sound is carried as today.
4. `result = render_sound(kept, rate, profile, args.intensity, seed=args.seed, rise=args.rise)`.
5. **`render_sound` has the last word on whether the sound changed.** If `result.samples is kept`, the sound
   is carried packet for packet as today, with today's line. [`changes_sound` was asked with the picture's
   length and `render_sound` works from the sound's own. A sound shorter than its picture can be unchanged
   where step 1 said otherwise.]
6. Otherwise `write_video(..., sound_samples=result.samples, sample_rate=rate)` with no `sound_from`.

`MAX_SOUND_SECONDS = 360`, in `cli.py`. [The sound is held in memory whole, and a render should stay under
2 GB. Measured in the trial: one copy of 360 seconds of two-channel sound at 48000 is 264 MB, and a plain
version of this path held 1151 MB at its most, 4.4 copies. A version with two more copies would hold about
1.7 GB. The first reference video is 305 seconds. Working the sound in pieces would lift the limit and is
not built yet: the guard looks 0.4 seconds ahead and takes its caps from the whole input.]

What it prints. Today the lines about sound are chosen from `kept.copied` alone, which would call changed
sound "encoded again". Branch on `changed` first.

| Case | Line, on standard output unless said |
|---|---|
| Sound changed, `.mkv` | `the sound of the input was changed by the profile (NAMES) and encoded as flac` |
| Sound changed, another type | `the sound of the input was changed by the profile (NAMES) and encoded as CODEC, 0.25 dB down because CODEC does not read back exactly as written` |
| The guard turned it down | also `the loudness guard turned the sound down, by up to X dB`, with `X = -20 * log10(min(level_gain, peak_gain))` to one decimal |
| Samples were not numbers | also, on standard error, `warning: N samples of the changed sound were not numbers and were written as silence` |
| Every other case | exactly what is printed today |

`NAMES` is the names of the profile's sound effects joined by `, `. `CODEC` is as `ffprobe` names it. The
guard's line is printed whenever either gain is below 1, however little, so that a gain below 1 is never
hidden.

The other cases, none of which decodes the sound:

| Case | What happens |
|---|---|
| The profile has no `sound`, or none of it is on at this intensity (intensity 0 included) | The sound is copied packet for packet, as today. |
| `--no-sound` | Dropped, as today. |
| `--fps` differs from the file's rate | Dropped with today's reason. Stretching changed sound to a new length is not built yet. |
| A folder of frames as output | Dropped with today's reason. Writing changed sound beside a folder is not built yet. |
| A folder of frames or a picture as input | There is no sound. Nothing is printed about it, whatever the profile holds. |
| A video without sound | Nothing is printed about sound. Adding sound to a silent video is not built yet. |

No option of the command line switches the guard off.

### 4. `sensorium effects --sound` and `sensorium check`

- `sensorium effects --sound` lists the sound effects in the form `sensorium effects` uses, without the
  "can flash" mark. With none built it prints `no sound effects are built yet`.
- `sensorium effects --sound --json` prints a list of `{"name", "summary", "built_to", "params"}` in that key
  order, with each parameter as `--json` gives it today. With none built it prints `[]`.
- `sensorium effects` and `sensorium effects --json` print what they print today, byte for byte. The page
  reads `web/effects.json` and builds a slider for what it finds there (`web/lib/api.js`, `web/app.js`), so
  sound effects stay out of that file until the page has sound. No file under `web/` changes.
- `sensorium check` adds `, N sound effects` inside the brackets when the profile has a `sound` list that is
  not empty, and prints what it prints today otherwise.

### 5. `sensorium loudness FILE --against INPUT`

It measures a written file against the file it was made from, as the guard measures.

- It reads both files' sound with `read_sound` and works out `caps` from `INPUT` (`sensorium.sound.guard`).
- It prints for each file its rate, channels, seconds, largest sample, loudest window level and loudest
  single-channel level, each level also in dB.
- It ends with status 0 when `FILE`'s loudest window is at most `cap * 10 ** (0.01 / 20)` and its loudest
  single channel at most `channel_cap * 10 ** (0.01 / 20)`. [0.01 dB covers the rounding to 24 bits and
  nothing else. A file written with the margin of step 2 has room to spare.]
- Otherwise it ends with status 1 and a line that says which of the two is over and by how many dB.
- It prints whether the largest sample is within `ceiling` and does not fail on it. [An AAC or Opus file can
  decode to samples above the ceiling it was given.]
- Two files of different rates are each measured at their own.
- A file with no sound, either of the two, ends with status 2 and `error: FILE has no sound to measure`, with
  the file's name. A missing file ends with status 2 as it does for `render`.

### 6. Documents

- `docs/PROFILES.md`, "Sound": that `sensorium render` now changes a video's sound where the profile says
  so, which type is written how, and the limit of 360 seconds and two channels.
- `CLAUDE.md`: the new commands (`effects --sound`, `loudness`), and a row for `tests/test_sound_files.py`.

### 7. What is left out

None of these is built yet. Say so wherever the text of the code or the documents touches them.

- A real sound effect. AU-03 is the first.
- A largest sample that holds inside an AAC or Opus file. Measured in the trial: a single sample came back
  up to 5.0 times as large as it was written, where a player cuts it off at full scale. The level holds
  there through the margin. The first files a person hears are `.mkv`, or are measured as written with
  `sensorium loudness`.
- A guard for held high tones (AU-02a, step 7).
- Sound over 360 seconds, more than two channels, a changed frame rate, a folder as output, sound added to a
  silent video, an encoder's lead-in in a late-starting stream.
- Sound in the page.
- Any listening by a person. Before the owner hears a changed sound, the orchestrator checks all of these
  for the very file to be sent: the guard's tests of AU-02a and this order's tests pass on CI at the merged
  commit; `sensorium loudness FILE --against INPUT` ends with status 0, and its numbers are read; a picture
  of the file's spectrum (AU-03 adds the tool) shows no held narrow band above 2 kHz that the input lacks;
  the picture's flashing is counted as for any render; and the note to the owner says to start with the
  volume low.

## Measure

- Seconds for `uv run pytest` before and after. Name the three slowest new tests.
- **Memory at the limit.** A clip of the `disc` frames 360 seconds long with two-channel `noise` at 48000,
  rendered through `test-quieter` at intensity 1 to `.mkv` by `sensorium render` in a process of its own: the
  most memory that process held (`resource.getrusage(resource.RUSAGE_SELF).ru_maxrss`), and the seconds it
  took. If it is over 2 GB, lower `MAX_SOUND_SECONDS` to the longest whole minute that stays under, change
  the message and the documents to match, and say so in the report.
- **The codecs, on CI as well as here.** For every test sound at 44100 and 48000, with one and two channels,
  and for the guarded results of `test-louder`, `test-square` and `test-left`, written with `sound_samples`
  as `.mp4` and as `.webm` and decoded again: the loudest window and the loudest single channel against the
  samples before the margin, in dB, and the largest decoded sample. The trial measured, with the margin,
  between 1.63 dB and 0.164 dB under from AAC and between 1.07 dB and 0.184 dB under from Opus.
- The `start_time` that `ffprobe` gives for the picture and the sound of a clip written with `sound_samples`,
  for each of the four types.

## Done when

`uv run pytest` passes here and on CI, with no test skipped, every test that exists today unchanged, and
these new tests in `tests/test_sound_files.py`. They need `ffmpeg` and do not skip without it. Check each by
breaking the code it covers, with `PYTHONDONTWRITEBYTECODE=1` set.

The input clips are the `disc` frames with a test sound, written by `write_video(..., sound_samples=...)` as
`.mkv`, so their samples are known exactly. Profiles are written into the test's temporary folder, with
AU-02a's stand-ins registered while the command runs. What the tests share goes into `tests/soundtools.py`:
a copy of `packet_hash` from `tests/test_sound.py` (say where it came from; that file is not yours to
change), and a recorder of `ffmpeg` calls that puts wrappers in place of `sensorium.io.subprocess.run` and
`sensorium.io.subprocess.Popen` with `monkeypatch` and keeps each command. "No sound was decoded" below
means: no recorded command holds `f64le`.

Reading and writing:

- **Reading.** `read_sound` gives the rate, the channels and samples that equal the 24-bit numbers written,
  divided by 8388608, exactly. At 44100 and 48000, one and two channels. Two reads are equal. A file without
  sound gives `None`. A sample written as 1.0 reads back as 8388607 / 8388608.
- **A late start keeps its place.** Four clips, each with a one-second `tone` at 48000 as FLAC in `.mkv`,
  muxed with `ffmpeg -itsoffset` on the picture, the sound or both. The trial measured the start times
  `ffprobe` gives as exactly those asked.

  | Picture starts | Sound starts | `read_sound` gives |
  |---|---|---|
  | 0 | 0 | 48000 samples |
  | 0 | 0.5 | 72000 samples, the first 24000 of them silence |
  | 0.5 | 0.5 | 48000 samples, no silence in front |
  | 0.2 | 0.7 | 72000 samples, the first 24000 of them silence |

- **The AAC case `tests/test_sound.py` notes.** A clip made as that file's `make_clip` makes one (`.mp4`, AAC),
  written to `.mkv` by `write_video` with the sound copied. `ffprobe` gives its picture a start above 0 and
  its sound a start of 0 (the trial measured 0.023 and 0.000). `read_sound` adds no silence: it gives as
  many samples as a plain decode of the stream by `ffmpeg` in the test gives.
- **Writing, type by type.** For each row of step 2's table: the codec `ffprobe` names, and
  `SoundWritten(False, codec, "samples", changed=True)`. For `.mkv` the decoded samples equal the written
  24-bit numbers exactly, with no margin taken off. For the others, the loudest window and the loudest single
  channel of the decoded sound are at most those of the samples handed in, with no allowance, and at most
  3.25 dB under them, and the length is within 0.05 seconds. Over `tone`, `sweep`, `clicks` and `noise`, at
  44100 and 48000, one and two channels.
- Samples longer than the picture are cut to `picture_samples`, and shorter ones left short. Each
  `ValueError` of step 2 is raised before a file exists.

`sensorium render`:

- **End to end.** `test-quieter` with `amount` on `[[0, 0], [1, 0.5]]` at intensity 1, `.mkv` in and out: the
  decoded output equals `render_sound` of the decoded input, as 24-bit numbers, exactly. The command prints
  the line of step 3 with `flac`, and not the guard's line. The picture has the input's count of frames.
- **Intensity 0, and a profile that is off at this intensity** (`amount` on `[[0, 0], [0.4, 0], [1, 1]]` at
  intensity 0.2): the output's packet hash equals the input's, `carried unchanged` is printed, and no sound
  was decoded.
- **`render_sound` has the last word.** `amount` on `[[0, 0], [0.4, 0], [1, 1]]` at intensity 1 with
  `--rise 2`, on a clip whose picture is 1 second long and whose sound is 0.5 seconds long. The effect comes
  on at about 0.87 seconds, past the end of the sound. The sound is decoded, the output's packet hash equals
  the input's, and `carried unchanged` is printed.
- **`--no-sound`, a changed `--fps`, a folder as output:** today's lines, no sound stream or no sound, and no
  sound was decoded. A folder or a picture as input with the same profile ends with status 0 and prints
  nothing about sound.
- **The guard through the command, to `.mkv`.** Each stand-in has `on` on `[[0, 0], [1, 1]]`, and the clip's
  sound is `tone`. `test-louder` at intensity 1: the decoded output is within
  `cap`, `channel_cap` and `ceiling` worked out from the input's decoded sound, each with `(1 + 1e-6)` for
  the rounding to 24 bits, and the guard's line says `40.0 dB`. `test-left` on a clip whose two channels are
  the same `tone`: no channel of the decoded output is louder than the input's loudest channel, and the
  guard's line says `3.0 dB`. `test-broken`: the output is silence and the warning names the count, samples
  times channels.
- **The guard through the command, to `.mp4` and `.webm`.** For `test-louder`, `test-square` and
  `test-left`: the decoded output's loudest window is at most `cap` and its loudest single channel at most
  `channel_cap`, both worked out from the input's decoded sound, with no allowance. The line names the codec
  and the 0.25 dB. [The trial's files all came back at least 0.164 dB under.]
- `--seed` and `--rise` reach the sound. `test-dice` twice with one seed gives equal decoded samples and
  another seed gives others. With `--rise 1`, `test-quieter` with `amount` on `[[0, 0], [1, 0.5]]` at
  intensity 1 and `noise` as the clip's sound, the decoded sample at 0.5 seconds is the input's times 0.75,
  within 2 of the 24-bit steps.
- **Nothing switches the guard off.** `main(["render", ..., "--no-guard"])` raises `SystemExit` with code 2.
  [argparse ends the program for an option it does not know. It does not return 2.]
- Three channels, and a clip over `MAX_SOUND_SECONDS` (set low for the test), end with status 2 and their
  messages, and no sound was decoded.

The other commands:

- `sensorium effects --sound`, with `--json` and without, with a stand-in registered and with none.
  `sensorium effects` and `sensorium effects --json` print the same bytes with a stand-in sound effect
  registered as without. `sensorium check` on a profile with one sound entry says `1 sound effects`.
- `sensorium loudness`: status 0 for the end-to-end output against its input, as `.mkv`, `.mp4` and `.webm`;
  status 1 for a clip whose sound is its input's times 1.1, with the line that says by how much; status 2
  and the message for a clip without sound, as `FILE` and as `INPUT`.

By hand, and written into the report with its output, since no test on CI can run it:
`git diff --stat main -- web/` prints nothing; `npm test` passes with the count it has on `main`; and
`git status` shows `docs/reports/AU-02b.md` as a new file before it is committed.

Stop and report, without working round it, if any of these happens: a `.mkv` round trip is not exact; a
decoded AAC or Opus file is louder than the samples it was made from, here or on CI (say by how much, and
for which sound); a test that exists today needs a change; a check needs a change in `sensorium/sound/`.

## Report

`docs/reports/AU-02b.md`, on the order's branch. A table of each check with its command and last lines of
output, each break and the test it failed, the measurements, the table of types and codecs with what each
loses and how far under it read back, the CI run's result and head commit for both jobs, the checks by hand,
and what is not built yet. Verified and not verified are kept apart. This order makes no picture and no
sound for anyone to judge, so it has no look check. Say in the report that no rendered sound was played or
sent.
