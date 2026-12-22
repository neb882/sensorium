"""A video's sound is carried to the rendered video, and these tests say how: copied as it is where the output's
type can hold it, encoded again where it cannot, dropped when it would no longer fit the picture or when asked.

They need `ffmpeg` and `ffprobe` and do not skip without them (tests/test_video.py says why). The clips are made
here: the `disc` frames and a tone from `ffmpeg`'s own tone source. No sound file is in the repository. Every
`ffmpeg` call below has a time limit, so a call that waits on a pipe ends by itself.

From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Every codec in the table
in `io.py` is tried against every type."""

import json
import subprocess

import numpy as np
import pytest

from conftest import ROOT
from sensorium import io, synth
from sensorium.cli import main

EXAMPLE = str(ROOT / "tests/profiles/example.json")
FRAMES, FPS = 24, 24  # a picture one second long
TONE = 0.8  # a tone shorter than the picture, so that nothing is cut


def run(*command):
    done = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-y", *command], capture_output=True, text=True, timeout=60)
    assert done.returncode == 0, done.stderr
    return done.stdout


def tone(path, codec, seconds=TONE, extra=()):
    """A sound file with only a tone in it, from ffmpeg's tone source, in the codec named."""
    run("-f", "lavfi", "-i", f"sine=frequency=440:duration={seconds}", "-strict", "-2", "-c:a", codec, *extra, str(path))
    return path


def make_clip(path, sound=TONE, frames=FRAMES, codec="aac"):
    """The `disc` frames with a tone beside them. The picture is written by the library, the tone is added without
    -shortest, so the clip's sound is as long as asked, longer or shorter than its picture."""
    picture = path.with_name(path.stem + "-picture.mp4")
    io.write_video(picture, synth.disc(frames=frames), FPS)
    run("-i", str(picture), "-f", "lavfi", "-i", f"sine=frequency=440:duration={sound}", "-map", "0:v", "-map", "1:a",
        "-c:v", "copy", "-c:a", codec, str(path))
    return path


def probe(path):
    done = subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-of", "json", str(path)],
                          capture_output=True, text=True, timeout=60)
    assert done.returncode == 0, done.stderr
    return json.loads(done.stdout)["streams"]


def sound_streams(path):
    return [s for s in probe(path) if s["codec_type"] == "audio"]


def packet_hash(path):
    """The hash ffmpeg makes of the bytes of the first sound stream's packets, copied and not decoded."""
    out = run("-i", str(path), "-map", "0:a:0", "-c", "copy", "-f", "hash", "-hash", "sha256", "-")
    assert out.startswith("SHA256="), out
    return out.strip()


def sound_length(path):
    """Seconds from the start of the first sound packet to the end of the last, as the packets say."""
    done = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries", "packet=pts_time,duration_time", "-of", "json", str(path)],
        capture_output=True, text=True, timeout=60)
    assert done.returncode == 0, done.stderr
    packets = json.loads(done.stdout)["packets"]
    start = min(float(p["pts_time"]) for p in packets)
    return max(float(p["pts_time"]) + float(p["duration_time"]) for p in packets) - start


def pictures(path):
    """How many pictures the file holds, from its packets. A matroska file that carries AAC sound starts its picture
    one packet late (the sound's first packet is made to start at 0 and the picture moves with it), and decoding
    that file at its frame rate then repeats the first picture, so decoding would count one too many."""
    return io.count_video_frames(path)


def picture_length(path):
    return pictures(path) / io.probe_video(path).fps


def render(source, target, *arguments, intensity="1"):
    return main(["render", str(source), "-o", str(target), "-p", EXAMPLE, "-i", intensity, *arguments])


@pytest.fixture(scope="module")
def clip(tmp_path_factory):
    return make_clip(tmp_path_factory.mktemp("clip") / "with-sound.mp4")


def test_the_clip_the_tests_make_has_one_sound_stream(clip):
    (stream,) = sound_streams(clip)
    assert stream["codec_name"] == "aac"


@pytest.mark.parametrize("intensity", ["0", "1"])
@pytest.mark.parametrize("extension", [".mp4", ".mkv", ".mov"])
def test_sound_is_carried_unchanged_where_the_output_holds_its_codec(tmp_path, capsys, clip, extension, intensity):
    target = tmp_path / f"out{extension}"
    assert render(clip, target, intensity=intensity) == 0
    assert "the sound of the input is carried unchanged (aac)" in capsys.readouterr().out
    (before,), (after,) = sound_streams(clip), sound_streams(target)
    assert after["codec_name"] == before["codec_name"] == "aac"
    assert after["sample_rate"] == before["sample_rate"]
    assert after["channels"] == before["channels"]
    assert packet_hash(target) == packet_hash(clip)
    # The picture is still the rendered one: as long as the input's, and changed when the profile says so.
    assert pictures(target) == FRAMES
    if intensity == "1":
        assert any(not np.array_equal(a, b) for a, b in zip(io.read_video(clip), io.read_video(target)))


def test_sound_is_encoded_again_as_opus_for_webm(tmp_path, capsys, clip):
    target = tmp_path / "out.webm"
    assert render(clip, target) == 0
    said = capsys.readouterr().out
    assert "encoded again as Opus" in said and "aac" in said
    (after,) = sound_streams(target)
    assert after["codec_name"] == "opus"
    assert abs(sound_length(target) - sound_length(clip)) < 0.05
    assert pictures(target) == FRAMES


def test_sound_already_in_a_codec_webm_holds_is_copied(tmp_path, capsys):
    source = tmp_path / "opus.mkv"
    make_clip(source, codec="libopus")
    target = tmp_path / "out.webm"
    assert render(source, target) == 0
    assert "carried unchanged (opus)" in capsys.readouterr().out
    assert sound_streams(target)[0]["codec_name"] == "opus"
    assert packet_hash(target) == packet_hash(source)


def test_an_input_without_sound_gives_an_output_without_sound_and_nothing_is_said(tmp_path, capsys):
    plain = tmp_path / "plain.mp4"
    io.write_video(plain, synth.disc(frames=12), FPS)
    for extension in (".mp4", ".mkv", ".webm"):
        assert render(plain, tmp_path / f"out{extension}") == 0
        assert sound_streams(tmp_path / f"out{extension}") == []
    assert "the sound of the input" not in capsys.readouterr().out
    # With --fps and with --no-sound too: there is nothing to say about what is not there.
    assert render(plain, tmp_path / "out.mp4", "--fps", "10", "--no-sound") == 0
    assert "the sound of the input" not in capsys.readouterr().out


def test_no_sound_drops_the_sound_and_says_so(tmp_path, capsys, clip):
    target = tmp_path / "out.mp4"
    assert render(clip, target, "--no-sound") == 0
    assert "the sound of the input is dropped (--no-sound was given)" in capsys.readouterr().out
    assert sound_streams(target) == []
    assert len(list(io.read_video(target))) == FRAMES


def test_a_different_frame_rate_drops_the_sound_and_says_why(tmp_path, capsys, clip):
    target = tmp_path / "slow.mp4"
    assert render(clip, target, "--fps", "10") == 0
    said = capsys.readouterr().out
    assert "the sound of the input is dropped" in said and "--fps" in said and "no longer fit" in said
    assert sound_streams(target) == []
    assert abs(io.probe_video(target).fps - 10) < 0.01


def test_the_files_own_frame_rate_given_on_the_command_line_keeps_the_sound(tmp_path, capsys, clip):
    target = tmp_path / "same.mp4"
    assert render(clip, target, "--fps", "24") == 0
    assert "carried unchanged" in capsys.readouterr().out
    assert packet_hash(target) == packet_hash(clip)


def test_a_sound_longer_than_the_picture_is_cut_to_the_picture(tmp_path, capsys):
    long_sound = make_clip(tmp_path / "long.mp4", sound=3.0, frames=12)  # half a second of picture, three of sound
    assert sound_length(long_sound) > 2.9 and picture_length(long_sound) == pytest.approx(0.5)
    for extension in (".mp4", ".mkv", ".webm"):
        target = tmp_path / f"out{extension}"
        assert render(long_sound, target) == 0
        assert pictures(target) == 12
        assert 0.4 < sound_length(target) <= picture_length(target) + 0.05, extension
    capsys.readouterr()


def test_a_sound_shorter_than_the_picture_is_left_short(tmp_path):
    short = make_clip(tmp_path / "short.mp4", sound=0.3)
    target = tmp_path / "out.mp4"
    assert render(short, target) == 0
    assert len(list(io.read_video(target))) == FRAMES
    assert packet_hash(target) == packet_hash(short)


def test_a_folder_as_output_drops_the_sound_and_says_so(tmp_path, capsys, clip):
    target = tmp_path / "frames"
    assert render(clip, target) == 0
    said = capsys.readouterr().out
    assert "the sound of the input is dropped (a folder of frames cannot hold sound)" in said
    assert len(io.frame_paths(target)) == FRAMES


def test_the_sound_does_not_pass_through_python(tmp_path, clip, monkeypatch):
    # The sound is read from the file by the ffmpeg that writes the output: no other ffmpeg decodes it, and the
    # command line of the one that writes names the file as an input.
    commands = []
    real = subprocess.Popen

    def spy(command, *args, **kwargs):
        commands.append(list(command))
        return real(command, *args, **kwargs)

    monkeypatch.setattr(io.subprocess, "Popen", spy)
    assert render(clip, tmp_path / "out.mp4") == 0
    (writer,) = [c for c in commands if "libx264" in c]
    inputs = [writer[i + 1] for i, word in enumerate(writer) if word == "-i"]
    assert inputs == ["-", str(clip)]
    assert writer[writer.index("-c:a") + 1] == "copy"
    assert all("-c:a" not in c for c in commands if c is not writer)


# What the library does, without the command line.

SOUND_CODECS = {  # codec name as ffprobe says it: the encoder that makes it
    "aac": "aac", "mp3": "libmp3lame", "ac3": "ac3", "eac3": "eac3", "opus": "libopus", "vorbis": "libvorbis",
    "flac": "flac", "alac": "alac", "dts": "dca", "truehd": "truehd", "pcm_s16le": "pcm_s16le", "pcm_s16be": "pcm_s16be",
    "pcm_s24le": "pcm_s24le", "pcm_s24be": "pcm_s24be", "pcm_s32le": "pcm_s32le", "pcm_f32le": "pcm_f32le",
}


COPIED = {  # the table in io.py as it stands in its first lines, for the codecs ffmpeg can make here
    ".mp4": {"aac", "mp3", "ac3", "eac3", "alac", "opus", "flac"},
    ".mov": {"aac", "mp3", "ac3", "eac3", "alac", "pcm_s16le", "pcm_s16be", "pcm_s24le", "pcm_s24be"},
    ".mkv": {"aac", "mp3", "ac3", "eac3", "alac", "opus", "vorbis", "flac", "dts", "truehd", "pcm_s16le", "pcm_s16be",
             "pcm_s24le", "pcm_s24be", "pcm_s32le", "pcm_f32le"},
    ".webm": {"opus", "vorbis"},
}


@pytest.fixture(scope="module")
def tones(tmp_path_factory):
    folder = tmp_path_factory.mktemp("tones")
    return {codec: tone(folder / f"{codec}.mka", encoder, seconds=0.2) for codec, encoder in SOUND_CODECS.items()}


@pytest.mark.parametrize("extension", [".mp4", ".mov", ".mkv", ".webm"])
@pytest.mark.parametrize("codec", SOUND_CODECS)
def test_each_codec_in_the_table_is_copied_or_encoded_as_the_table_says(tmp_path, tones, codec, extension):
    target = tmp_path / f"out{extension}"
    done = io.write_video(target, synth.disc(frames=6), FPS, tones[codec])
    holds = codec in COPIED[extension]
    assert done.sound.copied is holds and done.sound.source_codec == codec
    expected = codec if holds else ("opus" if extension == ".webm" else "aac")
    assert done.sound.codec == expected
    (stream,) = sound_streams(target)
    assert stream["codec_name"] == expected
    if holds:
        assert packet_hash(target) == packet_hash(tones[codec])
    assert pictures(target) == 6
    assert next(io.read_video(target)).shape == (120, 160, 3)  # and the file opens


def test_the_table_decides_by_codec_and_extension():
    plan = io.sound_plan
    assert plan("aac", ".webm")[0] == io.SoundWritten(False, "opus", "aac")
    assert plan("aac", ".WEBM")[0] == io.SoundWritten(False, "opus", "aac")  # the extension's case does not matter
    assert plan("opus", ".webm")[0] == io.SoundWritten(True, "opus", "opus")
    assert plan("flac", ".mov")[0] == io.SoundWritten(False, "aac", "flac")
    assert plan("pcm_s16le", ".mp4")[0] == io.SoundWritten(False, "aac", "pcm_s16le")
    assert plan("something-new", ".mkv")[0] == io.SoundWritten(False, "aac", "something-new")
    assert plan("aac", ".mp4")[1] == ["-c:a", "copy"]


def test_no_sound_from_means_no_sound_stream_and_no_sound_result(tmp_path):
    done = io.write_video(tmp_path / "out.mp4", synth.disc(frames=6), FPS)
    assert done.sound is None and sound_streams(tmp_path / "out.mp4") == []
    assert io.write_video(tmp_path / "again.mp4", synth.disc(frames=6), FPS, None).sound is None


def test_a_file_without_sound_as_the_source_writes_none(tmp_path):
    plain = tmp_path / "plain.mp4"
    io.write_video(plain, synth.disc(frames=6), FPS)
    done = io.write_video(tmp_path / "out.mp4", synth.disc(frames=6), FPS, plain)
    assert done.sound is None and sound_streams(tmp_path / "out.mp4") == []


def test_sound_can_come_from_a_file_that_has_no_picture(tmp_path, tones):
    done = io.write_video(tmp_path / "out.mp4", synth.disc(frames=6), FPS, tones["aac"])
    assert done.sound == io.SoundWritten(True, "aac", "aac")


def test_frames_without_a_length_need_a_count_to_cut_the_sound(tmp_path, tones):
    target = tmp_path / "out.mp4"
    with pytest.raises(ValueError, match="frame_count"):
        io.write_video(target, iter(synth.disc(frames=6)), FPS, tones["aac"])
    assert not target.exists()  # it said so before it started writing
    assert io.write_video(target, iter(synth.disc(frames=6)), FPS, tones["aac"], frame_count=6).sound.copied
    # Without sound, no count is needed.
    assert io.write_video(target, iter(synth.disc(frames=6)), FPS).frames == 6


def test_the_frames_are_counted_from_the_file(tmp_path, clip):
    assert io.count_video_frames(clip) == FRAMES
    with pytest.raises(ValueError, match="no such video file"):
        io.count_video_frames(tmp_path / "missing.mp4")


def test_probe_sound_says_the_codec_rate_and_channels(tmp_path, clip, tones):
    assert io.probe_sound(clip) == io.SoundInfo("aac", 44100, 1)
    plain = tmp_path / "plain.mp4"
    io.write_video(plain, synth.disc(frames=6), FPS)
    assert io.probe_sound(plain) is None
    assert io.probe_sound(tones["flac"]).codec == "flac"
