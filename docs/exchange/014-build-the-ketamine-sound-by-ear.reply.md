# Reply 014: the reference's ketamine sound, matched by ear

**Answered:** 2026-12-02. **Kind:** build.
- **Branch:** `gm-014-ketamine-sound-by-ear` (from `origin/main`)
- **Head commit:** `0cd05b295186c18fcc86e3511c9437f401728b59`
- **File added:** `tools/sound_try.py` (uses only NumPy, `ffmpeg`, and `sensorium.sound.guard.guard`; zero media committed)
- **Media read:** `vHluVgSyNK8` (Video 1, 44100 Hz stereo AAC) from the local exchange folder.

## 1. Does the same sound lie under the opening and the ketamine state?

**Yes.** Comparing the unaltered opening (`00:16` to `00:30`, 14.00 s) with the ketamine stretch (`02:27` to `02:49`, 22.00 s, prior to the dark tunnel rumble at `02:49` to `02:55`), both carry the same continuous outdoor woodland birdsong and quiet breeze recording, with no music or voices (confirmed by ear; 2 to 6 kHz amplitude-envelope cross-correlation peaks at `r = 0.426`, measured from the file). The reference processing builds across `02:28` to `02:38` (`ket_mid`) and reaches full distant, muffled hollowness across `02:36` to `02:48` (`ket_late`, deepening furthest at `02:40` to `02:48`, `ket_peak`), which was used as the steady target for tuning `tools/sound_try.py` on the unaltered opening (`00:16` to `00:30`).

## 2. Six listening and tuning rounds

Each round ran `tools/sound_try.py` on the `00:16` to `00:30` opening cut, measured the result, and listened to the output and `02:36` to `02:48` (`ket_late`) in turn:

1. **Round 1** (`drop-db 6.5`, `cutoff-hz 2600` order 1, `narrow 0.25`, `comb 6.5 ms / fb 0.55 / mix 0.30`, `reverb 2.2 s / mix 0.55 / damp 2400 Hz`): by ear, far too quiet (`-63.88 dBFS`, 13.2 dB below `ket_late`), too dry (`-15 dB` decay only `697 ms`), comb barely audible, and stereo narrowed too far in the birdsong band. Cause: peak normalization `(1 - g)` in the comb and `0.25` averaging over four uncorrelated reverb combs under-scaled both wet paths.
2. **Round 2** (switched comb normalization to RMS `sqrt(1 - g^2)` and four-comb reverb sum to `0.5 * sqrt(1 - mean_g^2)`; set `drop-db 5.0`, `cutoff-hz 2800`, `narrow 0.15`, `comb 6.0 ms / fb 0.65 / mix 0.45`, `reverb 3.2 s / mix 0.65 / damp 2200 Hz`): by ear, still too quiet (`-58.37 dBFS`) and weirdly dry (`425 ms` decay) with flat loss at `63 Hz`. Per-step RMS inspection caught a bug: `np.fft.rfftfreq(n_fft, d=1.0 / rate)` returned frequency in Hz instead of normalized cycles per sample `d=1.0`, scrambling `z^-1` in `step_reverb` and `step_lowpass`.
3. **Round 3** (fixed normalized angular frequency `d=1.0` in both FFT steps; set `drop-db 4.5`, `cutoff-hz 3200`, `narrow 0.20`, `comb 6.5 ms / fb 0.55 / mix 0.35`, `reverb 2.5 s / mix 0.60 / damp 4500 Hz`): immediately moved close to `ket_late` in space and distance (`-15 dB` decay `1382 ms` vs `ket_late` `1326 ms`). By ear, slightly too quiet (`-53.95 dBFS`, 3.2 dB below `ket_late`), too dark at `4 to 8 kHz` (`-3.1 dB` and `-6.6 dB` below `ket_late`), and slightly milder in hollow tube resonance.
4. **Round 4** (lifted level `drop-db 2.5`, opened high end to `cutoff-hz 4800` and `reverb-damp-hz 6500`, raised `comb-mix 0.42`, `comb-feedback 0.62`, `comb-ms 7.5`, `comb-sweep-ms 1.6`, `narrow 0.28`): by ear, very close in overall loudness (`-51.13 dBFS` vs `-50.71 dBFS`) and airy upper chirp tails, but `comb-ms 7.5` (fundamental `133 Hz`) added `+2.9 dB` and `+2.0 dB` extra warmth at `125 to 250 Hz`, and decay ran slightly long (`1498 ms`).
5. **Round 5** (shortened `comb-ms 5.5` to lift the tube fundamental to `182 Hz`, trimmed `comb-feedback 0.58`, `comb-mix 0.40`, `reverb-decay 2.2`, `reverb-mix 0.58`, `cutoff-hz 5600`, `reverb-damp-hz 7000`, `narrow 0.18`, `drop-db 2.3`): cleaned up the low-mid muddiness and matched the metallic tube tone closely by ear, but ran `+1.2 to +2.6 dB` loud across `500 to 4000 Hz` (`-50.14 dBFS`) and stayed slightly wider than `ket_late` overall (`r(L,R) = 0.351`).
6. **Round 6 (final defaults in `tools/sound_try.py`)** (set `drop-db 3.6`, `cutoff-hz 4600`, `narrow 0.30`, `reverb-decay 2.0`, `reverb-mix 0.56`, `reverb-damp-hz 6200`, keeping `comb-ms 5.5`, `comb-feedback 0.58`, `comb-mix 0.40`, `comb-sweep-hz 0.16`, `comb-sweep-ms 1.2`): matched every octave from `63 Hz` to `4 kHz` within `-1.5` to `+1.1 dB` of `ket_late`, matched full-band stereo correlation (`0.470` vs `0.452`), and placed chirp decay (`1175 ms`) right between `ket_peak` (`1157 ms`) and `ket_late` (`1326 ms`).

## 3. Final numbers of every step

| Step in `tools/sound_try.py` | Flag and final value | Standing |
|---|---|---|
| Stereo narrowing (Mid/Side) | `--narrow 0.30` | Matched by ear by a second model against one reference (`vHluVgSyNK8`, `02:36` to `02:48`) |
| Hollow tube comb | `--comb-ms 5.5`, `--comb-feedback 0.58`, `--comb-mix 0.40`, `--comb-sweep-hz 0.16`, `--comb-sweep-ms 1.2` | Matched by ear by a second model against one reference |
| Distant room reverb (4 damped stereo combs + 2 allpasses) | `--reverb-decay 2.0`, `--reverb-mix 0.56`, `--reverb-damp-hz 6200` | Matched by ear by a second model against one reference |
| High-frequency roll-off (1-pole RC low-pass) | `--cutoff-hz 4600`, `--filter-order 1` | Matched by ear by a second model against one reference |
| Uniform level drop | `--drop-db 3.6` | Matched by ear by a second model against one reference |

*(Note: combined attenuation from the comb mix, reverb wet/dry blend, 1-pole roll-off, and `-3.6 dB` drop yields a total RMS drop of `-8.5 dB` on the opening birdsong, sitting between `ket_late`'s `-7.1 dB` and `ket_peak`'s `-10.7 dB`.)*

## 4. Measurements: opening, reference ketamine, and final try

All measurements below were computed from 44100 Hz stereo PCM WAV files (Welch PSD with 8192-sample Hann windows for octave bands; full-band and `0.5 to 8 kHz` stereo Pearson correlation `r(L,R)` and side-to-mid RMS ratio `S/M`; median `-15 dB` chirp decay in the `1.5 to 6 kHz` envelope).

| Measurement | Opening (`00:16` to `00:30`) | Reference `ket_mid` (`02:28` to `02:38`) | Reference `ket_late` (`02:36` to `02:48`) | Reference `ket_peak` (`02:40` to `02:48`) | Final try (`tools/sound_try.py` defaults on opening) |
|---|---|---|---|---|---|
| Stereo RMS (dBFS) | `-43.57` | `-45.74` | `-50.71` | `-54.24` | `-52.05` |
| Sample peak (dBFS) | `-23.31` | `-27.83` | `-29.92` | `-37.52` | `-32.70` |
| Stereo `r(L,R)` full / `0.5 to 8 kHz` | `0.386` / `-0.007` | `0.373` / `-0.069` | `0.452` / `-0.068` | `0.349` / `-0.058` | `0.470` / `0.197` |
| Stereo `S/M` full / `0.5 to 8 kHz` | `0.667` / `1.007` | `0.676` / `1.072` | `0.614` / `1.070` | `0.697` / `1.058` | `0.599` / `0.821` |
| `-15 dB` chirp decay (`1.5 to 6 kHz`) | `508 ms` (`n=13`) | `583 ms` (`n=10`) | `1326 ms` (`n=10`) | `1157 ms` (`n=9`) | `1175 ms` (`n=14`) |
| Octave `63 Hz` (dBFS) | `-62.6` | `-63.0` | `-67.4` | `-70.8` | `-68.9` (`-1.5` vs `ket_late`) |
| Octave `125 Hz` (dBFS) | `-69.3` | `-71.6` | `-74.6` | `-78.2` | `-73.7` (`+0.9` vs `ket_late`) |
| Octave `250 Hz` (dBFS) | `-67.4` | `-68.2` | `-73.4` | `-76.8` | `-72.3` (`+1.1` vs `ket_late`) |
| Octave `500 Hz` (dBFS) | `-61.1` | `-62.6` | `-66.3` | `-70.0` | `-66.9` (`-0.6` vs `ket_late`) |
| Octave `1000 Hz` (dBFS) | `-58.4` | `-60.2` | `-64.0` | `-67.9` | `-64.2` (`-0.1` vs `ket_late`) |
| Octave `2000 Hz` (dBFS) | `-57.1` | `-61.3` | `-64.6` | `-67.6` | `-64.1` (`+0.5` vs `ket_late`) |
| Octave `4000 Hz` (dBFS) | `-47.4` | `-49.6` | `-55.8` | `-58.7` | `-56.3` (`-0.4` vs `ket_late`) |
| Octave `8000 Hz` (dBFS) | `-55.1` | `-57.3` | `-63.2` | `-63.3` | `-66.3` (`-3.1` vs `ket_late`) |
| Octave `16000 Hz` (dBFS) | `-97.7` | `-101.8` | `-104.2` | `-104.1` | `-103.7` (`+0.4` vs `ket_late`) |

## 5. What the final try still gets wrong, by ear

1. **Steady settings instead of a gradual deepen:** in the reference (`02:27` to `02:49`), muffling, reverb depth, and level drop grow steadily over 20 seconds (reaching `-54.2 dBFS` across `02:40` to `02:48`) before the separate low hollow tunnel rumble enters at `02:49`; `sound_try.py` applies one constant setting to the whole clip.
2. **Upper-band stereo width and 8 kHz sheen:** in the reference, the `0.5 to 8 kHz` reverb wash stays slightly wider and more decorrelated (`r(L,R) = -0.068`, `S/M = 1.07`) while the low-end ambient bed narrows, and `8 kHz` keeps a subtle airy shimmer; our uniform pre-reverb narrowing (`0.30`) leaves `0.5 to 8 kHz` narrower (`r(L,R) = +0.197`, `S/M = 0.82`) and rolls `8 kHz` down `3.1 dB` further than `ket_late`.
3. **Comb smoothness and diffusion density:** the reference's metallic tube colouration is slightly smoother and denser (less single-pitch `182 Hz` comb peak), and its cavernous reverb tail has denser late diffusion than four parallel combs and two allpasses.

## 6. Which steps belong in `auditory-suppression` vs another effect

- **Keep for `auditory-suppression`:**
  1. **Level drop (`drop_db` / `quieting`):** directly matches sounds becoming quieter and farther off; safe and monotonic.
  2. **Gentle high-frequency low-pass roll-off (`cutoff_hz` / `muffling`, 1-pole RC):** directly matches sounds turning dull and muffled without harsh filtering; note that in this reference the roll-off is gentler (`~3 to 5 kHz` 1-pole) than a steep low cut.
  3. **Modest stereo narrowing (`narrow`, optional):** helps pull a scene slightly inward and more distant without adding resonances.
- **Move to `auditory-distortion` (separate effect):**
  1. **Swept hollow comb ring (`comb_ms`, `comb_feedback`, `comb_mix`, sweep):** creates the metallic, tube-like colouration (`docs/SOUND.md` already maps hollowness/comb to `auditory-distortion`).
  2. **Cavernous distant room reverb (`reverb_decay`, `reverb_mix`, `reverb_damp_hz`):** creates the 1.2 to 1.3 s reverberant space; also shared by the psilocybin and lysergamide states in Video 1.
- **Separate added-sound effect (not in `sound_try.py`):** the deep `41 to 49 Hz` hollow tunnel rumble that enters at `02:49` to `02:55` in Video 1.

## 7. Checks run and what was not verified

- **Determinism and switch-off check:**
  - Command: `uv run --no-sync python tools/sound_try.py ...` twice with identical defaults, and once with `--drop-db 0 --cutoff-hz 0 --narrow 0 --comb-mix 0 --reverb-mix 0`.
  - Result: identical SHA-256 (`e30efceb3bc970c1`); all-steps-off output matched the unaltered opening to 4 decimal places (`-43.57 dBFS`, `r(L,R)=0.3861`, `508 ms`); loudness guard printed `guard: not_finite=0 cap=0.031623 channel_cap=0.031623 ceiling=0.100000 level_gain=1.000000 peak_gain=1.000000`.
- **Dependency sync:**
  - Command: `uv sync --locked --offline`
  - Last line: ` ~ sensorium==0.0.0 (...)` (exit status 0; offline flag used because the sandbox blocks network access).
- **Rules test on `gm-014-ketamine-sound-by-ear`:**
  - Command: `uv run pytest tests/test_rules.py`
  - Last line: `3 passed in 3.54s`
- **Full test suite on `gm-014-ketamine-sound-by-ear`:**
  - Command: `uv run pytest`
  - Last line: `2 failed, 1603 passed in 89.29s (0:01:29)`
- **What was not verified:** two pre-existing Windows-environment failures occurred in untouched tests unrelated to `tools/sound_try.py`: (1) `tests/test_sound_files.py::test_the_aac_clip_that_test_sound_notes_has_no_silence_added` (`ffmpeg` 9.0.2 on Windows wrote `start_time=0.0` for copied AAC `.mkv` instead of `> 0`), and (2) `tests/test_video.py::test_without_ffmpeg_the_command_ends_with_status_2_and_names_it` (`os.symlink` raised `WinError 1314` without Windows symlink privilege). No golden hash in `tests/golden/` moved, and no file outside `tools/sound_try.py` was modified.
