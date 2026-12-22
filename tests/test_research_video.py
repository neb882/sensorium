"""The research scripts that write video count its flashing first (FL-04).

`docs/research/geometry/maze_try.py` and `docs/research/geometry/cortex_try2.py` write a folder of frames and can
encode it with ffmpeg. Each counts the frames ffmpeg will read with `sensorium.flash.measure` before ffmpeg runs,
warns of a clip over the limit and writes it all the same (FL-07), and refuses a frame folder that already holds
files. A scan of `docs/research/` and `tools/` fails when a Python file that calls ffmpeg is on neither list below.
It needs ffmpeg and does not skip without it."""

import importlib.util
import re
import subprocess

import numpy as np
import pytest
from conftest import ROOT
from PIL import Image

from sensorium import flash

# Scripts that write video, and count it before ffmpeg encodes it: each is run by the tests below.
COUNTED = {
    "docs/research/geometry/maze_try.py": "encodes --clip into --mp4",
    "docs/research/geometry/cortex_try2.py": "encodes --clip into --mp4",
}

# Counts its frames too, and refuses a clip over the limit, since what it writes plays with no warning. Its own tests are below.
COUNTED_AND_HELD = {"tools/readme_hero.py": "writes the README's opening animation"}

# Scripts that call ffmpeg, or name it, and write no video: they read video or sound, or write only sound.
WRITE_NO_VIDEO = {
    "tools/frame_stats.py": "reads a video's frames through ffmpeg and prints figures",
    "tools/spectrum.py": "reads a file's sound through sensorium.io.read_sound",
    "tools/sound_try.py": "reads a file's sound through ffmpeg and writes a .wav sound",
    "tools/warp_pair.py": "names ffmpeg in its docstring, to say how its raw input frames are made",
}

# What marks a script as one that calls ffmpeg: by name, or through sensorium.io's readers and writer, or another
# video writer.
CALLS_FFMPEG = re.compile(r"ffmpeg|write_video|read_video|read_sound|VideoWriter|imageio")
LEFT_OUT = {".claude", ".venv", "node_modules"}


def load(relative):
    name = "research_" + relative.replace("/", "_").removesuffix(".py")
    spec = importlib.util.spec_from_file_location(name, ROOT / relative)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def picture(path):
    """A small picture with an even width and height, of its own: a smooth ramp."""
    rows, cols = np.indices((36, 64))
    level = (rows * 3 + cols * 2).astype(np.uint8)
    Image.fromarray(np.stack([level, 255 - level, level // 2], axis=-1), "RGB").save(path)
    return path


def maze(tmp_path, clip, video, fps):
    return ["--source", str(picture(tmp_path / "source.png")), "--clip", str(clip), "--mp4", str(video), "--fps", str(fps), "--seconds", "0.5"]


def cortex(tmp_path, clip, video, fps):
    return ["--height", "36", "--clip", str(clip), "--mp4", str(video), "--fps", str(fps), "--seconds", "0.5"]


SCRIPTS = [("docs/research/geometry/maze_try.py", maze), ("docs/research/geometry/cortex_try2.py", cortex)]
IDS = ["maze", "cortex"]


def frame_files(folder):
    return sorted(p for p in folder.iterdir() if p.suffix == ".png")


@pytest.mark.parametrize(("script", "arguments"), SCRIPTS, ids=IDS)
def test_a_clip_counted_over_the_limit_is_encoded_with_a_warning_and_the_script_ends_with_0(tmp_path, monkeypatch, capsys, script, arguments):
    module = load(script)
    seen = []

    def over(frames, fps):
        frames = list(frames)
        seen.append((len(frames), fps, frames))
        return flash.FlashCount(len(frames), worst_area=4.0, worst_area_at=0.0, worst_block=4.0, worst_block_at=0.0, worst_share=1.0, worst_share_at=0.0, whole_frame=4.0, over=True, over_area=True)

    monkeypatch.setattr(flash, "measure", over)
    clip, video = tmp_path / "clip", tmp_path / "videos" / "out.mp4"
    assert module.main(arguments(tmp_path, clip, video, 6)) == 0
    assert video.is_file() and video.stat().st_size > 0
    files = frame_files(clip)
    ((count, fps, frames),) = seen
    # 0.5 seconds at 6 frames a second: the --fps given, and every frame the clip has, as the files ffmpeg would read.
    assert fps == 6 and count == len(files) == 3
    assert all(np.array_equal(frame, np.asarray(Image.open(path).convert("RGB"))) for frame, path in zip(frames, files))
    seen_out = capsys.readouterr()
    assert "the most flashes any one block makes in a second is 4.0; the whole frame 4.0; the limit is 3 (over it)" in seen_out.out
    assert f"warning: {video} flashes over the limit; it is written all the same" in seen_out.err and "not encoded" not in seen_out.err


@pytest.mark.parametrize(("script", "arguments"), SCRIPTS, ids=IDS)
def test_calm_frames_are_counted_and_the_video_is_written(tmp_path, capsys, script, arguments):
    module = load(script)
    clip, video = tmp_path / "clip", tmp_path / "videos" / "out.mp4"
    assert module.main(arguments(tmp_path, clip, video, 8)) == 0
    assert video.is_file() and video.stat().st_size > 0
    files = frame_files(clip)
    assert len(files) == 4
    expected = flash.measure((np.asarray(Image.open(p).convert("RGB")) for p in files), 8)
    assert not expected.over and not expected.over_area
    assert f"flashing counted in the 4 frames to be encoded at 8 a second: the most flashes any one block makes in a second is {expected.worst_block:.1f}" in capsys.readouterr().out


@pytest.mark.parametrize("stray", ["file in the folder", "file under the name"])
@pytest.mark.parametrize(("script", "arguments"), SCRIPTS, ids=IDS)
def test_a_clip_folder_that_holds_a_file_is_refused_and_no_video_is_written(tmp_path, monkeypatch, capsys, script, arguments, stray):
    module = load(script)

    def never(frames, fps):
        raise AssertionError("a refused clip was counted")

    monkeypatch.setattr(flash, "measure", never)
    clip, video = tmp_path / "clip", tmp_path / "out.mp4"
    if stray == "file in the folder":
        clip.mkdir()
        (clip / "stray.png").write_bytes(b"left by an earlier run")
        before = sorted(p.name for p in clip.iterdir())
    else:
        clip.write_bytes(b"a file of mine")
    assert module.main(arguments(tmp_path, clip, video, 8)) == 2
    assert not video.exists()
    if stray == "file in the folder":
        assert sorted(p.name for p in clip.iterdir()) == before
        assert "is a folder that already holds files" in capsys.readouterr().err
    else:
        assert clip.read_bytes() == b"a file of mine"
        assert "is a file" in capsys.readouterr().err


@pytest.mark.parametrize("flashes", [False, True], ids=["calm", "flashing"])
def test_the_readmes_animation_is_written_when_calm_and_refused_when_it_flashes(tmp_path, capsys, flashes):
    module = load("tools/readme_hero.py")
    # 2 seconds at 30 a second. The drawn side is grey, or black and white by turns in the frames that are kept: one in four.
    # At 7.5 a second that is 3.75 flashes in each.
    drawn = tmp_path / "drawn"
    drawn.mkdir()
    for number in range(60):
        level = 255 * (number // module.EVERY % 2) if flashes else 128
        Image.new("RGB", (64, 36), (level,) * 3).save(drawn / f"{number:05d}.png")
    cut = tmp_path / "cut.mkv"
    made = ["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "color=gray:s=64x36:r=30:d=2", "-c:v", "ffv1", str(cut)]
    subprocess.run(made, check=True)
    out = tmp_path / "hero.webp"
    assert module.main(cut, drawn, out) == (1 if flashes else 0)
    said = capsys.readouterr()
    assert out.exists() is not flashes
    if flashes:
        assert "is not written" in said.err
    else:
        with Image.open(out) as animation:
            assert animation.n_frames >= 1 and animation.size == (2 * module.PANE[0] + module.GAP, module.PANE[1])


def python_files(folder):
    for path in sorted(folder.rglob("*.py")):
        if not LEFT_OUT.intersection(path.relative_to(ROOT).parts):
            yield path


def test_every_research_or_tool_script_that_calls_ffmpeg_is_counted_or_writes_no_video():
    found = {
        str(path.relative_to(ROOT).as_posix())
        for folder in (ROOT / "docs/research", ROOT / "tools")
        for path in python_files(folder)
        if CALLS_FFMPEG.search(path.read_text(encoding="utf8"))
    }
    listed = COUNTED.keys() | COUNTED_AND_HELD.keys() | WRITE_NO_VIDEO.keys()
    unlisted = sorted(found - listed)
    assert not unlisted, (
        f"{unlisted} call ffmpeg and are on neither list in tests/test_research_video.py. A script that writes video counts "
        "its frames with sensorium.flash.measure before it encodes them, as maze_try.py does, and goes on COUNTED with a test; "
        "one that writes no video goes on WRITE_NO_VIDEO with what it does"
    )
    assert not COUNTED.keys() & WRITE_NO_VIDEO.keys()
    # A listed script that is gone, or no longer calls ffmpeg, leaves a list that says more than it holds.
    assert sorted(listed - found) == []
    assert sorted(COUNTED) == sorted(script for script, _ in SCRIPTS)
