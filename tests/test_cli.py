"""The command line, run as a person would run it."""

import numpy as np
import pytest

from conftest import ROOT
from sensorium import io, synth
from sensorium.cli import main
from sensorium.profile import load_profile
from sensorium.render import render

EXAMPLE = str(ROOT / "tests/profiles/example.json")


def test_render_writes_what_the_library_renders(tmp_path, capsys):
    source, target = tmp_path / "in.png", tmp_path / "out.png"
    assert main(["synth", "scene", str(source)]) == 0
    assert np.array_equal(io.read_image(source), synth.scene())
    assert main(["render", str(source), "-o", str(target), "-p", EXAMPLE, "-i", "0.5", "--seed", "4"]) == 0
    (expected,) = render([synth.scene()], load_profile(EXAMPLE), 0.5, seed=4)
    assert np.array_equal(io.read_image(target), expected)


def test_a_folder_of_frames_is_rendered_frame_by_frame_and_needs_a_frame_rate(tmp_path, capsys):
    source, target = tmp_path / "clip", tmp_path / "out"
    assert main(["synth", "disc", str(source)]) == 0
    try:
        main(["render", str(source), "-o", str(target), "-p", EXAMPLE, "-i", "1"])
        raise AssertionError("a clip rendered without --fps")
    except SystemExit as stop:
        assert "--fps" in str(stop)
    assert main(["render", str(source), "-o", str(target), "-p", EXAMPLE, "-i", "1", "--fps", "24"]) == 0
    expected = list(render(synth.disc(), load_profile(EXAMPLE), 1, fps=24))
    written = io.frame_paths(target)
    assert [p.name for p in written] == [p.name for p in io.frame_paths(source)]
    assert all(np.array_equal(io.read_image(p), e) for p, e in zip(written, expected))


def test_a_picture_with_transparency_or_a_palette_is_read_as_plain_rgb(tmp_path):
    from PIL import Image

    Image.fromarray(synth.chart()).convert("RGBA").save(tmp_path / "a.png")
    assert np.array_equal(io.read_image(tmp_path / "a.png"), synth.chart())
    Image.new("P", (3, 2)).save(tmp_path / "p.png")
    assert io.read_image(tmp_path / "p.png").shape == (2, 3, 3)


def test_a_bad_profile_or_a_missing_file_ends_with_the_reason_and_status_2(tmp_path, capsys):
    bad = tmp_path / "bad.json"
    bad.write_text('{"format": 1}', encoding="utf8")
    assert main(["check", str(bad)]) == 2
    assert "missing key" in capsys.readouterr().err
    assert main(["render", str(tmp_path / "none.png"), "-o", str(tmp_path / "o.png"), "-p", EXAMPLE, "-i", "1"]) == 2
    assert main(["render", str(tmp_path / "none.png"), "-o", str(tmp_path / "o.png"), "-p", EXAMPLE, "-i", "3"]) == 2


def test_check_and_effects_say_what_is_there(capsys):
    assert main(["check", EXAMPLE]) == 0
    assert "ok (test, 1 effects)" in capsys.readouterr().out
    assert main(["effects"]) == 0
    out = capsys.readouterr().out
    assert "colour-enhancement" in out and "vividness: 0.0 to 2.0" in out
    assert "https://effectindex.com/effects/colour-enhancement" in out
    assert "period: 2.0 to 30.0, default 4.0 (character, steady)" in out
    assert "swell: 0.0 to 1.0, default 0.0 (character)." in out


def test_effects_json_lists_each_effect_by_name_with_its_parameters(capsys):
    import json

    assert main(["effects", "--json"]) == 0
    listed = json.loads(capsys.readouterr().out)
    assert [item["name"] for item in listed] == sorted(item["name"] for item in listed)
    colour = next(item for item in listed if item["name"] == "colour-enhancement")
    assert colour["built_to"] == "https://effectindex.com/effects/colour-enhancement"
    assert colour["flicker"] is False
    (vividness,) = colour["params"]
    assert (vividness["name"], vividness["low"], vividness["high"], vividness["default"], vividness["strength"]) == (
        "vividness", 0.0, 2.0, 0.0, True,
    )
    assert vividness["does"].startswith("A colour far from")


def test_opting_in_to_flicker_prints_the_warning(tmp_path, capsys):
    source = tmp_path / "in.png"
    main(["synth", "chart", str(source)])
    main(["render", str(source), "-o", str(tmp_path / "o.png"), "-p", EXAMPLE, "-i", "1", "--allow-flicker"])
    assert "seizures" in capsys.readouterr().err


def test_rise_on_a_folder_of_frames_gives_the_librarys_frames(tmp_path):
    source, target = tmp_path / "clip", tmp_path / "out"
    assert main(["synth", "disc", str(source)]) == 0
    assert main(["render", str(source), "-o", str(target), "-p", EXAMPLE, "-i", "1", "--fps", "24", "--rise", "0.5"]) == 0
    expected = list(render(synth.disc(), load_profile(EXAMPLE), 1, fps=24, rise=0.5))
    plain = list(render(synth.disc(), load_profile(EXAMPLE), 1, fps=24))
    written = [io.read_image(p) for p in io.frame_paths(target)]
    assert len(written) == len(expected) == 24
    assert all(np.array_equal(w, e) for w, e in zip(written, expected))
    assert not np.array_equal(written[3], plain[3]), "the rise changed nothing"


def test_rise_on_a_picture_or_below_0_ends_with_the_librarys_message_and_status_2(tmp_path, capsys):
    source = tmp_path / "in.png"
    assert main(["synth", "scene", str(source)]) == 0
    capsys.readouterr()
    assert main(["render", str(source), "-o", str(tmp_path / "o.png"), "-p", EXAMPLE, "-i", "1", "--rise", "2"]) == 2
    assert "error: a rise is over seconds, so it needs a frame rate; a still picture has none" in capsys.readouterr().err
    assert not (tmp_path / "o.png").exists()
    clip = tmp_path / "clip"
    assert main(["synth", "disc", str(clip)]) == 0
    capsys.readouterr()
    assert main(["render", str(clip), "-o", str(tmp_path / "out"), "-p", EXAMPLE, "-i", "1", "--fps", "24", "--rise", "-1"]) == 2
    assert "error: rise is a number of seconds from 0 up, not -1.0" in capsys.readouterr().err
    assert main(["render", str(source), "-o", str(tmp_path / "o.png"), "-p", EXAMPLE, "-i", "1", "--rise", "0"]) == 0


# ---------------------------------------------------------------------------------------------------------------
# sensorium flash


def toggling_frames(per_second, fps=24, seconds=2, size=(36, 64)):
    """A flat picture that goes between a dark grey and a light one, `per_second` times a second as one flash is a
    swing up and a swing down."""
    frames = []
    for i in range(fps * seconds):
        high = int(i / fps * 2 * per_second + 1e-9) % 2
        frames.append(np.full((*size, 3), 200 if high else 90, np.uint8))
    return frames


def write_folder(folder, frames):
    folder.mkdir()
    for i, frame in enumerate(frames):
        io.write_image(folder / f"{i:04d}.png", frame)


def test_flash_on_a_folder_prints_the_count_measure_gives_and_ends_with_0_on_a_still_one(tmp_path, capsys):
    from sensorium import flash

    frames = toggling_frames(2)
    write_folder(tmp_path / "clip", frames)
    result = flash.measure(frames, 24)
    assert result.worst_block == 2.0 and not result.over
    assert main(["flash", str(tmp_path / "clip"), "--fps", "24"]) == 0
    out = capsys.readouterr().out
    assert f"{result.frames} frames at 24 frames a second" in out
    lines = out.splitlines()
    # The worst window comes first, after the frames.
    assert lines[1].startswith("most flashes a quarter of any window makes in a second (a window is 6 by 6 blocks") and lines[1].endswith(": 2.0, in the second from 0.04 s")
    assert "most flashes any one block makes in a second: 2.0" in out
    assert "most flashes of the whole frame in a second: 2.0" in out
    assert "largest share of blocks with more than 3 flashes in one second: 0.0%" in out
    assert "over the limit" not in out
    write_folder(tmp_path / "still", [np.full((36, 64, 3), 128, np.uint8)] * 48)
    assert main(["flash", str(tmp_path / "still"), "--fps", "24"]) == 0
    assert "most flashes any one block makes in a second: 0.0" in capsys.readouterr().out


def test_flash_ends_with_1_and_the_over_the_limit_line_on_a_folder_that_flashes_6_times_a_second(tmp_path, capsys):
    from sensorium import flash

    frames = toggling_frames(6)
    write_folder(tmp_path / "clip", frames)
    result = flash.measure(frames, 24)
    assert result.over and result.over_area and result.worst_block == 6.0
    assert main(["flash", str(tmp_path / "clip"), "--fps", "24"]) == 1
    lines = capsys.readouterr().out.strip().splitlines()
    assert lines[-1].startswith("over the limit: a quarter of a window") and "6.0 flashes" in lines[-1]
    assert "most flashes any one block makes in a second: 6.0" in "\n".join(lines)
    assert "largest share of blocks with more than 3 flashes in one second: 100.0%" in "\n".join(lines)


def blocks_toggle(blocks, per_second=5, fps=24, seconds=2):
    """A still grey 128 frame of 36 by 64 (blocks of 2 by 2 pixels) in which the blocks (row, column) go between 90 and
    200 `per_second` times a second."""
    frames = []
    for i in range(fps * seconds):
        frame = np.full((36, 64, 3), 128, np.uint8)
        for r, c in blocks:
            frame[2 * r : 2 * r + 2, 2 * c : 2 * c + 2] = 200 if int(i / fps * 2 * per_second + 1e-9) % 2 else 90
        frames.append(frame)
    return frames


EIGHT = [(r, c) for r in range(3, 5) for c in range(4, 8)]  # two rows of four, inside one window
NINE = EIGHT + [(3, 8)]  # and one more beside them: inside one window of 6 by 6
SPREAD = EIGHT + [(3, 10)]  # and one more 6 columns from the first: no window holds 9


@pytest.mark.parametrize(
    "blocks, status",
    [([(9, 16)], 0), (EIGHT, 0), (SPREAD, 0), (NINE, 1)],
    ids=["one block", "8 in a window", "9 spread", "9 in a window"],
)
def test_flash_ends_with_1_only_when_a_quarter_of_a_window_flashes_more_than_3_times_a_second(tmp_path, capsys, blocks, status):
    write_folder(tmp_path / "clip", blocks_toggle(blocks))
    assert main(["flash", str(tmp_path / "clip"), "--fps", "24"]) == status
    out = capsys.readouterr().out
    assert "most flashes any one block makes in a second: 5.0" in out
    assert out.strip().splitlines()[-1].startswith("over the limit:" if status else "within the limit:")


def test_flash_ends_with_1_when_the_share_rule_alone_breaks(tmp_path, capsys, monkeypatch):
    from sensorium import flash

    write_folder(tmp_path / "clip", toggling_frames(2))
    shared = flash.FlashCount(48, worst_area=3.0, worst_area_at=0.0, worst_block=4.0, worst_block_at=0.0, worst_share=0.3, worst_share_at=0.5, whole_frame=2.0, over=False, over_area=True)
    monkeypatch.setattr(flash, "measure", lambda frames, fps: shared)
    assert main(["flash", str(tmp_path / "clip"), "--fps", "24"]) == 1
    last = capsys.readouterr().out.strip().splitlines()[-1]
    assert last == "over the limit: 30.0% of the blocks flash more than 3 times in the second from 0.50 s, which breaks the share rule"


def test_flash_refuses_a_folder_without_fps_a_video_with_it_and_things_that_are_not_clips(tmp_path, capsys):
    write_folder(tmp_path / "clip", toggling_frames(2))
    assert main(["flash", str(tmp_path / "clip")]) == 2
    assert "--fps" in capsys.readouterr().err
    video = tmp_path / "clip.mp4"
    io.write_video(video, iter(toggling_frames(2)), 24)
    assert main(["flash", str(video), "--fps", "24"]) == 2
    assert "--fps" in capsys.readouterr().err
    (tmp_path / "empty").mkdir()
    assert main(["flash", str(tmp_path / "empty"), "--fps", "24"]) == 2
    assert "no PNG frames" in capsys.readouterr().err
    io.write_image(tmp_path / "one.png", synth.scene())
    assert main(["flash", str(tmp_path / "one.png"), "--fps", "24"]) == 2
    assert main(["flash", str(tmp_path / "missing.mp4")]) == 2
    assert "error:" in capsys.readouterr().err


def test_flash_reads_an_mp4_at_its_own_frame_rate(tmp_path, capsys):
    from sensorium import flash

    video = tmp_path / "clip.mp4"
    frames = toggling_frames(6, fps=25)
    io.write_video(video, iter(frames), 25)
    expected = flash.measure(io.read_video(video), 25)
    assert expected.over
    assert main(["flash", str(video)]) == 1
    out = capsys.readouterr().out
    assert f"{expected.frames} frames at 25 frames a second" in out
    assert f"most flashes any one block makes in a second: {expected.worst_block:.1f}" in out
    assert out.strip().splitlines()[-1].startswith("over the limit:")
    still = tmp_path / "still.mp4"
    io.write_video(still, iter([np.full((36, 64, 3), 128, np.uint8)] * 30), 25)
    assert main(["flash", str(still)]) == 0


def test_flash_on_a_video_without_ffmpeg_ends_with_status_2_and_names_it(tmp_path, monkeypatch, capsys):
    clip = tmp_path / "clip.mp4"
    io.write_video(clip, iter(toggling_frames(2)), 24)
    nothing = tmp_path / "empty"
    nothing.mkdir()
    monkeypatch.setenv("PATH", str(nothing))
    assert main(["flash", str(clip)]) == 2
    error = capsys.readouterr().err
    assert error.startswith("error:") and "ffmpeg" in error


# ---------------------------------------------------------------------------------------------------------------
# sensorium render counts the flashing of a clip as it writes it
#
# No effect that is built can be made to flash over the limit, so these tests put a stand-in in place of the
# `render` the command calls: a function with `render`'s arguments that gives frames of its own.

import pytest

from sensorium import cli, flash
from sensorium.cli import FLICKER_WARNING

TARGETS = ["out.mp4", "out"]  # a video out, and a folder of frames out


def stand_in(make):
    """A `render` for the command to call, whose frames come from `make(frames, fps)` (it is given the input's frames)."""
    def fake(frames, profile, intensity, *, seed=0, fps=None, allow_flicker=False, rise=0.0):
        return make(frames, fps)
    return fake


def steps_6_times_a_second(frames, fps):
    """The whole frame goes between greys of 90 and 200 six times a second (6 flashes a second at 24 frames a second)."""
    for i, frame in enumerate(frames):
        yield np.full_like(frame, 200 if int(i / fps * 12 + 1e-9) % 2 else 90)


def steps_slowly(frames, fps):
    for i, frame in enumerate(frames):
        yield np.full_like(frame, 200 if i // 4 % 2 else 90)


def gives_the_input_back(frames, fps):
    yield from frames


def one_block_flashes_more(frames, fps):
    """The input, with the top left block going between 90 and 200 every frame: 12 flashes a second there."""
    for i, frame in enumerate(frames):
        frame = frame.copy()
        frame[:2, :2] = 200 if i % 2 else 90
        yield frame


def breaks_halfway(error):
    def make(frames, fps):
        for i, frame in enumerate(frames):
            if i == 5:
                raise error
            yield frame
    return make


def still_clip(folder):
    write_folder(folder, [np.full((36, 64, 3), 128, np.uint8)] * 48)
    return folder


def run(source, target, *more):
    return main(["render", str(source), "-o", str(target), "-p", EXAMPLE, "-i", "1", "--fps", "24", *more])


def frame_count(path):
    return io.count_video_frames(path) if io.is_video_path(path) else len(io.frame_paths(path))


def leftovers(folder, word):
    return sorted(p.name for p in folder.iterdir() if word in p.name)


def named(tmp_path, name, word):
    """`out.mp4` as `out.word.mp4`, and `out` as `out.word`."""
    return tmp_path / (f"out.{word}.mp4" if name.endswith(".mp4") else f"out.{word}")


@pytest.mark.parametrize("name", TARGETS)
def test_a_still_clip_is_written_under_its_name_with_its_count_printed_and_nothing_else_left(tmp_path, capsys, name):
    source, target = still_clip(tmp_path / "in"), tmp_path / name
    assert run(source, target) == 0
    out = capsys.readouterr().out
    assert f"48 frames written to {target}" in out
    assert "flashing counted in the frames rendered: the most flashes a quarter of any window makes in a second is 0.0" in out
    assert "the most flashes any one block makes in a second is 0.0; the whole frame 0.0" in out and "the limit is 3" in out
    assert "the input itself" not in out
    assert frame_count(target) == 48
    assert leftovers(tmp_path, ".uncounted") == [] and leftovers(tmp_path, ".flashing") == []


@pytest.mark.parametrize("name", TARGETS)
def test_the_figures_printed_are_the_counts_of_the_frames_the_render_made(tmp_path, capsys, monkeypatch, name):
    source, target = still_clip(tmp_path / "in"), tmp_path / name
    monkeypatch.setattr(cli, "render", stand_in(steps_slowly))
    assert run(source, target) == 0
    written = list(io.read_video(target)) if io.is_video_path(target) else [io.read_image(p) for p in io.frame_paths(target)]
    expected = flash.measure(written, 24)
    assert expected.worst_block > 0
    out = capsys.readouterr().out
    assert expected.worst_area > 0
    assert f"window makes in a second is {expected.worst_area:.1f}, in the second from {expected.worst_area_at:.2f} s; the limit is 3; " in out
    assert f"the most flashes any one block makes in a second is {expected.worst_block:.1f}; the whole frame {expected.whole_frame:.1f}" in out


@pytest.mark.parametrize("name", TARGETS)
def test_a_clip_the_effects_made_flash_over_the_limit_is_kept_under_the_flashing_name_and_the_command_ends_with_3(tmp_path, capsys, monkeypatch, name):
    source, target = still_clip(tmp_path / "in"), tmp_path / name
    monkeypatch.setattr(cli, "render", stand_in(steps_6_times_a_second))
    assert run(source, target) == 3
    kept = named(tmp_path, name, "flashing")
    assert not target.exists()
    assert frame_count(kept) == 48
    assert leftovers(tmp_path, ".uncounted") == []
    seen = capsys.readouterr()
    assert f"48 frames written to {kept}" in seen.out
    assert "a quarter of any window makes in a second is 6.0" in seen.out and "(over it)" in seen.out
    (line,) = [l for l in seen.err.splitlines() if l.startswith("not written to")]
    assert line.startswith(f"not written to {target}:") and "6.0 times" in line and "limit of 3" in line
    assert f"kept as {kept}" in line and "--allow-flicker writes it under the name asked for" in line
    assert FLICKER_WARNING in line
    assert "error:" not in seen.err


@pytest.mark.parametrize("name", TARGETS)
def test_with_allow_flicker_the_same_clip_is_written_under_its_name_and_the_warning_is_printed(tmp_path, capsys, monkeypatch, name):
    source, target = still_clip(tmp_path / "in"), tmp_path / name
    monkeypatch.setattr(cli, "render", stand_in(steps_6_times_a_second))
    assert run(source, target, "--allow-flicker") == 0
    assert frame_count(target) == 48
    assert leftovers(tmp_path, ".uncounted") == [] and leftovers(tmp_path, ".flashing") == []
    seen = capsys.readouterr()
    assert FLICKER_WARNING in seen.err and "not written to" not in seen.err
    assert f"48 frames written to {target}" in seen.out and "(over it)" in seen.out


@pytest.mark.parametrize("name", TARGETS)
def test_an_input_that_flashes_over_the_limit_is_written_as_asked_when_the_effects_do_not_raise_it(tmp_path, capsys, monkeypatch, name):
    source, target = tmp_path / "in", tmp_path / name
    write_folder(source, toggling_frames(6))
    monkeypatch.setattr(cli, "render", stand_in(gives_the_input_back))
    assert run(source, target) == 0
    assert frame_count(target) == 48
    assert leftovers(tmp_path, ".uncounted") == [] and leftovers(tmp_path, ".flashing") == []
    seen = capsys.readouterr()
    assert "not written to" not in seen.err
    (line,) = [l for l in seen.out.splitlines() if l.startswith("the input itself")]
    assert "is 6.0" in line and "over the limit" in line and "written as asked" in line


@pytest.mark.parametrize("name", TARGETS)
def test_one_block_flashing_more_than_the_inputs_worst_block_is_written_as_asked(tmp_path, capsys, monkeypatch, name):
    # FL-05: one block is not enough of the picture. Before it, this clip was refused.
    source, target = tmp_path / "in", tmp_path / name
    write_folder(source, toggling_frames(6))
    monkeypatch.setattr(cli, "render", stand_in(one_block_flashes_more))
    assert run(source, target) == 0
    assert frame_count(target) == 48 and leftovers(tmp_path, ".flashing") == []
    seen = capsys.readouterr()
    assert "the most flashes any one block makes in a second is 12.0" in seen.out
    (line,) = [l for l in seen.out.splitlines() if l.startswith("the input itself")]
    assert "is 6.0" in line and "written as asked" in line
    assert "not written to" not in seen.err


def blocks_flash_over_a_still_input(blocks):
    """A stand-in render whose frames are the still input with `blocks` going between 90 and 200 five times a second."""
    def make(frames, fps):
        for i, frame in enumerate(frames):
            frame = frame.copy()
            for r, c in blocks:
                frame[2 * r : 2 * r + 2, 2 * c : 2 * c + 2] = 200 if int(i / fps * 10 + 1e-9) % 2 else 90
            yield frame
    return make


@pytest.mark.parametrize(
    "blocks, status",
    [([(9, 16)], 0), (EIGHT, 0), (SPREAD, 0), (NINE, 3)],
    ids=["one block", "8 in a window", "9 spread", "9 in a window"],
)
def test_the_effects_making_a_quarter_of_a_window_flash_5_times_a_second_is_refused_and_less_than_that_is_written(tmp_path, capsys, monkeypatch, blocks, status):
    source, target = still_clip(tmp_path / "in"), tmp_path / "out.mp4"
    monkeypatch.setattr(cli, "render", stand_in(blocks_flash_over_a_still_input(blocks)))
    assert run(source, target) == status
    seen = capsys.readouterr()
    assert "the most flashes any one block makes in a second is 5.0" in seen.out
    if status:
        assert not target.exists() and frame_count(named(tmp_path, "out.mp4", "flashing")) == 48
        (line,) = [l for l in seen.err.splitlines() if l.startswith("not written to")]
        assert line.startswith(f"not written to {target}: a quarter of a window of the frame flashes 5.0 times in the second from ")
        assert "over the limit of 3, and the input's own worst window is 0.0." in line
    else:
        assert frame_count(target) == 48 and "not written to" not in seen.err and "(over it)" not in seen.out


@pytest.mark.parametrize("name", TARGETS)
def test_what_is_already_under_the_name_asked_for_is_untouched_by_a_run_that_ends_with_3_and_an_old_flashing_name_is_replaced(tmp_path, monkeypatch, name):
    source, target = still_clip(tmp_path / "in"), tmp_path / name
    kept = named(tmp_path, name, "flashing")
    if name.endswith(".mp4"):
        target.write_bytes(b"an earlier render")
        kept.write_bytes(b"an earlier flashing clip")
    else:
        # A folder output may only be an empty folder: one that holds anything is refused before the render (the
        # test after this one).
        target.mkdir()
        kept.mkdir()
        (kept / "stale.png").write_bytes(b"an earlier flashing clip")
    monkeypatch.setattr(cli, "render", stand_in(steps_6_times_a_second))
    assert run(source, target) == 3
    if name.endswith(".mp4"):
        assert target.read_bytes() == b"an earlier render"
    else:
        assert target.is_dir() and list(target.iterdir()) == []
        assert not (kept / "stale.png").exists()
    assert frame_count(kept) == 48
    assert leftovers(tmp_path, ".uncounted") == []


def test_a_folder_that_holds_files_under_the_name_asked_for_is_untouched_and_the_command_ends_with_2(tmp_path, capsys, monkeypatch):
    source, target = still_clip(tmp_path / "in"), tmp_path / "out"
    target.mkdir()
    (target / "0000.png").write_bytes(b"an earlier render")
    (target / "other.txt").write_bytes(b"other")
    monkeypatch.setattr(cli, "render", stand_in(steps_6_times_a_second))
    assert run(source, target) == 2
    assert sorted(p.name for p in target.iterdir()) == ["0000.png", "other.txt"]
    assert (target / "0000.png").read_bytes() == b"an earlier render"
    assert leftovers(tmp_path, ".uncounted") == [] and leftovers(tmp_path, ".flashing") == []
    assert capsys.readouterr().err.startswith(f"error: the output {target} is a folder that already holds files")


def frame_bytes(folder):
    return {p.name: p.read_bytes() for p in sorted(folder.iterdir())}


def test_a_short_clip_is_not_merged_into_a_folder_that_holds_a_longer_one_and_the_command_ends_with_2(tmp_path, capsys, monkeypatch):
    # The case the review found: 48 frames of an earlier render that flash 4 times a second, and a clip of 5 frames
    # rendered to the same name. Merged, the folder would hold 48 frames that flash over the limit and a count of 0.
    target = tmp_path / "out"
    write_folder(target, toggling_frames(4))
    assert flash.measure([io.read_image(p) for p in io.frame_paths(target)], 24).over
    before = frame_bytes(target)
    source = tmp_path / "in"
    write_folder(source, [np.full((36, 64, 3), 128, np.uint8)] * 5)

    def never(*arguments, **keywords):
        raise AssertionError("the input was read before the output's name was looked at")

    monkeypatch.setattr(io, "read_frames", never)
    monkeypatch.setattr(cli, "render", never)
    assert run(source, target) == 2
    assert frame_bytes(target) == before
    error = capsys.readouterr().err
    assert error.startswith(f"error: the output {target} is a folder that already holds files")
    assert "choose another name for the output, or empty or move what is there" in error
    assert leftovers(tmp_path, ".uncounted") == [] and leftovers(tmp_path, ".flashing") == []


def test_a_file_under_the_name_of_a_folder_output_is_refused_before_the_render_and_keeps_its_bytes(tmp_path, capsys, monkeypatch):
    source, target = still_clip(tmp_path / "in"), tmp_path / "out"
    target.write_bytes(b"a file of mine")

    def never(*arguments, **keywords):
        raise AssertionError("the clip was rendered")

    monkeypatch.setattr(cli, "render", never)
    assert run(source, target) == 2
    assert target.read_bytes() == b"a file of mine"
    assert leftovers(tmp_path, ".uncounted") == [] and leftovers(tmp_path, ".flashing") == []
    error = capsys.readouterr().err
    assert error.startswith(f"error: the output {target} is a file;") and "choose another name" in error


def test_a_render_into_its_own_input_folder_is_refused_as_a_folder_that_holds_files(tmp_path, capsys):
    source = still_clip(tmp_path / "in")
    before = frame_bytes(source)
    assert run(source, source) == 2
    # The input folder holds its frames, so it is a folder that already holds files, and nothing in it changes.
    assert capsys.readouterr().err.startswith(f"error: the output {source} is a folder that already holds files")
    assert frame_bytes(source) == before
    assert leftovers(tmp_path, ".uncounted") == [] and leftovers(tmp_path, ".flashing") == []


def test_an_empty_folder_under_the_name_takes_the_frames(tmp_path):
    source, target = still_clip(tmp_path / "in"), tmp_path / "out"
    target.mkdir()
    assert run(source, target) == 0
    assert [p.name for p in io.frame_paths(target)] == [p.name for p in io.frame_paths(source)]
    assert leftovers(tmp_path, ".uncounted") == []


def patch_toggles(frames, fps, rows, cols):
    """Flat grey 128 frames whose top left `rows` by `cols` pixels go between 90 and 200, 4 times a second at 24."""
    for i, frame in enumerate(frames):
        frame = np.full_like(frame, 128)
        frame[:rows, :cols] = 200 if int(i / fps * 8 + 1e-9) % 2 else 90
        yield frame


def a_quarter_of_the_blocks_toggle(frames, fps):
    """The input's toggling patch, made larger: the level of the input's patch over 9 by 16 blocks of the 18 by 32,
    exactly a quarter, at the same rate and in the same phase."""
    for frame in frames:
        frame = frame.copy()
        frame[:18, :32] = frame[0, 0]
        yield frame


def area_input(folder):
    frames = list(patch_toggles([np.zeros((36, 64, 3), np.uint8)] * 48, 24, 8, 16))  # 4 by 8 blocks, 32 of 576
    write_folder(folder, frames)
    return frames


@pytest.mark.parametrize("name", TARGETS)
def test_a_clip_the_effects_made_break_the_area_rule_is_kept_as_flashing_when_its_worst_block_is_the_inputs(tmp_path, capsys, monkeypatch, name):
    source, target = tmp_path / "in", tmp_path / name
    frames = area_input(source)
    inp, out = flash.measure(frames, 24), flash.measure(a_quarter_of_the_blocks_toggle(frames, 24), 24)
    # The worst window is the input's (its patch of 4 by 8 blocks fills 32 of a window), so the window rule cannot be
    # what refuses it.
    assert inp.worst_area == out.worst_area == 4.0 and inp.over and not inp.over_area
    assert out.over_area and out.worst_share == 0.25 and inp.worst_share == 32 / 576
    monkeypatch.setattr(cli, "render", stand_in(a_quarter_of_the_blocks_toggle))
    assert run(source, target) == 3
    kept = named(tmp_path, name, "flashing")
    assert not target.exists() and frame_count(kept) == 48
    assert leftovers(tmp_path, ".uncounted") == []
    seen = capsys.readouterr()
    (line,) = [l for l in seen.err.splitlines() if l.startswith("not written to")]
    assert line.startswith(
        f"not written to {target}: 25.0% of the blocks flash more than 3 times in the second from {out.worst_share_at:.2f} s, "
        "which breaks the share rule (a quarter of all the blocks or more), and the input's own share is 5.6%."
    )
    assert "a quarter of a window" not in line
    assert f"kept as {kept}" in line and "--allow-flicker writes it under the name asked for" in line and FLICKER_WARNING in line


@pytest.mark.parametrize("name", TARGETS)
def test_with_allow_flicker_a_clip_that_breaks_the_area_rule_is_written_under_its_name(tmp_path, capsys, monkeypatch, name):
    source, target = tmp_path / "in", tmp_path / name
    area_input(source)
    monkeypatch.setattr(cli, "render", stand_in(a_quarter_of_the_blocks_toggle))
    assert run(source, target, "--allow-flicker") == 0
    assert frame_count(target) == 48
    assert leftovers(tmp_path, ".uncounted") == [] and leftovers(tmp_path, ".flashing") == []
    assert "not written to" not in capsys.readouterr().err


def test_when_both_rules_break_the_block_rules_words_stay_and_one_sentence_gives_the_shares(tmp_path, capsys, monkeypatch):
    source, target = still_clip(tmp_path / "in"), tmp_path / "out.mp4"
    monkeypatch.setattr(cli, "render", stand_in(steps_6_times_a_second))
    assert run(source, target) == 3
    (line,) = [l for l in capsys.readouterr().err.splitlines() if l.startswith("not written to")]
    assert line.startswith(
        f"not written to {target}: a quarter of a window of the frame flashes 6.0 times in the second from 0.04 s, over the limit of 3, and the input's own worst window is 0.0. "
        "The share rule is broken as well: 100.0% of the blocks flash more than 3 times in the second from 0.00 s, "
        "which breaks the share rule (a quarter of all the blocks or more), and the input's own share is 0.0%. The clip is kept as "
    )


def test_a_profile_that_can_flash_needs_allow_flicker_through_the_real_render(tmp_path, capsys, stand_ins):
    import json

    from conftest import Flash, profile_data, use

    profile = tmp_path / "made-up.json"
    profile.write_text(json.dumps(profile_data(use("test-flash"))), encoding="utf8")  # depth 0: the frames come back as they were
    source, target = still_clip(tmp_path / "in"), tmp_path / "out"
    command = ["render", str(source), "-o", str(target), "-p", str(profile), "-i", "1", "--fps", "24"]
    assert main(command) == 2
    error = capsys.readouterr().err
    assert error.startswith("error: profile 'made-up' uses test-flash, which can make the picture flash")
    assert not target.exists()
    assert leftovers(tmp_path, ".uncounted") == [] and leftovers(tmp_path, ".flashing") == []
    assert Flash.seen == []
    assert main([*command, "--allow-flicker"]) == 0
    assert FLICKER_WARNING in capsys.readouterr().err
    written = [io.read_image(p) for p in io.frame_paths(target)]
    assert len(written) == 48 and all(np.array_equal(w, io.read_image(p)) for w, p in zip(written, io.frame_paths(source)))
    assert Flash.seen != []


def test_the_help_for_sound_effects_says_ten_are_built(capsys, monkeypatch):
    monkeypatch.setenv("COLUMNS", "400")  # one line for each option, so that the words are not split at a hyphen
    with pytest.raises(SystemExit):
        main(["effects", "--help"])
    out = " ".join(capsys.readouterr().out.split())
    assert "none are built" not in out
    assert "ten are built, auditory-distortion, auditory-enhancement, auditory-hallucination, auditory-misinterpretation, auditory-suppression, heartbeat, knocks, orbit, pulse and tinnitus" in out


@pytest.mark.parametrize("name", TARGETS)
def test_an_uncounted_clip_left_by_an_earlier_run_is_removed_first(tmp_path, name):
    source, target = still_clip(tmp_path / "in"), tmp_path / name
    left = named(tmp_path, name, "uncounted")
    if name.endswith(".mp4"):
        left.write_bytes(b"left over")
    else:
        left.mkdir()
        (left / "stale.png").write_bytes(b"left over")
    assert run(source, target) == 0
    assert leftovers(tmp_path, ".uncounted") == []
    assert frame_count(target) == 48
    if not name.endswith(".mp4"):
        assert not (target / "stale.png").exists()


@pytest.mark.parametrize("error", [RuntimeError("the stand-in broke"), KeyboardInterrupt()], ids=["error", "interrupt"])
@pytest.mark.parametrize("name", TARGETS)
def test_a_render_that_breaks_halfway_raises_its_own_error_and_leaves_nothing_uncounted(tmp_path, monkeypatch, name, error):
    source, target = still_clip(tmp_path / "in"), tmp_path / name
    monkeypatch.setattr(cli, "render", stand_in(breaks_halfway(error)))
    with pytest.raises(type(error)) as raised:
        run(source, target)
    assert raised.value is error
    assert leftovers(tmp_path, ".uncounted") == [] and leftovers(tmp_path, ".flashing") == []
    assert not target.exists()


def test_a_render_that_breaks_leaves_what_was_under_the_name_asked_for(tmp_path, monkeypatch):
    source, target = still_clip(tmp_path / "in"), tmp_path / "out.mp4"
    target.write_bytes(b"an earlier render")
    monkeypatch.setattr(cli, "render", stand_in(breaks_halfway(RuntimeError("broke"))))
    with pytest.raises(RuntimeError, match="broke"):
        run(source, target)
    assert target.read_bytes() == b"an earlier render"


@pytest.mark.parametrize("word", ["uncounted", "flashing"])
@pytest.mark.parametrize("name", TARGETS)
def test_an_input_that_is_the_uncounted_or_flashing_name_of_the_output_is_refused_and_stays(tmp_path, capsys, name, word):
    target = tmp_path / name
    source = named(tmp_path, name, word)
    if name.endswith(".mp4"):
        io.write_video(source, iter(toggling_frames(2)), 24)
        before = source.read_bytes()
        assert run(source, target) == 2
        assert source.read_bytes() == before
    else:
        still_clip(source)
        assert run(source, target) == 2
        assert len(io.frame_paths(source)) == 48
    error = capsys.readouterr().err
    assert error.startswith("error: the input") and f"the {word} name of the output" in error
    assert not target.exists()


@pytest.mark.parametrize("word", ["uncounted", "flashing"])
def test_an_input_that_lies_inside_either_name_is_refused_and_stays(tmp_path, capsys, word):
    target = tmp_path / "out"
    folder = named(tmp_path, "out", word)
    folder.mkdir()
    inner = still_clip(folder / "inner")
    assert run(inner, target) == 2
    assert f"the {word} name of the output" in capsys.readouterr().err
    assert len(io.frame_paths(inner)) == 48 and not target.exists()
    clip = folder / "clip.mp4"
    io.write_video(clip, iter(toggling_frames(2)), 24)
    assert main(["render", str(clip), "-o", str(target), "-p", EXAMPLE, "-i", "1"]) == 2
    assert clip.is_file() and not target.exists()


def test_a_single_picture_is_not_counted_and_prints_nothing_new(tmp_path, capsys, monkeypatch):
    source, target = tmp_path / "in.png", tmp_path / "out.png"
    io.write_image(source, synth.scene())

    def never(*arguments, **keywords):
        raise AssertionError("a picture was counted")

    monkeypatch.setattr(cli.flash, "Counter", never)
    assert main(["render", str(source), "-o", str(target), "-p", EXAMPLE, "-i", "0.5"]) == 0
    assert capsys.readouterr().out == f"written to {target}\n"
    assert sorted(p.name for p in tmp_path.iterdir()) == ["in.png", "out.png"]


@pytest.mark.parametrize("name", TARGETS)
def test_the_render_is_called_once_and_every_frame_is_counted_before_it_is_handed_on(tmp_path, monkeypatch, name):
    source, target = still_clip(tmp_path / "in"), tmp_path / name
    calls, order = [], []
    real_add = flash.Counter.add

    def watched_add(self, frame):
        order.append("add")
        real_add(self, frame)

    def counting(frames, fps):
        calls.append(1)
        for frame in frames:
            order.append("render took a frame")
            yield frame

    monkeypatch.setattr(flash.Counter, "add", watched_add)
    monkeypatch.setattr(cli, "render", stand_in(counting))
    assert run(source, target) == 0
    assert len(calls) == 1
    assert order.count("add") == 96 and order.count("render took a frame") == 48
    # The input frame is counted before the stand-in takes it.
    assert order[:2] == ["add", "render took a frame"]


def test_synth_and_render_create_missing_output_folders(tmp_path):
    source = tmp_path / "nested" / "in" / "scene.png"
    assert main(["synth", "scene", str(source)]) == 0
    assert source.is_file()
    pic_out = tmp_path / "out_pic" / "deep" / "scene-0.5.png"
    assert main(["render", str(source), "-o", str(pic_out), "-p", EXAMPLE, "-i", "0.5"]) == 0
    assert pic_out.is_file()
    clip_in = tmp_path / "clip_in.mp4"
    io.write_video(clip_in, synth.disc(frames=4), 24)
    vid_out = tmp_path / "out_vid" / "deep" / "out.mp4"
    assert main(["render", str(clip_in), "-o", str(vid_out), "-p", EXAMPLE, "-i", "0.5"]) == 0
    assert vid_out.is_file() and io.count_video_frames(vid_out) == 4


def stripes_of_one_pixel(frames, fps):
    """Upright stripes one pixel wide that reverse every frame: on a frame 36 lines high a pixel is 30 at 1080 lines,
    which the fine count sees, and every block of the coarse count (2 by 2 pixels here) holds one of each, so it does not."""
    for i, frame in enumerate(frames):
        frame = frame.copy()
        frame[:, (i % 2)::2] = 220
        frame[:, (1 - i % 2)::2] = 30
        yield frame


@pytest.mark.parametrize("name", TARGETS)
def test_a_clip_whose_fine_pattern_the_effects_made_flash_is_kept_as_flashing_though_the_blocks_do_not_see_it(tmp_path, capsys, monkeypatch, name):
    source, target = still_clip(tmp_path / "in"), tmp_path / name
    monkeypatch.setattr(cli, "render", stand_in(stripes_of_one_pixel))
    assert run(source, target) == 3
    seen = capsys.readouterr()
    assert "the most flashes a quarter of any window makes in a second is 0.0" in seen.out
    assert not target.exists() and frame_count(named(tmp_path, name, "flashing")) == 48
    (line,) = [l for l in seen.err.splitlines() if l.startswith("not written to")]
    assert "a quarter of a fine window (fine blocks of 2 by 2 cells of a 270th of the height) flashes 12.0 times" in line
    assert "the input's own worst fine window is 0.0." in line
    assert run(source, target, "--allow-flicker") == 0 and frame_count(target) == 48


def test_an_input_whose_fine_pattern_flashes_by_itself_is_written_as_asked_when_the_effects_give_it_back(tmp_path, capsys, monkeypatch):
    source, target = tmp_path / "in", tmp_path / "out"
    write_folder(source, list(stripes_of_one_pixel([np.full((36, 64, 3), 128, np.uint8)] * 48, 24)))
    monkeypatch.setattr(cli, "render", stand_in(gives_the_input_back))
    assert run(source, target) == 0 and frame_count(target) == 48


def test_flash_ends_with_1_and_names_the_fine_count_when_only_a_fine_pattern_flashes(tmp_path, capsys):
    source = tmp_path / "in"
    write_folder(source, list(stripes_of_one_pixel([np.full((36, 64, 3), 128, np.uint8)] * 48, 24)))
    assert main(["flash", str(source), "--fps", "24"]) == 1
    last = capsys.readouterr().out.strip().splitlines()[-1]
    assert last.startswith("over the limit: a quarter of a fine window flashes more than 3 times in a second (12.0 flashes")
