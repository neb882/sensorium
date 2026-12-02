"""Changed sound in files and on the command line (AU-02b): `io.read_sound`, `io.write_video(sound_samples=...)`,
`sensorium render` with a profile that has a `sound` list, `sensorium effects --sound`, `sensorium check` and
`sensorium loudness`.

They need `ffmpeg` and `ffprobe` and do not skip without them (tests/test_video.py says why). No sound effect is
built, so the effects here are the stand-ins of `tests/soundtools.py`. The clips are the `disc` frames with a test
sound, written by `write_video(..., sound_samples=...)` as `.mkv` (FLAC), so their samples are known exactly.
**Nobody listens to anything here:** the files stay in the tests' temporary folders and nothing plays them.
"""

import json
import subprocess
import wave
from fractions import Fraction

import numpy as np
import pytest

from sensorium import cli, io, synth
from sensorium.cli import main
from sensorium.profile import load_profile
from sensorium.sound import synth as sounds
from sensorium.sound.guard import caps, channel_levels, window_levels
from sensorium.sound.render import render_sound
from soundtools import (
    STAND_INS,
    Notes,
    Recorder,
    ffmpeg,
    make_aac_clip,
    packet_hash,
    plain_decode,
    recorder,  # noqa: F401  (a fixture)
    registered,
    sound_data,
    sound_use,
    stand_ins,  # noqa: F401  (a fixture)
    streams,
    written_24,
)

FPS, FRAMES = 24, 24  # a picture one second long
RATES = (44100, 48000)
TYPES = (".mkv", ".mp4", ".mov", ".webm")
CODEC = {".mkv": "flac", ".mp4": "aac", ".mov": "aac", ".webm": "opus"}
ON = [[0, 0], [1, 1]]


def make_input(path, samples, rate, frames=FRAMES):
    """A clip of the `disc` frames with this sound, written as the library writes changed sound."""
    io.write_video(path, synth.disc(frames=frames), FPS, sound_samples=samples, sample_rate=rate)
    return path


def profile_file(tmp_path, *uses, name="profile.json"):
    path = tmp_path / name
    path.write_text(json.dumps({**sound_data(*uses), "name": path.stem}), encoding="utf8")
    return path


def quieter(**curves):
    return sound_use("test-quieter", **(curves or {"amount": [[0, 0], [1, 0.5]]}))


def run_render(source, target, profile, *arguments, intensity="1"):
    return main(["render", str(source), "-o", str(target), "-p", str(profile), "-i", intensity, *arguments])


def sound_streams(path):
    return [s for s in streams(path) if s["codec_type"] == "audio"]


def start(path, kind):
    (stream,) = [s for s in streams(path) if s["codec_type"] == kind]
    return float(stream["start_time"])


def pictures(path):
    return io.count_video_frames(path)


# Reading


@pytest.mark.parametrize("channels", [1, 2])
@pytest.mark.parametrize("rate", RATES)
def test_read_sound_gives_the_24_bit_numbers_that_were_written_exactly(tmp_path, rate, channels):
    made = sounds.noise(rate, 1.0, 0.25, channels)
    path = make_input(tmp_path / "in.mkv", made, rate)
    clip = io.read_sound(path)
    assert clip.rate == rate
    assert clip.samples.dtype == np.float64 and clip.samples.shape == made.shape
    assert np.array_equal(clip.samples, written_24(made))
    # Two reads are equal, and the array is the decoder's own output with no copy made of it.
    assert np.array_equal(io.read_sound(path).samples, clip.samples)
    assert not clip.samples.flags.owndata
    assert np.array_equal(clip.samples, plain_decode(path))


def test_a_sample_of_1_reads_back_as_8388607_over_8388608(tmp_path):
    made = sounds.clicks(48000, 1.0, 0.25, 1.0)
    clip = io.read_sound(make_input(tmp_path / "in.mkv", made, 48000))
    assert clip.samples.max() == 8388607 / 8388608
    assert (clip.samples == 8388607 / 8388608).sum() == 4


def test_a_file_without_sound_gives_none_and_a_missing_file_is_a_value_error(tmp_path):
    plain = tmp_path / "plain.mp4"
    io.write_video(plain, synth.disc(frames=6), FPS)
    assert io.read_sound(plain) is None
    with pytest.raises(ValueError, match="no such video file"):
        io.read_sound(tmp_path / "missing.mkv")


def test_a_decode_that_fails_is_a_value_error_with_the_last_line_of_ffmpeg(tmp_path, monkeypatch):
    path = make_input(tmp_path / "in.mkv", sounds.tone(48000), 48000)

    class Failing(Recorder):
        def run(self, command, *arguments, **keywords):
            if "f64le" in command:
                return subprocess.CompletedProcess(command, 1, b"", b"first line\nlast line\n")
            return super().run(command, *arguments, **keywords)

    monkeypatch.setattr(io, "subprocess", Failing())
    with pytest.raises(ValueError, match="ffmpeg could not read the sound of .*in.mkv: last line"):
        io.read_sound(path)


@pytest.mark.parametrize(
    "picture_at, sound_at, count, silence",
    [(0, 0, 48000, 0), (0, 0.5, 72000, 24000), (0.5, 0.5, 48000, 0), (0.2, 0.7, 72000, 24000)],
)
def test_a_sound_that_starts_after_the_picture_keeps_its_place(tmp_path, picture_at, sound_at, count, silence):
    made = sounds.noise(48000, 1.0, 0.25)
    source = make_input(tmp_path / "source.mkv", made, 48000)
    late = tmp_path / "late.mkv"
    ffmpeg("-itsoffset", str(picture_at), "-i", str(source), "-itsoffset", str(sound_at), "-i", str(source),
           "-map", "0:v", "-map", "1:a", "-c", "copy", str(late))
    assert start(late, "video") == pytest.approx(picture_at, abs=1e-6)
    assert start(late, "audio") == pytest.approx(sound_at, abs=1e-6)
    clip = io.read_sound(late)
    assert clip.samples.shape == (count, 1)
    assert not clip.samples[:silence].any()
    assert np.array_equal(clip.samples[silence:], written_24(made))


def test_the_aac_clip_that_test_sound_notes_has_no_silence_added(tmp_path):
    """An `.mkv` written with AAC sound copied in has its picture at about 0.023 seconds and its sound at 0."""
    aac = make_aac_clip(tmp_path / "aac.mp4")
    mkv = tmp_path / "copied.mkv"
    io.write_video(mkv, io.read_video(aac), FPS, aac, 24)
    assert start(mkv, "video") > 0 and start(mkv, "audio") == 0
    plain = plain_decode(mkv)
    clip = io.read_sound(mkv)
    assert len(clip.samples) == len(plain)
    assert np.array_equal(clip.samples, plain)


def test_a_start_that_is_missing_or_not_a_number_counts_as_0():
    assert io._start({"start_time": "N/A"}) == 0.0
    assert io._start({"start_time": "nan"}) == 0.0
    assert io._start({}) == 0.0
    assert io._start(None) == 0.0
    assert io._start({"start_time": "0.250000"}) == 0.25


def test_the_sound_is_decoded_by_one_call_with_no_rate_or_channel_option(tmp_path, recorder):
    path = make_input(tmp_path / "in.mkv", sounds.noise(44100, 0.5, 0.25, 2), 44100, frames=12)
    recorder.commands.clear()
    io.read_sound(path)
    (decode,) = [c for c in recorder.commands if "f64le" in c]
    assert "-ar" not in decode and "-ac" not in decode
    assert decode[decode.index("-map") + 1] == "0:a:0" and decode[-1] == "-"


# Writing


def test_the_table_of_types_and_codecs():
    assert io.SOUND_CHANGED == {
        ".mkv": ("flac", ["-c:a", "flac"], False),
        ".mp4": ("aac", ["-c:a", "aac", "-b:a", "192k"], True),
        ".mov": ("aac", ["-c:a", "aac", "-b:a", "192k"], True),
        ".webm": ("opus", ["-c:a", "libopus", "-b:a", "128k"], True),
    }
    assert io.LOSSY_MARGIN == 10 ** (-0.25 / 20)
    assert io.LOSSY_MARGIN == pytest.approx(0.9716, abs=1e-4)


def test_picture_samples_is_the_formula():
    assert io.picture_samples(24, 24, 48000) == 48000
    assert io.picture_samples(12, 24, 44100) == 22050
    assert io.picture_samples(7, 29.97, 48000) == int(Fraction(7) / Fraction(29.97).limit_denominator(100000) * 48000)
    assert io.picture_samples(1, 30000 / 1001, 48000) == int(Fraction(1) / Fraction(30000, 1001) * 48000)


@pytest.mark.parametrize("channels", [1, 2])
@pytest.mark.parametrize("rate", RATES)
@pytest.mark.parametrize("kind", ["tone", "sweep", "clicks", "noise"])
@pytest.mark.parametrize("extension", TYPES)
def test_each_type_writes_its_codec_and_a_lossy_one_reads_back_quieter_than_it_was_written(tmp_path, extension, kind, rate, channels):
    made = sounds.SOUNDS[kind](rate, 1.0, channels=channels)
    target = tmp_path / f"out{extension}"
    done = io.write_video(target, synth.disc(frames=FRAMES), FPS, sound_samples=made, sample_rate=rate)
    assert done.sound == io.SoundWritten(False, CODEC[extension], "samples", changed=True)
    (stream,) = sound_streams(target)
    assert stream["codec_name"] == CODEC[extension]
    assert pictures(target) == FRAMES
    back = io.read_sound(target)
    assert back.samples.shape[1] == channels
    assert abs(len(back.samples) / back.rate - 1.0) < 0.05
    if extension == ".mkv":
        assert np.array_equal(back.samples, written_24(made))  # no margin, and nothing lost
        return
    assert back.rate == (48000 if extension == ".webm" else rate)
    # No louder than what was handed in, with no allowance, and not more than 3.25 dB under it.
    for measure, name in ((window_levels, "window"), (channel_levels, "one channel")):
        before, after = measure(made, rate).max(), measure(back.samples, back.rate).max()
        assert after <= before, f"{name}: {20 * np.log10(after / before):.3f} dB"
        assert after >= before * 10 ** (-3.25 / 20), f"{name}: {20 * np.log10(after / before):.3f} dB"


def capture_wav(monkeypatch):
    """Records the 24-bit WAV file that `write_video` makes for `ffmpeg`: its rate, channels, width and numbers, and where it was."""
    seen = []
    real = io._write_wav

    def wrapper(path, samples, rate, scale):
        real(path, samples, rate, scale)
        with wave.open(str(path), "rb") as file:
            width, channels, frames = file.getsampwidth(), file.getnchannels(), file.getnframes()
            raw = np.frombuffer(file.readframes(frames), dtype=np.uint8).reshape(-1, 3)
            numbers = (raw[:, 0].astype(np.int32) | raw[:, 1].astype(np.int32) << 8 | raw[:, 2].astype(np.int32) << 16)
            numbers = np.where(numbers >= 1 << 23, numbers - (1 << 24), numbers).reshape(-1, channels)
            seen.append({"path": path, "scale": scale, "width": width, "rate": file.getframerate(), "numbers": numbers})

    monkeypatch.setattr(io, "_write_wav", wrapper)
    return seen


@pytest.mark.parametrize("extension", TYPES)
def test_the_samples_become_24_bit_whole_numbers_once_after_the_margin_and_held_to_full_scale(tmp_path, monkeypatch, extension):
    made = np.array([[0.0], [0.5], [1.0], [-1.0], [1.5], [-3.0], [0.123456789], [-0.3]])
    made = np.tile(made, (6000, 1))  # 48000 samples
    seen = capture_wav(monkeypatch)
    io.write_video(tmp_path / f"out{extension}", synth.disc(frames=FRAMES), FPS, sound_samples=made, sample_rate=48000)
    (wav,) = seen
    scale = 1.0 if extension == ".mkv" else io.LOSSY_MARGIN
    assert wav["scale"] == scale and wav["width"] == 3 and wav["rate"] == 48000
    assert np.array_equal(wav["numbers"], np.rint(np.clip(made * scale, -1.0, 1.0) * 8388607.0).astype(np.int32))
    if extension == ".mkv":
        assert wav["numbers"].max() == 8388607 and wav["numbers"].min() == -8388607


def test_samples_longer_than_the_picture_are_cut_and_shorter_ones_left_short(tmp_path):
    long = io.write_video(tmp_path / "long.mkv", synth.disc(frames=12), FPS, sound_samples=sounds.noise(48000, 3.0), sample_rate=48000)
    assert long.sound.changed
    assert len(io.read_sound(tmp_path / "long.mkv").samples) == io.picture_samples(12, FPS, 48000) == 24000
    made = sounds.noise(48000, 0.3)
    io.write_video(tmp_path / "short.mkv", synth.disc(frames=FRAMES), FPS, sound_samples=made, sample_rate=48000)
    assert len(io.read_sound(tmp_path / "short.mkv").samples) == len(made) == 14400
    # The cut is of what the samples hold: the first of them.
    assert np.array_equal(io.read_sound(tmp_path / "long.mkv").samples, written_24(sounds.noise(48000, 3.0)[:24000]))


def test_a_generator_of_frames_needs_a_frame_count_for_samples_as_for_sound_from(tmp_path):
    with pytest.raises(ValueError, match="frame_count is needed"):
        io.write_video(tmp_path / "x.mkv", iter(list(synth.disc(frames=3))), FPS, sound_samples=sounds.tone(48000), sample_rate=48000)
    assert not (tmp_path / "x.mkv").exists()
    io.write_video(tmp_path / "x.mkv", iter(list(synth.disc(frames=3))), FPS, frame_count=3, sound_samples=sounds.tone(48000), sample_rate=48000)
    assert len(io.read_sound(tmp_path / "x.mkv").samples) == 6000


def refused(tmp_path, match, **keywords):
    """`write_video` raises a ValueError that matches, and nothing was written, not even a file of frames' worth."""
    target = tmp_path / "never.mkv"
    taken = []

    def frames():
        taken.append(1)
        yield from synth.disc(frames=3)

    arguments = {"sound_samples": sounds.tone(48000), "sample_rate": 48000, **keywords}
    with pytest.raises(ValueError, match=match):
        io.write_video(target, frames(), FPS, frame_count=3, **arguments)
    assert not target.exists() and list(tmp_path.iterdir()) == []
    assert not taken, "a frame was read before the refusal"


def test_each_refusal_comes_before_anything_is_written(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    refused(tmp_path, "not both", sound_from=tmp_path / "x.mkv")
    refused(tmp_path, "needs sample_rate", sample_rate=None)
    refused(tmp_path, "whole number of hertz", sample_rate=0)
    refused(tmp_path, "whole number of hertz", sample_rate=48000.0)
    refused(tmp_path, "float64", sound_samples=sounds.tone(48000).astype(np.float32))
    refused(tmp_path, "float64", sound_samples=np.zeros((100, 1), dtype=np.int16))
    refused(tmp_path, "samples by channels", sound_samples=np.zeros(100))
    refused(tmp_path, "samples by channels", sound_samples=np.zeros((100, 0)))
    refused(tmp_path, "samples by channels", sound_samples=np.zeros((2, 100, 1)))
    refused(tmp_path, "no samples", sound_samples=np.zeros((0, 1)))
    for bad in (np.nan, np.inf, -np.inf):
        made = sounds.tone(48000)
        made[40000, 0] = bad
        refused(tmp_path, "not a finite number", sound_samples=made)


@pytest.mark.parametrize("fails", [False, True])
def test_the_folder_the_samples_are_written_to_is_removed_whether_or_not_the_write_succeeds(tmp_path, monkeypatch, fails):
    seen = capture_wav(monkeypatch)

    def frames():
        yield from synth.disc(frames=3)
        if fails:
            raise ValueError("a bad frame")

    target = tmp_path / "out.mkv"
    if fails:
        with pytest.raises(ValueError, match="a bad frame"):
            io.write_video(target, frames(), FPS, frame_count=3, sound_samples=sounds.tone(48000), sample_rate=48000)
    else:
        io.write_video(target, frames(), FPS, frame_count=3, sound_samples=sounds.tone(48000), sample_rate=48000)
    (wav,) = seen
    assert not wav["path"].exists() and not wav["path"].parent.exists()


def test_sound_from_still_copies_packet_for_packet_and_never_decodes(tmp_path, recorder):
    aac = make_aac_clip(tmp_path / "aac.mp4")
    out = tmp_path / "out.mkv"
    recorder.commands.clear()
    done = io.write_video(out, io.read_video(aac), FPS, aac, 24)
    assert done.sound == io.SoundWritten(True, "aac", "aac") and not done.sound.changed
    assert not recorder.decoded()
    assert packet_hash(out) == packet_hash(aac)


# sensorium render


def test_a_changed_sound_goes_through_the_command_and_equals_render_sound_to_the_last_bit(tmp_path, capsys, stand_ins):
    source = make_input(tmp_path / "in.mkv", sounds.noise(48000, 1.0, 0.25, 2), 48000)
    profile = profile_file(tmp_path, quieter())
    target = tmp_path / "out.mkv"
    assert run_render(source, target, profile) == 0
    said = capsys.readouterr()
    assert "the sound of the input was changed by the profile (test-quieter) and encoded as flac" in said.out
    assert "guard" not in said.out and "0.25 dB" not in said.out and said.err == ""
    # It is printed after the clip is in place and before the count of flashing.
    assert said.out.index("frames written to") < said.out.index("encoded as flac") < said.out.index("flashing counted")
    heard = io.read_sound(source)
    expected = render_sound(heard.samples, heard.rate, load_profile(profile), 1.0).samples
    out = io.read_sound(target)
    assert np.array_equal(out.samples, written_24(expected))
    assert np.abs(out.samples - heard.samples * 0.5).max() <= 1 / 8388608
    assert pictures(target) == FRAMES
    assert sound_streams(target)[0]["codec_name"] == "flac"


@pytest.mark.parametrize("intensity, curve", [("0", [[0, 0], [1, 0.5]]), ("0.2", [[0, 0], [0.4, 0], [1, 1]])])
def test_sound_that_the_profile_leaves_alone_is_copied_packet_for_packet_and_never_decoded(tmp_path, capsys, stand_ins, recorder, intensity, curve):
    source = make_input(tmp_path / "in.mkv", sounds.noise(48000, 1.0), 48000)
    profile = profile_file(tmp_path, quieter(amount=curve))
    target = tmp_path / "out.mkv"
    recorder.commands.clear()
    assert run_render(source, target, profile, intensity=intensity) == 0
    assert not recorder.decoded()
    assert "carried unchanged (flac)" in capsys.readouterr().out
    assert packet_hash(target) == packet_hash(source)


def test_render_sound_has_the_last_word_on_whether_the_sound_changed(tmp_path, capsys, stand_ins, recorder):
    # The effect comes on at about 0.87 seconds of the picture, past the end of a sound that is 0.5 seconds long.
    source = make_input(tmp_path / "in.mkv", sounds.noise(48000, 0.5), 48000, frames=FRAMES)
    profile = profile_file(tmp_path, quieter(amount=[[0, 0], [0.4, 0], [1, 1]]))
    target = tmp_path / "out.mkv"
    recorder.commands.clear()
    assert run_render(source, target, profile, "--rise", "2") == 0
    assert recorder.decoded()
    assert "carried unchanged (flac)" in capsys.readouterr().out
    assert packet_hash(target) == packet_hash(source)


@pytest.mark.parametrize(
    "arguments, said",
    [
        (["--no-sound"], "the sound of the input is dropped (--no-sound was given)"),
        (["--fps", "10"], "the sound of the input is dropped (--fps 10 differs from the file's 24 frames a second"),
    ],
)
def test_no_sound_and_a_changed_frame_rate_drop_the_sound_as_before(tmp_path, capsys, stand_ins, recorder, arguments, said):
    source = make_input(tmp_path / "in.mkv", sounds.noise(48000, 1.0), 48000)
    profile = profile_file(tmp_path, quieter())
    target = tmp_path / "out.mkv"
    recorder.commands.clear()
    assert run_render(source, target, profile, *arguments) == 0
    assert said in capsys.readouterr().out
    assert sound_streams(target) == []
    assert not recorder.decoded()


def test_a_folder_as_output_drops_the_sound_and_decodes_nothing(tmp_path, capsys, stand_ins, recorder):
    source = make_input(tmp_path / "in.mkv", sounds.noise(48000, 1.0), 48000)
    profile = profile_file(tmp_path, quieter())
    recorder.commands.clear()
    assert run_render(source, tmp_path / "frames", profile) == 0
    assert "the sound of the input is dropped (a folder of frames cannot hold sound)" in capsys.readouterr().out
    assert not recorder.decoded()


def test_a_folder_or_a_picture_as_input_has_no_sound_and_nothing_is_said_of_it(tmp_path, capsys, stand_ins):
    profile = profile_file(tmp_path, quieter())
    folder = tmp_path / "in-frames"
    folder.mkdir()
    for number, frame in enumerate(synth.disc(frames=4)):
        io.write_image(folder / f"{number:04d}.png", frame)
    assert run_render(folder, tmp_path / "out.mkv", profile, "--fps", "24") == 0
    assert run_render(folder, tmp_path / "out-frames", profile, "--fps", "24") == 0
    io.write_image(tmp_path / "picture.png", synth.PICTURES["scene"]())
    assert run_render(tmp_path / "picture.png", tmp_path / "picture-out.png", profile) == 0
    assert not said_about_sound(capsys.readouterr().out)
    assert sound_streams(tmp_path / "out.mkv") == []


def test_a_video_without_sound_says_nothing_of_sound(tmp_path, capsys, stand_ins):
    plain = tmp_path / "plain.mp4"
    io.write_video(plain, synth.disc(frames=12), FPS)
    assert run_render(plain, tmp_path / "out.mkv", profile_file(tmp_path, quieter())) == 0
    assert not said_about_sound(capsys.readouterr().out)
    assert sound_streams(tmp_path / "out.mkv") == []


def said_about_sound(text):
    """The lines of a command's output that are about the sound: not the file names, which may hold any word."""
    return [line for line in text.splitlines() if line.startswith(("the sound of the input", "the loudness guard"))]


def heard(path):
    clip = io.read_sound(path)
    return clip.samples, clip.rate


def test_the_guard_holds_a_sound_turned_up_a_hundredfold_and_says_by_how_much(tmp_path, capsys, stand_ins):
    source = make_input(tmp_path / "in.mkv", sounds.tone(48000, 1.0), 48000)
    target = tmp_path / "out.mkv"
    assert run_render(source, target, profile_file(tmp_path, sound_use("test-louder", on=ON))) == 0
    assert "the loudness guard turned the sound down, by up to 40.0 dB" in capsys.readouterr().out
    before, rate = heard(source)
    after, _ = heard(target)
    limits = caps(before, rate)
    assert window_levels(after, rate).max() <= limits.cap * (1 + 1e-6)
    assert channel_levels(after, rate).max() <= limits.channel_cap * (1 + 1e-6)
    assert np.abs(after).max() <= limits.ceiling * (1 + 1e-6)
    assert window_levels(after, rate).max() > limits.cap * 0.5  # held at the cap, not turned right down


def test_a_sound_moved_into_one_ear_is_turned_down_by_3_dB(tmp_path, capsys, stand_ins):
    one = sounds.tone(48000, 1.0)
    source = make_input(tmp_path / "in.mkv", np.concatenate([one, one], axis=1), 48000)
    target = tmp_path / "out.mkv"
    assert run_render(source, target, profile_file(tmp_path, sound_use("test-left", on=ON))) == 0
    assert "by up to 3.0 dB" in capsys.readouterr().out
    before, rate = heard(source)
    after, _ = heard(target)
    assert channel_levels(after, rate).max() <= caps(before, rate).channel_cap * (1 + 1e-6)


def test_samples_that_are_not_numbers_are_written_as_silence_with_a_warning_that_counts_them(tmp_path, capsys, stand_ins):
    source = make_input(tmp_path / "in.mkv", sounds.tone(48000, 1.0, channels=2), 48000)
    target = tmp_path / "out.mkv"
    assert run_render(source, target, profile_file(tmp_path, sound_use("test-broken", on=ON))) == 0
    said = capsys.readouterr()
    assert "warning: 96000 samples of the changed sound were not numbers and were written as silence" in said.err
    assert not heard(target)[0].any()


@pytest.mark.parametrize("extension", [".mp4", ".webm"])
@pytest.mark.parametrize("name", ["test-louder", "test-square", "test-left"])
def test_the_guard_holds_in_lossy_files_with_no_allowance(tmp_path, capsys, stand_ins, name, extension):
    made = sounds.tone(44100, 1.0, channels=2)
    source = make_input(tmp_path / "in.mkv", made, 44100)
    target = tmp_path / f"out{extension}"
    assert run_render(source, target, profile_file(tmp_path, sound_use(name, on=ON))) == 0
    codec = CODEC[extension]
    assert f"encoded as {codec}, 0.25 dB down because {codec} does not read back exactly as written" in capsys.readouterr().out
    before, rate = heard(source)
    after, after_rate = heard(target)
    limits = caps(before, rate)
    assert window_levels(after, after_rate).max() <= limits.cap
    assert channel_levels(after, after_rate).max() <= limits.channel_cap


def test_the_seed_and_the_rise_reach_the_sound(tmp_path, stand_ins):
    source = make_input(tmp_path / "in.mkv", sounds.noise(48000, 1.0), 48000)
    profile = profile_file(tmp_path, sound_use("test-dice", on=ON))
    outs = {}
    for label, seed in (("a", "5"), ("b", "5"), ("c", "6")):
        run_render(source, tmp_path / f"{label}.mkv", profile, "--seed", seed)
        outs[label] = heard(tmp_path / f"{label}.mkv")[0]
    assert np.array_equal(outs["a"], outs["b"])
    assert not np.array_equal(outs["a"], outs["c"])
    # With a rise of 1 second the intensity at 0.5 seconds is smoothstep(0.5) = 0.5, so the sound is turned down by 0.25.
    rising = tmp_path / "rising.mkv"
    assert run_render(source, rising, profile_file(tmp_path, quieter(), name="q.json"), "--rise", "1") == 0
    before, _ = heard(source)
    after, _ = heard(rising)
    assert abs(after[24000, 0] - before[24000, 0] * 0.75) <= 2 / 8388608


def test_nothing_switches_the_guard_off(tmp_path, stand_ins):
    source = make_input(tmp_path / "in.mkv", sounds.tone(48000), 48000)
    for option in ("--no-guard", "--unguarded", "--guard=off"):
        with pytest.raises(SystemExit) as stopped:
            main(["render", str(source), "-o", str(tmp_path / "out.mkv"), "-p", str(profile_file(tmp_path, quieter())), "-i", "1", option])
        assert stopped.value.code == 2
    assert not (tmp_path / "out.mkv").exists()


def test_three_channels_and_a_clip_over_the_limit_end_with_status_2_before_any_decoding(tmp_path, capsys, stand_ins, recorder, monkeypatch):
    profile = profile_file(tmp_path, quieter())
    three = make_input(tmp_path / "three.mkv", sounds.noise(48000, 1.0, 0.25, 3), 48000)
    recorder.commands.clear()
    assert run_render(three, tmp_path / "out3.mkv", profile) == 2
    assert ("error: changing sound with more than two channels is not built yet; give --no-sound to render without sound"
            in capsys.readouterr().err)
    assert not (tmp_path / "out3.mkv").exists()
    two = make_input(tmp_path / "two.mkv", sounds.noise(48000, 1.0), 48000)
    assert cli.MAX_SOUND_SECONDS == 360
    monkeypatch.setattr(cli, "MAX_SOUND_SECONDS", 0.5)
    assert run_render(two, tmp_path / "out2.mkv", profile) == 2
    assert ("error: changing the sound of a clip longer than 0.5 seconds is not built yet; give --no-sound to render without sound"
            in capsys.readouterr().err)
    assert not (tmp_path / "out2.mkv").exists()
    assert not recorder.decoded()
    # Without a change to make, neither refusal applies: the sound is carried.
    assert run_render(three, tmp_path / "carried.mkv", profile, intensity="0") == 0
    assert "carried unchanged" in capsys.readouterr().out


def test_a_sound_effect_that_is_not_built_is_the_loaders_refusal_with_status_2(tmp_path, capsys):
    # A sound effect that is not registered is the loader's refusal, status 2, as for a picture effect.
    source = make_input(tmp_path / "in.mkv", sounds.noise(48000, 1.0), 48000)
    assert run_render(source, tmp_path / "out.mkv", profile_file(tmp_path, quieter())) == 2
    assert "sound[0]" in capsys.readouterr().err


# The other commands


def run_command(capsys, *arguments):
    status = main(list(arguments))
    said = capsys.readouterr()
    return status, said.out, said.err


def test_effects_sound_says_so_when_none_is_built(capsys):
    assert run_command(capsys, "effects", "--sound") == (0, "no sound effects are built yet\n", "")
    assert run_command(capsys, "effects", "--sound", "--json") == (0, "[]\n", "")


def test_effects_sound_lists_the_stand_ins_as_effects_lists_the_picture_effects(capsys):
    with registered(*STAND_INS):
        status, text, _ = run_command(capsys, "effects", "--sound")
        _, as_json, _ = run_command(capsys, "effects", "--sound", "--json")
    assert status == 0 and "can flash" not in text
    names = [line for line in text.splitlines() if line and not line.startswith(" ")]
    assert names == sorted(e.name for e in STAND_INS)
    assert "  Turns the sound down.\n  built to A stand-in for the tests: it turns the sound down by a constant factor." in text
    assert "  amount: 0.0 to 1.0, default 0.0 (strength). How far the sound is turned down." in text
    listing = json.loads(as_json)
    assert [item["name"] for item in listing] == names
    assert all(list(item) == ["name", "summary", "built_to", "params"] for item in listing)
    (notes,) = [item for item in listing if item["name"] == "test-notes"]
    assert notes["built_to"] == Notes.describes() and notes["summary"] == Notes.summary
    assert [list(p) for p in notes["params"]] == [["name", "low", "high", "default", "does", "strength", "steady"]] * 3
    assert [p["name"] for p in notes["params"]] == ["swing", "drift", "pace"]
    assert notes["params"][2]["steady"] is True and notes["params"][0]["strength"] is True


def test_effects_and_effects_json_print_the_same_bytes_with_a_sound_effect_registered(capsys):
    plain = [run_command(capsys, "effects"), run_command(capsys, "effects", "--json")]
    with registered(*STAND_INS):
        with_stand_ins = [run_command(capsys, "effects"), run_command(capsys, "effects", "--json")]
    assert plain == with_stand_ins
    assert "test-" not in plain[0][1] + plain[1][1]


def test_check_counts_the_sound_effects_of_a_profile_that_has_some(tmp_path, capsys, stand_ins):
    status, text, _ = run_command(capsys, "check", str(profile_file(tmp_path, quieter())))
    assert status == 0 and text.endswith("(test, 0 effects, 1 sound effects)\n")
    two = profile_file(tmp_path, quieter(), sound_use("test-dice", on=ON), name="two.json")
    assert "2 sound effects" in run_command(capsys, "check", str(two))[1]
    without = tmp_path / "none.json"
    without.write_text(json.dumps({**sound_data(), "name": "none"}), encoding="utf8")
    assert run_command(capsys, "check", str(without))[1].endswith("(test, 0 effects)\n")


@pytest.mark.parametrize("extension", [".mkv", ".mp4", ".webm"])
def test_loudness_passes_a_file_the_command_wrote_against_its_input(tmp_path, capsys, stand_ins, extension):
    source = make_input(tmp_path / "in.mkv", sounds.tone(44100, 1.0, channels=2), 44100)
    target = tmp_path / f"out{extension}"
    assert run_render(source, target, profile_file(tmp_path, sound_use("test-louder", on=ON))) == 0
    capsys.readouterr()
    status, text, err = run_command(capsys, "loudness", str(target), "--against", str(source))
    assert status == 0 and err == ""
    assert "within the caps of the input" in text
    assert "loudest window of 0.4 s, all channels together" in text and "loudest window of 0.4 s, one channel" in text
    assert "largest sample" in text and "44100 Hz" in text


def test_loudness_ends_with_1_for_a_file_louder_than_its_input_and_says_by_how_much(tmp_path, capsys):
    made = sounds.noise(48000, 1.0, 0.25, 2)
    source = make_input(tmp_path / "in.mkv", made, 48000)
    louder = make_input(tmp_path / "louder.mkv", made * 1.1, 48000)
    status, text, _ = run_command(capsys, "loudness", str(louder), "--against", str(source))
    assert status == 1
    assert "the loudest window of the file is 0.83 dB over the cap" in text
    assert "the loudest single channel of the file is 0.83 dB over the channel cap" in text
    assert "within the caps" not in text
    assert run_command(capsys, "loudness", str(source), "--against", str(source))[0] == 0


def test_loudness_does_not_fail_on_a_sample_over_the_ceiling_alone(tmp_path, capsys):
    made = sounds.tone(48000, 1.0)
    clicked = made.copy()
    clicked[20000, 0] = 0.6  # a single sample far over the input's largest, and almost no energy
    source = make_input(tmp_path / "in.mkv", made, 48000)
    other = make_input(tmp_path / "clicked.mkv", clicked, 48000)
    status, text, _ = run_command(capsys, "loudness", str(other), "--against", str(source))
    assert status == 0 and "dB over the ceiling; this does not fail the check" in text


def test_loudness_cuts_the_input_to_the_length_of_the_files_picture(tmp_path, capsys):
    # The input's sound goes on past its picture, and much louder. The render keeps only the sound under the picture, so
    # the caps come from that part, and a file 1.1 times as loud as it is over them.
    half = FRAMES // 2
    quiet, loud = sounds.noise(48000, 0.5, 0.1), sounds.noise(48000, 1.5, 0.5, seed=1)
    long_sound = make_input(tmp_path / "long.mkv", np.concatenate([quiet, loud]), 48000, frames=48)
    picture = tmp_path / "picture.mp4"
    io.write_video(picture, synth.disc(frames=half), FPS)
    source = tmp_path / "in.mkv"
    ffmpeg("-i", str(picture), "-i", str(long_sound), "-map", "0:v", "-map", "1:a", "-c", "copy", str(source))
    assert pictures(source) == half and len(io.read_sound(source).samples) == 96000
    file = make_input(tmp_path / "file.mkv", quiet * 1.1, 48000, frames=half)
    status, text, _ = run_command(capsys, "loudness", str(file), "--against", str(source))
    assert status == 1 and "0.83 dB over the cap" in text


@pytest.mark.parametrize("which", ["file", "input"])
def test_loudness_ends_with_2_for_a_clip_without_sound(tmp_path, capsys, which):
    plain = tmp_path / "plain.mp4"
    io.write_video(plain, synth.disc(frames=6), FPS)
    sounding = make_input(tmp_path / "sounding.mkv", sounds.tone(48000), 48000)
    first, second = (plain, sounding) if which == "file" else (sounding, plain)
    status, _, err = run_command(capsys, "loudness", str(first), "--against", str(second))
    assert status == 2 and err == f"error: {plain} has no sound to measure\n"


def test_loudness_ends_with_2_for_a_missing_file(tmp_path, capsys):
    sounding = make_input(tmp_path / "sounding.mkv", sounds.tone(48000), 48000)
    status, _, err = run_command(capsys, "loudness", str(tmp_path / "missing.mkv"), "--against", str(sounding))
    assert status == 2 and "no such video file" in err
