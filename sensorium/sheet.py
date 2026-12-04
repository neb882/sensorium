"""`sensorium inspect`: one PNG sheet that puts a render beside the input it was made from, for a reader (a person
or a model) who cannot play it. Top to bottom:

1. frames of the input over the same moments of the output, 320 pixels wide, each captioned with its time;
2. the spectrogram of the input's sound over the output's: frequency on a log scale from 50 Hz up to 12 kHz (or the
   Nyquist frequency, if lower), time in seconds, windows of 46 ms, one colour scale for both from -90 to -10 dB
   (decibels of full scale, a sine of amplitude 1 being 0 dB), with a colour bar;
3. the level of each sound, the loudness guard's own measure (`sound/guard.py`: the root mean square over 0.4 s,
   all channels together), on one plot in decibels of full scale against seconds, with the input's caps drawn;
4. one line of text for each clip: its level, its level in the guard's high band (over `TONE_CORNER`, 1250 Hz,
   the guard's own corner), the output's change from the input in decibels, and the worst window of its flash count.

A clip with no sound gets the frames and the flash line only. A folder of frames has no sound and needs `fps`.

The sheet changes nothing: it reads files and writes one picture, and no render's pixels move. Every number in its
text is worked out by the same functions as `sensorium loudness` and `sensorium flash` use, on the same samples
(the input cut to the output's picture, as `loudness` cuts it), so the text and those commands agree.
Spectrogram and level are measurements of the file as decoded: nothing is played, and nobody has listened.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from sensorium import flash, io
from sensorium.sound.guard import TONE_CORNER, Caps, caps, tone_levels, window_levels

FRAME_WIDTH = 320
GAP = 8
LEFT = 84  # room for the y axis labels
RIGHT = 230  # room for the colour bar and the caps' names
FRAMES = 6  # the default count
DB_LOW, DB_HIGH = -90.0, -10.0  # the spectrogram's colour scale
FREQ_LOW, FREQ_HIGH = 50.0, 12000.0
WINDOW_SECONDS = 0.046
SPECTROGRAM_HEIGHT = 190
LEVEL_HEIGHT = 190
LEVEL_FLOOR = -80.0
PNG_LIMIT = 400_000

BACKGROUND = (255, 255, 255)
INK = (20, 20, 20)
GRID = (210, 210, 210)
INPUT_COLOUR = (30, 90, 200)
OUTPUT_COLOUR = (210, 70, 20)


def _db(level: float) -> float:
    return 20 * math.log10(level) if level > 0 else -math.inf


def db_text(level: float) -> str:
    """A level as `sensorium loudness` prints it: two decimals, or -inf."""
    return f"{_db(level):.2f} dB" if level > 0 else "-inf dB"


def _change(out: float, ref: float) -> str:
    if out <= 0 and ref <= 0:
        return "0.00 dB"
    if out <= 0 or ref <= 0:
        return "-inf dB" if out <= 0 else "+inf dB"
    return f"{_db(out / ref):+.2f} dB"


@dataclass
class ClipFacts:
    name: str
    fps: float
    frames: int
    seconds: float  # of picture
    picked: list[tuple[int, np.ndarray]]  # frame index and frame
    flash: flash.FlashCount
    sound: io.SoundClip | None = None
    level: float = 0.0  # loudest window of 0.4 s, all channels together
    band: float = 0.0  # loudest 0.4 s of the high band, one channel
    held: float = 0.0  # loudest 8 s of the high band
    levels: np.ndarray = field(default_factory=lambda: np.zeros(0))


@dataclass
class Facts:
    output: ClipFacts
    input: ClipFacts
    limits: Caps | None
    times: list[float]


def _open(path: Path, fps_arg: float | None):
    """The rate, the frame count and an iterator of frames of a clip: a video file or a folder of PNG frames."""
    if io.is_video_path(path):
        io.check_ffmpeg()
        if fps_arg is not None:
            raise ValueError("a video file has a frame rate of its own, so --fps is not taken for it")
        info = io.probe_video(path)
        return info.fps, io.count_video_frames(path), io.read_video(path, info)
    if path.is_dir():
        if fps_arg is None:
            raise ValueError("a folder of frames is a clip, and a clip needs --fps")
        paths = io.frame_paths(path)
        if not paths:
            raise ValueError(f"no PNG frames in {path}")
        return fps_arg, len(paths), io.read_frames(paths)
    raise ValueError(f"{path} is not a video file or a folder of PNG frames")


def _read(path: Path, fps_arg: float | None, pick) -> ClipFacts:
    """Reads a clip once: counts its flashing over every frame and keeps the frames `pick(fps, count)` names."""
    fps, count, frames = _open(path, fps_arg)
    if count < 1:
        raise ValueError(f"{path} has no frames")
    indices = pick(fps, count)
    wanted = set(indices)
    counter, kept, seen = flash.Counter(), {}, 0
    for number, frame in enumerate(frames):
        counter.add(frame)
        seen += 1
        if number in wanted:
            kept[number] = frame
    if not seen:
        raise ValueError(f"{path} has no frames")
    last = max(kept)
    picked = [(i, kept.get(i, kept[last])) for i in indices]
    return ClipFacts(path.name, fps, seen, seen / fps, picked, counter.result(fps))


def analyse(output: str | Path, against: str | Path, at: list[float] | None = None, fps: float | None = None) -> Facts:
    """Reads both clips and measures them. `at` is times in seconds of the output; None gives six evenly spaced.
    The input is shown at the same times (its own frame nearest each, if its rate is another)."""
    output, against = Path(output), Path(against)
    if at is not None and not at:
        raise ValueError("--at needs at least one time")

    def out_pick(rate, count):
        if at is None:
            return [min(count - 1, int((i + 0.5) / FRAMES * count)) for i in range(FRAMES)]
        return [min(count - 1, max(0, round(t * rate))) for t in at]

    out = _read(output, fps, out_pick)
    times = [i / out.fps for i, _ in out.picked]
    inp = _read(against, fps if not io.is_video_path(against) else None, lambda rate, count: [min(count - 1, max(0, round(t * rate))) for t in times])
    limits = None
    if io.is_video_path(output) and io.is_video_path(against) and io.probe_sounds(output) and io.probe_sounds(against):
        for path in (output, against):
            if io.probe_sounds(path)[0].channels > 2:
                raise ValueError(f"inspecting sound with more than two channels is not built yet ({path})")
        written, original = io.read_sound(output), io.read_sound(against)
        length = io.picture_samples(io.count_video_frames(output), io.probe_video(output).fps, original.rate)
        cut = io.SoundClip(original.samples[:length], original.rate)
        limits = caps(cut.samples, cut.rate)
        for clip, sound in ((out, written), (inp, cut)):
            clip.sound = sound
            clip.levels = window_levels(sound.samples, sound.rate)
            clip.level = float(clip.levels.max()) if clip.levels.size else 0.0
            clip.band, clip.held = tone_levels(sound.samples, sound.rate)
    return Facts(out, inp, limits, times)


def lines(facts: Facts) -> list[str]:
    """The text of the sheet's last block, one line for each clip, then the input's caps."""
    out, inp = facts.output, facts.input
    result = []
    for label, clip in (("input", inp), ("output", out)):
        f = clip.flash
        text = f"{label} {clip.name}: {clip.frames} frames at {clip.fps:.5g} a second ({clip.seconds:.1f} s)."
        if clip.sound is not None:
            text += (
                f" Level (loudest 0.4 s, all channels together) {db_text(clip.level)}."
                f" Level above {TONE_CORNER:.0f} Hz (loudest 0.4 s, one channel) {db_text(clip.band)}."
            )
        else:
            text += " No sound."
        text += (
            f" Flashing: the worst window flashes {f.worst_area:.1f} times a second, in the second from {f.worst_area_at:.2f} s"
            f" ({'over' if f.over else 'within'} the limit of {flash.LIMIT:g})."
        )
        result.append(text)
    if out.sound is not None:
        result.append(
            f"output's change from the input: level {_change(out.level, inp.level)}, level above {TONE_CORNER:.0f} Hz {_change(out.band, inp.band)}."
            f" Worst flash window changed by {out.flash.worst_area - inp.flash.worst_area:+.1f} a second."
        )
        c = facts.limits
        result.append(
            f"the caps of the input: level {db_text(c.cap)}, one channel {db_text(c.channel_cap)}, largest sample {db_text(c.ceiling)},"
            f" high band over 0.4 s {db_text(c.tone_cap)}, over 8 s {db_text(c.held_cap)}."
        )
    else:
        result.append(f"output's change from the input: worst flash window changed by {out.flash.worst_area - inp.flash.worst_area:+.1f} a second.")
    return result


def _font(size: int):
    return ImageFont.load_default(size=size)


def _colours() -> np.ndarray:
    stops = np.array([0.0, 0.2, 0.4, 0.6, 0.8, 1.0])
    reds = np.array([0, 40, 110, 200, 250, 255])
    greens = np.array([0, 20, 20, 60, 160, 255])
    blues = np.array([20, 100, 140, 100, 40, 210])
    x = np.linspace(0, 1, 256)
    return np.stack([np.interp(x, stops, c) for c in (reds, greens, blues)], axis=1).astype(np.uint8)


def spectrogram(samples: np.ndarray, rate: int, columns: int, seconds: float, rows: int = SPECTROGRAM_HEIGHT) -> tuple[np.ndarray, np.ndarray]:
    """Decibels of full scale, rows by columns, top row the highest frequency, over `seconds` of time, and the
    frequency of each row. Hann windows of 46 ms half a window apart; the power of the windows that fall in a
    column is averaged, and a column between two windows takes the nearer. Rows are log-spaced from FREQ_LOW to
    FREQ_HIGH (or the Nyquist frequency); a row holds the mean power of the bins in it, or the interpolated power at its
    middle where it holds none."""
    mono = samples.mean(axis=1)
    n = max(16, round(WINDOW_SECONDS * rate))
    hop = max(1, n // 2)
    if len(mono) < n:
        mono = np.concatenate([mono, np.zeros(n - len(mono))])
    count = 1 + (len(mono) - n) // hop
    window = np.hanning(n)
    scale = 2.0 / window.sum()
    freqs = np.fft.rfftfreq(n, 1 / rate)
    top = min(FREQ_HIGH, rate / 2)
    edges = np.geomspace(FREQ_LOW, top, rows + 1)
    middles = np.sqrt(edges[:-1] * edges[1:])
    which = np.searchsorted(edges, freqs, side="right") - 1  # row of each bin, -1 and rows are outside
    inside = (which >= 0) & (which < rows)
    held = np.bincount(which[inside], minlength=rows).astype(bool)
    per_row = np.maximum(np.bincount(which[inside], minlength=rows), 1)
    power = np.zeros((count, rows))
    for start in range(0, count, 1024):
        stop = min(count, start + 1024)
        view = np.lib.stride_tricks.sliding_window_view(mono, n)[start * hop : (stop - 1) * hop + 1 : hop]
        spectrum = (np.abs(np.fft.rfft(view * window, axis=1)) * scale) ** 2
        sums = np.zeros((stop - start, rows))
        np.add.at(sums.T, which[inside], spectrum[:, inside].T)
        part = sums / per_row
        if not held.all():
            part[:, ~held] = np.array([np.interp(middles[~held], freqs, row) for row in spectrum])
        power[start:stop] = part
    total = np.concatenate([np.zeros((1, rows)), np.cumsum(power, axis=0)])
    centres = (np.arange(count) * hop + n / 2) / rate
    edges_t = np.linspace(0.0, seconds, columns + 1)
    first = np.clip(np.searchsorted(centres, edges_t[:-1], side="left"), 0, count - 1)
    last = np.clip(np.searchsorted(centres, edges_t[1:], side="left"), 0, count)
    last = np.maximum(last, first + 1)
    mean = (total[last] - total[first]) / (last - first)[:, None]
    decibels = 10 * np.log10(np.maximum(mean, 1e-20))
    return decibels.T[::-1], middles[::-1]


def _paint(db: np.ndarray) -> Image.Image:
    index = np.clip((db - DB_LOW) / (DB_HIGH - DB_LOW), 0, 1) * 255
    # 40 colour steps of 2 dB: a noisy picture of fine steps would make the PNG large and says no more
    steps = np.round(index / 255 * 40) / 40 * 255
    return Image.fromarray(_colours()[steps.astype(np.uint8)])


def _dashed(draw: ImageDraw.ImageDraw, x0: float, x1: float, y: float, colour, dash: int = 8) -> None:
    x = x0
    while x < x1:
        draw.line([(x, y), (min(x + dash, x1), y)], fill=colour, width=1)
        x += dash * 2


def _tick_step(seconds: float) -> float:
    for step in (0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 30, 60, 120, 300):
        if seconds / step <= 14:
            return step
    return 600


def _time_axis(draw, left: int, top: int, width: int, seconds: float, font) -> None:
    step = _tick_step(seconds)
    t = 0.0
    while t <= seconds + 1e-9:
        x = left + t / seconds * width
        draw.line([(x, top), (x, top + 4)], fill=INK)
        draw.text((x, top + 5), f"{t:g}", fill=INK, font=font, anchor="mt")
        t += step
    draw.text((left + width / 2, top + 20), "time in seconds", fill=INK, font=font, anchor="mt")


def render_sheet(facts: Facts, label: str = "", frame_colours: int | None = None) -> Image.Image:
    out, inp = facts.output, facts.input
    count = len(facts.times)
    strip = count * FRAME_WIDTH + (count - 1) * GAP
    width = LEFT + strip + RIGHT
    height_of = lambda frame: max(1, round(FRAME_WIDTH * frame.shape[0] / frame.shape[1]))
    frame_height = height_of(inp.picked[0][1])
    big, small = _font(15), _font(13)
    text = lines(facts)
    sound = out.sound is not None
    intro = [
        f"sensorium inspect sheet{': ' + label if label else ' (the profile and intensity were not given)'}. An approximation of what a render does; nobody has rated it.",
        f"Top block: {count} frames of the input (first row) and of the output (second row), at the times in seconds written above each.",
    ]
    if frame_colours:
        intro.append(f"{reduced_line(frame_colours)} For the frames in full colour, write the sheet as a .jpg.")
    if sound:
        intro.append(
            f"Then the spectrogram of the input's sound and of the output's: frequency on a log scale (vertical, Hz), time in seconds (horizontal), colour is level in dB of full scale from {DB_LOW:g} (dark) to {DB_HIGH:g} (bright), the same scale for both."
        )
        intro.append(
            f"Then one plot of the level of both sounds (vertical, dB of full scale, the root mean square over 0.4 s, all channels together; horizontal, seconds), with the input's caps (the loudest the guard allows) as dashed lines."
        )
    body = 0
    body += 22 * len(intro) + 10
    body += 2 * (frame_height + 22) + 14
    if sound:
        body += 2 * (SPECTROGRAM_HEIGHT + 62) + (LEVEL_HEIGHT + 90)
    body += 20 * (len(text) + 3) + 60
    sheet = Image.new("RGB", (width, body), BACKGROUND)
    draw = ImageDraw.Draw(sheet)
    y = 6
    for line in intro:
        draw.text((10, y), line, fill=INK, font=small)
        y += 22
    y += 8
    for who, clip in (("input", inp), ("output", out)):
        draw.text((10, y), f"{who}:", fill=INPUT_COLOUR if who == "input" else OUTPUT_COLOUR, font=big)
        pictures = [Image.fromarray(frame).resize((FRAME_WIDTH, frame_height), Image.LANCZOS) for _, frame in clip.picked]
        if frame_colours:  # one palette for the row, so that the whole sheet still fits 256 colours
            row = Image.new("RGB", (len(pictures) * FRAME_WIDTH, frame_height))
            for k, picture in enumerate(pictures):
                row.paste(picture, (k * FRAME_WIDTH, 0))
            row = row.quantize(frame_colours, dither=Image.Dither.NONE).convert("RGB")
            pictures = [row.crop((k * FRAME_WIDTH, 0, (k + 1) * FRAME_WIDTH, frame_height)) for k in range(len(pictures))]
        for k, (index, _) in enumerate(clip.picked):
            x = LEFT + k * (FRAME_WIDTH + GAP)
            draw.text((x, y), f"{who} at {facts.times[k]:.2f} s (frame {index})", fill=INK, font=small)
            sheet.paste(pictures[k], (x, y + 20))
        y += frame_height + 22
    y += 14
    if sound:
        seconds = len(out.sound.samples) / out.sound.rate
        bar = _paint(np.linspace(DB_HIGH, DB_LOW, SPECTROGRAM_HEIGHT)[:, None].repeat(14, axis=1))
        for who, clip, colour in (("input", inp, INPUT_COLOUR), ("output", out, OUTPUT_COLOUR)):
            db, freqs = spectrogram(clip.sound.samples, clip.sound.rate, strip, seconds)
            draw.text((LEFT, y), f"spectrogram of the {who}'s sound: frequency in Hz (log scale, vertical) against time in seconds, colour = dB of full scale", fill=colour, font=small)
            y += 20
            sheet.paste(_paint(db), (LEFT, y))
            top, bottom = freqs[0], freqs[-1]
            for tick in (50, 100, 200, 500, 1000, 2000, 5000, 10000):
                if bottom <= tick <= top:
                    row = y + (math.log(top / tick) / math.log(top / bottom)) * (SPECTROGRAM_HEIGHT - 1)
                    draw.line([(LEFT - 4, row), (LEFT, row)], fill=INK)
                    draw.text((LEFT - 6, row), f"{tick / 1000:g} k" if tick >= 1000 else f"{tick}", fill=INK, font=small, anchor="rm")
            draw.text((6, y + SPECTROGRAM_HEIGHT // 2 - 6), "Hz", fill=INK, font=small)
            sheet.paste(bar, (LEFT + strip + 14, y))
            for value in (-10, -30, -50, -70, -90):
                row = y + (DB_HIGH - value) / (DB_HIGH - DB_LOW) * (SPECTROGRAM_HEIGHT - 1)
                draw.text((LEFT + strip + 32, row), f"{value} dB", fill=INK, font=small, anchor="lm")
            _time_axis(draw, LEFT, y + SPECTROGRAM_HEIGHT, strip, seconds, small)
            y += SPECTROGRAM_HEIGHT + 62
        draw.text((LEFT, y), "level of each sound: dB of full scale (vertical) against time in seconds (horizontal); blue is the input, orange the output; dashed lines are the input's caps", fill=INK, font=small)
        y += 20
        draw.rectangle([LEFT, y, LEFT + strip, y + LEVEL_HEIGHT], outline=INK)
        for value in range(0, int(LEVEL_FLOOR) - 1, -10):
            row = y + (0 - value) / (0 - LEVEL_FLOOR) * LEVEL_HEIGHT
            draw.line([(LEFT, row), (LEFT + strip, row)], fill=GRID)
            draw.text((LEFT - 6, row), f"{value}", fill=INK, font=small, anchor="rm")
        draw.text((6, y + LEVEL_HEIGHT // 2 - 6), "dB", fill=INK, font=small)

        def place(db_value: float) -> float:
            return y + (0 - min(0.0, max(LEVEL_FLOOR, db_value))) / (0 - LEVEL_FLOOR) * LEVEL_HEIGHT

        for clip, colour in ((inp, INPUT_COLOUR), (out, OUTPUT_COLOUR)):
            rate = clip.sound.rate
            step = max(1, rate // 200)  # a block is 5 ms
            levels = clip.levels
            keep = np.arange(0, len(levels), max(1, len(levels) // strip))
            points = [(LEFT + k * step / rate / seconds * strip, place(_db(float(levels[k])))) for k in keep]
            if len(points) > 1:
                draw.line(points, fill=colour, width=2)
        c = facts.limits
        shown = []
        for value, name in ((c.cap, "cap, all channels"), (c.channel_cap, "cap, one channel")):
            row = place(_db(value))
            _dashed(draw, LEFT, LEFT + strip, row, INK)
            label_row = row if not shown or abs(row - shown[-1]) >= 16 else shown[-1] + 16
            shown.append(label_row)
            draw.text((LEFT + strip + 6, label_row), f"{name} {db_text(value)}", fill=INK, font=small, anchor="lm")
        _time_axis(draw, LEFT, y + LEVEL_HEIGHT, strip, seconds, small)
        y += LEVEL_HEIGHT + 60
    draw.text((10, y), "numbers (the same as `sensorium loudness` and `sensorium flash` print):", fill=INK, font=small)
    y += 20
    for line in text:
        # wrap by hand to the sheet's width
        words, row = line.split(" "), ""
        for word in words:
            trial = (row + " " + word).strip()
            if draw.textlength(trial, font=small) > width - 20:
                draw.text((10, y), row, fill=INK, font=small)
                y += 18
                row = word
            else:
                row = trial
        draw.text((10, y), row, fill=INK, font=small)
        y += 22
    return sheet.crop((0, 0, width, min(sheet.height, y + 8)))


def reduced_line(colours: int) -> str:
    """What the sheet and the command line say when the frames were drawn in fewer colours."""
    return (
        f"The frames are drawn in {colours} colours a row, to keep the PNG under {PNG_LIMIT:,} bytes: flat patches "
        "or bands in them may come from this sheet, not from the clip."
    )


def write(facts: Facts, label: str, path: str | Path) -> tuple[Image.Image, int, int | None]:
    """Writes the sheet under PNG_LIMIT bytes and gives the picture, its size in bytes and the colours a row of
    frames was cut to (None when the frames are in full colour).

    A path ending in .jpg or .jpeg is written as a JPEG, in full colour, at a quality lowered from 90 until the file
    fits. Any other path is a PNG. A PNG sheet whose frames are busy photographs is too large as it is, so the frames
    are then written with 64, 32, 16 and then 8 colours for a row (the sheet is still PNG, in at most 256 colours);
    the colours of the spectrograms, the plot and the text are kept, and a line on the sheet says so. Cut to so few
    colours, a smooth near-grey frame shows flat patches that are not in the clip: on 2026-12-04 a sheet of the
    psilocybin draft on a snowy river showed brown and green patches its frames did not have."""
    path = Path(path)
    if path.suffix.lower() in (".jpg", ".jpeg"):
        picture = render_sheet(facts, label)
        for quality in (90, 80, 70, 60, 50, 40):
            picture.save(path, format="JPEG", quality=quality, optimize=True)
            if path.stat().st_size <= PNG_LIMIT:
                break
        return picture, path.stat().st_size, None
    for colours in (None, 64, 32, 16, 8):
        picture = render_sheet(facts, label, colours)
        if colours:
            picture = picture.quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        picture.save(path, format="PNG", optimize=True)
        if path.stat().st_size <= PNG_LIMIT:
            break
    return picture, path.stat().st_size, colours
