"""The command line, run as a person would run it."""

import numpy as np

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
    assert lines[-1].startswith("over the limit:") and "6.0 flashes" in lines[-1]
    assert "most flashes any one block makes in a second: 6.0" in "\n".join(lines)
    assert "largest share of blocks with more than 3 flashes in one second: 100.0%" in "\n".join(lines)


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
