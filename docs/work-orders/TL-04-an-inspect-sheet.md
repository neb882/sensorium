# TL-04: `sensorium inspect`, one sheet that shows what a render did to the picture and the sound

> **Status 2026-12-03:** written by the main session (`docs/PLAN.md`). For Astra (`AGENTS.md`), after FX-37. It is the orchestrator's instrument.

**Branch:** `astra-tl-04`, from `origin/main`.

**Why.** The orchestrator cannot listen, and nobody had measured the level of what shipped: ketamine-draft at
intensity 1 is 13 to 18 dB under its input (`docs/PLAN.md`, item 2). A model can read a picture. One PNG that
puts a render beside its input lets every change be looked at, and heard through its spectrogram, before it ships.

## Do

`uv run sensorium inspect OUT --against IN -o sheet.png [--at 2,6,10]`, for a video file or a folder of frames.
The sheet, top to bottom, drawn with Pillow and NumPy (no new dependency):

- Six frames of the input over the same six of the output (default: evenly spaced), at 320 wide.
- The two spectrograms, input over output: 0 to 12 kHz on a log scale, 46 ms windows, one colour scale for both
  from -90 to -10 dB, with a time axis in seconds.
- The level of each, in 0.4-second windows, on one plot, with the loudness guard's caps of the input drawn.
- One line of text per clip: level, level above 1.5 kHz, the output's change from the input (all in dB), and the
  flash count's worst window.

A clip with no sound gets the frames and the flash line only.

## Checks

A test on the synthetic clip: the sheet is written, its size is as laid out, and the numbers in its text equal
those of `sensorium loudness` and `sensorium flash` on the same files.
