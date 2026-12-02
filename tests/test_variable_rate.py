"""Video files whose frames are not evenly spaced, as many phone recordings are (IO-02). They need `ffmpeg` and
`ffprobe`, and these tests do not skip without them.

Such a file says one rate (`r_frame_rate`) and averages another (`avg_frame_rate`). Read without a rate, ffmpeg
gave its frames at the first, repeating frames to fill the gaps, while sensorium wrote them at the second: a clip
of 60 frames over 3.93 seconds came out as 118 frames over 7.74 seconds, beside its sound of 3.92 seconds.
`read_video` now reads at the average rate through ffmpeg's `fps` filter. The lengths here are taken from
`ffprobe`, not from frames over rate."""

import json
import subprocess
from fractions import Fraction

import numpy as np
import pytest

from conftest import ROOT
from sensorium import io, synth
from sensorium.cli import main

EXAMPLE = str(ROOT / "tests/profiles/example.json")
KEEP = r"select='lt(mod(n\,4)\,2)'"  # keeps 2 of every 4 frames: two frames, a gap of two, and so on
UNEVEN = "not evenly spaced"


def probe(path, stream, entries, count=False):
    """One stream's entries as ffprobe gives them, as strings."""
    done = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", stream, *(["-count_packets"] if count else []),
         "-show_entries", f"stream={entries}", "-of", "json", str(path)],
        capture_output=True, text=True, check=True,
    )
    return json.loads(done.stdout)["streams"][0]


def packet_times(path):
    """The times of the picture's packets, in seconds, in the order they are shown."""
    done = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "packet=pts_time", "-of", "csv=p=0", str(path)],
        capture_output=True, text=True, check=True,
    )
    return sorted(float(line.strip().rstrip(",")) for line in done.stdout.split() if line.strip())


def uneven_clip(path):
    """The case of the order: 60 frames over 3.93 seconds, said to be 30 a second, with 3.92 seconds of AAC sound."""
    subprocess.run(
        ["ffmpeg", "-v", "error", "-nostdin", "-y", "-f", "lavfi", "-i", "testsrc=size=320x180:rate=30:duration=4",
         "-f", "lavfi", "-i", "sine=duration=3.92", "-map", "0:v", "-map", "1:a", "-vf", KEEP, "-fps_mode", "vfr",
         "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", str(path)],
        check=True,
    )
    return path


def assert_uneven(path, packets):
    """The file is of the kind this order is about, so that no test here can pass on an even file."""
    stream = probe(path, "v:0", "r_frame_rate,avg_frame_rate,nb_read_packets", count=True)
    assert int(stream["nb_read_packets"]) == packets
    assert Fraction(stream["r_frame_rate"]) != Fraction(stream["avg_frame_rate"])
    return Fraction(stream["avg_frame_rate"])


def test_an_uneven_clip_at_intensity_0_keeps_its_frames_and_its_length_beside_its_sound(tmp_path):
    source = uneven_clip(tmp_path / "vfr.mp4")
    rate = assert_uneven(source, 60)
    target = tmp_path / "out.mp4"
    assert main(["render", str(source), "-p", EXAMPLE, "-i", "0", "-o", str(target)]) == 0
    picture = probe(target, "v:0", "duration,nb_read_packets", count=True)
    sound = probe(target, "a:0", "duration")
    assert int(picture["nb_read_packets"]) == 60  # 118 before IO-02
    wanted = float(probe(source, "v:0", "duration")["duration"])
    assert abs(float(picture["duration"]) - wanted) <= 1 / rate  # 3.933 and 3.933; 7.736 before
    assert abs(float(sound["duration"]) - float(picture["duration"])) <= 0.1  # 3.92 beside 3.933; 3.92 beside 7.736 before


def grey_clip(path, count=120, fps=30):
    """`count` flat grey frames at `fps`, frame `j` at the level `16 + 12 * (j % 18)`, of which 2 of every 4 are kept,
    at their own times, as H.264 in `.mp4`. Returns the levels of the frames kept, in order."""
    levels = [16 + 12 * (j % 18) for j in range(count)]
    frames = b"".join(np.full((90, 160, 3), level, np.uint8).tobytes() for level in levels)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-nostdin", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "160x90",
         "-framerate", str(fps), "-i", "-", "-vf", KEEP, "-fps_mode", "vfr", "-c:v", "libx264", "-pix_fmt", "yuv420p",
         str(path)],
        input=frames, check=True,
    )
    return [level for j, level in enumerate(levels) if j % 4 < 2]


def expected_levels(path, kept):
    """The level of each frame `read_video` should give: output frame `k` is the last kept frame whose time is
    strictly below `(k + 0.5)` ticks after the first, the tick being one over the average rate. This is the rule
    of the `fps` filter's default rounding."""
    times = packet_times(path)
    assert len(times) == len(kept)
    tick = 1 / float(Fraction(probe(path, "v:0", "avg_frame_rate")["avg_frame_rate"]))
    wanted = []
    for k in range(len(kept)):
        before = [i for i, t in enumerate(times) if t - times[0] < (k + 0.5) * tick]
        wanted.append(kept[before[-1]])
    return wanted


def test_each_frame_read_from_an_uneven_clip_is_the_one_shown_at_its_moment(tmp_path):
    clip = tmp_path / "grey.mp4"
    kept = grey_clip(clip)
    assert_uneven(clip, 60)
    wanted = expected_levels(clip, kept)
    read = [float(frame.mean()) for frame in io.read_video(clip)]
    assert len(read) == 60
    worst = max(abs(a - b) for a, b in zip(read, wanted))
    assert worst <= 2.5, f"a frame is {worst:.2f} levels from the frame of its moment"
    # The same through the command line at intensity 0 and back.
    target = tmp_path / "out.mp4"
    assert main(["render", str(clip), "-p", EXAMPLE, "-i", "0", "-o", str(target)]) == 0
    back = [float(frame.mean()) for frame in io.read_video(target)]
    assert len(back) == 60
    worst = max(abs(a - b) for a, b in zip(back, wanted))
    assert worst <= 2.5, f"a frame written and read back is {worst:.2f} levels from the frame of its moment"


def read_video_before(path, info):
    """`io.read_video` as it was before IO-02: ffmpeg asked for raw frames with no rate."""
    done = subprocess.run(
        ["ffmpeg", "-v", "error", "-nostdin", "-i", str(path), "-map", "0:v:0", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        capture_output=True, check=True,
    )
    return np.frombuffer(done.stdout, dtype=np.uint8).reshape(-1, info.height, info.width, 3)


@pytest.mark.parametrize("extension", [".mp4", ".mkv", ".webm"])
@pytest.mark.parametrize("fps", [24, 30000 / 1001])
@pytest.mark.parametrize("frames", [1, 12])
def test_an_evenly_spaced_clip_gives_the_frames_it_gave_before(tmp_path, extension, fps, frames):
    # A guard against a change in what was right. It cannot fail if read_video did nothing new: the tests above can.
    clip = tmp_path / f"disc{extension}"
    io.write_video(clip, synth.disc(frames=frames), fps)
    info = io.probe_video(clip)
    assert not info.uneven
    before = read_video_before(clip, info)
    now = np.stack(list(io.read_video(clip, info)))
    assert len(before) == frames
    assert now.shape == before.shape and np.array_equal(now, before)


def test_the_rates_of_an_uneven_and_an_even_file(tmp_path):
    info = io.probe_video(uneven_clip(tmp_path / "vfr.mp4"))
    assert info.nominal_fps == 30 and info.fps == pytest.approx(900 / 59) and info.uneven
    even = tmp_path / "even.mp4"
    io.write_video(even, synth.disc(frames=4), 30000 / 1001)
    info = io.probe_video(even)
    assert info.nominal_fps == pytest.approx(30000 / 1001) and not info.uneven


def test_render_and_flash_say_when_the_frames_are_uneven_and_not_otherwise(tmp_path, capsys):
    uneven = uneven_clip(tmp_path / "vfr.mp4")
    even = tmp_path / "even.mp4"
    io.write_video(even, synth.disc(frames=6), 24)
    capsys.readouterr()
    for extra in ([], ["--fps", "10"]):
        assert main(["render", str(uneven), "-p", EXAMPLE, "-i", "0", "-o", str(tmp_path / "out.mp4"), *extra]) == 0
        line = next(l for l in capsys.readouterr().out.splitlines() if UNEVEN in l)
        assert "15.254 frames a second" in line and "30 frames a second" in line and "sound" not in line
    assert main(["flash", str(uneven)]) == 0
    assert UNEVEN in capsys.readouterr().out
    assert main(["render", str(even), "-p", EXAMPLE, "-i", "0", "-o", str(tmp_path / "out.mp4")]) == 0
    assert UNEVEN not in capsys.readouterr().out
    assert main(["flash", str(even)]) == 0
    assert UNEVEN not in capsys.readouterr().out
