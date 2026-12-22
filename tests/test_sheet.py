"""`sensorium inspect` (TL-04): the sheet is written at the size laid out, its numbers are the ones `sensorium loudness`
and `sensorium flash` print for the same files, a clip with no sound gets no sound panels, and --at picks the times.

From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): The sheet is written at
the width laid out (six frames of 320, the gaps and margins) and under 400,000 bytes, taller with sound than without;
its figures are those `sensorium loudness` and `sensorium flash` print for the same files (level, level over 1250 Hz,
the change, the five caps, the worst flash window); a clip with no sound gets the frames and the flash line only;
`--at` picks the times and a bad one or a folder of frames without `--fps` ends with status 2; a noise picture still
gives a sheet under the limit, and then the sheet and the command line say its frames were cut to a few colours a row
(flat patches may come from the sheet, not the clip), while flat frames that fit say nothing of it; a sheet named
`.jpg` is a JPEG under the limit whose frames keep their colours (more than 1,000 in one frame). Broken to prove it:
the old `write`, with no line and a `.jpg` quantised to a palette, fails both. Broken to prove it: the level taken as
a mean instead of the loudest window fails the figures test. The flash figure taken from the worst block is not caught
on the test clip, where both are equal."""
import re

import numpy as np
import pytest
from PIL import Image

from sensorium import cli, io, sheet, synth
from sensorium.sound import synth as sounds

RATE = 44100


def make(path, sound, frames=48, fps=24, invert=False):
    clip = [np.asarray(f) for f in synth.disc(frames=frames, width=160, height=120)]
    if invert:
        clip = [255 - f for f in clip]
    io.write_video(path, clip, fps, sound_samples=sound, sample_rate=RATE if sound is not None else None)
    return path


@pytest.fixture
def pair(tmp_path):
    sound = 0.4 * sounds.sweep(RATE, 2.0, 200, 6000, 0.3, 2) + sounds.noise(RATE, 2.0, 0.03, 2)
    return make(tmp_path / "in.mkv", sound), make(tmp_path / "out.mkv", 0.25 * sound, invert=True)


def run(capsys, *argv):
    status = cli.main(list(argv))
    captured = capsys.readouterr()
    return status, captured.out, captured.err


def numbers(text, pattern):
    return [float(x) for x in re.findall(pattern, text)]


def test_the_sheet_is_written_at_the_size_laid_out_and_under_the_limit(pair, tmp_path, capsys):
    source, rendered = pair
    target = tmp_path / "sheet.png"
    status, text, err = run(capsys, "inspect", str(rendered), "--against", str(source), "-o", str(target))
    assert status == 0 and err == ""
    image = Image.open(target)
    assert image.width == sheet.LEFT + 6 * sheet.FRAME_WIDTH + 5 * sheet.GAP + sheet.RIGHT
    assert target.stat().st_size < sheet.PNG_LIMIT
    # frames (two rows of 320 by 240), two spectrograms and the level plot are all in: taller than a frames-only sheet
    assert image.height > 2 * 240 + 2 * sheet.SPECTROGRAM_HEIGHT + sheet.LEVEL_HEIGHT
    assert f"{image.width} by {image.height}" in text


def test_its_numbers_are_those_of_loudness_and_flash(pair, tmp_path, capsys):
    source, rendered = pair
    status, text, _ = run(capsys, "inspect", str(rendered), "--against", str(source), "-o", str(tmp_path / "s.png"))
    assert status == 0
    _, loud, _ = run(capsys, "loudness", str(rendered), "--against", str(source))
    window = numbers(loud, r"loudest window of 0\.4 s, all channels together: [\d.]+ \((-?[\d.]+) dB\)")
    band = numbers(loud, r"loudest 0\.4 s [\d.]+ \((-?[\d.]+) dB\)")
    assert len(window) == 2 and len(band) == 2  # input then file
    lines = text.splitlines()
    for line, w, b in ((lines[0], window[0], band[0]), (lines[1], window[1], band[1])):
        assert f"{w:.2f} dB" in line.split("Level above")[0] and f"{b:.2f} dB" in line
    change = numbers(lines[2], r"([+-]\d+\.\d+) dB")
    assert abs(change[0] - (window[1] - window[0])) <= 0.011 and abs(change[1] - (band[1] - band[0])) <= 0.011
    caps = numbers(re.search(r"the caps of the input: (.*)", loud).group(1), r"\((-?[\d.]+) dB\)")
    assert len(caps) == 5 and numbers(lines[3], r"(-?\d+\.\d+) dB") == caps
    for label, path, line in (("input", source, lines[0]), ("output", rendered, lines[1])):
        _, flashed, _ = run(capsys, "flash", str(path))
        worst = re.search(r"9th most-flashing block\): ([\d.]+), in the second from ([\d.]+) s", flashed)
        assert f"flashes {float(worst.group(1)):.1f} times a second, in the second from {float(worst.group(2)):.2f} s" in line


def test_a_clip_without_sound_gets_the_frames_and_the_flash_line_only(tmp_path, capsys):
    source, rendered = make(tmp_path / "a.mp4", None), make(tmp_path / "b.mp4", None, invert=True)
    target = tmp_path / "s.png"
    status, text, err = run(capsys, "inspect", str(rendered), "--against", str(source), "-o", str(target))
    assert status == 0 and err == ""
    assert text.count("No sound.") == 2 and "Level" not in text
    assert Image.open(target).height < 800  # a sheet with sound is over 1500


def test_at_names_the_times_and_a_folder_of_frames_needs_fps(pair, tmp_path, capsys):
    source, rendered = pair
    facts = sheet.analyse(rendered, source, [0.0, 1.0])
    assert facts.times == [0.0, 1.0] and [i for i, _ in facts.output.picked] == [0, 24]
    status, _, err = run(capsys, "inspect", str(rendered), "--against", str(source), "-o", str(tmp_path / "s.png"), "--at", "x")
    assert status == 2 and "--at" in err
    folder = tmp_path / "frames"
    folder.mkdir()
    for k, f in enumerate(synth.disc(frames=4, width=64, height=48)):
        io.write_image(folder / f"{k:04d}.png", np.asarray(f))
    status, _, err = run(capsys, "inspect", str(folder), "--against", str(folder), "-o", str(tmp_path / "s.png"))
    assert status == 2 and "--fps" in err


@pytest.fixture
def noise(tmp_path):
    rng = np.random.default_rng(0)
    frames = [rng.integers(0, 256, (120, 160, 3), dtype=np.uint8) for _ in range(12)]
    io.write_video(tmp_path / "n.mp4", frames, 12)
    return tmp_path / "n.mp4"


def test_a_busy_picture_still_gives_a_sheet_under_the_limit_and_says_its_frames_lost_colours(noise, tmp_path, capsys):
    facts = sheet.analyse(noise, noise)
    _, size, colours = sheet.write(facts, "noise", tmp_path / "n.png")
    assert size < sheet.PNG_LIMIT
    assert colours in (64, 32, 16, 8)
    # The reader is told, on the command line and on the sheet: cut to so few colours, a smooth near-grey frame shows
    # flat patches that are not in the clip (a sheet of the psilocybin draft on a snowy river did, 2026-12-04).
    status, text, _ = run(capsys, "inspect", str(noise), "--against", str(noise), "-o", str(tmp_path / "c.png"))
    assert status == 0 and f"drawn in {colours} colours a row" in text and ".jpg" in text
    plain = sheet.render_sheet(facts, "noise")
    assert sheet.render_sheet(facts, "noise", colours).height == plain.height + 22, "one more line on the sheet"


def test_a_sheet_named_jpg_keeps_its_frames_in_full_colour_under_the_limit(noise, tmp_path, capsys):
    target = tmp_path / "n.jpg"
    status, text, err = run(capsys, "inspect", str(noise), "--against", str(noise), "-o", str(target))
    assert status == 0 and err == "" and "colours a row" not in text
    assert target.stat().st_size < sheet.PNG_LIMIT
    image = Image.open(target)
    assert image.format == "JPEG" and image.mode == "RGB"
    top = sheet.LEFT, 120, sheet.LEFT + sheet.FRAME_WIDTH, 300  # inside the first input frame
    assert len(image.crop(top).getcolors(1 << 24)) > 1000, "the frames are not cut to a palette"


def test_a_sheet_whose_frames_fit_says_nothing_of_colours(tmp_path, capsys):
    # Flat frames compress well, so the sheet fits in full colour. (The test disc's grain does not: its sheet is cut to
    # 64 colours a row.)
    frames = [np.full((120, 160, 3), 40 + 10 * k, dtype=np.uint8) for k in range(12)]
    io.write_video(tmp_path / "flat.mp4", frames, 12)
    status, text, _ = run(capsys, "inspect", str(tmp_path / "flat.mp4"), "--against", str(tmp_path / "flat.mp4"), "-o", str(tmp_path / "s.png"))
    assert status == 0 and "colours a row" not in text
    assert Image.open(tmp_path / "s.png").mode == "RGB"
