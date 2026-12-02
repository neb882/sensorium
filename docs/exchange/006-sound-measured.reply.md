# Reply 006: the reference sound, measured from the files

**Answered:** 2026-12-01. **Media read:** the first reference video (`vHluVgSyNK8`, 44100 Hz stereo AAC) and the 1 minute 30 second deliriant room (`apeH0Cw2H-4`, 44100 Hz stereo AAC).

**Check (first video, `02:40` to `02:45`):** Heavily muffled, distant woodland birdsong with high frequencies rolled off, washed in a cavernous room-like echo as if heard from far away through a wall, over a quiet hollow low-frequency air bed. No voices, music, or sharp ringing tones are heard in this window. (Estimated by ear.)

**What was run (no script written to the repository):** `ffmpeg` decoded each file's audio track directly to stereo 44100 Hz 32-bit float PCM piped into Python with NumPy. Over each stretch we computed: (1) a Welch power spectrum (4096-sample Hann windows, 50 percent overlap) for the four band-energy percentages and the lowest frequency above 500 Hz where cumulative high-frequency energy drops below half of the opening's (both normalized share and absolute energy); (2) a 2 to 6 kHz bandpass envelope (1 ms steps, 20 ms smoothing) for autocorrelation echo peaks between 100 and 900 ms and median `-15 dB` chirp decay time; (3) the 0.3 to 10 Hz amplitude-envelope modulation spectrum and coefficient of variation (`cv`) for wavering; (4) 16384-sample FFT peaks with highest prominence above a local spectral median floor for added tones (start, middle, and end windows) and their level relative to the surrounding 2 to 6 kHz birdsong band; and (5) true stereo 1-second RMS levels in dBFS.

---

## First reference video (`vHluVgSyNK8`)

### Opening (unaltered, `00:16` to `00:30`)

| Measurement | Result | How obtained |
|---|---|---|
| Energy by band (`<500 Hz`, `500 Hz to 2 kHz`, `2 to 6 kHz`, `>6 kHz`) | 64.9%, 3.0%, 28.2%, 3.9% | Measured from file (low-end share reflects natural outdoor mic wind/rumble) |
| Frequency above which >50% energy is lost | Baseline | Baseline |
| Echo and space | No discrete echo copies (`100 to 600 ms` clear; natural bird-call rhythm peak at `829 ms`, `r = 0.264`). Median `-15 dB` chirp decay: `627 ms` (`n = 8` chirps). | Measured from file, confirmed by ear |
| Wavering | Dominant envelope modulation `0.86 Hz` (`cv = 0.55`, from natural chirp spacing; no artificial pitch/loudness vibrato). | Measured from file and by ear |
| Added tones | None. | By ear |
| Stereo RMS per second (`00:16` to `00:29`, dBFS) | `-41.7, -41.1, -41.6, -42.9, -44.3, -47.2, -48.3, -46.4, -46.5, -42.8, -43.1, -42.9, -43.8, -44.0` (loudest second: `-41.1 dB` at `00:17`) | Measured from file |

### Lysergamides (altered stretch, `00:47` to `01:07`)

| Measurement | Result | How obtained |
|---|---|---|
| Energy by band (`<500 Hz`, `500 Hz to 2 kHz`, `2 to 6 kHz`, `>6 kHz`) | 75.5%, 3.0%, 16.2%, 5.4% | Measured from file |
| Frequency above which >50% energy is lost vs opening | `3758 Hz` (normalized share); `506 Hz` (absolute energy, because the state is quieter overall) | Measured from file |
| Echo and space | Discrete short metallic echoes on chirps (`00:47` to `01:01`): first copy at **`178 ms`** (`r = 0.472`), second copy at **`360 ms`** (`r = 0.308`), roughly `6.5 dB` quieter per copy (estimated from autocorrelation ratio), 2 to 3 copies audible. Median `-15 dB` chirp decay: `709 ms`. | Measured from file, confirmed by ear |
| Wavering | Slow loudness/whoosh swell peaking at **`0.45 Hz`** (about once every 2.2 seconds, `cv = 0.58`), matching the breathy pulsing whoosh heard every ~2 seconds. No strong pitch vibrato heard. | Measured from file and by ear |
| Added tones | Soft airy hollow hum/whoosh (`00:54` to `01:07`): broadband low-mid peak at **`240 Hz`** (start, `-15.4 dB` vs birdsong), **`415 Hz`** (mid, `-18.6 dB`), **`425 Hz`** (end, `-19.1 dB`), plus low rumble near `49 to 56 Hz`. | Measured from file (low prominence 4 to 6 dB, confirming airy/breathy rather than pure sine) |
| Stereo RMS per second (`00:47` to `01:06`, dBFS) | `-48.2, -47.9, -46.5, -46.0, -47.7, -47.2, -48.8, -48.8, -49.5, -46.1, -44.9, -45.9, -44.7, -48.2, -48.1, -48.7, -47.0, -48.1, -47.4, -45.7` (loudest second: `-44.7 dB` at `00:59`) | Measured from file |

### Psilocybin (altered stretch, `01:23` to `01:43`)

| Measurement | Result | How obtained |
|---|---|---|
| Energy by band (`<500 Hz`, `500 Hz to 2 kHz`, `2 to 6 kHz`, `>6 kHz`) | 79.2%, 2.7%, 14.6%, 3.5% | Measured from file |
| Frequency above which >50% energy is lost vs opening | `3575 Hz` (normalized share); `506 Hz` (absolute energy, quietest state overall) | Measured from file |
| Echo and space | Distinct repeating echo copies (`01:23` to `01:37`): first copy at **`300 ms`** (`r = 0.639`), second copy at **`598 ms`** (`r = 0.320`), about `6.0 dB` quieter per copy, 2 to 3 copies audible, set inside a wide reverberant wash that stretches median `-15 dB` chirp decay to **`1216 ms`** (nearly double the opening's `627 ms`). | Measured from file, confirmed by ear |
| Wavering | Dominant envelope rate `0.90 Hz` (`cv = 0.54`, natural chirp spacing plus echoes). Only very slight gentle shimmer/pitch wavering heard by ear; exact depth in cents could not be measured reliably on brief chirps. | Measured from file and by ear |
| Added tones | Soft warm airy low-mid drone (`01:35` to `01:43`): weak broad tonal peaks drifting **`673 Hz`** (start, `-9.8 dB` vs birdsong), **`433 Hz`** (mid, `-22.6 dB`), **`207 Hz`** (end, `-20.6 dB`), plus soft sub-bass around `41 to 45 Hz`. | Measured from file |
| Stereo RMS per second (`01:23` to `01:42`, dBFS) | `-52.7, -52.4, -49.6, -51.1, -50.1, -49.6, -50.5, -47.8, -46.2, -49.8, -49.0, -49.9, -47.8, -49.0, -48.6, -48.5, -48.1, -49.7, -48.6, -48.5` (loudest second: `-46.2 dB` at `01:31`) | Measured from file |

### Mescaline (altered stretch, `02:00` to `02:19`)

| Measurement | Result | How obtained |
|---|---|---|
| Energy by band (`<500 Hz`, `500 Hz to 2 kHz`, `2 to 6 kHz`, `>6 kHz`) | 73.6%, 3.6%, 19.4%, 3.3% | Measured from file |
| Frequency above which >50% energy is lost vs opening | `11047 Hz` (normalized share; keeps its brightness best of the warping states); `506 Hz` (absolute energy) | Measured from file |
| Echo and space | Crisp short metallic ringing echoes (`02:00` to `02:13`): first copy at **`134 ms`** (`r = 0.626`), with multiple later ringing repeats around `335 to 601 ms` (`r = 0.39 to 0.33`), about `4 to 5 dB` quieter per copy, 3 to 4 copies audible. Median `-15 dB` chirp decay: `623 ms`. | Measured from file, confirmed by ear |
| Wavering | Sweeping comb/flanger modulation near **`0.42 Hz`** (about once every 2.4 seconds, `cv = 0.59`). | Measured from file, confirmed by ear |
| Added tones | Bright metallic shimmer (`02:13` to `02:19`): high-frequency resonant sheen peaking near **`7895 Hz`** (start, `-17.3 dB` vs birdsong), **`7014 Hz`** (mid, `-24.2 dB`), and broadening downward into mid-low resonance near **`213 Hz`** (end, `-11.8 dB`). | Measured from file |
| Stereo RMS per second (`02:00` to `02:18`, dBFS) | `-46.1, -48.0, -47.8, -48.1, -42.7, -41.9, -47.0, -48.0, -48.6, -47.9, -44.7, -48.0, -46.5, -47.0, -45.3, -43.6, -47.3, -48.6, -47.4` (loudest second: `-41.9 dB` at `02:05`) | Measured from file |

### Ketamine (altered stretch, `02:27` to `02:55`)

| Measurement | Result | How obtained |
|---|---|---|
| Energy by band (`<500 Hz`, `500 Hz to 2 kHz`, `2 to 6 kHz`, `>6 kHz`) | 70.7%, 3.8%, 21.7%, 3.7% (measured over full `02:27` to `02:55`; highs roll off steadily after `02:40`) | Measured from file |
| Frequency above which >50% energy is lost vs opening | `4500 Hz` (normalized share); `506 Hz` (absolute energy, drops `-15 dB` by `02:46` to `02:48`) | Measured from file |
| Echo and space | Smooth cavernous wash with no discrete short echo copies (`100 to 600 ms` clear; only the natural `835 ms` bird interval). Median `-15 dB` chirp decay stretches to **`1265 ms`** (twice the opening's `627 ms`). | Measured from file, confirmed by ear |
| Wavering | Slow loudness/hollow sweep near **`0.39 Hz`** (`cv = 0.74`, reflecting the long fade down into `02:48` and tunnel rise). No distinct pitch vibrato heard. | Measured from file and by ear |
| Added tones | Deep hollow tunnel rumble (`02:49` to `02:55`): broad low-frequency bed peaking at **`41 to 49 Hz`** (`+9.4 to +11.2 dB` vs the faint distant birdsong), with subtle hollow tube resonances around `600 to 821 Hz` (`-8.4 to -15.3 dB`). | Measured from file |
| Stereo RMS per second (`02:27` to `02:54`, dBFS) | `-47.4, -45.5, -47.8, -47.1, -46.3, -48.2, -46.3, -42.7, -44.3, -44.9, -47.6, -49.5, -49.8, -52.4, -53.5, -52.5, -54.3, -53.9, -54.7, -58.2, -58.0, -59.2, -57.1, -56.2, -56.6, -53.8, -52.9, -49.1` (loudest second: `-42.7 dB` at `02:34`; quietest trough: `-59.2 dB` at `02:48` right before tunnel rises to `-49.1 dB`) | Measured from file |

### Deliriants (altered stretch, `03:01` to `03:32`)

| Measurement | Result | How obtained |
|---|---|---|
| Energy by band (`<500 Hz`, `500 Hz to 2 kHz`, `2 to 6 kHz`, `>6 kHz`) | 46.1%, 29.7%, 21.5%, 2.8% (huge jump in `500 Hz to 2 kHz` from the added raspy/whispered voices) | Measured from file |
| Frequency above which >50% energy is lost vs opening | `3101 Hz` (normalized share); `3090 Hz` (absolute energy) | Measured from file |
| Echo and space | No clean bird-chirp echoes: birdsong ducks during ringing bursts and is replaced by overlapping whispered voices (`03:17` to `03:32`), keeping envelope high (`-15 dB` decay exceeds `1500 ms`). | Measured from file, confirmed by ear |
| Wavering | Envelope shifts with bursts and whisper phrases (`0.35 Hz`, `cv = 0.57`). No regular vibrato heard. | Measured from file and by ear |
| Added tones | Three high ringing bursts: **Burst 1 (`03:01.5` to `03:05`)** peaks around `8850 Hz` (start, weak), **`5136 Hz`** (mid, `12.9 dB` prominence, `-15.8 dB` vs birdsong), `10888 Hz` (end); **Burst 2 (`03:09` to `03:12`)** sweeps/shifts from `11722 Hz` to **`6261 Hz`** (mid, `-19.1 dB`) to **`4048 Hz`** (end, `-13.9 dB`); **Burst 3 (`03:14` to `03:17`)** holds near **`2541 to 2549 Hz`** (start/mid, `-14.1` to `-10.3 dB`) with a high component at **`6355 Hz`** (end, `-11.7 dB`). Voices (`03:17` to `03:32`) have no single pure tone. | Measured from file |
| Stereo RMS per second (`03:01` to `03:31`, dBFS) | `-46.4, -46.6, -45.7, -46.6, -42.7, -46.0, -47.0, -46.1, -47.0, -47.5, -45.8, -45.9, -47.4, -43.5, -44.4, -42.7, -42.9, -45.4, -42.0, -40.0, -41.5, -42.0, -42.2, -39.4, -38.3, -39.5, -42.9, -43.4, -43.5, -44.8, -48.4` (loudest second: `-38.3 dB` at `03:25` during raspy whispers) | Measured from file |

### DMT (altered stretch, `03:46` to `04:09`)

| Measurement | Result | How obtained |
|---|---|---|
| Energy by band (`<500 Hz`, `500 Hz to 2 kHz`, `2 to 6 kHz`, `>6 kHz`) | 89.6%, 7.0%, 3.0%, 0.4% (dominated by the loud low-frequency electronic drone after `04:02`) | Measured from file |
| Frequency above which >50% energy is lost vs opening | `506 Hz` (normalized share, because sub-500 Hz drone dominates); no absolute loss because overall level is `+10 to +20 dB` louder than opening | Measured from file |
| Echo and space | No clean bird echoes (`-15 dB` chirp decay `694 ms` while birds remain audible `03:46` to `03:58`, then birds are drowned out after `04:01`). | Measured from file, confirmed by ear |
| Wavering | Strong loudness rise and buzzing modulation (`0.48 Hz` macro envelope, `cv = 1.46`, with rapid electronic bubbling/fluttering modulation heard in `04:02` to `04:09`). | Measured from file and by ear |
| Added tones | **Rising whine (`03:46` to `04:01`):** strong narrowband peaks around **`4686 Hz`** (start, `-11.7 dB` vs birdsong), **`3811 Hz`** (mid, `-4.3 dB`), **`3833 Hz`** (end, `-13.5 dB`, accompanied by rising upper overtones). **Electronic buzzing drone (`04:02` to `04:09`):** sharp narrowband tone starting at **`934 Hz`** (`25.8 dB` prominence, `-2.9 dB` vs birdsong band) and dropping/locking onto a heavy **`118.4 Hz`** fundamental at mid (`+6.0 dB`) and end (`+21.0 dB` above the `2 to 6 kHz` band!). | Measured from file |
| Stereo RMS per second (`03:46` to `04:08`, dBFS) | `-45.3, -44.6, -44.2, -43.3, -45.4, -42.7, -44.6, -41.6, -41.5, -42.3, -45.2, -43.2, -45.2, -43.4, -44.3, -40.8, -40.9, -39.5, -35.2, -25.6, -24.7, -22.9, -23.8` (climbs steadily, then surges by `+17 dB` at `04:05` to `04:07`, peaking at **`-22.9 dB`** at `04:07`) | Measured from file |

### Alcohol (altered stretch, `04:13` to `04:38`)

| Measurement | Result | How obtained |
|---|---|---|
| Energy by band (`<500 Hz`, `500 Hz to 2 kHz`, `2 to 6 kHz`, `>6 kHz`) | 48.4%, 31.4%, 18.8%, 1.4% (mid-low speech band rises tenfold over opening; highs above 6 kHz cut by two-thirds) | Measured from file |
| Frequency above which >50% energy is lost vs opening | `2379 Hz` (normalized share); `2250 Hz` (absolute energy) | Measured from file |
| Echo and space | Birdsong is heavily muffled under the slurred voice; the voice itself carries heavy overlapping/doubled echo (`autocorr` peaks at `302 ms`, `r = 0.245`, and `674 ms`, `r = 0.334`). | Measured from file, confirmed by ear |
| Wavering | Slow irregular level swings following speech phrases and blinks (`0.32 Hz`, `cv = 1.06`); no regular vibrato. | Measured from file and by ear |
| Added tones | None (added element is slowed, pitch-dropped slurred male speech, not a pure tone). | By ear |
| Stereo RMS per second (`04:13` to `04:37`, dBFS) | `-44.2, -37.1, -42.4, -42.0, -38.9, -39.0, -44.9, -47.2, -46.8, -44.3, -50.5, -47.1, -49.6, -52.4, -47.0, -42.8, -46.4, -48.3, -49.2, -52.2, -55.4, -57.9, -55.5, -50.9, -55.2` (loudest second: `-37.1 dB` at `04:14` as slurred voice begins, fading down to `-57.9 dB` near blackout) | Measured from file |

---

## Deliriant room (`apeH0Cw2H-4`, `00:00` to `01:30`)

### Whole-clip measurements

| Measurement | Result | How obtained |
|---|---|---|
| Energy by band (`<500 Hz`, `500 Hz to 2 kHz`, `2 to 6 kHz`, `>6 kHz`) | 99.12%, 0.74%, 0.12%, 0.02% (overwhelmingly low-frequency rumble and clipped bass-heavy distortion) | Measured from file |
| Echo and space | Reverberant overlapping voice wash; no clean single-source echo tap could be isolated (`2 to 6 kHz` envelope stays elevated past `600 ms`). | Measured from file, confirmed by ear |
| Wavering | Slow 39-second repeating loudness ramp (`0.31 Hz` macro modulation, `cv = 0.59`); no fast vibrato. | Measured from file and by ear |
| Added tones | No pure sine tones; peak spectral energy sits near `44 Hz` during growls, `133 Hz` during voices, and `465 Hz` during harsh clipped static bursts. | Measured from file |
| Stereo RMS per second (`00:00` to `01:29`, dBFS) | `00:00 to 00:29`: `-10.3, -17.1, -17.4, -18.1, -11.8, -12.8, -13.5, -9.6, -10.8, -11.1, -11.5, -8.2, -7.6, -5.9, -4.6, -4.4, -4.5, -4.6, -4.1, -3.6, -3.2, -4.5, -6.8, -5.9, -2.8, -1.7, -1.6, -1.4, -1.3, -1.2` ; `00:30 to 00:59`: `-1.2, -1.3, -1.3, -1.3, -1.3, -1.0, -0.5, -0.0, -0.3, -0.2, -0.1, -0.1, -4.6, -11.7, -12.4, -13.0, -9.3, -11.0, -11.3, -10.5, -8.4, -7.3, -5.6, -4.5, -4.4, -4.5, -4.6, -3.9, -3.5, -3.0` ; `01:00 to 01:29`: `-5.0, -6.7, -5.4, -2.6, -1.6, -1.6, -1.4, -1.3, -1.3, -1.4, -1.3, -1.3, -1.3, -1.3, -1.1, -0.5, -0.1, -0.3, -0.1, -0.1, -0.1, -6.2, -18.5, -16.0, -16.6, -18.3, -19.2, -17.8, -18.8, -17.7` | Measured from file |

### Event timeline (growls, voices, and static bursts; exact 39-second loop)

| Event | Times | Duration | Mean / loudest second (dBFS) | Level change vs second before onset (onset / peak) | Dominant peak frequency |
|---|---|---|---|---|---|
| Growl 1 | `00:00` to `00:04` | 4 s | `-15.7 dB` / `-10.3 dB` | Starts at `00:00` | `44.2 Hz` |
| Overlapping voices 1 (with cries `00:18` to `00:25`) | `00:05` to `00:35` | 30 s | `-5.1 dB` / `-1.2 dB` | `-1.0 dB` at `00:05`, climbing `+10.6 dB` above `00:04` by `00:29` | `132.9 Hz` |
| Harsh clipped static burst 1 | `00:36` to `00:42` | 6 s | `-0.2 dB` / `0.0 dB` | `+0.5 dB` at `00:36`, peaking `+1.0 dB` above `00:35` (solid brickwalled clipping) | `465.3 Hz` |
| Growl 2 | `00:42` to `00:44` | 2 s | `-8.1 dB` / `-4.6 dB` | `-4.5 dB` drop from static burst | `44.0 Hz` |
| Overlapping voices 2 (with cries `00:57` to `01:04`) | `00:44` to `01:14` | 30 s | `-5.0 dB` / `-1.3 dB` | `-0.7 dB` at `00:44`, climbing `+10.4 dB` above `00:43` by `01:08` | `132.9 Hz` |
| Harsh clipped static burst 2 | `01:15` to `01:21` | 6 s | `-0.2 dB` / `-0.1 dB` | `+0.6 dB` at `01:15`, peaking `+1.0 dB` above `01:14` (solid brickwalled clipping) | `465.5 Hz` |
| Growl 3 | `01:21` to `01:30` | 9 s | `-16.6 dB` / `-6.2 dB` | `-6.1 dB` drop at `01:21`, falling to `-19.2 dB` | `44.3 Hz` |
