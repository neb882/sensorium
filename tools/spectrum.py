"""A picture of a file's sound, for a report. Nobody listens to the sound: the picture is what is looked at.

Usage: uv run python tools/spectrum.py FILE OUT.png [SECONDS]

FILE is a video or sound file with sound. SECONDS is how much to read from the start (the whole file if left out).
Only the first channel is drawn. Time runs left to right and frequency bottom to top, from 0 to half the sample rate.
Louder is lighter, over a range of 90 dB: black is 90 dB or more under a sine of full scale, white is a sine of full
scale. Each column is a stretch of 1024 samples under a Hann window, taken every 256 samples, through `numpy.fft.rfft`.
The marks at the side are 1, 2, 4 and 8 kHz (those under half the sample rate). The same scale is used for every
file, so two pictures can be set side by side.

It needs `sensorium` (run it with `uv run`), NumPy and Pillow, and `ffmpeg` on the PATH, since `sensorium.io.read_sound`
decodes the file. It has no tests and is not part of the package.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from sensorium import io

STRETCH = 1024
STEP = 256
RANGE_DB = 90.0
MARGIN = 46  # pixels at the left for the marks
MARKS = (1000, 2000, 4000, 8000)


def spectrum_db(samples: np.ndarray) -> np.ndarray:
    """Rows are frequencies (0 up to half the rate) and columns are stretches. Each cell is the level in decibels of a
    sine of full scale (0 is such a sine, lower is quieter), at least `-RANGE_DB`."""
    x = np.asarray(samples, dtype=np.float64)
    if len(x) < STRETCH:
        x = np.concatenate([x, np.zeros(STRETCH - len(x))])
    window = np.hanning(STRETCH)
    starts = np.arange(0, len(x) - STRETCH + 1, STEP)
    columns = np.empty((STRETCH // 2 + 1, len(starts)))
    for k, start in enumerate(starts):
        columns[:, k] = np.abs(np.fft.rfft(x[start : start + STRETCH] * window))
    full_scale = window.sum() / 2.0  # the size of a sine of full scale in the same units
    with np.errstate(divide="ignore"):
        db = 20.0 * np.log10(columns / full_scale)
    return np.maximum(db, -RANGE_DB)


def picture(samples: np.ndarray, rate: int, height: int = 513) -> Image.Image:
    """The picture of the first channel of `samples` (or of one channel given as a 1-D array)."""
    first = samples if samples.ndim == 1 else samples[:, 0]
    db = spectrum_db(first)
    grey = np.rint((db + RANGE_DB) / RANGE_DB * 255.0).astype(np.uint8)[::-1]  # the highest frequency at the top
    body = Image.fromarray(grey, "L")
    if height != grey.shape[0]:
        body = body.resize((grey.shape[1], height), Image.BILINEAR)
    out = Image.new("L", (MARGIN + body.width, height), 0)
    out.paste(body, (MARGIN, 0))
    draw = ImageDraw.Draw(out)
    font = ImageFont.load_default(size=12)
    for hertz in MARKS:
        if hertz < rate / 2:
            y = round((1.0 - hertz / (rate / 2)) * (height - 1))
            draw.line([(MARGIN - 6, y), (MARGIN - 1, y)], fill=255)
            draw.text((2, max(0, min(height - 14, y - 7))), f"{hertz // 1000} kHz", fill=255, font=font)
    return out.convert("RGB")


def main(argv: list[str]) -> int:
    if len(argv) not in (3, 4):
        print(__doc__, file=sys.stderr)
        return 2
    path, out = argv[1], argv[2]
    clip = io.read_sound(path)
    if clip is None:
        print(f"{path} has no sound", file=sys.stderr)
        return 2
    samples = clip.samples
    if len(argv) == 4:
        samples = samples[: round(float(argv[3]) * clip.rate)]
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    picture(samples, clip.rate).save(out)
    print(f"{out}: {len(samples) / clip.rate:.2f} seconds at {clip.rate} Hz, first channel")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
