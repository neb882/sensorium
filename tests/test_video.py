"""Video files in and out. They need `ffmpeg` and `ffprobe`, and these tests do not skip without them: a machine
that cannot run them should fail, and CI installs them if the runner has none (.github/workflows/test.yml).

No hash of encoded video is kept, because its bytes depend on the `ffmpeg` build. What is compared is decoded
pixels, within what encoding loses."""

import os
import shutil
import subprocess

import numpy as np
import pytest

import json

from conftest import ROOT, Flash, profile_data, use
from sensorium import io, synth
from sensorium.cli import main
from sensorium.profile import load_profile
from sensorium.render import render

EXAMPLE = str(ROOT / "tests/profiles/example.json")


def mean_difference(a, b):
    return float(np.mean(np.abs(a.astype(np.int16) - b.astype(np.int16))))


def test_ffmpeg_is_here():
    # The video tests below are the only check on video, so a machine without ffmpeg fails here by name.
    io.check_ffmpeg()


@pytest.mark.parametrize("extension", [".mp4", ".mov", ".mkv"])
def test_a_clip_written_and_read_back_keeps_its_frames_size_and_rate(tmp_path, extension):
    source = synth.disc()
    path = tmp_path / f"disc{extension}"
    done = io.write_video(path, source, 24)
    assert (done.frames, done.width, done.height, done.padded) == (24, 160, 120, False)
    info = io.probe_video(path)
    assert (info.width, info.height, info.has_sound) == (160, 120, False)
    assert abs(info.fps - 24) < 0.01
    back = list(io.read_video(path, info))
    assert len(back) == len(source)
    for number, (a, b) in enumerate(zip(source, back)):
        assert a.shape == b.shape and b.dtype == np.uint8
        assert mean_difference(a, b) < 3, f"frame {number}"


def test_a_webm_file_is_written_and_read_back(tmp_path):
    source = synth.disc(frames=6)
    path = tmp_path / "disc.webm"
    assert io.write_video(path, source, 12).frames == 6
    back = list(io.read_video(path))
    assert len(back) == 6 and back[0].shape == source[0].shape
    assert all(mean_difference(a, b) < 3 for a, b in zip(source, back))


def test_a_frame_rate_that_is_not_a_whole_number_survives(tmp_path):
    path = tmp_path / "ntsc.mp4"
    io.write_video(path, synth.disc(frames=8), 30000 / 1001)
    assert abs(io.probe_video(path).fps - 30000 / 1001) < 0.01


def test_an_odd_size_is_padded_by_one_pixel_and_the_clip_reads_back(tmp_path):
    source = [frame[:, :159] for frame in synth.disc(frames=6)]
    path = tmp_path / "odd.mp4"
    done = io.write_video(path, source, 24)
    assert (done.width, done.height, done.padded) == (160, 120, True)
    back = list(io.read_video(path))
    assert len(back) == 6 and back[0].shape == (120, 160, 3)
    assert all(mean_difference(a, b[:, :159]) < 3 for a, b in zip(source, back))
    # An odd height too, and one dimension odd while the other is even.
    tall = [frame[:119] for frame in synth.disc(frames=4)]
    assert io.write_video(path, tall, 24) == io.VideoWritten(4, 160, 120, True)
    assert next(io.read_video(path)).shape == (120, 160, 3)


def test_the_command_says_when_it_pads(tmp_path, capsys):
    source = tmp_path / "in"
    assert main(["synth", "disc", str(source)]) == 0
    for frame_path in io.frame_paths(source):  # make the pictures odd in width
        io.write_image(frame_path, io.read_image(frame_path)[:, :159])
    assert main(["render", str(source), "-o", str(tmp_path / "odd.mp4"), "-p", EXAMPLE, "-i", "0", "--fps", "24"]) == 0
    assert "padded by one pixel to 160 by 120" in capsys.readouterr().out


def test_video_in_and_folder_out_gives_what_the_library_renders_from_the_decoded_frames(tmp_path, capsys):
    clip, target = tmp_path / "disc.mp4", tmp_path / "out"
    io.write_video(clip, synth.disc(), 24)
    decoded = list(io.read_video(clip))
    assert main(["render", str(clip), "-o", str(target), "-p", EXAMPLE, "-i", "1", "--seed", "3"]) == 0
    expected = list(render(decoded, load_profile(EXAMPLE), 1, seed=3, fps=io.probe_video(clip).fps))
    written = io.frame_paths(target)
    assert [p.name for p in written] == [f"{n:04d}.png" for n in range(24)]
    assert all(np.array_equal(io.read_image(p), e) for p, e in zip(written, expected))
    assert "24 frames written" in capsys.readouterr().out


def test_the_seed_and_the_frame_rate_of_a_clip_reach_the_effects_as_they_do_from_the_library(tmp_path, stand_ins):
    profile = tmp_path / "made-up.json"
    profile.write_text(json.dumps(profile_data(use("test-flash", depth=[[0, 0], [1, 0.5]]))))
    clip = tmp_path / "disc.mp4"
    io.write_video(clip, synth.disc(frames=6), 25)
    decoded = list(io.read_video(clip))
    expected = list(render(decoded, load_profile(profile), 1, seed=9, fps=25, allow_flicker=True))
    wanted, Flash.seen = Flash.seen, []
    arguments = ["render", str(clip), "-p", str(profile), "-i", "1", "--seed", "9", "--allow-flicker"]
    assert main([*arguments, "-o", str(tmp_path / "out")]) == 0
    assert Flash.seen == wanted and len(wanted) == 6
    assert wanted[1][0].seconds == pytest.approx(1 / 25) and wanted[1][1] == 25
    assert all(np.array_equal(io.read_image(p), e) for p, e in zip(io.frame_paths(tmp_path / "out"), expected))
    # The same through a video file out.
    Flash.seen = []
    assert main([*arguments, "-o", str(tmp_path / "out.mp4")]) == 0
    assert Flash.seen == wanted


def test_fps_given_on_the_command_line_beats_the_files(tmp_path):
    clip = tmp_path / "disc.mp4"
    io.write_video(clip, synth.disc(frames=6), 24)
    target = tmp_path / "slow.mp4"
    assert main(["render", str(clip), "-o", str(target), "-p", EXAMPLE, "-i", "0.5", "--fps", "10"]) == 0
    assert abs(io.probe_video(target).fps - 10) < 0.01


def test_video_in_and_video_out_keeps_the_frame_count_and_drops_the_sound_when_asked(tmp_path, capsys):
    plain, clip, target = tmp_path / "plain.mp4", tmp_path / "with-sound.mp4", tmp_path / "out.mp4"
    io.write_video(plain, synth.disc(frames=12), 24)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(plain), "-f", "lavfi", "-i", "sine=duration=0.5", "-c:v", "copy",
         "-c:a", "aac", "-shortest", str(clip)],
        check=True,
    )
    assert io.probe_video(clip).has_sound
    capsys.readouterr()
    assert main(["render", str(clip), "-o", str(target), "-p", EXAMPLE, "-i", "0.5", "--no-sound"]) == 0
    assert "the sound of the input is dropped" in capsys.readouterr().out
    info = io.probe_video(target)
    assert not info.has_sound and abs(info.fps - 24) < 0.01
    assert len(list(io.read_video(target))) == len(list(io.read_video(clip)))
    # A clip with no sound does not say it.
    assert main(["render", str(plain), "-o", str(target), "-p", EXAMPLE, "-i", "0.5"]) == 0
    assert "sound" not in capsys.readouterr().out


def test_a_folder_in_and_video_out_needs_its_frame_rate_and_writes_a_clip(tmp_path, capsys):
    source, target = tmp_path / "in", tmp_path / "out.mp4"
    assert main(["synth", "disc", str(source)]) == 0
    with pytest.raises(SystemExit, match="--fps"):
        main(["render", str(source), "-o", str(target), "-p", EXAMPLE, "-i", "1"])
    assert main(["render", str(source), "-o", str(target), "-p", EXAMPLE, "-i", "1", "--fps", "24"]) == 0
    assert len(list(io.read_video(target))) == 24


def test_a_single_picture_cannot_be_written_as_a_video(tmp_path):
    picture = tmp_path / "in.png"
    io.write_image(picture, synth.scene())
    with pytest.raises(SystemExit, match="video"):
        main(["render", str(picture), "-o", str(tmp_path / "out.mp4"), "-p", EXAMPLE, "-i", "1"])


def test_the_output_may_not_overwrite_the_input(tmp_path):
    clip = tmp_path / "disc.mp4"
    io.write_video(clip, synth.disc(frames=4), 24)
    before = clip.read_bytes()
    with pytest.raises(SystemExit, match="overwrite"):
        main(["render", str(clip), "-o", str(clip), "-p", EXAMPLE, "-i", "1"])
    assert clip.read_bytes() == before


def test_a_file_that_is_not_a_video_ends_with_status_2(tmp_path, capsys):
    bad, missing = tmp_path / "bad.mp4", tmp_path / "missing.mp4"
    bad.write_bytes(b"this is not a video")
    for source in (bad, missing):
        assert main(["render", str(source), "-o", str(tmp_path / "out"), "-p", EXAMPLE, "-i", "1"]) == 2
        assert "error:" in capsys.readouterr().err


def test_without_ffmpeg_the_command_ends_with_status_2_and_names_it(tmp_path, monkeypatch, capsys):
    clip = tmp_path / "disc.mp4"
    io.write_video(clip, synth.disc(frames=4), 24)
    nothing = tmp_path / "empty"
    nothing.mkdir()
    monkeypatch.setenv("PATH", str(nothing))
    assert shutil.which("ffmpeg") is None
    for arguments in (
        [str(clip), "-o", str(tmp_path / "out")],  # video in
        [str(tmp_path / "frames"), "-o", str(tmp_path / "out.mp4"), "--fps", "24"],  # video out
    ):
        assert main(["render", *arguments, "-p", EXAMPLE, "-i", "1"]) == 2
        error = capsys.readouterr().err
        assert error.startswith("error:") and "ffmpeg" in error
    # With ffmpeg but no ffprobe, the missing tool is named. Write a tiny stub instead of a symlink, since
    # Windows refuses os.symlink without elevated rights.
    only_ffmpeg = tmp_path / "only"
    only_ffmpeg.mkdir()
    if os.name == "nt":
        stub = only_ffmpeg / "ffmpeg.cmd"
        stub.write_text("@echo off\r\nexit /b 0\r\n", encoding="ascii")
    else:
        stub = only_ffmpeg / "ffmpeg"
        stub.write_text("#!/bin/sh\nexit 0\n", encoding="ascii")
        stub.chmod(0o755)
    monkeypatch.setenv("PATH", str(only_ffmpeg))
    assert shutil.which("ffmpeg") is not None and shutil.which("ffprobe") is None
    assert main(["render", str(clip), "-o", str(tmp_path / "out"), "-p", EXAMPLE, "-i", "1"]) == 2
    assert "ffprobe" in capsys.readouterr().err


def test_pictures_and_folders_need_no_ffmpeg(tmp_path, monkeypatch):
    source, target = tmp_path / "in.png", tmp_path / "out.png"
    io.write_image(source, synth.scene())
    nothing = tmp_path / "empty"
    nothing.mkdir()
    monkeypatch.setenv("PATH", str(nothing))
    assert main(["render", str(source), "-o", str(target), "-p", EXAMPLE, "-i", "0.5"]) == 0


def test_closing_a_reader_early_stops_ffmpeg(tmp_path):
    clip = tmp_path / "disc.mp4"
    io.write_video(clip, synth.disc(frames=12), 24)
    frames = io.read_video(clip)
    next(frames)
    frames.close()  # must return, with the child process gone, and not hang
    assert list(io.read_video(clip))
